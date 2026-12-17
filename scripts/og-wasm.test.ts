import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {test} from 'node:test'
import {build} from 'vite'
import {ogWasm} from './og-wasm.ts'

void test('OG renderer accepts the precompiled layout module without runtime WASM compilation', async () => {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    define: {'process.env.NODE_ENV': '"production"'},
    plugins: [
      ogWasm(),
      {
        name: 'og-wasm-test',
        enforce: 'pre',
        resolveId(id) {
          if (id.endsWith('og-wasm-test')) return '\0og-wasm-test'
          if (id.endsWith('/layout.wasm?module')) return '\0test-layout'
        },
        load(id) {
          if (id === '\0og-wasm-test') return 'export {default} from "satori";'
          if (id === '\0test-layout') return 'export default globalThis.__testLayout;'
        },
      },
    ],
    build: {write: false, minify: false, lib: {entry: 'og-wasm-test', formats: ['es']}},
  })
  const output = Array.isArray(result) ? result[0] : result
  if (!('output' in output)) throw Error('Missing bundle')
  const code = output.output.find((chunk) => chunk.type === 'chunk' && chunk.isEntry)
  if (!code || code.type !== 'chunk') throw Error('Missing entry')
  const require = createRequire(import.meta.resolve('@ethercorps/sveltekit-og'))
  const layout = new WebAssembly.Module(await readFile(require.resolve('satori/layout.wasm')))
  const font = await readFile('src/lib/assets/fonts/AstrDisplay-SemiBold.otf')
  const instantiate = WebAssembly.instantiate
  const compile = WebAssembly.compile
  const wasmGlobals = globalThis as typeof globalThis & {
    __testLayout?: WebAssembly.Module
  }
  wasmGlobals.__testLayout = layout
  try {
    // Workers accepts WebAssembly.Module, but rejects compilation from bytes.
    WebAssembly.instantiate = ((module: WebAssembly.Module, imports: WebAssembly.Imports) => {
      assert.ok(module instanceof WebAssembly.Module, 'must instantiate the precompiled module')
      return instantiate(module, imports)
    }) as typeof WebAssembly.instantiate
    WebAssembly.compile = async () => {
      throw Error('Runtime WASM compilation is forbidden')
    }
    const {default: render} = await import(`data:text/javascript;base64,${Buffer.from(code.code).toString('base64')}`)
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVFMAAAAASUVORK5CYII='
    const svg = await render(
      {
        type: 'div',
        props: {
          children: [{type: 'img', props: {src: 'og-background', width: 32, height: 32}}, 'Blog OG'],
          style: {display: 'flex', fontSize: 48},
        },
      },
      {
        width: 1200,
        height: 630,
        fonts: [{name: 'Astr', data: font, weight: 600}],
        backgroundImage: Uint8Array.from(Buffer.from(png, 'base64')).buffer,
      },
    )
    assert.match(svg, /^<svg/)
    assert.match(svg, /<path/)
    assert.ok(svg.includes(`data:image/png;base64,${png}`))
  } finally {
    WebAssembly.instantiate = instantiate
    WebAssembly.compile = compile
    delete wasmGlobals.__testLayout
  }
})

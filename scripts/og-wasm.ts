import {createRequire} from 'node:module'
import type {Plugin} from 'vite'

/** Use Satori's precompiled layout module in Workers. */
export function ogWasm(): Plugin {
  const require = createRequire(import.meta.resolve('@ethercorps/sveltekit-og'))
  const standalone = require.resolve('satori/standalone').replace(/\.cjs$/, '.js')
  const layout = require.resolve('satori/layout.wasm')
  const id = '\0satori-wasm'
  return {
    name: 'og-wasm',
    enforce: 'pre',
    resolveId(source) {
      if (source === 'satori') return id
    },
    load(source) {
      if (source !== id) return
      return `import satori, {init} from ${JSON.stringify(standalone)};
        import layout from ${JSON.stringify(`${layout}?module`)};
        await init(layout);
        export default satori;`
    },
  }
}

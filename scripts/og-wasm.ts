import {createRequire} from 'node:module'
import type {Plugin} from 'vite'

/** Use precompiled Yoga WASM in Workers; adapter-cloudflare handles the imports. */
export function ogWasm(): Plugin {
  const require = createRequire(import.meta.resolve('@ethercorps/sveltekit-og'))
  const standalone = require.resolve('satori/standalone').replace(/\.cjs$/, '.js')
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
        import yoga from ${JSON.stringify(`${require.resolve('satori/yoga.wasm')}?module`)};
        init(yoga);
        export default satori;`
    },
  }
}

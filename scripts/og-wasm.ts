import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {normalizePath, type Plugin} from 'vite'

/** Use Satori's precompiled layout module in Workers. */
export function ogWasm(): Plugin {
  const imageResponse = import.meta.resolve('@ethercorps/sveltekit-og')
  const require = createRequire(imageResponse)
  const renderer = normalizePath(fileURLToPath(new URL('./helpers/create.js', imageResponse)))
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

        function setBackground(node, image) {
          if (node?.type === 'img' && node.props.src === 'og-background') {
            node.props.src = image;
          } else {
            const children = node?.props?.children;
            if (Array.isArray(children)) children.forEach(child => setBackground(child, image));
            else if (children) setBackground(children, image);
          }
        }

        export default function render(node, {backgroundImage, ...options}) {
          if (backgroundImage) setBackground(node, backgroundImage);
          return satori(node, options);
        }`
    },
    transform(code, id, options) {
      if (id !== renderer) return
      // Satori caches parsed fonts by buffer identity. Copy the options without copying the font data.
      return {code: (options.magicString ?? code).replace('structuredClone(imageOptions)', '{...imageOptions}')}
    },
  }
}

import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import adapter from '@sveltejs/adapter-cloudflare'
import {vitePreprocess} from '@sveltejs/vite-plugin-svelte'
import {sveltekit} from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import {defineConfig} from 'vite'
import {documentLyrics} from './scripts/amll/plugin.ts'
import {compiledLyrics} from './scripts/compiled-lyrics.ts'
import {compiledMarkdown} from './scripts/compiled-markdown.ts'
import {ogWasm} from './scripts/og-wasm.ts'

const template = readFileSync(new URL('./src/app.html', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const appearance = template.match(/<script data-appearance>([\s\S]*?)<\/script>/)?.[1]
if (appearance === undefined) throw new Error('Missing initial appearance script')

function scriptHash(source: string) {
  return `sha256-${createHash('sha256').update(source).digest('base64')}` as const
}

export default defineConfig({
  plugins: [
    documentLyrics(),
    compiledLyrics(),
    ogWasm(),
    compiledMarkdown(),
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter(),
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'base-uri': ['none'],
          'object-src': ['none'],
          'form-action': ['self'],
          'frame-ancestors': ['none'],
          'style-src': ['self', 'unsafe-inline'],
          'script-src': [
            'self',
            scriptHash(appearance),
            'https://stats.quiple.dev',
            'https://platform.twitter.com',
            'https://cdn.syndication.twimg.com',
            'https://www.youtube.com',
            'https://s.ytimg.com',
            'https://open.spotify.com',
          ],
          // Svelte records image load/error events that occur before hydration.
          'script-src-attr': ['unsafe-hashes', scriptHash('this.__e=event')],
          'img-src': ['self', 'data:', 'blob:', 'https://*.twimg.com', 'https://i.ytimg.com'],
          'frame-src': [
            'https://giscus.app',
            'https://platform.twitter.com',
            'https://syndication.twitter.com',
            'https://www.youtube.com',
            'https://open.spotify.com',
          ],
          'connect-src': [
            'self',
            'https://stats.quiple.dev',
            'https://syndication.twitter.com',
            'https://cdn.syndication.twimg.com',
          ],
          'worker-src': ['self'],
        },
      },
      prerender: {
        concurrency: 6,
        handleUnseenRoutes: (details) => {
          console.warn('handleUnseenRoutes', JSON.stringify(details, null, 2))

          return
        },

        handleHttpError: ({path, status, message}) => {
          if (status === 503 && path.startsWith('/api/og/')) {
            console.warn(`[og] Background unavailable during build. Will render on request: ${path}`)
            return
          }

          console.log('handleHttpError', path, message)

          // ignore deliberate link to shiny 404 page
          if (path.split('/').length === 2) return

          if (path.startsWith('/og.png')) return

          // otherwise fail the build
          throw new Error(message)
        },

        handleMissingId: (details) => {
          console.log('handleMissingId', JSON.stringify(details, null, 2))

          return
        },
      },
    }),
  ],
  assetsInclude: ['**/*.md'],
  build: {
    reportCompressedSize: false,
  },
})

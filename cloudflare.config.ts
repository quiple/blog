import {bindings, defineConfig} from 'cf/config'

export default defineConfig({
  worker: {
    name: 'quiple-blog',
    compatibilityDate: '2026-08-04',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    observability: {enabled: true},
    env: {
      IMAGES: bindings.images(),
      R2: bindings.r2({name: 'blog'}),
    },
  },
})

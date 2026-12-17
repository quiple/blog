import type {ImagesBinding, R2Bucket} from '@cloudflare/workers-types'

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  interface Window {
    tinytraffic?: (name: string) => void
  }

  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
  }
  namespace Cloudflare {
    interface Env {
      R2: R2Bucket
      IMAGES: ImagesBinding
      IMAGE_TRANSFORM_ORIGIN?: string
      INTERNAL_IMAGE_SECRET?: string
    }
  }
}

export {}

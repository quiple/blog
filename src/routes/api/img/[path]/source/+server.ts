import {error} from '@sveltejs/kit'
import {env} from 'cloudflare:workers'
import {isImageSourceAuthorized} from '#lib/server/image-credentials.js'
import {decodeImagePath, getImageContentType, IMAGES_BINDING_MAX_BYTES} from '#lib/server/image-source.js'
import type {RequestHandler} from './$types'

export const GET: RequestHandler = async ({params, request, url}) => {
  const path = decodeImagePath(params.path)
  if (
    !path ||
    !request.headers.get('Via')?.includes('image-resizing') ||
    !isImageSourceAuthorized(path, url.searchParams, env.INTERNAL_IMAGE_SECRET)
  ) {
    error(404, 'Image not found')
  }

  const object = await env.R2?.get(`img/${path}`)
  if (!object) error(404, 'Image not found')
  if (object.size <= IMAGES_BINDING_MAX_BYTES) {
    await object.body.cancel()
    error(404, 'Image not found')
  }

  return new Response(object.body as unknown as ReadableStream, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Length': String(object.size),
      'Content-Type': getImageContentType(path)!,
    },
  })
}

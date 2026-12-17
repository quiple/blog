import {dev} from '$app/env'
import {error} from '@sveltejs/kit'
import {env, waitUntil} from 'cloudflare:workers'
import {createImageSourceToken, hasImageCredential} from '#lib/server/image-credentials.js'
import {decodeImagePath, getImageContentType, IMAGES_BINDING_MAX_BYTES} from '#lib/server/image-source.js'
import {getImageVariant} from '#lib/server/image-variants.js'
import {ogImages, originalImages, publishedImages} from '#lib/server/published-images.js'
import {getImageUrl} from '#lib/utils.js'
import type {RequestHandler} from './$types'

const cacheControl = 'public, max-age=31536000, immutable'

async function transformLargeImage(
  path: string,
  transform: {width?: number; height?: number},
  format: 'image/avif' | 'image/png',
  responseCacheControl: string,
) {
  const secret = env.INTERNAL_IMAGE_SECRET
  if (!secret) error(503, 'Image access is not configured')

  const source = new URL(`${getImageUrl(path)}/source`, env.IMAGE_TRANSFORM_ORIGIN ?? 'https://quiple.dev')
  source.searchParams.set('token', createImageSourceToken(path, secret))

  const response = await fetch(source, {
    redirect: 'manual',
    cf: {
      image: {
        ...transform,
        fit: 'scale-down',
        format: format === 'image/png' ? 'png' : 'avif',
        metadata: 'none',
        quality: 75,
      },
    },
  } as RequestInit).catch(() => error(502, 'Image transformation failed'))

  const processed = response.headers.get('Cf-Resized')
  const contentType = response.headers.get('Content-Type')
  // A Worker can fetch the source without resizing it when URL transforms are unavailable.
  if (!response.ok || !processed || processed.includes('err=') || !contentType?.startsWith('image/')) {
    await response.body?.cancel()
    error(502, 'Image transformation failed')
  }

  return new Response(response.body, {
    headers: {'Cache-Control': responseCacheControl, 'Content-Type': contentType},
  })
}

export const GET: RequestHandler = async ({params, request, url}) => {
  const path = decodeImagePath(params.path)
  if (!path) error(400, 'Invalid image path')

  const variant = getImageVariant(url.searchParams)
  if (!variant) error(400, 'Unsupported image variant')

  const allowed = variant.kind === 'original' ? originalImages : variant.kind === 'og' ? ogImages : publishedImages
  const isPublic = allowed.has(path)
  if (!isPublic && (variant.kind !== 'og' || !hasImageCredential(request, env.INTERNAL_IMAGE_SECRET))) {
    error(404, 'Image not found')
  }

  const cache = isPublic ? (globalThis.caches as (CacheStorage & {default?: Cache}) | undefined)?.default : undefined
  const query =
    variant.kind === 'original'
      ? {original: true}
      : variant.kind === 'og'
        ? {h: variant.height, f: 'png' as const}
        : variant.kind === 'thumbnail'
          ? {h: variant.height}
          : {w: variant.width}
  const cacheUrl = new URL(getImageUrl(path, query), url.origin)
  if (variant.kind !== 'original') {
    const cached = await cache?.match(cacheUrl).catch(() => undefined)
    if (cached) return cached
  }

  const object = await env.R2?.get(`img/${path}`)
  if (!object && dev && isPublic) {
    return fetch(new URL(cacheUrl.pathname + cacheUrl.search, 'https://quiple.dev'), {redirect: 'manual'})
  }
  if (!object) error(404, 'Image not found')

  if (variant.kind === 'original') {
    return new Response(object.body as unknown as ReadableStream, {
      headers: {
        'Content-Type': getImageContentType(path)!,
        'Cache-Control': cacheControl,
        ETag: object.httpEtag,
      },
    })
  }

  const transform =
    variant.kind === 'og'
      ? {height: variant.height}
      : variant.kind === 'thumbnail'
        ? {height: variant.height, width: variant.width}
        : {width: variant.width}

  const responseCacheControl = isPublic ? cacheControl : 'private, no-store'
  let response: Response
  if (object.size > IMAGES_BINDING_MAX_BYTES) {
    await object.body.cancel()
    response = await transformLargeImage(path, transform, variant.format, responseCacheControl)
  } else {
    const output = await env.IMAGES.input(object.body)
      .transform({...transform, fit: 'scale-down'})
      .output({
        format: variant.format,
        quality: 75,
      })
    response = output.response({headers: {'Cache-Control': responseCacheControl}}) as unknown as Response
  }
  if (cache) waitUntil(cache.put(cacheUrl, response.clone()).catch(() => {}))
  return response
}

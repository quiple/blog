import {error} from '@sveltejs/kit'
import {env} from 'cloudflare:workers'
import {hasImageCredential} from '#lib/server/image-credentials.js'
import {getImageContentType} from '#lib/server/image-source.js'
import type {RequestHandler} from './$types'

export const GET: RequestHandler = async ({params, request}) => {
  if (!hasImageCredential(request, env.INTERNAL_IMAGE_SECRET)) error(404, 'Image not found')

  const path = params.path
  const contentType = getImageContentType(path)
  if (!contentType) error(404, 'Image not found')

  const object = await env.R2?.get(`img/${path}`)
  if (!object) error(404, 'Image not found')

  return new Response(object.body as unknown as ReadableStream, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, no-store',
    },
  })
}

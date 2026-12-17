import type {ComponentProps} from 'svelte'
import {building, dev} from '$app/env'
import {INTERNAL_IMAGE_SECRET} from '$app/env/private'
import {read} from '$app/server'
import astrFontPath from '#lib/assets/fonts/AstrDisplay-SemiBold.otf?url'
import plexSansJPFontPath from '#lib/assets/fonts/IBMPlexSansJP-Bold.otf?url'
import {getCompiledContent} from '#lib/compiled-content.js'
import OgImage from '#lib/components/og/post.svelte'
import {getAllBlogContentMetadata, parseMatter, rawBlogContent} from '#lib/content.js'
import {OG_IMAGE_HEIGHT} from '#lib/image-presets.js'
import {songArtists} from '#lib/lyrics/artists.server.js'
import {songMetadata} from '#lib/lyrics/catalog.server.js'
import {getImageUrl} from '#lib/utils.js'
import type {EntryGenerator, RequestHandler} from './$types'

export const entries: EntryGenerator = () => {
  const posts = getAllBlogContentMetadata().map(({category, slug}) => ({category, slug}))
  return [...posts, ...Array.from(songMetadata.keys(), (slug) => ({category: 'lyric', slug}))]
}

export const prerender = import.meta.env.VITE_PRERENDER_OG_IMAGES === 'true'

let resolvedFontOptionsPromise: ReturnType<typeof import('@ethercorps/sveltekit-og/fonts').resolveFonts> | undefined

function getResolvedFontOptions() {
  resolvedFontOptionsPromise ??= (async () => {
    const {CustomFont, resolveFonts} = await import('@ethercorps/sveltekit-og/fonts')

    const astr = new CustomFont('Geista', () => read(astrFontPath).arrayBuffer(), {
      weight: 600,
    })

    const plexSansJP = new CustomFont('IBM Plex Sans JP', () => read(plexSansJPFontPath).arrayBuffer(), {
      weight: 600,
    })

    return resolveFonts([astr, plexSansJP])
  })()
  return resolvedFontOptionsPromise
}

async function loadOgImage(path: string, fetchImage: typeof fetch) {
  const url = getImageUrl(path, {h: OG_IMAGE_HEIGHT, f: 'png', absolute: building})
  let response = await fetchImage(url, {redirect: 'manual'})
  if (!response.ok && building && INTERNAL_IMAGE_SECRET) {
    await response.body?.cancel()
    response = await fetchImage(url, {
      headers: {'x-internal-secret': INTERNAL_IMAGE_SECRET},
      redirect: 'manual',
    })
  }
  const contentType = response.headers.get('Content-Type')
  if (!response.ok || !contentType?.startsWith('image/')) {
    await response.body?.cancel()
    if (dev) return
    throw new Error(`Could not load OG image: ${path} (${response.status})`)
  }
  return response.arrayBuffer()
}

export const GET: RequestHandler = async ({params, fetch}) => {
  let props: ComponentProps<typeof OgImage>
  let backgroundImage: ArrayBuffer | undefined
  if (params.category === 'lyric') {
    const song = songMetadata.get(params.slug)
    if (!song) return new Response(null, {status: 404})
    const artists = songArtists(song.artist).map((artist) => artist.translation || artist.name)
    props = {
      title: song.titleTranslation ? `${song.title} (${song.titleTranslation})` : song.title,
      category: 'lyric',
      subtitle: artists.length ? artists.join(', ') : undefined,
      imageForeground: '09090b',
    }
  } else {
    const matchPath = `/src/posts/${params.category}/${params.slug}.md`
    const rawContent = rawBlogContent[matchPath]
    const compiledContent = getCompiledContent(matchPath)
    if (!rawContent || !compiledContent) return new Response(null, {status: 404})
    const {data} = parseMatter(rawContent)
    const image = data.originalImage ?? data.image
    if (typeof image === 'string') backgroundImage = await loadOgImage(image, fetch)
    props = {
      title: compiledContent.title,
      category: params.category as string,
      image: !!backgroundImage,
      imageForeground: (data.imageForeground as string) ?? '09090b',
    }
  }

  const {ImageResponse} = await import('@ethercorps/sveltekit-og')
  const resolvedFontOptions = await getResolvedFontOptions()
  const options = {
    width: 1200,
    height: 630,
    fonts: resolvedFontOptions,
    // Pass image bytes to the renderer after the Svelte markup has been parsed.
    backgroundImage,
    headers: {
      'Cache-Control': 'public, immutable, max-age=31536000',
    },
  }
  return new ImageResponse(OgImage, options, props)
}

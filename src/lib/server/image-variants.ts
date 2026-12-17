import {
  ARTICLE_IMAGE_WIDTHS,
  HERO_IMAGE_WIDTHS,
  OG_IMAGE_HEIGHT,
  SITEMAP_IMAGE_WIDTH,
  THUMBNAIL_HEIGHTS,
} from '../image-presets.ts'

const defaultWidth = HERO_IMAGE_WIDTHS[0]
const widths = new Set([...ARTICLE_IMAGE_WIDTHS, ...HERO_IMAGE_WIDTHS, SITEMAP_IMAGE_WIDTH].map(String))
const heights = new Set(THUMBNAIL_HEIGHTS.map(String))

export function getImageVariant(params: URLSearchParams) {
  const width = params.get('w')
  const height = params.get('h')
  const format = params.get('f')

  if (params.size === 1 && params.get('original') === 'true') return {kind: 'original'} as const
  if (params.size === 2 && height === String(OG_IMAGE_HEIGHT) && format === 'png') {
    return {kind: 'og', height: OG_IMAGE_HEIGHT, format: 'image/png'} as const
  }
  if (params.size === 1 && height && heights.has(height)) {
    return {kind: 'thumbnail', width: defaultWidth, height: Number(height), format: 'image/avif'} as const
  }
  if (!params.size || (params.size === 1 && width && widths.has(width))) {
    return {kind: 'responsive', width: width ? Number(width) : defaultWidth, format: 'image/avif'} as const
  }
}

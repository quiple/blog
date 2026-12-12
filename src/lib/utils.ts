// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends {child?: any} ? Omit<T, 'child'> : T
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends {children?: any} ? Omit<T, 'children'> : T
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {ref?: U | null}

let dateFormatter: Intl.DateTimeFormat | undefined
let dateTimeFormatter: Intl.DateTimeFormat | undefined

export function formatPostDate(date: Date, includeTime = false) {
  const formatter = includeTime
    ? (dateTimeFormatter ??= new Intl.DateTimeFormat('ko-KR', {dateStyle: 'long', timeStyle: 'short'}))
    : (dateFormatter ??= new Intl.DateTimeFormat('ko-KR', {dateStyle: 'long'}))
  return formatter.format(date)
}

export function getCategoryName(category: string) {
  switch (category) {
    case 'patch':
      return '패치'
    case 'article':
      return '기사 번역'
    case 'font':
      return '폰트'
    case 'blog':
      return '블로그'
    default:
      return category
  }
}

export function getImageUrl(
  path: string,
  options: {w?: number; h?: number; q?: number; f?: string; fit?: 'cover'; absolute?: boolean; original?: boolean} = {},
) {
  const baseUrl = options.absolute ? 'https://quiple.dev' : ''

  // Base64 encode and make it URL safe
  const b64 = typeof btoa !== 'undefined' ? btoa(path) : Buffer.from(path).toString('base64')
  const encodedPath = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

  // Build query string without URLSearchParams allocation
  const parts: string[] = []
  if (options.original) parts.push('original=true')
  if (options.w) parts.push(`w=${options.w}`)
  if (options.h) parts.push(`h=${options.h}`)
  if (options.q) parts.push(`q=${options.q}`)
  if (options.f) parts.push(`f=${options.f}`)
  if (options.fit) parts.push(`fit=${options.fit}`)

  return `${baseUrl}/api/img/${encodedPath}${parts.length ? `?${parts.join('&')}` : ''}`
}

export function getResponsiveImage(path: string, width: number, widths: readonly number[]) {
  const url = getImageUrl(path)
  return {
    src: `${url}?w=${width}`,
    srcset: widths.map((w) => `${url}?w=${w} ${w}w`).join(', '),
  }
}

// Keep the entire frame for the hero. Only the list crops this preview to a square with object-fit.
export function getPostThumbnail(path: string, isPixelImage = false) {
  if (isPixelImage) return {src: getImageUrl(path, {original: true}), srcset: undefined}

  const url = getImageUrl(path)
  const src = `${url}?h=88`
  return {src, srcset: `${src} 1x, ${url}?h=176 2x`}
}

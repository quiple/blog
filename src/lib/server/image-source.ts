const imageTypes: Record<string, string> = {
  avif: 'image/avif',
  gif: 'image/gif',
  heic: 'image/heic',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export function getImageContentType(path: string) {
  if (!/^[\w./-]+$/.test(path) || path.split('/').some((part) => !part || part === '.' || part === '..')) return
  const extension = /\.([a-z]+)$/i.exec(path)?.[1]?.toLowerCase()
  if (extension && Object.hasOwn(imageTypes, extension)) return imageTypes[extension]
}

export function decodeImagePath(encoded: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length > 1366) return
  try {
    const path = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'))
    if (getImageContentType(path)) return path
  } catch {
    return
  }
}
export const IMAGES_BINDING_MAX_BYTES = 20_000_000

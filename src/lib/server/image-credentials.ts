import {createHash, createHmac, timingSafeEqual} from 'node:crypto'

const sourceSignatureWindow = 15 * 60

export function hasImageCredential(request: Request, secret: string | undefined) {
  const credential = request.headers.get('x-internal-secret')
  if (!secret || !credential) return false
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(credential), digest(secret))
}

function signImageSource(path: string, expires: number, secret: string) {
  return createHmac('sha256', secret).update(`image-source\n${path}\n${expires}`).digest('base64url')
}

export function createImageSourceToken(path: string, secret: string, now = Date.now()) {
  const seconds = Math.floor(now / 1000)
  const expires = (Math.floor(seconds / sourceSignatureWindow) + 2) * sourceSignatureWindow
  return `${expires}.${signImageSource(path, expires, secret)}`
}

export function isImageSourceAuthorized(path: string, query: URLSearchParams, secret?: string, now = Date.now()) {
  if (!secret || query.size !== 1) return false
  const token = /^(\d{1,12})\.([\w-]{43})$/.exec(query.get('token') ?? '')
  if (!token) return false

  const expires = Number(token[1])
  const seconds = Math.floor(now / 1000)
  if (expires <= seconds || expires - seconds > 2 * sourceSignatureWindow) return false

  const signature = signImageSource(path, expires, secret)
  return timingSafeEqual(Buffer.from(token[2]), Buffer.from(signature))
}

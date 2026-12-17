import {createHash, timingSafeEqual} from 'node:crypto'

export function hasImageCredential(request: Request, secret: string | undefined) {
  const credential = request.headers.get('x-internal-secret')
  if (!secret || !credential) return false
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(credential), digest(secret))
}

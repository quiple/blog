import type {Artist} from './artist-yaml.server.js'

export type {Artist} from './artist-yaml.server.js'

const entries = import.meta.glob<Artist>('/src/posts/artist/*.{yaml,yml}', {
  eager: true,
  query: '?lyric-artist',
  import: 'default',
})
export const artists: Record<string, Artist> = Object.fromEntries(
  Object.values(entries).map((artist) => [artist.slug, artist]),
)

export function songArtists(artist?: string | string[]): Artist[] {
  return (typeof artist === 'string' ? [artist] : (artist ?? [])).map((slug) => {
    if (!Object.hasOwn(artists, slug)) throw new Error(`아티스트 슬러그를 확인하세요: ${slug}`)
    return artists[slug]
  })
}

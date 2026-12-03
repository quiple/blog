import {indexBySlug} from './catalog.server.js'
import type {PublishedSong} from './model.js'

const songs = indexBySlug(
  import.meta.glob<PublishedSong>('/src/posts/lyric/*.{yaml,yml}', {
    query: '?lyric-song',
    import: 'default',
  }),
)

export function getSong(slug: string): Promise<PublishedSong> | undefined {
  return songs.get(slug)?.()
}

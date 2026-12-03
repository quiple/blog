import type {PublishedSong} from './model.js'

export type SongMetadata = Pick<
  PublishedSong,
  'title' | 'titleTranslation' | 'year' | 'artist' | 'lang' | 'titleLang' | 'pubDate' | 'example'
>

const metadata = import.meta.glob<SongMetadata>('/src/posts/lyric/*.{yaml,yml}', {
  eager: true,
  query: '?lyric-metadata',
  import: 'default',
})

export function indexBySlug<T>(entries: Record<string, T>): Map<string, T> {
  const index = new Map<string, T>()
  for (const [path, entry] of Object.entries(entries)) {
    const slug = path.slice(path.lastIndexOf('/') + 1).replace(/\.ya?ml$/, '')
    if (index.has(slug)) throw new Error('가사 파일의 슬러그가 중복됩니다.')
    index.set(slug, entry)
  }
  return index
}

export const songMetadata = indexBySlug(metadata)

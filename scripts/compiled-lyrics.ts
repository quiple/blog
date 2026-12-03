import {readFile} from 'node:fs/promises'
import {basename} from 'node:path'
import type {Plugin} from 'vite'
import {parseArtistYaml} from '../src/lib/lyrics/artist-yaml.server.ts'
import type {SongMetadata} from '../src/lib/lyrics/catalog.server.ts'
import type {PublishedSong} from '../src/lib/lyrics/model.ts'
import {smartText} from '../src/lib/lyrics/typography.server.ts'
import {parseSongYaml} from '../src/lib/lyrics/yaml.server.ts'

async function readSong(path: string): Promise<PublishedSong> {
  const slug = basename(path).replace(/\.ya?ml$/, '')
  try {
    return parseSongYaml(await readFile(path, 'utf8'), slug)
  } catch (error) {
    throw new Error(`${slug}: 가사 데이터를 읽지 못했습니다.`, {cause: error})
  }
}

function metadata(song: PublishedSong): SongMetadata {
  return {
    title: smartText(song.title),
    titleTranslation: song.titleTranslation === undefined ? undefined : smartText(song.titleTranslation),
    year: song.year,
    artist: song.artist,
    lang: song.lang,
    titleLang: song.titleLang,
    pubDate: song.pubDate,
    example: song.example,
  }
}

export function compiledLyrics(): Plugin {
  const songs = new Map<string, Promise<PublishedSong>>()
  return {
    name: 'compiled-lyrics',
    enforce: 'pre',
    async load(id) {
      const match = /^(.*\.ya?ml)\?(lyric-song|lyric-metadata|lyric-artist)$/.exec(id)
      if (!match) return

      const [, path, query] = match
      this.addWatchFile(path)
      if (query === 'lyric-artist') {
        const artist = parseArtistYaml(await readFile(path, 'utf8'), basename(path).replace(/\.ya?ml$/, ''))
        return `export default ${JSON.stringify(artist)}`
      }

      let pending = songs.get(path)
      if (!pending) {
        pending = readSong(path)
        songs.set(path, pending)
      }
      const song = await pending
      if (query === 'lyric-metadata') return `export default ${JSON.stringify(metadata(song))}`

      // Keep the payload compact even when the server output isn't minified.
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(song))})`
    },
    watchChange(path) {
      songs.delete(path)
    },
    buildEnd() {
      songs.clear()
    },
  }
}

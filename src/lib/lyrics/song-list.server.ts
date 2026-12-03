import {songArtists} from './artists.server.js'
import {songMetadata} from './catalog.server.js'

const songList = [...songMetadata].map(([slug, song]) => ({
  summary: {
    slug,
    title: song.title,
    year: song.year,
    translation: song.titleTranslation,
    artists: songArtists(song.artist),
    lang: song.titleLang ?? song.lang,
  },
  example: song.example,
  pubDate: song.pubDate,
}))

export const songsByPublication = songList
  .toSorted((a, b) => b.pubDate.localeCompare(a.pubDate))
  .map(({summary, example}) => ({...summary, example}))

export const songsByArtist = new Map<string, (typeof songList)[number]['summary'][]>()
for (const {summary: song} of songList) {
  for (const slug of new Set(song.artists.map((artist) => artist.slug))) {
    const songs = songsByArtist.get(slug) ?? []
    songs.push({...song, artists: song.artists.filter((artist) => artist.slug !== slug)})
    songsByArtist.set(slug, songs)
  }
}

import {error} from '@sveltejs/kit'
import {songArtists} from '#lib/lyrics/artists.server.js'
import {songMetadata} from '#lib/lyrics/catalog.server.js'
import {getSources} from '#lib/lyrics/model.js'
import {getLyricPageSong} from '#lib/lyrics/page-data.js'
import {getSong} from '#lib/lyrics/song.server.js'
import {displaySong} from '#lib/lyrics/typography.server.js'
import {absoluteUrl} from '#lib/seo.js'
import type {PageServerLoad, EntryGenerator} from './$types'

export const prerender = true
export const entries: EntryGenerator = () => Array.from(songMetadata.keys(), (musicTitle) => ({musicTitle}))
export const load: PageServerLoad = async ({params}) => {
  const song = await getSong(params.musicTitle)
  if (!song) error(404, '가사를 찾을 수 없습니다.')
  return {
    song: getLyricPageSong(displaySong(song)),
    artists: songArtists(song.artist),
    sources: getSources(song),
    canonicalURL: absoluteUrl(`/lyric/${params.musicTitle}`),
    ogImageURL: absoluteUrl(`/api/og/lyric/${params.musicTitle}.png`),
  }
}

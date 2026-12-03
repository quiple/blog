import {error} from '@sveltejs/kit'
import {songArtists} from '#lib/lyrics/artists.server.js'
import {songMetadata} from '#lib/lyrics/catalog.server.js'
import {getSong} from '#lib/lyrics/song.server.js'
import {songTTML} from '#lib/lyrics/ttml.server.js'
import type {RequestHandler, EntryGenerator} from './$types'

export const prerender = true
export const entries: EntryGenerator = () => Array.from(songMetadata.keys(), (musicTitle) => ({musicTitle}))
export const GET: RequestHandler = async ({params}) => {
  const song = await getSong(params.musicTitle)
  if (!song) error(404, '가사를 찾을 수 없습니다.')
  return new Response(
    songTTML(
      song,
      songArtists(song.artist).map((artist) => artist.name),
    ),
    {
      headers: {
        'Content-Type': 'application/ttml+xml; charset=utf-8',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(params.musicTitle)}.ttml`,
      },
    },
  )
}

import {error} from '@sveltejs/kit'
import {artists} from '#lib/lyrics/artists.server.js'
import {songsByArtist} from '#lib/lyrics/song-list.server.js'
import type {EntryGenerator, PageServerLoad} from './$types'

export const prerender = true
export const entries: EntryGenerator = () => Object.keys(artists).map((slug) => ({slug}))
export const load: PageServerLoad = ({params}) => {
  if (!Object.hasOwn(artists, params.slug)) error(404, '아티스트를 찾을 수 없습니다.')
  return {
    artist: artists[params.slug],
    songs: songsByArtist.get(params.slug) ?? [],
  }
}

import {songsByPublication} from '#lib/lyrics/song-list.server.js'

export const prerender = true
export const load = () => ({songs: songsByPublication})

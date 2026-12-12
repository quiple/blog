import {paginatePosts, searchPosts} from '#lib/server/cache.js'
import type {PageServerLoad} from './$types'

export const load: PageServerLoad = ({url}) => {
  const searchQuery = url.searchParams.get('q')?.trim() ?? ''
  if (!searchQuery) return {searchQuery, posts: [], totalCount: 0, totalPages: 0, currentPage: 1}

  const matches = searchPosts(searchQuery)
  return {searchQuery, totalCount: matches.length, ...paginatePosts(matches, url)}
}

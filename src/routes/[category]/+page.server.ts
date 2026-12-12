import {error} from '@sveltejs/kit'
import {isPostCategory, type PostCategory} from '#lib/constants.js'
import {getListedPosts, paginatePosts} from '#lib/server/cache.js'
import {absoluteUrl} from '#lib/seo.js'
import {getCategoryName} from '#lib/utils.js'
import type {PageServerLoad} from './$types'

function categoryCanonicalUrl(category: PostCategory, page = 1) {
  const canonicalURL = absoluteUrl(`/${category}`)
  return page > 1 ? `${canonicalURL}?p=${page}` : canonicalURL
}

export const load: PageServerLoad = ({params, url}) => {
  if (!isPostCategory(params.category)) error(404, 'Not found')

  const page = paginatePosts(
    getListedPosts().filter((post) => post.category === params.category),
    url,
  )
  const {currentPage, totalPages} = page
  const categoryName = getCategoryName(params.category)
  const title = `${categoryName}${currentPage > 1 ? ` – ${currentPage}페이지` : ''} — quiple`

  return {
    categoryName,
    title,
    description: `${categoryName} 카테고리의 게시글 목록입니다.`,
    ...page,
    canonicalURL: categoryCanonicalUrl(params.category, currentPage),
    previousPageURL: currentPage > 1 ? categoryCanonicalUrl(params.category, currentPage - 1) : undefined,
    nextPageURL: currentPage < totalPages ? categoryCanonicalUrl(params.category, currentPage + 1) : undefined,
  }
}

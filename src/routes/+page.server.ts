import {getListedPosts, paginatePosts} from '#lib/server/cache.js'
import {homeCanonicalUrl, SITE_DESCRIPTION, SITE_NAME} from '#lib/seo.js'
import type {PageServerLoad} from './$types'

export const load: PageServerLoad = ({url}) => {
  const page = paginatePosts(getListedPosts(), url)
  const {currentPage, totalPages} = page
  return {
    ...page,
    title: currentPage > 1 ? `${SITE_NAME} – ${currentPage}페이지` : SITE_NAME,
    description: SITE_DESCRIPTION,
    canonicalURL: homeCanonicalUrl(currentPage),
    previousPageURL: currentPage > 1 ? homeCanonicalUrl(currentPage - 1) : undefined,
    nextPageURL: currentPage < totalPages ? homeCanonicalUrl(currentPage + 1) : undefined,
  }
}

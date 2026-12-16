import {dev} from '$app/env'

export const BASE_URL = dev ? 'http://localhost:5173' : 'https://quiple.dev'

export const POSTS_PER_PAGE = 15
export const POST_CATEGORIES = ['blog', 'article', 'font', 'patch'] as const
export type PostCategory = (typeof POST_CATEGORIES)[number]

export function isPostCategory(category: string): category is PostCategory {
  return POST_CATEGORIES.includes(category as PostCategory)
}

export const GA_PATCH_POST = {
  previousPath: '/blog/ga-slapstick-wonderland',
  path: '/patch/ga-slapstick-wonderland',
} as const

export const GISCUS_REPO = 'quiple/quiple.dev-comments'
export const GISCUS_CATEGORY = 'Announcements'

export function getGiscusTerm(pathname: string) {
  return (pathname === GA_PATCH_POST.path ? GA_PATCH_POST.previousPath : pathname).slice(1)
}

import {getCompiledContent} from '#lib/compiled-content.js'
import {POSTS_PER_PAGE} from '#lib/constants.js'
import {getAllBlogContentMetadata, parseMatter, rawBlogContent} from '#lib/content.js'

// Only send the fields used by the list. Keep article bodies and the search index on the server.
function buildPostList() {
  return getAllBlogContentMetadata().map(
    ({category, relativeURL, description, image, imageType, pubDate, origDate, media}) => {
      const path = `/src/posts${relativeURL}.md`
      const compiled = getCompiledContent(path)
      if (!compiled) throw new Error(`Missing content for ${path}`)

      return {
        category,
        relativeURL,
        title: compiled.title,
        description: description ?? compiled.description,
        image,
        imageType,
        pubDate,
        origDate,
        media,
      }
    },
  )
}

export type ListedPost = ReturnType<typeof buildPostList>[number]
let posts: ListedPost[] | undefined
let searchIndex: string[] | undefined

export function getListedPosts() {
  return (posts ??= buildPostList())
}

export function searchPosts(query: string) {
  const all = getListedPosts()
  const keywords = query.toLowerCase().split(/\s+/)
  const index = (searchIndex ??= all.map(({relativeURL, title, description}) => {
    const {content} = parseMatter(rawBlogContent[`/src/posts${relativeURL}.md`])
    return `${title} ${description} ${content}`.toLowerCase()
  }))
  return all.filter((_, i) => keywords.every((keyword) => index[i].includes(keyword)))
}

export function paginatePosts(posts: ListedPost[], url: URL) {
  const totalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE))
  const currentPage = Math.max(1, Math.min(Number(url.searchParams.get('p')) || 1, totalPages))
  const start = (currentPage - 1) * POSTS_PER_PAGE
  return {posts: posts.slice(start, start + POSTS_PER_PAGE), currentPage, totalPages}
}

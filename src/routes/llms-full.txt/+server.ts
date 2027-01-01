import {BASE_URL} from '#lib/constants.js'
import {compiledBlogContent} from '#lib/compiled-content.js'
import {getAllBlogContentMetadata} from '#lib/content.js'
import type {RequestHandler} from './$types'

export const prerender = true

export const GET: RequestHandler = async () => {
  const allPosts = getAllBlogContentMetadata()

  const postsMarkdown = allPosts
    .map((p) => {
      const {content} = compiledBlogContent[`/src/posts${p.relativeURL}.md`]
      return `## [${p.title}](${BASE_URL}${p.relativeURL}.md)
${p.media ? `Media: ${p.media}` : ''}
Date: ${String(p.origDate)}\n
${content.trim()}
`
    })
    .join('\n---\n\n')

  const markdown = `# quiple - Full Archive

${postsMarkdown}
`

  return new Response(markdown, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
    },
  })
}

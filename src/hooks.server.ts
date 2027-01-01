import type {Handle} from '@sveltejs/kit/hooks'

import {GA_PATCH_POST} from '#lib/constants.js'
import {compiledBlogContent} from '#lib/compiled-content.js'
import {getAllBlogContentMetadata} from '#lib/content.js'

function createMarkdownResponse(content: string) {
  const tokens = Math.ceil(new TextEncoder().encode(content).length / 4)
  return new Response(content, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      vary: 'accept',
      'x-markdown-tokens': tokens.toString(),
      'content-signal': 'ai-train=yes, search=yes, ai-input=yes',
    },
  })
}

const handleRequest: Handle = async ({event, resolve}) => {
  const accept = event.request.headers.get('accept')
  const {pathname, origin} = event.url

  // 1. Redirect /llms_full.txt to /llms-full.txt
  if (pathname === '/llms_full.txt') {
    return new Response(null, {
      status: 301,
      headers: {
        location: '/llms-full.txt',
      },
    })
  }

  const isMarkdownAccept = accept?.includes('text/markdown')
  const isMarkdownExtension = pathname.endsWith('.md')

  const cleanPathname = isMarkdownExtension ? pathname.slice(0, -3) : pathname
  if (cleanPathname === GA_PATCH_POST.previousPath) {
    const extension = isMarkdownExtension ? '.md' : ''
    return new Response(null, {
      status: 308,
      headers: {location: `${GA_PATCH_POST.path}${extension}${event.url.search}`},
    })
  }

  if (isMarkdownAccept || isMarkdownExtension) {
    // 1. Root page (Index)
    if (pathname === '/' || pathname === '/index.html.md' || pathname === '/index.md') {
      const allPosts = getAllBlogContentMetadata()
      const markdown = `# quiple\n\n${allPosts.map((p) => `- [${p.title}](${origin}${p.relativeURL}.md)`).join('\n')}`
      return createMarkdownResponse(markdown)
    }

    // 2. Post Detail Pages
    const post = compiledBlogContent[`/src/posts${cleanPathname}.md`]
    if (post) return createMarkdownResponse(post.frontmatter + post.content)
  }

  return resolve(event)
}

export const handle: Handle = async (input) => {
  const original = await handleRequest(input)
  const response = new Response(original.body, original)
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (input.event.url.protocol === 'https:') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000')
  }
  return response
}

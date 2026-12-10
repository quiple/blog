import {error} from '@sveltejs/kit'
import {getCompiledContent} from '#lib/compiled-content.js'
import {getPostMetadataFromMatter, parseMatter, rawBlogContent} from '#lib/content.js'
import type {PageServerLoad} from './$types'

export const load: PageServerLoad = async ({params}) => {
  const matchPath = `/src/posts/${params.category}/${params.slug}.md`
  const rawContent = rawBlogContent[matchPath]
  const compiledContent = getCompiledContent(matchPath)
  if (!rawContent || !compiledContent) error(404)

  const {data} = parseMatter(rawContent)
  const postMetadata = getPostMetadataFromMatter(params.category, params.slug, data)
  return {
    media: undefined,
    source: undefined,
    author: undefined,
    authorURL: undefined,
    downloadURL: undefined,
    ...postMetadata,
    title: compiledContent.title,
    description: postMetadata.description ?? compiledContent.description,
    contentHtml: compiledContent.contentHtml,
  }
}

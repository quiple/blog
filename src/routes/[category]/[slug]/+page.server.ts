import {error} from '@sveltejs/kit'
import {compiledBlogContent} from '#lib/compiled-content.js'
import {getPostMetadataFromMatter} from '#lib/content.js'
import {getPreviewFont} from '#lib/font-preview.js'
import type {PageServerLoad} from './$types'

export const load: PageServerLoad = ({params}) => {
  const compiledContent = compiledBlogContent[`/src/posts/${params.category}/${params.slug}.md`]
  if (!compiledContent) error(404)

  const postMetadata = getPostMetadataFromMatter(params.category, params.slug, compiledContent.data)
  return {
    media: undefined,
    source: undefined,
    author: undefined,
    authorURL: undefined,
    downloadURL: undefined,
    ...postMetadata,
    previewFont: params.category === 'font' ? getPreviewFont(params.slug) : undefined,
    title: compiledContent.title,
    description: postMetadata.description ?? compiledContent.description,
    contentHtml: compiledContent.contentHtml,
  }
}

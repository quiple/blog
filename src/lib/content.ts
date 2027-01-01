import * as v from 'valibot'
import {compiledBlogContent} from './compiled-content'
import {BASE_URL} from './constants'

// --- Shared schema fields ---

const trimmedString = v.pipe(v.string(), v.trim())
const optionalTrimmedString = v.optional(trimmedString)
// Preserve date-only values as UTC dates and leave local date-times in KST.
const originalDate = v.union([v.pipe(v.string(), v.isoDate(), v.toDate()), trimmedString])

const baseMetadataFields = {
  category: trimmedString,
  slug: trimmedString,
  title: trimmedString,
  description: optionalTrimmedString,
  image: optionalTrimmedString,
  imageType: v.optional(v.literal('pixel')),
  originalImage: optionalTrimmedString,
  imageVerticalAlign: v.optional(v.pipe(v.number())),
  thumbnail: optionalTrimmedString,
  imageForeground: optionalTrimmedString,
  outline: optionalTrimmedString,
  pubDate: v.pipe(v.string(), v.isoDateTime(), v.trim()),
  tags: v.optional(
    v.pipe(
      v.string(),
      v.regex(
        /^(?:[A-Za-z0-9._~-]|%[0-9A-Fa-f]{2})+(?:,(?:[A-Za-z0-9._~-]|%[0-9A-Fa-f]{2})+)*$/,
        'Must be comma-separated URL-safe segments.',
      ),
      v.transform((value) => value.split(',')),
    ),
  ),
}

export const blogPostMetadataSchema = v.object({
  ...baseMetadataFields,
  origDate: v.optional(originalDate),
})

export const blogArticleMetadataSchema = v.object({
  ...baseMetadataFields,
  media: optionalTrimmedString,
  source: v.optional(v.pipe(v.string(), v.url(), v.trim())),
  author: optionalTrimmedString,
  authorURL: v.optional(v.pipe(v.string(), v.url(), v.trim())),
  origDate: originalDate,
})

export const blogFontMetadataSchema = v.object({
  ...baseMetadataFields,
  downloadURL: v.pipe(v.string(), v.url(), v.trim()),
  origDate: v.optional(originalDate),
})

// --- Generic metadata helpers ---

function parseMetadata<T extends v.ObjectEntries>(
  schema: v.ObjectSchema<T, undefined>,
  category: string,
  slug: string,
  data: {[key: string]: unknown},
) {
  const parsed = v.parse(schema, {category, slug, ...data})
  const canonicalURL = new URL(`/${parsed.category as string}/${parsed.slug as string}`, BASE_URL).toString()
  const relativeURL = `/${parsed.category as string}/${parsed.slug as string}`

  return {...parsed, canonicalURL, relativeURL}
}

export function getPostMetadataFromMatter(category: string, slug: string, data: {[key: string]: unknown}) {
  if (category === 'article') return parseMetadata(blogArticleMetadataSchema, category, slug, data)
  if (category === 'font') return parseMetadata(blogFontMetadataSchema, category, slug, data)
  return parseMetadata(blogPostMetadataSchema, category, slug, data)
}

export type ContentMetadata = ReturnType<typeof getPostMetadataFromMatter> & {media?: string}

let allContentMetadata: ContentMetadata[] | undefined

export function getAllBlogContentMetadata() {
  allContentMetadata ??= Object.entries(compiledBlogContent)
    .map(([filePath, {data}]) => {
      const [, , , category, filename] = filePath.split('/')
      const slug = filename.slice(0, -3)
      return {media: undefined, ...getPostMetadataFromMatter(category, slug, data)}
    })
    .sort((a, b) => Date.parse(`${b.pubDate}+09:00`) - Date.parse(`${a.pubDate}+09:00`))
  return allContentMetadata
}

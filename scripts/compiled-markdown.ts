import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import type {Root as HastRoot} from 'hast'
import type {Root} from 'mdast'
import rehypeExternalLinks from 'rehype-external-links'
import rehypeStringify from 'rehype-stringify'
import {remark} from 'remark'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkCjkFriendlyGfmStrikethrough from 'remark-cjk-friendly-gfm-strikethrough'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkGithubAlerts from 'remark-github-alerts'
import remarkMdx from 'remark-mdx'
import remarkRehype from 'remark-rehype'
import smartypants from 'remark-smartypants'
import {SKIP, visit} from 'unist-util-visit'
import type {Plugin} from 'vite'
import {parse} from 'yaml'
import type {CompiledPostContent} from '../src/lib/compiled-content.ts'
import {parseRenderedLanguageTemplate} from '../src/lib/language-template.ts'
import {ARTICLE_IMAGE_WIDTHS} from '../src/lib/image-presets.ts'
import {generateDescription, processTitle} from '../src/lib/markdown.ts'
import {mdxHandlers, preprocessMdx} from '../src/lib/mdx.ts'
import remarkRuby from '../src/lib/remark-ruby.ts'
import {getPostThumbnail, getResponsiveImage} from '../src/lib/utils.ts'
import {cn} from 'cn'

const COMPILED_MARKDOWN_QUERY = '?compiled-post'
const imageSizesPath = fileURLToPath(new URL('../src/lib/image-sizes.json', import.meta.url))
const imageSizeMap = JSON.parse(await readFile(imageSizesPath, 'utf8')) as Record<
  string,
  {width: number; height: number}
>
const widthClassRegex = /(^|\s)w-/
const maxHeightClassRegex = /\bmax-h-(\d+(?:\.\d+)?)\b/
const DEFAULT_SIZES = '(min-width: 1536px) 672px, (min-width: calc(576px + 32px)) 576px, calc(100vw - 32px)'

function escapeHtmlAttr(value: unknown) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function htmlAttrs(attrs: Record<string, unknown>) {
  return Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([name, value]) => (value === true ? name : `${name}="${escapeHtmlAttr(value)}"`))
    .join(' ')
}

function htmlAttrString(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function imageFrameStyle(width: unknown, height: unknown, style?: unknown) {
  const widthValue = htmlAttrString(width)
  const heightValue = htmlAttrString(height)

  return [
    widthValue && heightValue ? `aspect-ratio: ${widthValue} / ${heightValue}` : '',
    typeof style === 'string' ? style.replace(/;$/, '') : '',
  ]
    .filter(Boolean)
    .join('; ')
}

function imagePreviewAttributes(path: string, loading: string) {
  return {
    'data-src': getPostThumbnail(path).src,
    alt: '',
    class: 'mdx-image-preview opacity-0 transition-opacity',
    'aria-hidden': 'true',
    loading,
    decoding: 'async',
  }
}

function imageFrameHtml({
  path,
  src,
  srcset,
  sizes,
  alt = '',
  width,
  height,
  className,
  style,
  imgClassName,
  loading = 'lazy',
  decoding = 'async',
}: {
  path: string
  src: string
  srcset?: string
  sizes?: string
  alt?: unknown
  width?: unknown
  height?: unknown
  className?: string
  style?: unknown
  imgClassName?: string
  loading?: string
  decoding?: unknown
}) {
  const frameStyle = imageFrameStyle(width, height, style)

  return `<span ${htmlAttrs({
    class: cn('mdx-image-frame', className),
    style: frameStyle || undefined,
  })}><img ${htmlAttrs(imagePreviewAttributes(path, loading))}><img ${htmlAttrs({
    src,
    srcset,
    sizes: sizes && loading === 'lazy' ? `auto, ${sizes}` : sizes,
    alt,
    width,
    height,
    class: cn('opacity-0 transition-opacity', imgClassName),
    loading,
    decoding,
  })}></span>`
}

function rehypeRubyLanguageTemplates() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node, _index, parent) => {
      if (node.tagName !== 'rt' || parent?.type !== 'element' || parent.tagName !== 'ruby') return

      const text = node.children[0]
      if (node.children.length !== 1 || text?.type !== 'text') return

      // remark-ruby flattens the preprocessed language span into annotation text.
      // Move its language to <rt>, keeping the contents as text for safe serialization.
      const template = parseRenderedLanguageTemplate(text.value)
      if (!template) return

      node.properties = {...node.properties, lang: template.lang}
      text.value = template.text
    })
  }
}

function rehypeImageSizes(isProduction: boolean) {
  return (tree: HastRoot, file: {data: Record<string, unknown>}) => {
    const imagePaths = file.data.imagePaths as string[]
    visit(tree, 'element', (node) => {
      if (node.tagName === 'img') {
        const src = node.properties.src
        if (typeof src !== 'string' || !src) return

        let srcClean = src
        const baseUrl = isProduction ? 'https://quiple.dev' : ''
        const imgIndex = src.lastIndexOf('/img/')

        if (imgIndex !== -1) {
          srcClean = src.slice(imgIndex + 5)
        } else if (baseUrl && src.startsWith(baseUrl)) {
          srcClean = src.slice(baseUrl.length)
        }
        if (srcClean.charCodeAt(0) === 47) srcClean = srcClean.slice(1)
        imagePaths.push(srcClean)

        const imageProperties = node.properties
        const loading = htmlAttrString(imageProperties.loading) || 'lazy'
        const sizeInfo = imageSizeMap[srcClean]
        const width = node.properties.width || sizeInfo?.width
        const height = node.properties.height || sizeInfo?.height
        const frameStyle = imageFrameStyle(width, height, node.properties.style)

        node.tagName = 'span'
        node.properties = {
          className: cn('mdx-image-frame', node.properties.className).split(' '),
          style: frameStyle || undefined,
        }
        node.children = [
          {
            type: 'element',
            tagName: 'img',
            properties: imagePreviewAttributes(srcClean, loading),
            children: [],
          },
          {
            type: 'element',
            tagName: 'img',
            properties: {
              ...getResponsiveImage(srcClean, 1344, ARTICLE_IMAGE_WIDTHS),
              sizes: loading === 'lazy' ? `auto, ${DEFAULT_SIZES}` : DEFAULT_SIZES,
              alt: imageProperties.alt,
              width,
              height,
              className: ['opacity-0', 'transition-opacity'],
              loading,
              decoding: imageProperties.decoding || 'async',
            },
            children: [],
          },
        ]
        return SKIP
      } else if (
        node.tagName === 'iframe' &&
        ((typeof node.properties.src === 'string' && node.properties.src.includes('youtube.com')) ||
          (Array.isArray(node.properties.className) && node.properties.className.includes('aspect-video')))
      ) {
        const existingStyle = typeof node.properties.style === 'string' ? node.properties.style : ''
        if (!existingStyle.includes('aspect-ratio')) {
          node.properties.style =
            `${existingStyle}${existingStyle ? ';' : ''} aspect-ratio: 16 / 9; width: 100%; height: auto;`.trim()
        }
      }
    })
  }
}

function figure() {
  return (tree: Root, file: {data: Record<string, unknown>}) => {
    const imagePaths = file.data.imagePaths as string[]
    visit(tree, (node) => {
      if (node.type !== 'containerDirective' && node.type !== 'leafDirective') return
      if (node.name !== 'figure' && node.name !== 'youtube' && node.name !== 'spotify' && node.name !== 'tweet') return

      const data = node.data || (node.data = {})
      const attributes = node.attributes || {}
      const id = attributes.id
      const className = attributes.class ?? ''
      let content = ''

      if (node.name === 'figure') {
        const srcClean = attributes.src?.replace('\\_', '_') || ''
        if (srcClean) imagePaths.push(srcClean)
        const sizeInfo = imageSizeMap[srcClean]
        const widthValue = attributes.width || sizeInfo?.width
        const heightValue = attributes.height || sizeInfo?.height
        const hasWidthClass = widthClassRegex.test(className)
        const maxHeight = className.match(maxHeightClassRegex)?.[1]
        const hasHeightClass = Boolean(maxHeight)
        const constrainedWidth =
          maxHeight && widthValue && heightValue
            ? `calc(var(--spacing, 0.25rem) * ${(Number(maxHeight) * Number(widthValue)) / Number(heightValue)})`
            : undefined
        const mdxImageClass = hasWidthClass
          ? 'not-prose block h-full w-full max-w-full object-cover'
          : `not-prose mx-auto block max-w-full ${hasHeightClass ? 'w-fit' : 'w-full'}`

        content = imageFrameHtml({
          path: srcClean,
          ...getResponsiveImage(srcClean, 1344, ARTICLE_IMAGE_WIDTHS),
          sizes: attributes.sizes || DEFAULT_SIZES,
          alt: attributes.alt ?? '',
          width: widthValue || undefined,
          height: heightValue || undefined,
          className: cn('mx-auto self-center shadow-xs', mdxImageClass, className),
          style:
            !hasWidthClass && widthValue && heightValue
              ? `width: ${constrainedWidth || `${widthValue}px`}; max-width: 100%`
              : undefined,
          imgClassName: hasWidthClass || hasHeightClass ? 'h-full w-full' : 'h-auto max-h-full',
        })
      } else if (node.name === 'youtube') {
        content = `<iframe class="${cn('mdx-embed-frame aspect-video w-full shadow-xs mx-auto self-center', className)}" src="https://www.youtube.com/embed/${id}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy" decoding="async"></iframe>`
      } else if (node.name === 'spotify') {
        content = `<iframe class="${cn('mdx-embed-frame w-full shadow-xs mx-auto self-center', className)}" data-testid="embed-iframe" src="https://open.spotify.com/embed/${id?.replace(':', '/')}?locale=ko" width="100%" height="352" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" decoding="async"></iframe>`
      } else {
        content = `<blockquote class="twitter-tweet" data-lang="ko"><a href="https://twitter.com/username/status/${id}?ref_src=twsrc%5Etfw"></a></blockquote>`
      }

      data.hName = 'figure'
      node.children =
        node.type === 'leafDirective'
          ? [{type: 'html', value: content}]
          : [{type: 'html', value: `${content}<figcaption>`}, ...node.children, {type: 'html', value: '</figcaption>'}]
    })
  }
}

function createMarkdownProcessor(isProduction: boolean) {
  return remark()
    // MDX expressions are not rendered; let line-leading ruby be parsed as inline content.
    .data('micromarkExtensions', [{disable: {null: ['mdxFlowExpression']}}])
    .use(remarkDirective)
    .use(remarkMdx)
    .use(remarkRuby)
    .use(figure)
    .use(remarkGfm)
    .use(remarkCjkFriendly)
    .use(remarkCjkFriendlyGfmStrikethrough)
    .use(remarkGithubAlerts, {
      titles: {
        note: '참고',
        tip: '팁',
        important: '중요',
        warning: '경고',
        caution: '주의',
      },
    })
    // @ts-expect-error Custom MDX handlers produce valid HAST but use narrower local types.
    .use(remarkRehype, {allowDangerousHtml: true, handlers: mdxHandlers()})
    .use(rehypeRubyLanguageTemplates)
    .use(() => rehypeImageSizes(isProduction))
    .use(smartypants)
    .use(rehypeExternalLinks, {target: '_blank', rel: ['nofollow', 'noreferrer', 'noopener']})
    .use(rehypeStringify, {allowDangerousHtml: true})
}

export function parsePostSource(rawContent: string) {
  // Keep the original delimiters and line endings for the downloadable Markdown.
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(rawContent)
  if (!match) throw new Error('Missing YAML front matter')
  const [frontmatter, yaml] = match
  const data: Record<string, unknown> = parse(yaml)
  if (typeof data?.title !== 'string') throw new Error('Missing title in YAML front matter')
  return {frontmatter, data, content: rawContent.slice(frontmatter.length), title: data.title}
}

async function compilePost(
  rawContent: string,
  processor: ReturnType<typeof createMarkdownProcessor>,
): Promise<CompiledPostContent> {
  const source = parsePostSource(rawContent)
  const {content} = source
  const imagePaths: string[] = []
  const contentHtml = (await processor.process({value: preprocessMdx(content), data: {imagePaths}})).toString()

  return {
    ...source,
    contentHtml,
    description: await generateDescription(content),
    title: await processTitle(source.title),
    imagePaths,
  }
}

export function compiledMarkdown(): Plugin {
  let processor: ReturnType<typeof createMarkdownProcessor>

  return {
    name: 'compiled-markdown',
    enforce: 'pre',
    configResolved(config) {
      processor = createMarkdownProcessor(config.isProduction)
    },
    async load(id) {
      if (!id.endsWith(COMPILED_MARKDOWN_QUERY)) return

      const filename = id.slice(0, -COMPILED_MARKDOWN_QUERY.length)
      this.addWatchFile(filename)
      const compiled = await compilePost(await readFile(filename, 'utf8'), processor)
      return `export default ${JSON.stringify(compiled)}`
    },
  }
}

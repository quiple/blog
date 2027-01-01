export interface CompiledPostContent {
  frontmatter: string
  data: Record<string, unknown>
  content: string
  contentHtml: string
  description: string
  title: string
  imagePaths: string[]
}

export const compiledBlogContent = import.meta.glob<CompiledPostContent>('/src/posts/{blog,article,font,patch}/*.md', {
  query: '?compiled-post',
  import: 'default',
  eager: true,
})

export function getCompiledImagePaths() {
  return Object.values(compiledBlogContent).flatMap(({imagePaths}) => imagePaths)
}

interface CompiledPostContent {
  contentHtml: string
  description: string
  title: string
}

const compiledBlogContent = import.meta.glob<CompiledPostContent>('/src/posts/{blog,article,font,patch}/*.md', {
  query: '?compiled-post',
  import: 'default',
  eager: true,
})

export function getCompiledContent(path: string) {
  return compiledBlogContent[path]
}

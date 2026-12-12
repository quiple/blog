<script lang="ts">
  import PostListHead from '#lib/components/post-list-head.svelte'
  import PostList from '#lib/components/post-list.svelte'
  import {absoluteUrl, jsonLd as stringifyJsonLd, SITE_NAME} from '#lib/seo.js'
  import type {PageProps} from './$types'

  let {data}: PageProps = $props()

  const jsonLd = $derived(
    stringifyJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${absoluteUrl('/')}#website`,
      name: SITE_NAME,
      url: absoluteUrl('/'),
      description: data.description,
      inLanguage: 'ko-KR',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${absoluteUrl('/search')}?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    }),
  )
  const jsonLdScript = $derived(`<script type="application/ld+json">${jsonLd}</sc` + `ript>`)
</script>

<PostListHead {...data} />

<svelte:head>
  {@html jsonLdScript}
</svelte:head>

<div class="relative z-10 mx-auto max-w-xl 2xl:max-w-2xl">
  <PostList {...data} />
</div>

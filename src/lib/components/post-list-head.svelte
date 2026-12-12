<script lang="ts">
  let {
    title,
    description,
    canonicalURL,
    previousPageURL,
    nextPageURL,
  }: {
    title: string
    description: string
    canonicalURL: string
    previousPageURL?: string
    nextPageURL?: string
  } = $props()
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />

  <meta property="og:type" content="website" />
  <meta property="og:url" content={canonicalURL} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />

  <link rel="canonical" href={canonicalURL} />
  {#if previousPageURL}
    <link rel="prev" href={previousPageURL} />
  {/if}
  {#if nextPageURL}
    <link rel="next" href={nextPageURL} />
  {/if}
</svelte:head>

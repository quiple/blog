<script lang="ts">
  import GitHubDownloadButton from '#lib/components/github-download-button.svelte'
  import Giscus from '#lib/components/giscus.svelte'
  import MdxContent from '#lib/components/mdx/MdxContent.svelte'
  import {Badge} from '#lib/components/ui/badge/index.js'
  import * as Tooltip from '#lib/components/ui/tooltip/index.js'

  import {absoluteUrl, jsonLd as stringifyJsonLd, SITE_AUTHOR, SITE_NAME, toKstDateTime} from '#lib/seo.js'
  import {previewTextPools} from '#lib/preview-texts.js'
  import {imageReady, nextFrame, scheduleImagePreview} from '#lib/image-preview.js'
  import {HERO_IMAGE_WIDTHS} from '#lib/image-presets.js'
  import {formatPostDate, getCategoryName, getPostThumbnail, getResponsiveImage} from '#lib/utils.js'
  import {mode} from 'mode-watcher'
  import type {PageProps} from './$types'
  import 'remark-github-alerts/styles/github-colors-light.css'
  import 'remark-github-alerts/styles/github-colors-dark-class.css'
  import 'remark-github-alerts/styles/github-base.css'
  import Toc from '#lib/components/mdx/Toc.svelte'
  import {createTransitionThumbnail, isLowPowerDevice} from '#lib/view-transition.js'

  let {data}: PageProps = $props()

  const hasTweets = $derived(data.contentHtml.includes('class="twitter-tweet"'))
  const isArticle = $derived(data.category === 'article')
  const isFont = $derived(data.category === 'font')
  const isAstr = $derived(isFont && data.slug === 'astr')
  const isSuifite = $derived(isFont && data.slug === 'suifite')
  const isAstrOrSuifite = $derived(isFont && (data.slug === 'astr' || data.slug === 'suifite'))
  const isPixelImage = $derived(data.imageType === 'pixel')

  const heroImage = $derived(
    data.image
      ? isPixelImage
        ? getPostThumbnail(data.image, true)
        : getResponsiveImage(data.image, 2560, HERO_IMAGE_WIDTHS)
      : undefined,
  )
  const heroPreview = $derived(data.image && !isPixelImage ? getPostThumbnail(data.image) : undefined)
  const hasHero = $derived(Boolean(heroImage) || isAstrOrSuifite)
  const heroForeground = $derived(isAstrOrSuifite ? '#fff' : `#${data.imageForeground?.toString() ?? '09090b'}`)
  const outlineColor = $derived(data.outline ? `#${data.outline.toString()}` : undefined)
  const categoryBadgeStyle = $derived(
    outlineColor ? `background-color: ${outlineColor}; color: ${heroForeground};` : undefined,
  )

  const previewGroups = [
    {selector: '.astr-preview-big', texts: previewTextPools.big},
    {selector: '.astr-preview-mid', texts: previewTextPools.mid},
    {selector: '.suifite-preview-big', texts: previewTextPools.big},
    {selector: '.suifite-preview-mid', texts: previewTextPools.mid},
  ] as const

  function shuffle<T>(items: readonly T[]) {
    const shuffled = [...items]
    for (let index = shuffled.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
    }
    return shuffled
  }

  function randomizePreviews(node: HTMLElement) {
    if (!isAstrOrSuifite) return
    const frame = requestAnimationFrame(() => {
      for (const {selector, texts} of previewGroups) {
        const elements = node.querySelectorAll<HTMLElement>(selector)
        if (!elements.length || texts.length < elements.length || new Set(texts).size !== texts.length) continue

        const next = shuffle(texts)
        elements.forEach((element, index) => (element.textContent = next[index]))
      }
    })
    return () => cancelAnimationFrame(frame)
  }

  function manageHeroParallax(node: HTMLElement) {
    if (isLowPowerDevice() || !CSS.supports('animation-timeline: scroll()')) return

    const media = window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)')
    let observer: IntersectionObserver | undefined

    const setActive = (active: boolean) => node.classList.toggle('parallax-active', active)
    const update = () => {
      observer?.disconnect()
      observer = undefined
      setActive(false)

      if (!media.matches) return
      if (!('IntersectionObserver' in window)) {
        setActive(true)
        return
      }

      observer = new IntersectionObserver(([entry]) => setActive(Boolean(entry?.isIntersecting)), {
        rootMargin: '100% 0px',
      })
      // Observe the stationary clipping box, not the translated image. Otherwise
      // enabling/disabling parallax changes the observed bounds again.
      observer.observe(node.parentElement ?? node)
    }

    update()
    media.addEventListener('change', update)

    return () => {
      observer?.disconnect()
      media.removeEventListener('change', update)
      setActive(false)
    }
  }

  function revealImage(node: HTMLImageElement) {
    if (isPixelImage || imageReady(node)) return

    let cancelled = false
    const fallback = node.parentElement?.querySelector<HTMLImageElement>('.hero-image-fallback')
    const viewTransition = document.activeViewTransition
    const transitionPreview = createTransitionThumbnail(data.relativeURL)
    if (transitionPreview) {
      transitionPreview.className = 'hero-transition-preview'
      transitionPreview.setAttribute('aria-hidden', 'true')
      node.before(transitionPreview)
    }
    const cancelPreview = !transitionPreview && fallback ? scheduleImagePreview(node, fallback) : undefined
    const clearFallback = () => {
      fallback?.removeAttribute('srcset')
      fallback?.removeAttribute('src')
    }
    const releaseLayer = () => node.style.removeProperty('will-change')
    node.classList.replace('opacity-100', 'opacity-0')

    const reveal = async () => {
      try {
        await node.decode().catch(() => {})
        if (cancelled || !imageReady(node)) return
        cancelPreview?.()

        if (transitionPreview && viewTransition) {
          await viewTransition.finished.catch(() => {})
          if (cancelled) return
          node.style.willChange = 'opacity'
          await nextFrame()
          await nextFrame()
          if (cancelled) return
        } else {
          // Resolve the starting opacity so the fade can begin as soon as the image is ready.
          void getComputedStyle(node).opacity
        }

        if (fallback && !imageReady(fallback)) clearFallback()
        node.classList.replace('opacity-0', 'opacity-100')
        await nextFrame()
        await Promise.allSettled(node.getAnimations().map((animation) => animation.finished))
        if (cancelled) return
        clearFallback()
        transitionPreview?.remove()
      } finally {
        releaseLayer()
      }
    }
    void reveal()

    return () => {
      cancelled = true
      cancelPreview?.()
      transitionPreview?.remove()
      releaseLayer()
    }
  }
  const ogImageUrl = $derived(absoluteUrl(`/api/og/${data.category}/${data.slug}.png`))
  const articleImageUrl = $derived(heroImage ? absoluteUrl(heroImage.src) : ogImageUrl)
  const publishedDate = $derived(data.origDate ?? data.pubDate)
  const modifiedDateIso = $derived(toKstDateTime(data.pubDate))
  const publishedDateIso = $derived(toKstDateTime(data.origDate) ?? modifiedDateIso)
  const publishedDateObj = $derived(publishedDate instanceof Date ? publishedDate : new Date(`${publishedDate}+09:00`))

  const formattedDate = $derived(formatPostDate(publishedDateObj))
  const formattedDateTime = $derived(formatPostDate(publishedDateObj, true))
  const jsonLd = $derived(
    stringifyJsonLd({
      '@context': 'https://schema.org',
      '@type': isFont ? 'TechArticle' : isArticle ? 'Article' : 'BlogPosting',
      '@id': `${data.canonicalURL}#article`,
      mainEntityOfPage: data.canonicalURL,
      url: data.canonicalURL,
      headline: data.title,
      description: data.description,
      inLanguage: 'ko-KR',
      datePublished: publishedDateIso,
      dateModified: modifiedDateIso,
      image: [articleImageUrl],
      author: data.authorURL
        ? {
            '@type': 'Person',
            name: data.author,
            url: data.authorURL,
          }
        : {
            '@type': 'Person',
            name: data.author ?? SITE_AUTHOR,
          },
      publisher: data.media
        ? {
            '@type': 'Organization',
            name: data.media,
            ...(data.source ? {url: new URL(data.source).origin} : {}),
          }
        : {
            '@type': 'Organization',
            name: SITE_NAME,
            url: absoluteUrl('/'),
          },
      isPartOf: {
        '@type': 'Blog',
        name: SITE_NAME,
        url: absoluteUrl('/'),
      },
      ...(data.tags?.length ? {keywords: data.tags.join(', ')} : {}),
    }),
  )

  const jsonLdScript = $derived(`<script type="application/ld+json">${jsonLd}</sc` + `ript>`)
  function prepareArticle(article: HTMLElement) {
    if (hasTweets) {
      article.querySelectorAll<HTMLElement>('.twitter-tweet').forEach((tweet) => (tweet.dataset.theme = mode.current))
    }
  }
</script>

<svelte:head>
  <title>{data.title} — quiple</title>
  <meta name="description" content={data.description} />

  <meta property="og:type" content="article" />
  <meta property="og:url" content={data.canonicalURL} />
  <meta property="og:title" content={data.title} />
  <meta property="og:description" content={data.description} />
  <meta property="og:locale" content="ko_KR" />
  <meta name="twitter:title" content={data.title} />
  <meta name="twitter:description" content={data.description} />
  <meta property="og:image" content={ogImageUrl} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:url" content={data.canonicalURL} />
  <meta name="twitter:image" content={ogImageUrl} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta property="article:published_time" content={publishedDateIso} />
  <meta property="article:modified_time" content={modifiedDateIso} />
  <meta property="article:section" content={getCategoryName(data.category)} />
  {#each data.tags ?? [] as tag}
    <meta property="article:tag" content={tag} />
  {/each}
  {#if data.author}
    <meta property="article:author" content={data.author} />
  {/if}

  <link rel="canonical" href={data.canonicalURL} />
  <link rel="alternate" type="text/markdown" href={`${data.canonicalURL}.md`} />
  {@html jsonLdScript}
</svelte:head>

{#snippet metadata(isOutline: boolean = false)}
  <div class="metadata">
    <span class="-ml-px inline-flex shrink-0">
      <Badge href={`/${data.category}`} class="no-underline!" variant="secondary" style={categoryBadgeStyle}>
        {getCategoryName(data.category)}
      </Badge>
    </span>
    <span
      class="metadata-content"
      style={
        isOutline
          ? `--content: '${data.media ? `${data.media} · ` : ''}${data.author ? `${data.author} · ` : ''}${formattedDate}'`
          : null
      }
    >
      {#if data.media}
        <a target="_blank" rel="nofollow noreferrer noopener" href={data.source}>
          {data.media}
        </a>&#8194;&middot;&#8194;
      {/if}{#if data.author}
        <a target="_blank" rel="nofollow noreferrer noopener" href={data.authorURL}>
          {data.author}
        </a>&#8194;&middot;&#8194;
      {/if}{#if publishedDate instanceof Date}
        <time datetime={publishedDate.toISOString().split('T')[0]}>
          {formattedDate}
        </time>
      {:else}
        <Tooltip.Provider>
          <Tooltip.Root>
            <Tooltip.Trigger>
              {#snippet child({props: {type, ...props}})}
                <time {...props} class="cursor-default" datetime={`${publishedDate}+09:00`}>{formattedDate}</time>
              {/snippet}
            </Tooltip.Trigger>
            <Tooltip.Content>{formattedDateTime}</Tooltip.Content>
          </Tooltip.Root>
        </Tooltip.Provider>
      {/if}
    </span>
  </div>
{/snippet}

<svg width="0" height="0" class="absolute" aria-hidden="true">
  <filter id="image-preview-blur" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feGaussianBlur stdDeviation="8" edgeMode="duplicate" />
    <!-- Preserve the edges without zooming in when the browser ignores edgeMode. -->
    <feComposite in2="SourceGraphic" operator="atop" />
  </filter>
</svg>

{#if hasHero}
  <div class={['hero bg', isAstr && 'astr', isSuifite && 'suifite']}>
    {#if heroImage}
      <div class="hero-image-inner" style:--image-y={`${data.imageVerticalAlign ?? 50}%`} {@attach manageHeroParallax}>
        {#key data.relativeURL}
          {#if heroPreview}
            <img
              class="hero-image-fallback"
              data-srcset={heroPreview.srcset}
              data-src={heroPreview.src}
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="async"
              draggable="false"
            />
          {/if}
          <img
            class={['hero-image-full opacity-100 transition-opacity', isPixelImage && 'pixel-image']}
            sizes={heroImage.srcset ? '100vw' : undefined}
            srcset={heroImage.srcset}
            src={heroImage.src}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            fetchpriority="high"
            draggable="false"
            {@attach revealImage}
          />
        {/key}
      </div>
    {/if}
  </div>
  <div
    class={['hero title', data.outline && 'line']}
    style:--hero-foreground={heroForeground}
    style:--outline-color={outlineColor}
  >
    <div>
      {#if isAstr}
        <h1 class="astr-title mb-3!" aria-label={data.title}>
          {#each Array.from(data.title) as character, index}
            <span aria-hidden="true" style:--astr-letter-index={index}>{character}</span>
          {/each}
        </h1>
      {:else if isSuifite}
        <h1 class="suifite-title mb-3!" aria-label={data.title}>
          {#each Array.from(data.title) as character, index}
            <span aria-hidden="true" style:--astr-letter-index={index}>{character}</span>
          {/each}
        </h1>
      {:else}
        <h1 class="mb-3!" style={`--content: '${data.title}'`}>
          {data.title}
        </h1>
      {/if}
      {@render metadata(Boolean(data.outline))}
    </div>
  </div>
{/if}

<section class="flex lg:gap-6 xl:gap-12 2xl:gap-18">
  <div class="flex-1"></div>
  <article {@attach prepareArticle} {@attach randomizePreviews}>
    {#if !hasHero}
      <h1 class="mb-3!">{data.title}</h1>
      {@render metadata()}
    {/if}

    {#if data.downloadURL}
      <div class="not-prose my-5 sm:my-6 lg:hidden">
        <GitHubDownloadButton href={data.downloadURL} class="w-full" />
      </div>
    {/if}

    <MdxContent html={data.contentHtml} />

    {#if hasTweets}
      <script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>
    {/if}
    {#key data.relativeURL}
      <Giscus pathname={data.relativeURL} />
    {/key}
  </article>
  <div class="flex-1">
    <Toc title="목차" selector="article">
      {#snippet footer()}
        {#if data.downloadURL}
          <GitHubDownloadButton href={data.downloadURL} class="mt-4" />
        {/if}
      {/snippet}
    </Toc>
  </div>
</section>

<style lang="postcss">
  @reference '#app.css';
  @keyframes hero-parallax {
    from {
      transform: translate3d(0, 0, 0);
    }
    to {
      transform: translate3d(0, 25svh, 0);
    }
  }
  /* The title shows Astr's full variable weight range. */
  @keyframes astr-weight-wave {
    0%,
    100% {
      font-weight: 200;
    }
    50% {
      font-weight: 600;
    }
  }
  :global(html:has(.hero.bg)) {
    overscroll-behavior-y: none;
  }
  :global(html:has(:is(.astr-preview-section, .suifite-preview-section))) {
    overflow-x: clip;
  }

  .hero {
    @apply absolute! inset-0 [print-color-adjust:exact];
  }
  .hero.bg {
    view-transition-name: var(--post-image, post-image);
    @apply inner-b-border -z-10 h-(--hero-height) w-[calc(100vw-var(--scrollbar-width))] overflow-hidden print:h-[56.25vw];
    contain: paint;
  }
  .hero.bg.astr {
    @apply bg-primary;
  }
  .hero.bg.suifite {
    @apply bg-cyan-400;
  }
  .hero.bg .hero-image-inner {
    @apply absolute inset-0 -z-10 h-full w-full;
  }
  @supports (animation-timeline: scroll()) {
    .hero.bg :global(.hero-image-inner.parallax-active) {
      will-change: transform;
      animation: hero-parallax linear both;
      animation-timeline: scroll(root);
      animation-range: 0 var(--hero-height);
    }
  }
  .hero.bg .hero-image-inner img,
  .hero.bg .hero-image-inner :global(.hero-transition-preview) {
    @apply absolute inset-0 block size-full object-cover;
    object-position: center var(--image-y);
  }
  @starting-style {
    .hero-image-full:not(.pixel-image) {
      opacity: 0;
    }
  }
  .hero-image-fallback,
  :global(.hero-transition-preview),
  :global(.mdx-image-preview) {
    filter: url(#image-preview-blur);
  }
  .hero.title {
    @apply top-(--header-height) z-10 mx-auto flex h-[calc(var(--hero-height)-var(--header-height))] w-[calc(36rem+2rem)] max-w-full items-end justify-center px-4 sm:w-[calc(36rem+4rem)] sm:px-8 md:top-0 md:left-1/2 md:mx-0 md:h-(--hero-height) md:w-xl md:-translate-x-1/2 md:px-0 md:2xl:w-2xl print:h-[calc(56.25vw-var(--header-height))] print:md:h-[56.25vw];
  }
  .hero.title > div {
    @apply prose-shadcn mx-auto w-full pr-(--scrollbar-width) [--tw-prose-body:var(--hero-foreground)] [--tw-prose-headings:var(--hero-foreground)] md:-translate-x-[calc(var(--scrollbar-width)/2)] md:pr-0 dark:[--tw-prose-body:var(--hero-foreground)] dark:[--tw-prose-headings:var(--hero-foreground)];
  }
  .hero.title > div .metadata {
    @apply relative mb-5 text-sm;
  }
  .metadata {
    @apply flex flex-wrap items-center gap-x-2 gap-y-1;
  }
  h1 {
    view-transition-name: var(--post-title, post-title);
  }
  .metadata > span:first-child {
    view-transition-name: var(--post-category, post-category);
  }
  .metadata-content {
    view-transition-name: var(--post-metadata, post-metadata);
    @apply relative min-w-0;
  }
  .hero.title > div .metadata-content a {
    @apply font-normal text-(--hero-foreground)! no-underline;
  }
  .hero.title .astr-title {
    @apply flex;
    font-family: Astr, sans-serif;
    font-size: clamp(4.5rem, 24vw, 12rem);
    line-height: 1;
    font-feature-settings: normal;
  }
  .hero.title .suifite-title {
    @apply flex;
    font-family: Suifite, sans-serif;
    font-size: clamp(4.5rem, 24vw, 12rem);
    line-height: 1;
    font-feature-settings: normal;
  }
  :is(.astr-title, .suifite-title) span {
    font-variation-settings: 'opsz' 32;
    animation: astr-weight-wave 3s ease-in-out calc(var(--astr-letter-index) * 0.5s - 3s) infinite both;
  }
  .hero.title.line h1 {
    @apply relative;
  }
  .hero.title.line h1::before {
    @apply absolute inset-0 -z-1 content-(--content);
    -webkit-text-stroke: 6px var(--outline-color);
  }
  .hero.title.line .metadata-content::before {
    @apply absolute inset-0 -z-1 content-(--content);
    -webkit-text-stroke: 6px var(--outline-color);
  }

  @media (prefers-reduced-motion: reduce) {
    .astr-title span {
      animation: none;
      font-weight: var(--font-weight-normal);
    }
  }

  :global(article :is(.astr-preview-section, .suifite-preview-section)) {
    @apply relative left-1/2 z-20 mt-10 w-screen -translate-x-1/2 bg-background;
    :global(& > *) {
      @apply mx-4 sm:mx-6 xl:mx-8;
    }
  }
  :global(article :is(.astr-preview-title, .suifite-preview-title)) {
    @apply mt-8! text-base! text-muted-foreground!;
  }
  :global(article :is(.astr-preview-big, .astr-preview-mid, .astr-preview)) {
    font-family: Astr, sans-serif;
    font-feature-settings: normal;
  }
  :global(article :is(.suifite-preview-big, .suifite-preview-mid, .suifite-preview)) {
    font-family: Suifite, sans-serif;
    font-feature-settings: normal;
  }
  :global(article :is(.astr-preview-big, .suifite-preview-big)) {
    @apply mx-0 mt-[-0.25em]! max-w-full cursor-text overflow-x-auto overflow-y-hidden px-4 text-[10vw]! leading-tight! whitespace-nowrap text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:px-6 sm:tracking-tight xl:px-8;
  }
  :global(article :is(.astr-preview-mid, .suifite-preview-mid)) {
    @apply mt-[-0.125em]! cursor-text text-[6vw]! leading-tight! text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary;
  }
  :global(article :is(.astr-preview, .suifite-preview)) {
    @apply columns-1 gap-6 *:text-base! *:leading-6! sm:*:leading-7! md:columns-2 lg:columns-3 xl:columns-4 2xl:columns-5;
  }
  :global(article :is(.astr-preview, .suifite-preview) > :first-child) {
    @apply mt-0!;
  }
  :global(article :is(.astr-preview, .suifite-preview) > :last-child) {
    @apply mb-0!;
  }

  :global(.mdx-image-frame),
  :global(article iframe.mdx-embed-frame) {
    @apply overflow-hidden squircle-lg;
  }

  :global(.mdx-image-frame) {
    @apply relative block;
    content-visibility: auto;
    contain-intrinsic-size: auto 24rem;
  }

  :global(.mdx-image-frame)::before {
    @apply pointer-events-none absolute inset-0 animate-pulse bg-muted content-[''];
    transition: visibility 0s;
  }

  :global(.mdx-image-frame)::after {
    @apply pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 inner-border content-[''];
    corner-shape: inherit;
  }

  :global(.mdx-image-frame:has(> img.opacity-100))::before {
    visibility: hidden;
  }

  :global(.mdx-image-frame:has(> img.opacity-100))::after {
    @apply opacity-100;
  }

  :global(.mdx-image-frame:has(> img.opacity-100.transition-opacity))::before {
    transition-delay: var(--default-transition-duration);
  }

  :global(.mdx-image-frame:has(> img.opacity-100.transition-opacity))::after {
    @apply transition-opacity;
  }

  :global(.mdx-image-frame) :global(img) {
    @apply block max-w-full rounded-[inherit] object-cover;
  }

  :global(.mdx-image-frame > .mdx-image-preview) {
    @apply pointer-events-none absolute inset-0 size-full;
  }

  :global(.mdx-image-frame > img:not(.mdx-image-preview)) {
    @apply relative;
  }

  :global(.mdx-image-frame:not(:has(> img.opacity-100))) {
    box-shadow: none;
  }

  :global(article iframe.mdx-embed-frame) {
    @apply inner-border;
  }

  :global(article iframe) {
    content-visibility: auto;
    contain-intrinsic-size: auto 24rem;
  }
</style>

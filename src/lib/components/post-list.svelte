<script lang="ts">
  import MessageCircle from '@lucide/svelte/icons/message-circle'
  import {navigating} from '$app/state'
  import PostPagination from '#lib/components/post-pagination.svelte'
  import {Badge} from '#lib/components/ui/badge/index.js'
  import {Skeleton} from '#lib/components/ui/skeleton/index.js'
  import {getGiscusTerm, POSTS_PER_PAGE} from '#lib/constants.js'
  import type {ListedPost} from '#lib/server/cache.js'
  import {formatPostDate, getCategoryName, getPostThumbnail} from '#lib/utils.js'
  import {onMount} from 'svelte'

  let {
    posts,
    currentPage,
    totalPages,
    searchQuery,
    showCategory = true,
  }: {
    posts: ListedPost[]
    currentPage: number
    totalPages: number
    searchQuery?: string
    showCategory?: boolean
  } = $props()

  const isPagination = $derived(navigating.from && navigating.from.url.pathname === navigating.to?.url.pathname)
  let commentCounts = $state<Record<string, number | null> | null>(null)

  onMount(() => {
    const controller = new AbortController()
    void fetch('/api/comment-counts', {cache: 'no-store', signal: controller.signal})
      .then((response) => (response.ok ? response.json() : null))
      .then((counts) => (commentCounts = counts))
      .catch(() => {})
    return () => controller.abort()
  })

  function revealThumbnail(node: HTMLImageElement) {
    const show = () => {
      node.classList.remove('opacity-0')
      node.parentElement?.classList.remove('animate-pulse', 'bg-muted')
    }

    if (node.complete && node.naturalWidth) return show()
    node.addEventListener('load', show, {once: true})
    return () => node.removeEventListener('load', show)
  }
</script>

{#snippet skeletonItem()}
  <li>
    <div class="pointer-events-none! post-list-item list-item">
      <div class="flex gap-4">
        <div class="grow">
          <Skeleton class="mt-1 mb-2 h-4 w-3/5" />
          <div class="space-y-1.5 pt-0.75 pb-1.75">
            <Skeleton class="h-3.5 w-full" />
            <Skeleton class="h-3.5 w-full" />
            <Skeleton class="h-3.5 w-5/6" />
          </div>
        </div>
        <Skeleton class="img" />
      </div>
      <div class="mt-px flex items-start justify-between gap-2">
        <Skeleton class="my-[3.2px] h-[12.8px] w-1/4" />
      </div>
    </div>
  </li>
{/snippet}

<ul class="relative z-10 flex flex-col gap-1" style:view-transition-name="post-list">
  {#if isPagination}
    {#each {length: POSTS_PER_PAGE} as _}
      {@render skeletonItem()}
    {/each}
  {:else}
    {#each posts as post (post.relativeURL)}
      {const displayDate = $derived(
        post.origDate instanceof Date ? post.origDate : new Date(`${post.origDate ?? post.pubDate}+09:00`),
      )}
      {const commentCount = $derived(commentCounts?.[getGiscusTerm(post.relativeURL)] ?? 0)}
      <li>
        <a href={post.relativeURL} class="post-list-item list-item">
          <div class="flex gap-4">
            <div class="grow">
              <div class="mb-1 flex items-center gap-1">
                {#if showCategory}
                  <div class="category -ml-px flex shrink-0 items-center">
                    <Badge variant="secondary" class="bg-zinc-950/5 dark:bg-zinc-50/9">
                      {getCategoryName(post.category)}
                    </Badge>
                  </div>
                {/if}
                <strong class="line-clamp-1 grow break-all">{post.title}</strong>
              </div>
              <p class="mb-1 line-clamp-3 text-sm text-chart-4 dark:text-chart-1">{post.description}</p>
            </div>
            {#if post.image}
              {const isPixelImage = $derived(post.imageType === 'pixel')}
              {const thumbnail = $derived(getPostThumbnail(post.image, isPixelImage))}
              <div class="img animate-pulse bg-muted">
                <img
                  alt=""
                  width="88"
                  height="88"
                  class={[
                    'absolute inset-0 size-full object-cover opacity-0 transition-opacity',
                    isPixelImage && 'pixel-image',
                  ]}
                  srcset={thumbnail.srcset}
                  src={thumbnail.src}
                  {@attach revealThumbnail}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            {/if}
          </div>
          <div class="mt-px flex items-start justify-between gap-2">
            <small class="text-muted-foreground">
              {#if post.media}
                {post.media}&#8194;&middot;&#8194;
              {/if}{formatPostDate(displayDate)}{#if commentCount > 0}
                &#8194;&middot;&#8194;<span class="whitespace-nowrap">
                  <MessageCircle class="mr-1 inline-block size-[1em] align-[-0.125em]" aria-hidden="true" /><span
                    class="sr-only"
                  >
                    댓글
                  </span>{commentCount}
                </span>
              {/if}
            </small>
          </div>
        </a>
      </li>
    {/each}
  {/if}
</ul>

<PostPagination {currentPage} {totalPages} {searchQuery} />

<style lang="postcss">
  @reference '#app.css';
  .list-item :global(.img) {
    @apply relative size-22 shrink-0 overflow-hidden squircle-[length:var(--post-list-thumbnail-radius)]/[1] shadow-xs;
    /* Keep the placeholder under transparent images until the fade completes. */
    transition: background-color 0s 500ms;
  }
  .list-item :global(.img.animate-pulse) {
    box-shadow: none;
  }
  .list-item .img > img {
    @apply rounded-[inherit] inner-border;
  }

  .list-item:global(.transitioning-post) .category {
    view-transition-name: post-category;
  }
  .list-item:global(.transitioning-post) strong {
    view-transition-name: post-title;
  }
  .list-item:global(.transitioning-post) .img {
    view-transition-name: post-image;
  }
  .list-item:global(.transitioning-post) small {
    view-transition-name: post-metadata;
  }
</style>

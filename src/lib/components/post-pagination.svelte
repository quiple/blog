<script lang="ts">
  import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left'
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right'
  import MoreHorizontalIcon from '@lucide/svelte/icons/more-horizontal'
  import {goto} from '$app/navigation'
  import {Button} from '#lib/components/ui/button/index.js'

  function getPageItems(page: number, total: number) {
    if (total < 9) return Array.from({length: total}, (_, i) => i + 1)

    const first = page < 5 ? 2 : page > total - 4 ? total - 4 : page - 2
    const last = page < 5 ? 5 : page > total - 4 ? total - 1 : page + 2
    const items: (number | 'left' | 'right')[] = [1]
    if (first > 2) items.push('left')
    for (let i = first; i <= last; i++) items.push(i)
    if (last < total - 1) items.push('right')
    items.push(total)
    return items
  }

  let {
    currentPage,
    totalPages,
    searchQuery,
  }: {
    currentPage: number
    totalPages: number
    searchQuery?: string
  } = $props()

  function onPageChange(page: number) {
    window.scrollTo(0, 0)
    goto(searchQuery ? `?q=${encodeURIComponent(searchQuery)}&p=${page}` : `?p=${page}`)
  }

  const pages = $derived(getPageItems(currentPage, totalPages))
</script>

{#if totalPages > 1}
  <nav class="my-4 flex w-full justify-center" aria-label="페이지 나누기">
    <ul class="flex items-center gap-0.5">
      <li>
        <Button
          variant="ghost"
          class="pl-1.5!"
          aria-label="이전 페이지로 이동"
          disabled={currentPage <= 1}
          onclick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeftIcon class="size-4" />
          <span>이전</span>
        </Button>
      </li>
      {#each pages as page (page)}
        <li>
          {#if typeof page !== 'number'}
            <span class="flex size-8 items-center justify-center" aria-hidden="true">
              <MoreHorizontalIcon class="size-4" />
              <span class="sr-only">생략된 페이지</span>
            </span>
          {:else}
            <Button
              size="icon"
              variant={currentPage === page ? 'outline' : 'ghost'}
              class={currentPage === page ? 'pointer-events-none' : undefined}
              aria-label={`${page}페이지로 이동`}
              aria-current={currentPage === page ? 'page' : undefined}
              onclick={() => onPageChange(page)}
            >
              {page}
            </Button>
          {/if}
        </li>
      {/each}
      <li>
        <Button
          variant="ghost"
          class="pr-1.5!"
          aria-label="다음 페이지로 이동"
          disabled={currentPage >= totalPages}
          onclick={() => onPageChange(currentPage + 1)}
        >
          <span>다음</span>
          <ChevronRightIcon class="size-4" />
        </Button>
      </li>
    </ul>
  </nav>
{/if}

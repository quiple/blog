<script lang="ts">
  import TextAlignStartIcon from '@lucide/svelte/icons/text-align-start'
  import {afterNavigate, goto} from '$app/navigation'
  import {onMount} from 'svelte'
  import type {Snippet} from 'svelte'

  let {
    selector = 'article',
    title = '목차',
    footer,
  }: {
    selector?: string
    title?: string
    footer?: Snippet
  } = $props()

  type Heading = {
    id: string
    text: string
    level: number
    element: HTMLElement
  }

  type RailItem = {id: string; x: number; top: number; bottom: number}
  type RailStop = {start: number; end: number}

  const VIEWPORT_TOP = 100
  const RAIL_X = 2
  const LEVEL_OFFSET = 14
  const RAIL_INSET = 6
  const ITEM_PADDING = 20
  let enabled = $state(false)
  let headings = $state.raw<Heading[]>([])
  let activeIds = $state<string[]>([])
  let railPath = $state('')
  let railLength = $state(0)
  let railStops = $state.raw<Record<string, RailStop>>({})
  let tocList = $state<HTMLUListElement | null>(null)
  const sameHeadings = (next: Heading[]) =>
    next.length === headings.length &&
    next.every(
      (heading, index) =>
        heading.element === headings[index]?.element &&
        heading.id === headings[index]?.id &&
        heading.text === headings[index]?.text &&
        heading.level === headings[index]?.level,
    )

  const ensureId = (element: HTMLElement, text: string, index: number, usedIds: Set<string>) => {
    let id = element.id

    if (!id) {
      const base =
        text
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9가-힣-]/g, '')
          .replace(/^-+|-+$/g, '') || `heading-${index + 1}`

      id = base

      let suffix = 2

      while (usedIds.has(id) || document.getElementById(id)) {
        id = `${base}-${suffix++}`
      }
      element.id = id
    }
    usedIds.add(id)
    return id
  }

  const collectHeadings = () => {
    if (!enabled) {
      headings = []
      return
    }

    const root = document.querySelector(selector)
    if (!root) {
      headings = []
      return
    }

    const usedIds = new Set<string>()
    const elements = root.querySelectorAll<HTMLElement>(
      'h2:not(.toc-exclude):not(.sr-only), h3:not(.toc-exclude):not(.sr-only)',
    )
    const next = Array.from(elements, (element, index) => {
      const text = element.innerText.trim()
      return {id: ensureId(element, text, index, usedIds), text, level: Number(element.tagName.slice(1)), element}
    })

    if (!sameHeadings(next)) headings = next
  }

  onMount(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const update = () => {
      enabled = media.matches
      queueMicrotask(collectHeadings)
    }

    update()
    media.addEventListener('change', update)

    return () => media.removeEventListener('change', update)
  })

  afterNavigate(({shallow}) => {
    if (shallow) return

    queueMicrotask(collectHeadings)
  })

  $effect(() => {
    const list = tocList
    const currentHeadings = headings
    const root = document.querySelector(selector)

    if (!enabled || !list || !root || currentHeadings.length === 0) return

    let activeFrame = 0
    let layoutFrame = 0
    let prepareVersion = 0
    let ready = false
    let disposed = false
    let headingTops: number[] = []
    let previousItems: RailItem[] = []
    const firstLevel = minLevel
    const rows = list.children

    activeIds = []
    railStops = {}
    railLength = 0
    railPath = ''

    const sameIds = (next: string[]) =>
      next.length === activeIds.length && next.every((id, index) => id === activeIds[index])
    const hasPendingComponents = () => root.querySelector('[data-mdx-component]:empty') !== null

    const updateActive = () => {
      activeFrame = 0

      if (!ready || headingTops.length !== currentHeadings.length) return

      const viewportTop = window.scrollY + VIEWPORT_TOP
      const viewportBottom = window.scrollY + window.innerHeight
      const next: string[] = []

      // Find the first visible section without scanning the entire article on every scroll.
      let low = 0
      let high = headingTops.length
      while (low < high) {
        const middle = (low + high) >>> 1

        if (headingTops[middle] <= viewportTop) low = middle + 1
        else high = middle
      }
      for (let index = Math.max(0, low - 1); index < currentHeadings.length; index++) {
        if (headingTops[index] >= viewportBottom) break
        if ((headingTops[index + 1] ?? Infinity) > viewportTop) {
          next.push(currentHeadings[index].id)
        }
      }

      if (!sameIds(next)) activeIds = next
    }

    const scheduleActive = () => {
      if (!activeFrame) activeFrame = requestAnimationFrame(updateActive)
    }

    const measureRail = () => {
      layoutFrame = 0

      if (rows.length !== currentHeadings.length) return

      const listRect = list.getBoundingClientRect()
      const scrollY = window.scrollY

      headingTops = currentHeadings.map(({element}) => element.getBoundingClientRect().top + scrollY)

      const nextItems = Array.from(rows, (row, index) => {
        const rect = row.getBoundingClientRect()
        return {
          id: currentHeadings[index].id,
          x: RAIL_X + (currentHeadings[index].level - firstLevel) * LEVEL_OFFSET,
          top: rect.top - listRect.top + RAIL_INSET,
          bottom: rect.bottom - listRect.top - RAIL_INSET,
        }
      })

      scheduleActive()

      if (
        nextItems.length === previousItems.length &&
        nextItems.every((item, index) => {
          const previous = previousItems[index]

          return (
            item.id === previous.id &&
            item.x === previous.x &&
            item.top === previous.top &&
            item.bottom === previous.bottom
          )
        })
      )
        return

      previousItems = nextItems

      // Vertical segments have a known length. Only measure a curve when the heading level changes.
      const stops: Record<string, RailStop> = Object.create(null)
      let path = ''
      let length = 0
      let curve: SVGPathElement | undefined
      for (const [index, item] of nextItems.entries()) {
        const previous = nextItems[index - 1]
        if (!previous) {
          path = `M ${item.x} ${item.top}`
        } else if (previous.x === item.x) {
          length += item.top - previous.bottom
        } else {
          const middle = (previous.bottom + item.top) / 2
          const bend = `C ${previous.x} ${middle}, ${item.x} ${middle}, ${item.x} ${item.top}`
          curve ??= document.createElementNS('http://www.w3.org/2000/svg', 'path')
          curve.setAttribute('d', `M ${previous.x} ${previous.bottom} ${bend}`)
          length += curve.getTotalLength()
          path += ` ${bend}`
        }
        const start = length
        length += item.bottom - item.top
        stops[item.id] = {start, end: length}
        path += ` L ${item.x} ${item.bottom}`
      }
      railStops = stops
      railLength = length
      railPath = path
    }

    const scheduleLayout = () => {
      if (!layoutFrame) layoutFrame = requestAnimationFrame(measureRail)
    }

    const prepare = async () => {
      const version = ++prepareVersion
      if (hasPendingComponents()) {
        ready = false
        activeIds = []
        return
      }

      await document.fonts.ready
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

      if (disposed || version !== prepareVersion || hasPendingComponents()) return

      ready = true
      scheduleLayout()
      mutationObserver.disconnect()
    }

    const mutationObserver = new MutationObserver(() => {
      if (hasPendingComponents()) {
        prepareVersion++
        ready = false
        activeIds = []
      } else if (ready) {
        scheduleLayout()
      } else {
        void prepare()
      }
    })

    mutationObserver.observe(root, {subtree: true, childList: true})

    const resizeObserver = new ResizeObserver(scheduleLayout)

    resizeObserver.observe(root)
    resizeObserver.observe(list)
    window.addEventListener('scroll', scheduleActive, {passive: true})
    window.addEventListener('resize', scheduleLayout, {passive: true})
    document.fonts.addEventListener('loadingdone', scheduleLayout)
    void prepare()

    return () => {
      disposed = true
      prepareVersion++

      if (activeFrame) cancelAnimationFrame(activeFrame)
      if (layoutFrame) cancelAnimationFrame(layoutFrame)

      mutationObserver.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('scroll', scheduleActive)
      window.removeEventListener('resize', scheduleLayout)
      document.fonts.removeEventListener('loadingdone', scheduleLayout)
    }
  })

  const minLevel = $derived(headings.length ? Math.min(...headings.map(({level}) => level)) : 2)
  const activeIdSet = $derived(new Set(activeIds))
  const activeRange = $derived.by(() => {
    const first = railStops[activeIds[0]]
    const last = railStops[activeIds.at(-1) ?? '']

    if (!first || !last) return {start: 0, length: 0}

    return {
      start: first.start,
      length: Math.max(0, last.end - first.start),
    }
  })
</script>

{#if enabled && headings.length}
  <nav class="toc" style="top: var(--header-height, 4rem);" aria-label={title}>
    <div class="mb-4 flex flex-wrap items-center text-sm font-bold text-muted-foreground">
      <TextAlignStartIcon class="mr-1.5 inline-block size-4" />
      {title}
    </div>

    <div class="relative">
      <svg class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <path
          d={railPath}
          fill="none"
          stroke="var(--border)"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        ></path>

        <path
          d={railPath}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
          class="active-rail text-primary"
          style={`stroke-dasharray: ${activeRange.length} ${Math.max(railLength, 1)}; stroke-dashoffset: ${-activeRange.start}; opacity: ${activeRange.length ? 1 : 0};`}
        ></path>
      </svg>

      <ul bind:this={tocList} class="relative m-0 flex w-full list-none flex-col p-0 text-sm 2xl:text-base">
        {#each headings as heading}
          <li data-toc-id={heading.id} class="relative m-0 w-full p-0">
            <a
              href="#{heading.id}"
              style={`padding-inline-start: ${ITEM_PADDING + (heading.level - minLevel) * LEVEL_OFFSET}px`}
              class={[
                'block py-1 no-underline transition-colors',
                activeIdSet.has(heading.id)
                  ? 'text-primary hover:text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              ]}
              onclick={async (event) => {
                event.preventDefault()

                const target = document.getElementById(heading.id)

                if (!target) return

                await goto(`#${heading.id}`, {shallow: true})
                target.scrollIntoView({behavior: 'smooth'})
              }}
            >
              {heading.text}
            </a>
          </li>
        {/each}
      </ul>
    </div>

    {@render footer?.()}
  </nav>
{/if}

<style lang="postcss">
  @reference '#app.css';
  .toc {
    @apply sticky mt-5 hidden pt-2 text-pretty break-keep lg:block noscript:hidden;
  }

  .active-rail {
    transition:
      stroke-dasharray 220ms cubic-bezier(0.2, 0, 0, 1),
      stroke-dashoffset 220ms cubic-bezier(0.2, 0, 0, 1),
      opacity 120ms linear;
  }

  @media (prefers-reduced-motion: reduce) {
    .active-rail {
      transition: none;
    }
  }
</style>

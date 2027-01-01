<script lang="ts">
  import Menu from '@lucide/svelte/icons/menu'
  import Monitor from '@lucide/svelte/icons/monitor'
  import Moon from '@lucide/svelte/icons/moon'
  import Search from '@lucide/svelte/icons/search'
  import Sun from '@lucide/svelte/icons/sun'
  import {afterNavigate, beforeNavigate, goto} from '$app/navigation'
  import {page} from '$app/state'
  import {onDestroy, onMount} from 'svelte'
  import svgGradeDown from '#lib/assets/logo-grade-down.svg'
  import svgOutline from '#lib/assets/logo-outline.svg'
  import menu from '#lib/assets/menu.svg'
  import wordmarkGradeDown from '#lib/assets/wordmark-gradedown.svg'
  import wordmark from '#lib/assets/wordmark.svg'
  import Q from '#lib/components/q.svelte'
  import {Button} from '#lib/components/ui/button/index.js'
  import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js'
  import {Input} from '#lib/components/ui/input/index.js'
  import * as Tabs from '#lib/components/ui/tabs/index.js'
  import {POST_CATEGORIES} from '#lib/constants.js'
  import {setMode, userPrefersMode} from 'mode-watcher'

  let query = $state('')
  let inputElement = $state<HTMLInputElement | null>(null)
  let menuOpen = $state(false)
  let hasMenuSearch = $derived(page.url.pathname !== '/search')
  let fontFamilyMode = $state<'theme' | 'system'>('theme')
  let overrideTimer: ReturnType<typeof setTimeout> | undefined
  const fontFamilyStorageKey = 'font-family'

  const setFontFamilyMode = (mode: 'theme' | 'system') => {
    fontFamilyMode = mode
    localStorage.setItem(fontFamilyStorageKey, mode)

    if (mode === 'system') document.documentElement.dataset.fontFamily = 'system'
    else delete document.documentElement.dataset.fontFamily
  }

  const isPostPath = (pathname: string) => POST_CATEGORIES.some((category) => pathname.startsWith(`/${category}/`))
  const categoryPaths = new Set([...POST_CATEGORIES.map((category) => `/${category}`), '/lyric'])
  let usesWordmarkLogo = $derived(page.url.pathname === '/' || categoryPaths.has(page.url.pathname))
  let isPostPage = $derived(isPostPath(page.url.pathname))
  let overrideScrollY = $state<number | null>(null)
  let hasHero = $derived(isPostPage && (!!page.data?.image || page.url.pathname === '/font/astr'))
  let tracksHeaderScroll = $state(false)

  let heroForeground = $derived(
    hasHero
      ? page.url.pathname === '/font/astr'
        ? '#fff'
        : `#${page.data?.imageForeground?.toString() ?? '09090b'}`
      : null,
  )

  let heroOutline = $derived(isPostPage && page.data?.outline ? `#${page.data.outline.toString()}` : null)

  // Track navigation direction
  let navigatingFromNonPostToPost = $state(false)

  let lockedHeaderClassName = $state<string | null>(null)
  let isH1Visible = $state(true)
  let isHeroVisible = $state(true)

  let actualHeaderClassName = $derived.by(() => {
    if (!tracksHeaderScroll) {
      if (hasHero) return 'hero'
      if (isPostPage) return 'title-hidden'
      return ''
    }

    if (hasHero && (isHeroVisible || overrideScrollY === 0)) return 'hero'
    if (!hasHero && isPostPage && (isH1Visible || overrideScrollY === 0)) return 'title-hidden'

    return ''
  })

  let headerClassName = $derived(lockedHeaderClassName ?? actualHeaderClassName)
  let usesHeroGradeDownLogo = $derived(
    headerClassName === 'hero' &&
      (heroForeground?.toLowerCase() === '#fff' || heroForeground?.toLowerCase() === '#ffffff'),
  )

  const onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      const trimmed = query.trim()
      goto(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
    }
  }

  const onMenuOpenAutoFocus = (event: Event) => {
    if (!hasMenuSearch) return

    event.preventDefault()
    requestAnimationFrame(() => inputElement?.focus({preventScroll: true}))
  }

  $effect(() => {
    const q = page.url.searchParams.get('q')

    query = q?.replaceAll('+', ' ') || ''
  })

  $effect(() => {
    if (!tracksHeaderScroll || !isPostPage) return

    const hero = hasHero
    const target = document.querySelector(hero ? '.hero.bg' : 'article h1')
    if (!target) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (hero) isHeroVisible = entry.isIntersecting
        else isH1Visible = entry.isIntersecting
      },
      {rootMargin: hero ? '-42px 0px 0px' : '0px'},
    )
    observer.observe(target)
    return () => observer.disconnect()
  })

  beforeNavigate((nav) => {
    if (nav.shallow) return

    const fromPath = nav.from?.url.pathname ?? ''
    const toPath = nav.to?.url.pathname ?? ''
    const fromIsPostPath = isPostPath(fromPath)
    const toIsPostPath = isPostPath(toPath)

    if (nav.type !== 'popstate') overrideScrollY = toIsPostPath ? 0 : null

    lockedHeaderClassName = nav.type !== 'popstate' && fromIsPostPath && !toIsPostPath ? actualHeaderClassName : null
    navigatingFromNonPostToPost = !fromIsPostPath && toIsPostPath
  })

  afterNavigate(({shallow}) => {
    if (shallow) return

    menuOpen = false
    lockedHeaderClassName = null
    navigatingFromNonPostToPost = false
    clearTimeout(overrideTimer)

    if (overrideScrollY !== null) {
      overrideTimer = setTimeout(() => {
        overrideScrollY = null
      }, 100)
    }
  })

  onMount(() => {
    const media = window.matchMedia('(min-width: 768px)')
    const updateHeaderScrollTracking = () => {
      tracksHeaderScroll = media.matches
    }

    updateHeaderScrollTracking()
    media.addEventListener('change', updateHeaderScrollTracking)

    const savedFontFamilyMode = localStorage.getItem(fontFamilyStorageKey)

    setFontFamilyMode(savedFontFamilyMode === 'system' ? 'system' : 'theme')

    return () => media.removeEventListener('change', updateHeaderScrollTracking)
  })

  onDestroy(() => clearTimeout(overrideTimer))
</script>

<header
  class={[headerClassName, usesHeroGradeDownLogo && 'grade-down-logo']}
  style:--hero-foreground={heroForeground ?? undefined}
  style:--outline-color={heroOutline ?? undefined}
>
  <section>
    <div class="flex w-full items-center gap-4">
      <a
        href="/"
        class={['logo', usesWordmarkLogo && 'wordmark-logo']}
        aria-label="홈"
        style={`--svg-outline: url("${svgOutline}"); --svg-grade-down: url("${svgGradeDown}"); --wordmark: url("${wordmark}"); --wordmark-grade-down: url("${wordmarkGradeDown}")`}
      >
        <span class="logo-symbol">
          <Q class="q-logo size-full" />
          <span
            class="q-logo-grade-down absolute inset-0 hidden bg-current mask-(--svg-grade-down) mask-contain mask-center mask-no-repeat"
            aria-hidden="true"
          ></span>
          {#if usesWordmarkLogo}
            <span class="wordmark-symbol" aria-hidden="true">
              <span class="wordmark-image wordmark-light"></span>
              <span class="wordmark-image wordmark-grade-down hidden"></span>
            </span>
          {/if}
        </span>
        {#if usesWordmarkLogo}
          <span class="wordmark-rest" aria-hidden="true">
            <span class="wordmark-image wordmark-light"></span>
            <span class="wordmark-image wordmark-grade-down hidden"></span>
          </span>
        {/if}
      </a>
      {#if isPostPage && page.data.title}
        <div class="post-title {navigatingFromNonPostToPost ? 'transition-none!' : ''}" title={page.data.title}>
          {page.data.title}
        </div>
      {/if}
    </div>

    <div class="flex gap-2">
      <DropdownMenu.Root bind:open={menuOpen}>
        <DropdownMenu.Trigger>
          {#snippet child({props})}
            <Button
              {...props}
              class="menu"
              size="icon-lg"
              variant="ghost"
              aria-label="메뉴"
              style={`--svg-outline: url("${menu}")`}
            >
              <Menu class="size-6" />
            </Button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          align="end"
          preventScroll={false}
          onOpenAutoFocus={onMenuOpenAutoFocus}
          class="header-dropdown [--bits-floating-anchor-width:auto]"
        >
          {#if hasMenuSearch}
            <div class="relative m-(--header-menu-item-padding) flex items-center">
              <Search class="absolute left-2 size-4" />
              <Input
                type="search"
                name="search"
                class="z-50 pl-7"
                bind:value={query}
                bind:ref={inputElement}
                onkeydown={onKeydown}
                placeholder="검색"
                aria-label="검색"
              />
            </div>
          {/if}
          <DropdownMenu.Item onclick={() => goto('/lyric')}>가사 번역</DropdownMenu.Item>
          <DropdownMenu.Item onclick={() => goto('/font-generator')}>비트맵 폰트 이미지 생성기</DropdownMenu.Item>
          <DropdownMenu.Separator />
          <div class="header-menu-setting">
            색상 테마
            <Tabs.Root value={userPrefersMode.current ?? 'system'}>
              <Tabs.List>
                <Tabs.Trigger
                  class="px-1"
                  title="시스템 테마"
                  aria-label="시스템 테마"
                  value="system"
                  onclick={() => setMode('system')}
                >
                  <Monitor />
                </Tabs.Trigger>
                <Tabs.Trigger
                  class="px-1"
                  title="밝은 테마"
                  aria-label="밝은 테마"
                  value="light"
                  onclick={() => setMode('light')}
                >
                  <Sun />
                </Tabs.Trigger>
                <Tabs.Trigger
                  class="px-1"
                  title="어두운 테마"
                  aria-label="어두운 테마"
                  value="dark"
                  onclick={() => setMode('dark')}
                >
                  <Moon />
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs.Root>
          </div>
          <div class="header-menu-setting">
            폰트 패밀리
            <Tabs.Root value={fontFamilyMode}>
              <Tabs.List>
                <Tabs.Trigger class="px-1" value="theme" onclick={() => setFontFamilyMode('theme')}>테마</Tabs.Trigger>
                <Tabs.Trigger class="px-1" value="system" onclick={() => setFontFamilyMode('system')}>
                  시스템
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs.Root>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  </section>
</header>

<style lang="postcss">
  @reference '#app.css';
  header {
    view-transition-name: header;
    @apply pointer-events-none relative top-0 z-30 py-4 [print-color-adjust:exact] sm:py-6 md:sticky print:text-(--hero-foreground);
  }
  header.hero,
  header.title-hidden {
    @apply text-(--hero-foreground);
  }
  header.hero :global(.menu) {
    @apply hover:border-white/15 hover:bg-white/15 hover:text-(--hero-foreground) aria-expanded:border-white/15 aria-expanded:bg-white/15 aria-expanded:text-(--hero-foreground);
  }
  :global(.header-dropdown) {
    --header-menu-padding: --spacing(1);
    --header-menu-item-padding: --spacing(1.5);
    --header-menu-radius: calc(
      var(--control-radius, var(--radius-lg)) + var(--header-menu-padding) + var(--header-menu-item-padding)
    );
    @apply control-corners-4/lg;
    padding: var(--header-menu-padding);
    border-radius: var(--header-menu-radius);
  }
  :global(.header-dropdown > [data-slot='dropdown-menu-item']:first-child) {
    --menu-item-top-radius: calc(var(--header-menu-radius) - var(--header-menu-padding));
    /* Leave room for both radii so the browser does not scale the corners down. */
    min-height: calc(var(--menu-item-top-radius) + var(--radius-md));
    border-top-left-radius: var(--menu-item-top-radius);
    border-top-right-radius: var(--menu-item-top-radius);
    corner-top-left-shape: inherit;
    corner-top-right-shape: inherit;
  }
  .header-menu-setting {
    @apply flex items-center justify-between px-(--header-menu-item-padding) py-(--header-menu-padding) text-sm;
  }
  .header-menu-setting:last-child {
    --menu-corner-offset: calc(var(--header-menu-item-padding) - var(--header-menu-padding));
  }
  .header-menu-setting:last-child :global([data-slot='tabs-list']) {
    --menu-corner-radius: var(--control-radius, var(--tabs-list-radius));
  }
  .header-menu-setting:last-child :global([data-slot='tabs-trigger']:last-child) {
    --menu-corner-radius: var(--tabs-trigger-radius);
  }
  .header-menu-setting:last-child :global(:is([data-slot='tabs-list'], [data-slot='tabs-trigger']:last-child)) {
    /* The right inset is larger than the bottom inset. Split the vertical radius to fit the control. */
    border-top-right-radius: var(--menu-corner-radius) calc(var(--menu-corner-radius) - var(--menu-corner-offset));
    border-bottom-right-radius: var(--menu-corner-radius) calc(var(--menu-corner-radius) + var(--menu-corner-offset));
  }
  header.hero .logo,
  header.hero :global(.menu),
  header.title-hidden .logo,
  header.title-hidden :global(.menu) {
    @apply before:opacity-100;
  }
  header.hero .post-title,
  header.title-hidden .post-title {
    @apply lg:invisible lg:opacity-0;
  }
  header.grade-down-logo :global(.q-logo),
  :global(.dark) header:not(.hero) :global(.q-logo) {
    @apply hidden;
  }
  header.grade-down-logo .q-logo-grade-down,
  :global(.dark) header:not(.hero) .q-logo-grade-down {
    @apply block;
  }
  header.grade-down-logo .wordmark-light,
  :global(.dark) header:not(.hero) .wordmark-light {
    @apply hidden;
  }
  header.grade-down-logo .wordmark-grade-down,
  :global(.dark) header:not(.hero) .wordmark-grade-down {
    @apply block;
  }
  header.hero .logo {
    @apply text-(--hero-foreground);
  }
  header section {
    @apply relative container-x flex !max-w-full items-start justify-between gap-4 px-4 sm:!px-6;
  }
  header section .logo {
    @apply pointer-events-auto relative -m-1 flex items-center self-center rounded-l-[22px] rounded-tr-[22px] rounded-br-[12px] p-1 text-primary transition before:mask-size-[54px];
  }
  header section .logo .logo-symbol {
    view-transition-name: header-logo-symbol;
    @apply relative block size-9 shrink-0;
  }
  header section .logo .wordmark-rest {
    view-transition-name: header-wordmark-rest;
  }
  header section .logo .wordmark-symbol,
  header section .logo .wordmark-rest {
    @apply hidden overflow-hidden;
  }
  header section .logo .wordmark-image {
    @apply absolute top-0 left-0 h-9 w-[210px] max-w-none;
  }
  header section .logo .wordmark-light {
    @apply bg-current mask-(--wordmark) mask-size-[210px_36px] mask-top-left mask-no-repeat;
  }
  header section .logo .wordmark-grade-down {
    @apply bg-current mask-(--wordmark-grade-down) mask-size-[210px_36px] mask-top-left mask-no-repeat;
  }
  header section .logo.wordmark-logo {
    @apply gap-0 rounded-tr-[16px] rounded-br-[12px];
  }
  header section .logo.wordmark-logo .logo-symbol {
    @apply size-9;
  }
  header section .logo.wordmark-logo :global(.q-logo),
  header section .logo.wordmark-logo .q-logo-grade-down {
    @apply max-md:hidden xl:hidden;
  }
  header section .logo.wordmark-logo .wordmark-symbol {
    @apply absolute inset-0 max-md:block xl:block;
  }
  header section .logo.wordmark-logo .wordmark-rest {
    @apply relative h-9 w-[174px] max-md:block xl:block;
  }
  header section .logo.wordmark-logo .wordmark-rest .wordmark-image {
    @apply -left-9;
  }
  header section .post-title {
    @apply invisible -my-1 line-clamp-2 w-[calc((100%-36px-1rem-36rem)/2-1.5rem)] leading-5.5 font-bold text-pretty break-keep opacity-0 transition-all lg:visible lg:opacity-100 2xl:w-[calc((100%-36px-1rem-42rem)/2-1.5rem)];
  }
  header section :global(.menu) {
    @apply pointer-events-auto relative before:mask-size-[24px] print:hidden;
  }
  header section .logo,
  header section :global(.menu) {
    @apply before:absolute before:inset-0 before:-z-1 before:bg-(--outline-color) before:mask-(--svg-outline) before:mask-center before:mask-no-repeat before:opacity-0 before:transition;
  }
</style>

<script lang="ts">
  import Giscus from '@giscus/svelte'
  import {GISCUS_CATEGORY, GISCUS_REPO} from '#lib/constants.js'
  import {mode} from 'mode-watcher'

  let {term}: {term?: string} = $props()
  let visible = $state(false)
  let systemFont = $state(false)
  const theme = $derived(
    `https://quiple.dev/giscus/${mode.current === 'dark' ? 'dark' : 'light'}${systemFont ? '-system' : ''}.css`,
  )

  function loadWhenNear(container: HTMLDivElement) {
    const root = document.documentElement
    let fontObserver: MutationObserver | undefined

    function show() {
      const updateFont = () => (systemFont = root.dataset.fontFamily === 'system')
      updateFont()
      fontObserver = new MutationObserver(updateFont)
      fontObserver.observe(root, {attributeFilter: ['data-font-family']})
      visible = true
    }

    let stopWaiting: () => void
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          observer.disconnect()
          show()
        },
        {rootMargin: '800px 0px'},
      )
      observer.observe(container)
      stopWaiting = () => {
        observer.disconnect()
        observer.takeRecords()
      }
    } else {
      const timer = setTimeout(show, 1200)
      stopWaiting = () => clearTimeout(timer)
    }

    return () => {
      stopWaiting()
      fontObserver?.disconnect()
    }
  }
</script>

<div {@attach loadWhenNear}>
  {#if visible}
    <Giscus
      id="comments"
      repo={GISCUS_REPO}
      repoId="R_kgDOSFIVTQ"
      category={GISCUS_CATEGORY}
      categoryId="DIC_kwDOSFIVTc4C7DcS"
      mapping={term ? 'specific' : 'pathname'}
      term={term ?? ''}
      reactionsEnabled="0"
      emitMetadata="0"
      inputPosition="bottom"
      {theme}
      lang="ko"
    />
  {/if}
</div>

<style>
  @reference '#app.css';
  :global(#comments) {
    @apply mt-8 block border-t pt-4;
  }
</style>

<svelte:options css="injected" />

<script lang="ts">
  import Q from '#lib/components/q.svelte'
  import {getCategoryName} from '#lib/utils.js'

  type Props = {
    title: string
    category: string
    subtitle?: string
    image?: boolean
    imageForeground?: string
  }

  let {title, category, subtitle, image, imageForeground}: Props = $props()
</script>

<main
  class="relative h-full w-full bg-white"
  style:color={`#${imageForeground}`}
  style:font-family="Geista, 'IBM Plex Sans JP', 'IBM Plex Sans KR', sans-serif"
>
  {#if image}
    <img
      src="og-background"
      alt={title}
      class="h-full w-full"
      style="position: absolute; object-fit: cover; object-position: center; z-index: 0"
    />
  {/if}
  <div class="relative z-10 flex h-full w-full flex-col items-start justify-between p-12">
    <Q class="h-20 w-20" fill={`#${imageForeground}`} />
    <div class="flex w-full flex-col items-start">
      <span class="-mb-2.5 rounded-full px-3 py-0.5 text-2xl text-white" style:background-color="#27272a">
        {category === 'lyric' ? '가사 번역' : getCategoryName(category)}
      </span>
      <h1 class="-mb-3 text-6xl leading-tight font-bold" style="word-break: keep-all">
        {title}
      </h1>
      {#if subtitle}<p class="mt-6 text-3xl">{subtitle}</p>{/if}
    </div>
  </div>
</main>

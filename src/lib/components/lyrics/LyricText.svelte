<script lang="ts">
  import type {LocalizedLyricLine} from '#lib/lyrics/model.js'
  import {needsLyricAutospace} from '#lib/lyrics/autospace.js'
  let {line, bold = false}: {line: LocalizedLyricLine; bold?: boolean} = $props()

  const spacedWords = $derived.by(() => {
    let indices: Set<number> | undefined
    let previous = ''
    for (let i = 0; i < line.words.length; i++) {
      const text = line.words[i].word
      if (needsLyricAutospace(previous, text, line.lang)) (indices ??= new Set()).add(i)
      if (text) previous = text
    }
    return indices
  })
</script>

<svelte:element
  this={line.translatedLyric ? 'p' : 'span'}
  class={{'font-bold': bold, 'text-muted-foreground': line.isBG, 'my-4': line.translatedLyric}}
>
  <span lang={line.lang === 'ko' ? undefined : (line.lang ?? '')} class="whitespace-pre-wrap">
    {#each line.words as word, index}
      <span class="inline-flex flex-col align-baseline">
        <span class={{'lyric-autospace': spacedWords?.has(index)}}>
          {#if word.ruby?.length}
            <ruby>{word.word}<rp>(</rp><rt>{word.ruby.map((part) => part.word).join('')}</rt><rp>)</rp></ruby>
          {:else}
            {word.word}
          {/if}
        </span>
        {#if word.romanWord}
          <span lang={line.pronunciationLang ?? ''} class="text-[0.5em] leading-relaxed text-muted-foreground">
            {word.romanWord}
          </span>
        {/if}
      </span>
    {/each}
  </span>
  {#if line.romanLyric}
    <br /><span
      lang={line.pronunciationLang === 'ko' ? undefined : (line.pronunciationLang ?? '')}
      class="text-sm whitespace-pre-line text-muted-foreground"
    >
      {line.romanLyric}
    </span>
  {/if}
  {#if line.translatedLyric}
    <br /><span class="whitespace-pre-line text-muted-foreground">{line.translatedLyric}</span>
  {/if}
</svelte:element>

<style>
  /* Match the synced player when word boxes split an ideograph/Latin boundary. */
  .lyric-autospace::before {
    content: '';
    display: inline-block;
    width: 0.125em;
  }
</style>

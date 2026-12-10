<script lang="ts">
  import {onDestroy} from 'svelte'
  import {Button} from '#lib/components/ui/button/index.js'
  import type {PatchMessage} from '#lib/ga-patch/patch-worker.js'

  let fileName = $state('')
  let status = $state('')
  let progress = $state<number>()
  let downloadUrl = $state('')
  let failed = $state(false)
  let worker: Worker | undefined

  function release() {
    worker?.terminate()
    worker = undefined
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    downloadUrl = ''
  }

  function showError(message: string) {
    release()
    progress = undefined
    failed = true
    status = message
  }

  function chooseFile(event: Event & {currentTarget: HTMLInputElement}) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    release()
    input.value = ''
    fileName = file.name
    failed = false
    progress = undefined
    status = '원본 ISO를 읽고 있습니다.'

    if (typeof Worker === 'undefined' || typeof DecompressionStream === 'undefined' || !globalThis.crypto?.subtle) {
      showError('이 브라우저에서는 패치를 실행할 수 없습니다. 최신 브라우저에서 이 글을 다시 열어 주세요.')
      return
    }

    const instance = new Worker(new URL('../../ga-patch/patch-worker.ts', import.meta.url), {type: 'module'})
    worker = instance
    instance.onmessage = ({data}: MessageEvent<PatchMessage>) => {
      if (worker !== instance) return
      if (data.type === 'progress') {
        status = data.message
        progress = data.percent
      } else if (data.type === 'error') {
        showError(data.message)
      } else {
        downloadUrl = URL.createObjectURL(data.output)
        progress = undefined
        status = '패치를 적용했습니다.'
        worker.terminate()
        worker = undefined
      }
    }
    instance.onerror = instance.onmessageerror = () => {
      if (worker === instance) showError('패처를 실행하지 못했습니다. 페이지를 새로 고침한 뒤 다시 시도해 주세요.')
    }
    instance.postMessage(file)
  }

  onDestroy(release)
</script>

<div class="not-prose my-6 grid gap-3 rounded-lg border p-4 sm:p-5">
  <label
    class="w-fit cursor-pointer rounded-md border px-3 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-ring hover:bg-accent"
  >
    원본 ISO 선택
    <input class="sr-only" type="file" accept=".iso" onchange={chooseFile} />
  </label>

  {#if fileName}
    <p class="text-sm wrap-anywhere text-muted-foreground">{fileName}</p>
  {/if}
  {#if status}
    <p class:text-destructive={failed} role="status" class="text-sm">{status}</p>
  {/if}
  {#if progress !== undefined}
    <progress class="h-2 w-full accent-primary" max="100" value={progress} aria-label="한글판 ISO 검증 진행률"
    ></progress>
  {/if}
  {#if downloadUrl}
    <div>
      <Button href={downloadUrl} download="GA Slapstick WONDERLAND (Korean).iso">한글판 ISO 저장</Button>
    </div>
  {/if}
</div>

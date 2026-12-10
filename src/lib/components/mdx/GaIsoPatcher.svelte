<script lang="ts">
  import {onDestroy} from 'svelte'
  import CircleAlert from '@lucide/svelte/icons/circle-alert'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import Download from '@lucide/svelte/icons/download'
  import FileUp from '@lucide/svelte/icons/file-up'
  import LoaderCircle from '@lucide/svelte/icons/loader-circle'
  import {Alert} from '#lib/components/ui/alert/index.js'
  import {Button} from '#lib/components/ui/button/index.js'
  import * as Card from '#lib/components/ui/card/index.js'
  import {Progress} from '#lib/components/ui/progress/index.js'
  import type {PatchMessage} from '#lib/ga-patch/patch-worker.js'

  let fileInput: HTMLInputElement | undefined = $state()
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

<Card.Root class="not-prose my-6">
  <Card.Content class="grid gap-3">
    <div class="flex flex-wrap gap-2">
      <input bind:this={fileInput} hidden type="file" accept=".iso" onchange={chooseFile} />
      <Button variant={downloadUrl ? 'outline' : 'default'} onclick={() => fileInput?.click()}>
        <FileUp data-icon="inline-start" aria-hidden="true" />
        원본 ISO 선택
      </Button>
      {#if downloadUrl}
        <Button href={downloadUrl} download="GA 예술과 아트 디자인 클래스 Slapstick WONDERLAND.iso">
          <Download data-icon="inline-start" aria-hidden="true" />
          한국어판 ISO 저장
        </Button>
      {/if}
    </div>

    {#if fileName}
      <span class="text-sm wrap-anywhere text-muted-foreground">{fileName}</span>
    {/if}

    <div role="status" class:sr-only={!status || failed} class="flex items-center gap-2 text-sm">
      {#if status && !failed}
        {#if downloadUrl}
          <CircleCheck class="size-4 shrink-0" aria-hidden="true" />
        {:else}
          <LoaderCircle class="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        {/if}
        {status}
      {/if}
    </div>

    {#if failed}
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <span>{status}</span>
      </Alert>
    {/if}

    {#if progress !== undefined}
      <Progress value={progress} aria-label="한국어판 ISO 검증 진행률" />
    {/if}
  </Card.Content>
</Card.Root>

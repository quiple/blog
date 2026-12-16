<script module lang="ts">
  import type {Component} from 'svelte'

  type MdxComponent = Component<Record<string, unknown>>

  const componentLoaders: Record<string, () => Promise<MdxComponent>> = {
    Tester: () => import('./Tester.svelte').then((module) => module.default as unknown as MdxComponent),
    FontLicenseTable: () =>
      import('./FontLicenseTable.svelte').then((module) => module.default as unknown as MdxComponent),
    MdxImage: () => import('./MdxImage.svelte').then((module) => module.default as unknown as MdxComponent),
    GaIsoPatcher: () => import('./GaIsoPatcher.svelte').then((module) => module.default as unknown as MdxComponent),
  }
  const componentPromises = new Map<string, Promise<MdxComponent>>()

  function loadComponent(name: string) {
    const loader = componentLoaders[name]
    if (!loader) return

    let promise = componentPromises.get(name)
    if (!promise) {
      promise = loader().catch((error) => {
        componentPromises.delete(name)
        throw error
      })
      componentPromises.set(name, promise)
    }
    return promise
  }
</script>

<script lang="ts">
  import {imageReady, nextFrame, scheduleImagePreview} from '#lib/image-preview.js'
  import {mount, unmount} from 'svelte'

  let {html}: {html: string} = $props()
  let container: HTMLElement | undefined = $state()

  function prepareImages(element: HTMLDivElement) {
    const images = element.querySelectorAll<HTMLImageElement>('.mdx-image-frame > img:not(.mdx-image-preview)')
    if (!images.length) return

    const scheduled = new Map<HTMLImageElement, () => void>()
    const startPreview = (image: HTMLImageElement) => {
      const preview = image.parentElement?.querySelector<HTMLImageElement>(':scope > .mdx-image-preview')
      if (!preview) return
      const cancel = scheduleImagePreview(image, preview)
      if (cancel) scheduled.set(image, cancel)
    }
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver((entries) => {
            for (const {target, isIntersecting} of entries) {
              if (!isIntersecting) continue
              observer?.unobserve(target)
              const image = target.querySelector<HTMLImageElement>(':scope > img:not(.mdx-image-preview)')
              if (image) startPreview(image)
            }
          })

    const showImage = async (image: HTMLImageElement) => {
      const frame = image.parentElement
      if (!frame?.classList.contains('mdx-image-frame') || !image.classList.contains('opacity-0')) return

      await image.decode().catch(() => {})
      if (!image.isConnected || !imageReady(image) || !image.classList.contains('opacity-0')) return

      const isPreview = image.classList.contains('mdx-image-preview')
      const preview = isPreview ? null : frame.querySelector(':scope > .mdx-image-preview')
      const previewVisible = preview?.classList.contains('opacity-100')
      if (!isPreview) {
        observer?.unobserve(frame)
        scheduled.get(image)?.()
        scheduled.delete(image)
        if (!previewVisible) image.classList.remove('transition-opacity')
      }

      image.classList.replace('opacity-0', 'opacity-100')
      frame.classList.remove('bg-muted', 'animate-pulse')

      if (previewVisible) {
        await nextFrame()
        await Promise.allSettled(image.getAnimations().map((animation) => animation.finished))
      }
      preview?.remove()
    }

    const handleLoad = (event: Event) => {
      if (event.target instanceof HTMLImageElement) void showImage(event.target)
    }
    element.addEventListener('load', handleLoad, true)

    for (const image of images) {
      if (imageReady(image)) void showImage(image)
      else if (image.loading === 'lazy' && observer && image.parentElement) observer.observe(image.parentElement)
      else startPreview(image)
    }

    return () => {
      observer?.disconnect()
      for (const cancel of scheduled.values()) cancel()
      element.removeEventListener('load', handleLoad, true)
    }
  }

  $effect(() => {
    if (!container) return
    const placeholders = container.querySelectorAll<HTMLElement>('[data-mdx-component]')
    if (!placeholders.length) return

    let cancelled = false
    const mountedComponents: ReturnType<typeof mount>[] = []

    async function mountComponents() {
      const components = await Promise.all(
        Array.from(placeholders, (el) => loadComponent(el.dataset.mdxComponent ?? '')),
      )
      if (cancelled) return

      for (const [index, el] of placeholders.entries()) {
        const Component = components[index]
        if (!Component) {
          console.warn(
            `[MDX] Unknown component: "${el.dataset.mdxComponent}". Register it in src/lib/components/mdx/MdxContent.svelte`,
          )
          continue
        }

        let props: Record<string, unknown> = {}
        try {
          props = JSON.parse(el.dataset.mdxProps ?? '{}')
        } catch {
          // ignore
        }

        // Preserve children HTML as innerHTML prop if there are children.
        const childrenHtml = el.innerHTML
        if (childrenHtml) {
          props.children = childrenHtml
        }

        el.innerHTML = ''
        const instance = mount(Component, {target: el, props})
        mountedComponents.push(instance)
      }
    }

    void mountComponents().catch((error) => {
      if (!cancelled) console.error('[MDX] Failed to load components', error)
    })

    return () => {
      cancelled = true
      for (const instance of mountedComponents) {
        void unmount(instance)
      }
    }
  })
</script>

{#key html}
  <div bind:this={container} {@attach prepareImages}>
    {@html html}
  </div>
{/key}

<style>
  div {
    display: contents;
  }
</style>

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
  import {mount, unmount} from 'svelte'

  let {html}: {html: string} = $props()
  let container: HTMLElement | undefined = $state()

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
  <div bind:this={container}>
    {@html html}
  </div>
{/key}

<style>
  div {
    display: contents;
  }
</style>

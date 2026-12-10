<script lang="ts">
  import {Progress as ProgressPrimitive} from 'bits-ui'
  import {cn} from 'cn'

  let {
    ref = $bindable(null),
    value = 0,
    max = 100,
    class: className,
    ...restProps
  }: ProgressPrimitive.RootProps = $props()

  const percent = $derived(value === null || max <= 0 ? 0 : Math.min(100, Math.max(0, (100 * value) / max)))
</script>

<ProgressPrimitive.Root
  bind:ref
  {value}
  {max}
  data-slot="progress"
  class={cn('h-2 w-full overflow-hidden rounded-full bg-primary/20', className)}
  {...restProps}
>
  <div
    data-slot="progress-indicator"
    class="h-full rounded-full bg-primary motion-safe:transition-[width]"
    style:width={`${percent}%`}
  ></div>
</ProgressPrimitive.Root>

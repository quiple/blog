<script lang="ts" module>
  import {tv, type VariantProps} from 'tailwind-variants/lite'

  const alertVariants = tv({
    base: 'grid grid-cols-[0_1fr] items-start gap-y-1 rounded-lg border px-3 py-2 text-sm has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-2 [&>svg]:mt-0.5 [&>svg]:size-4 [&>:not(svg)]:col-start-2',
    variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        destructive: 'border-destructive/25 bg-destructive/10 text-destructive',
      },
    },
    defaultVariants: {variant: 'default'},
  })
</script>

<script lang="ts">
  import type {WithElementRef} from '#lib/utils.js'
  import {cn} from 'cn'
  import type {HTMLAttributes} from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    variant,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> & VariantProps<typeof alertVariants> = $props()
</script>

<div bind:this={ref} role="alert" data-slot="alert" class={cn(alertVariants({variant}), className)} {...restProps}>
  {@render children?.()}
</div>

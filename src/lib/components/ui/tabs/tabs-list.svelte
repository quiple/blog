<script lang="ts" module>
  import {tv, type VariantProps} from 'tailwind-variants/lite'

  export const tabsListVariants = tv({
    base: 'group/tabs-list inline-flex w-fit justify-center p-(--tabs-list-padding) text-muted-foreground [--tabs-list-padding:3px] group-data-horizontal/tabs:h-8 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col',
    variants: {
      variant: {
        default:
          'cn-tabs-list-variant-default items-stretch rounded-(--tabs-list-radius) bg-muted [--tabs-list-radius:var(--radius-lg)] [--tabs-trigger-radius:calc(var(--control-radius,var(--tabs-list-radius))-var(--tabs-list-padding))] group-data-horizontal/tabs:control-corners-4/lg',
        line: 'cn-tabs-list-variant-line items-center gap-1 rounded-none bg-transparent [--tabs-trigger-radius:var(--radius-md)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  })

  export type TabsListVariant = VariantProps<typeof tabsListVariants>['variant']
</script>

<script lang="ts">
  import {cn} from 'cn'
  import {Tabs as TabsPrimitive} from 'bits-ui'

  let {
    ref = $bindable(null),
    variant = 'default',
    class: className,
    ...restProps
  }: TabsPrimitive.ListProps & {
    variant?: TabsListVariant
  } = $props()
</script>

<TabsPrimitive.List
  bind:ref
  data-slot="tabs-list"
  data-variant={variant}
  class={cn(tabsListVariants({variant}), className)}
  {...restProps}
/>

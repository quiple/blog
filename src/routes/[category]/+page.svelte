<script lang="ts">
  import PageTitle from '#lib/components/page-title.svelte'
  import PostListHead from '#lib/components/post-list-head.svelte'
  import PostList from '#lib/components/post-list.svelte'
  import type {PageProps} from './$types'

  let {data}: PageProps = $props()
</script>

<PostListHead {...data} />

<PageTitle>{data.categoryName}</PageTitle>

<div class="relative z-10 mx-auto max-w-xl 2xl:max-w-2xl">
  <PostList {...data} showCategory={false} />
</div>

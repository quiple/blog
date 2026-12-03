<script lang="ts">
  import Toc from '#lib/components/mdx/Toc.svelte'
  import PageTitle from '#lib/components/page-title.svelte'

  const weights = [200, 300, 400, 500, 600] as const
  const japaneseWeights = [
    {name: 'Thin', value: 250},
    {name: 'Regular', value: 400},
    {name: 'Bold', value: 700},
  ] as const
  let comparisonSize = $state(32)
  let astrSample = $state('Ag 가나다')
  let japaneseSample = $state('あいう永')
  const sizes = [
    {name: 'xs', value: 12},
    {name: 'sm', value: 14},
    {name: 'base', value: 16},
    {name: 'lg', value: 18},
    {name: 'xl', value: 20},
    {name: '2xl', value: 24},
    {name: '3xl', value: 30},
    {name: '4xl', value: 36},
    {name: '5xl', value: 48},
    {name: '6xl', value: 60},
    {name: '7xl', value: 72},
    {name: '8xl', value: 96},
    {name: '9xl', value: 128},
  ] as const
</script>

<svelte:head>
  <title>Typography Storybook — quiple</title>
  <meta name="robots" content="noindex,nofollow,noarchive" />
</svelte:head>

<PageTitle>Typography Storybook</PageTitle>

<div class="mx-auto max-w-[96rem]">
  <header class="mb-8 border-b pb-6">
    <p class="max-w-2xl text-sm leading-6 text-muted-foreground">
      Astr의 라틴·한국어·일본어 조화를 굵기와 크기별로 확인하는 비공개 타입 스케일입니다.
    </p>
  </header>

  <section aria-labelledby="font-weight-pairs" class="mb-20">
    <div class="mb-6 border-b pb-4">
      <h2 id="font-weight-pairs" class="text-xl font-bold">Astr × LINE Seed JP 굵기 비교</h2>
      <p class="mt-2 text-sm leading-6 text-muted-foreground">
        각 카드의 일본어 굵기를 고정하고 Astr 200–600과 비교하세요. 같은 크기와 기준선에서 라틴·한국어와 일본어의 균형을
        확인할 수 있습니다.
      </p>
    </div>

    <div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <label class="grid gap-2 text-sm">
        <span>Astr 문구</span>
        <input
          type="text"
          bind:value={astrSample}
          class="min-w-0 rounded-lg border bg-background px-3 py-2 outline-ring focus-visible:outline-2"
        />
      </label>
      <label class="grid gap-2 text-sm">
        <span>LINE Seed JP 문구</span>
        <input
          type="text"
          lang="ja"
          bind:value={japaneseSample}
          class="min-w-0 rounded-lg border bg-background px-3 py-2 outline-ring focus-visible:outline-2"
        />
      </label>
      <label class="grid content-start gap-2 text-sm sm:col-span-2 lg:col-span-1">
        <span class="flex justify-between gap-2">
          <span>견본 크기</span>
          <output class="font-mono tabular-nums">{comparisonSize}px</output>
        </span>
        <input type="range" min="12" max="64" step="1" bind:value={comparisonSize} class="h-9 w-full accent-primary" />
      </label>
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      {#each japaneseWeights as japaneseWeight}
        <section aria-labelledby={`line-seed-weight-${japaneseWeight.value}`} class="min-w-0 rounded-xl border">
          <div class="border-b px-4 py-3">
            <h3 id={`line-seed-weight-${japaneseWeight.value}`} class="font-bold">
              LINE Seed JP {japaneseWeight.value}
            </h3>
            <p class="mt-1 text-xs text-muted-foreground">{japaneseWeight.name}</p>
          </div>
          <div class="overflow-x-auto">
            <div class="w-max min-w-full divide-y divide-border">
              {#each weights as weight}
                <div class="px-4 py-4">
                  <p class="mb-2 font-mono text-xs text-muted-foreground">Astr {weight}</p>
                  <p class="leading-relaxed whitespace-nowrap" style:font-size={`${comparisonSize}px`}>
                    <span class="astr-sample" lang="ko" style:font-weight={weight}>{astrSample}</span>
                    <span aria-hidden="true">&#8194;</span>
                    <span class="line-seed-sample" lang="ja" style:font-weight={japaneseWeight.value}
                      >{japaneseSample}</span
                    >
                  </p>
                </div>
              {/each}
            </div>
          </div>
        </section>
      {/each}
    </div>
  </section>

  <section class="mb-20 grid items-stretch gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] xl:gap-12">
    <article id="toc-story" class="min-w-0">
      <div class="min-h-screen border-b pt-8 first:pt-0">
        <p class="max-w-2xl text-muted-foreground">
          목차가 비활성화된 초기 상태입니다. 아래로 스크롤해 첫 번째 헤딩이 화면에 진입하는 순간을 확인할 수 있습니다.
        </p>
      </div>

      <section class="min-h-screen border-b py-8">
        <h2>목차 테스트 시작</h2>
        <p class="max-w-2xl text-muted-foreground">
          첫 번째 헤딩이 화면에 들어올 때 활성 항목이 정확히 하나만 표시되는지 확인하는 구간입니다.
        </p>
      </section>

      <section class="min-h-[70vh] border-b py-8">
        <h3>첫 번째 하위 단계</h3>
        <p class="max-w-2xl text-muted-foreground">
          2단계 헤딩으로 진입할 때 목차 경로가 자연스럽게 이어지는지 확인합니다.
        </p>
      </section>

      <section class="min-h-[70vh] border-b py-8">
        <h3>두 번째 하위 단계</h3>
        <p class="max-w-2xl text-muted-foreground">
          앞뒤 섹션이 한 화면에 함께 보일 때 여러 항목이 동시에 활성화되는지 확인합니다.
        </p>
      </section>

      <section class="min-h-[70vh] border-b py-8">
        <h2>두 번째 상위 단계</h2>
        <p class="max-w-2xl text-muted-foreground">
          다시 상위 단계로 이동할 때 목차 선의 들여쓰기와 활성 범위가 올바르게 전환되는지 확인합니다.
        </p>
      </section>

      <section class="min-h-[70vh] border-b py-8">
        <h3>경계 진입 확인</h3>
        <p class="max-w-2xl text-muted-foreground">
          헤딩이 화면 아래쪽 경계를 통과하는 순간 다음 항목이 너무 일찍 활성화되지 않는지 확인합니다.
        </p>
      </section>

      <section class="min-h-[70vh] border-b py-8">
        <h3>빠른 스크롤 확인</h3>
        <p class="max-w-2xl text-muted-foreground">
          빠르게 위아래로 스크롤해도 중간 항목이 잘못 활성화되거나 뒤늦게 따라오지 않는지 확인합니다.
        </p>
      </section>

      <section class="min-h-[70vh] py-8">
        <h2>목차 테스트 마무리</h2>
        <p class="max-w-2xl text-muted-foreground">
          마지막 섹션과 문서 하단에서 활성 상태가 안정적으로 유지되는지 확인하는 구간입니다.
        </p>
      </section>
    </article>

    <aside>
      <Toc selector="#toc-story" title="목차 테스트" />
    </aside>
  </section>

  <div class="space-y-16">
    {#each weights as weight}
      <section aria-labelledby={`weight-${weight}`}>
        <div class="mb-4 flex items-baseline gap-3 border-b pb-3">
          <h2 id={`weight-${weight}`} class="text-xl font-bold">Weight {weight}</h2>
          <span class="text-xs text-muted-foreground">font-weight: {weight}</span>
        </div>

        <div class="divide-y divide-border">
          {#each sizes as size}
            <div class="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-4 py-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
              <div class="pt-1 font-mono text-[11px] leading-4 text-muted-foreground tabular-nums">
                <div>{size.name}</div>
                <div>{size.value}px</div>
              </div>

              <div class="overflow-x-auto pb-1">
                <p
                  class="w-max min-w-full leading-[1.4] whitespace-nowrap"
                  style={`font-size: ${size.value}px; font-weight: ${weight};`}
                >
                  <span lang="en">Hamburgefontsiv 0123456789</span>
                  <span aria-hidden="true"> · </span>
                  <span>다람쥐 헌 쳇바퀴에 타고파</span>
                  <span aria-hidden="true"> · </span>
                  <span lang="ja">素早い狐は怠けた犬を飛び越える。</span>
                </p>
              </div>
            </div>
          {/each}
        </div>
      </section>
    {/each}
  </div>
</div>

<style>
  .astr-sample {
    font-family: Astr, sans-serif;
  }
  .line-seed-sample {
    font-family: 'LINE Seed JP', sans-serif;
  }
</style>

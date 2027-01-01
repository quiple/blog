import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {build} from 'vite'
import {documentLyrics} from './plugin.ts'

void test('annotations and mixed line timing fade with the native brightness layers', async () => {
  const player = fileURLToPath(new URL('../../src/lib/lyrics/document-player.ts', import.meta.url))
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    define: {'process.env.NODE_ENV': '"production"'},
    plugins: [
      documentLyrics(),
      {
        name: 'annotation-test',
        resolveId(id) {
          if (id.endsWith('annotation-test')) return '\0annotation-test'
        },
        load(id) {
          if (id === '\0annotation-test')
            return `import {DocumentLyricPlayer} from ${JSON.stringify(player)}; window.Player = DocumentLyricPlayer;`
        },
      },
    ],
    build: {write: false, minify: false, lib: {entry: 'annotation-test', formats: ['es']}},
  })
  const output = Array.isArray(result) ? result[0] : result
  if (!('output' in output)) throw Error('Missing bundle')
  const code = output.output.find((chunk) => chunk.type === 'chunk' && chunk.isEntry)
  if (!code || code.type !== 'chunk') throw Error('Missing entry')
  const css = output.output
    .flatMap((asset) => (asset.type === 'asset' && asset.fileName.endsWith('.css') ? [asset.source.toString()] : []))
    .join('\n')
  const browser = await chromium.launch()
  try {
    for (const spring of [true, false]) {
      const page = await browser.newPage()
      await page.setContent(`<style>${css}
      #host {width:800px} .lyric-player {--amll-lp-font-size:32px; --muted-foreground:#777}
      .amll-lyric-player {position:relative; contain:none; overflow:visible}
    </style><div id="host" class="lyric-player"></div>`)
      await page.addScriptTag({type: 'module', content: code.code})
      await page.waitForFunction(() => !!(window as any).Player)
      await page.evaluate((spring) => {
        const player = ((window as any).player = new (window as any).Player())
        document.querySelector('#host')!.append(player.getElement())
        player.setEnableSpring(spring)
        player.setAlignPosition(0)
        player.setOptimizeOptions({resetLineTimestamps: false, tryAdvanceStartTime: false})
        const line = (text: string, start: number, end: number, wordTimed: boolean, isBG = false) => ({
          words: [{word: text, startTime: start, endTime: end}],
          startTime: start,
          endTime: end,
          wordTimed,
          isBG,
          isDuet: false,
          translatedLyric: `${text} translation`,
          romanLyric: `${text} pronunciation`,
        })
        player.setLyricLines([
          line('First', 0, 4000, true),
          line('Second', 4000, 8000, true),
          line('Background', 4000, 8000, false, true),
          line('Plain', 8000, 12000, false),
        ])
        player.pause()
      }, spring)
      await page.waitForTimeout(500)
      const advance = (time: number, labels: string[]) =>
        page.evaluate(
          ({time, labels}) => {
            const player = (window as any).player
            const annotation = (text: string) =>
              [
                ...document.querySelectorAll<HTMLElement>(
                  '[data-amll-role="translation"], [data-amll-role="romanization"]',
                ),
              ].find((el) => el.textContent === text)!
            const elements = labels.map((label) =>
              label === 'Background' ? annotation('Background translation').parentElement! : annotation(label),
            )
            // Commit the previous state before changing the timeline in this same frame.
            elements.forEach((el) => getComputedStyle(el).opacity)
            player.resume()
            player.setCurrentTime(time, true)
            player.calcLayout('rebuild-view')
            player.update(0)
            const samples = elements.map((el) => {
              getComputedStyle(el).getPropertyValue('opacity')
              const transition = el
                .getAnimations()
                .find((a) => a instanceof CSSTransition && a.transitionProperty === 'opacity')
              if (!transition) return {label: labels[elements.indexOf(el)], duration: 0, values: []}
              const duration = Number(transition.effect!.getComputedTiming().duration)
              transition.pause()
              const values = [0, duration / 2, duration].map((time) => {
                transition.currentTime = time
                return Number(getComputedStyle(el).opacity)
              })
              transition.finish()
              return {label: labels[elements.indexOf(el)], duration, values}
            })
            const plain = annotation('Plain translation')
            return {
              samples,
              plainOpacity: getComputedStyle(plain).opacity,
              plainTransitions: plain.getAnimations().length,
            }
          },
          {time, labels},
        )
      const first = await advance(1000, ['First translation', 'First pronunciation'])
      const second = await advance(5000, [
        'First translation',
        'First pronunciation',
        'Second translation',
        'Second pronunciation',
        'Background',
      ])
      const last = await advance(9000, ['Second translation', 'Second pronunciation', 'Background'])
      for (const [samples, duration, from, to] of [
        [first.samples, 300, 0.2, 1],
        [second.samples.slice(0, 2), 450, 1, 0.2],
        [second.samples.slice(2), 300, 0.2, 1],
        [last.samples, 450, 1, 0.2],
      ] as const) {
        for (const sample of samples) {
          // Chromium can report fractional milliseconds even for integer CSS durations.
          assert.ok(Math.abs(sample.duration - duration) < 0.001, `${sample.label}: fade duration ${sample.duration}ms`)
          assert.ok(Math.abs(sample.values[0] - from) < 0.001)
          assert.ok(sample.values[1] > 0.2 && sample.values[1] < 1, `${sample.label}: must interpolate`)
          assert.ok(Math.abs(sample.values[2] - to) < 0.001)
        }
      }
      assert.equal(last.plainOpacity, '1', 'plain line timing keeps the native group fade')
      assert.equal(last.plainTransitions, 0, 'plain annotations must not fade twice')
      await page.evaluate(() => (window as any).player.dispose())
      await page.close()
    }
  } finally {
    await browser.close()
  }
})

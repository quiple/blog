import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {build} from 'vite'
import {toLyricLines} from '../../src/lib/lyrics/model.ts'
import {documentLyrics} from './plugin.ts'

void test('document adapter preserves native layout, annotations and mixed timing', async (t) => {
  const player = fileURLToPath(new URL('../../src/lib/lyrics/document-player.ts', import.meta.url))
  const native = fileURLToPath(new URL('../../src/routes/__amll-port/native.ts', import.meta.url))
  const library = fileURLToPath(new URL('../../src/lib/', import.meta.url))
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    define: {'process.env.NODE_ENV': '"production"'},
    resolve: {alias: {'#lib': library}},
    plugins: [
      documentLyrics(),
      {
        name: 'document-test',
        resolveId(id) {
          if (id.endsWith('document-test')) return '\0document-test'
        },
        load(id) {
          if (id === '\0document-test')
            return `import {DocumentLyricPlayer} from ${JSON.stringify(player)};
              import {compareNative} from ${JSON.stringify(native)};
              window.Player = DocumentLyricPlayer; window.compareNative = compareNative;`
        },
      },
    ],
    build: {write: false, minify: false, lib: {entry: 'document-test', formats: ['es']}},
  })
  const output = Array.isArray(result) ? result[0] : result
  if (!('output' in output)) throw Error('Missing bundle')
  const code = output.output.find((chunk) => chunk.type === 'chunk' && chunk.isEntry)
  if (!code || code.type !== 'chunk') throw Error('Missing entry')
  const css = output.output
    .flatMap((asset) => (asset.type === 'asset' && asset.fileName.endsWith('.css') ? [asset.source.toString()] : []))
    .join('\n')
  const source = await readFile('src/posts/lyric/unemployed.yaml', 'utf8')
  // Include an actual mixed Japanese background line, not only synthetic DOM.
  const {parseSongYaml} = await import('../../src/lib/lyrics/yaml.server.ts')
  const song = parseSongYaml(source, 'unemployed')
  const mixed = song.lines.find((line) => line.background?.text.includes('ナマケ'))!
  const emphasized = song.lines.find((line) => line.words?.some((word) => word.text === 'signed'))!
  const lines = toLyricLines(
    [
      {
        text: '歌声',
        time: [1, 4],
        words: [{text: '歌声', time: [1, 4], ruby: 'うたごえ', pronunciation: '우타고에'}],
        pronunciation: '우타고에',
        translation: '목소리',
      },
      {
        text: '弊社はもうお仕舞だね',
        time: [5, 8],
        words: [
          {text: '弊社', ruby: 'ここ'},
          {text: 'はもうお仕舞だね', pronunciation: '와모오오시마이다네'},
        ],
        pronunciation: '코코와모오오시마이다네',
        translation: '이제 끝이네',
      },
      mixed,
      emphasized,
    ],
    'ko',
    {lang: 'ja', pronunciationLang: 'ko'},
  )
  const browser = await chromium.launch()
  try {
    for (const width of [360, 800]) {
      await t.test(`${width}px: document geometry and native parity`, async () => {
        const page = await browser.newPage({viewport: {width: 1200, height: 900}})
        try {
          const errors: string[] = []
          page.on('pageerror', (error) => errors.push(error.message))
          await page.setContent(`<style>${css}
            body {font: 600 32px/1.5 sans-serif}
            #host {width: ${width}px}
            .lyric-player {--amll-lp-font-size:32px; --muted-foreground:#777}
            .amll-lyric-player {position:relative; contain:none; overflow:visible}
          </style><div id="host" class="lyric-player"></div>`)
          await page.addScriptTag({type: 'module', content: code.code})
          await page.waitForFunction(() => !!(window as any).Player)
          assert.equal(await page.evaluate(() => (window as any).compareNative()), 320)
          await page.evaluate((lines) => {
            const w = window as any
            const player = (w.player = new w.Player())
            document.querySelector('#host')!.append(player.getElement())
            player.setEnableSpring(false)
            player.setEnableBlur(false)
            player.setAlignPosition(0)
            player.setOptimizeOptions({resetLineTimestamps: false, tryAdvanceStartTime: false})
            player.setLyricLines(lines, 0)
          }, lines)
          await page.waitForTimeout(100)
          const states = await page.evaluate(() => {
            const player = (window as any).player
            player.calcLayout('rebuild-view')
            player.update(0)
            return player.currentLyricGroups.flatMap((group: any) =>
              [group.mainLine, group.bgLine].filter(Boolean).map((line: any) => {
                const el = line.getElement() as HTMLElement
                const animator = line.maskAnimator
                const dim = line.brightness.dim
                const rebuilt = line.updateMaskImageSync()
                return {
                  text: line
                    .getLine()
                    .words.map((word: any) => word.word)
                    .join(''),
                  lineTimed: line.isLineTimed,
                  brightness: line.brightness.enabled,
                  masked: !!el.querySelector('[style*="mask-image"]'),
                  floatAnimations: line.splittedWords.flatMap((word: any) => word.elementAnimations).length,
                  emphasized: line.splittedWords
                    .filter((word: any) => word.shouldEmphasize)
                    .map((word: any) => word.word),
                  roles: [...el.children]
                    .filter((child) => !child.hasAttribute('aria-hidden'))
                    .map((child) => (child as HTMLElement).dataset.amllRole),
                  languages: [el.children[0].getAttribute('lang'), el.children[1].getAttribute('lang')],
                  annotationsMuted: [...el.children]
                    .slice(1, 3)
                    .every((child) => child.classList.contains('text-muted-foreground')),
                  kana: [...el.children[0].querySelectorAll('[class*="_rubyWord"] > span > span')]
                    .map((span) => span.textContent)
                    .join(''),
                  stableMask: animator === line.maskAnimator && rebuilt === false,
                  stableBrightness: dim === line.brightness.dim,
                }
              }),
            )
          })
          assert.equal(states[0].lineTimed, false, 'explicitly timed single word keeps karaoke')
          assert.equal(states[0].masked, true)
          assert.equal(states[0].kana, 'うたごえ')
          assert.equal(states[1].lineTimed, true)
          assert.equal(states[1].kana, 'ここ')
          assert.ok(states.some((state: any) => state.text.includes('ナマケ')))
          assert.deepEqual(states.find((state: any) => state.text.includes('unsigned')).emphasized, ['un', 'signed'])
          for (const state of states) {
            assert.deepEqual(state.roles, ['main', 'romanization', 'translation'])
            assert.deepEqual(state.languages, ['ja', null]) // Korean inherits the page's language.
            assert.equal(state.annotationsMuted, true)
            assert.equal(state.stableMask, true, `${state.text}: unchanged geometry must reuse its mask`)
            assert.equal(
              state.stableBrightness,
              true,
              `${state.text}: unchanged geometry must reuse its brightness layer`,
            )
            if (state.lineTimed) {
              assert.equal(state.masked, false)
              assert.equal(state.floatAnimations, 0)
              assert.equal(state.brightness, false)
            }
          }
          const layout = await page.evaluate(() => {
            const p = (window as any).player
            const last = p.currentLyricGroups.at(-1)
            return {
              first: p.currentLyricGroups[0].top,
              height: parseFloat(p.element.style.height),
              bottom: last.top + p.lyricGroupSize.get(last)[1],
            }
          })
          assert.equal(layout.first, 0)
          assert.ok(Math.abs(layout.height - layout.bottom) < 0.001, 'document height includes the last row')
          await page.evaluate(() => {
            const p = (window as any).player
            p.setLyricLines(
              Array.from({length: 60}, (_, i) => ({
                startTime: i * 4000,
                endTime: (i + 1) * 4000,
                words: [
                  {word: 'First ', startTime: i * 4000, endTime: i * 4000 + 2000},
                  {word: 'second', startTime: i * 4000 + 2000, endTime: (i + 1) * 4000},
                ],
                translatedLyric: '',
                romanLyric: '',
                isBG: false,
                isDuet: false,
              })),
              120100,
            )
            p.resume()
          })
          // Native brightness copies retire after their 500ms outgoing fade.
          await page.waitForTimeout(550)
          const layers = await page.evaluate(() => {
            const p = (window as any).player
            p.calcLayout('playback-tick')
            p.update(0)
            return {
              mounted: p.currentLyricGroups.filter((group: any) => group.element.isConnected).length,
              copies: p.element.querySelectorAll('[data-amll-role="main"][aria-hidden]').length,
            }
          })
          assert.equal(layers.mounted, 60, 'all document rows remain mounted')
          assert.ok(layers.copies > 0 && layers.copies <= 5, 'brightness copies stay within the native window')
          const activeLines = await page.evaluate(() => {
            const p = (window as any).player
            p.setOptimizeOptions({cleanUnintentionalOverlaps: false})
            const row = (word: string, startTime: number, endTime: number) => ({
              words: [{word, startTime, endTime}],
              startTime,
              endTime,
              translatedLyric: '',
              romanLyric: '',
              isBG: false,
              isDuet: false,
            })
            p.setLyricLines([row('First', 1000, 3000), row('Second', 2000, 4000), row('Last', 5000, 6000)])
            const picked = [0, 1100, 2400, 3000, 4400, 5300, 7000, 2400, 5300].map(
              (time) => p.activeLine(time)?.querySelector('[data-amll-role="main"]')?.textContent,
            )
            p.setLyricLines([row('Replacement', 5000, 6000)])
            picked.push(p.activeLine(5300)?.querySelector('[data-amll-role="main"]')?.textContent)
            return picked
          })
          assert.deepEqual(activeLines, [
            undefined,
            'First',
            'First',
            'Second',
            undefined,
            'Last',
            undefined,
            'First',
            'Last',
            'Replacement',
          ])
          await page.evaluate(() => (window as any).player.dispose())
          assert.equal(await page.locator('.amll-lyric-player').count(), 0)
          assert.deepEqual(errors, [])
        } finally {
          await page.close()
        }
      })
    }
  } finally {
    await browser.close()
  }
})

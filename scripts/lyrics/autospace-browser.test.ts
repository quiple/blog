import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {svelte} from '@sveltejs/vite-plugin-svelte'
import {chromium} from 'playwright'
import {createServer, type Plugin} from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const entry = 'virtual:lyric-autospace-test'
const resolvedEntry = `\0${entry}`

void test('full lyrics preserve text and annotations while spacing word boundaries', async () => {
  const fixture: Plugin = {
    name: 'lyric-autospace-test-fixture',
    resolveId(id) {
      return id === entry ? resolvedEntry : undefined
    },
    load(id) {
      if (id !== resolvedEntry) return
      return `
        import {mount} from 'svelte'
        import LyricText from '/src/lib/components/lyrics/LyricText.svelte'

        const fixtures = {
          plain: {lang: 'ja', words: [{word: '日'}, {word: 'A'}, {word: '本'}]},
          annotated: {lang: 'ja', pronunciationLang: 'ko', words: [
            {word: '日', ruby: [{word: 'ひ'}], romanWord: '히'},
            {word: 'A', romanWord: '에이'},
            {word: '本', romanWord: '혼'},
          ], romanLyric: '히 에이 혼', translatedLyric: '해 A 책'},
          spaces: {lang: 'ja', words: [{word: '日 '}, {word: 'A'}, {word: '、'}, {word: '本'}]},
          korean: {lang: 'ko', words: [{word: '한'}, {word: 'A'}]},
        }
        for (const [id, line] of Object.entries(fixtures)) {
          const target = document.createElement('div')
          target.id = id
          document.body.append(target)
          mount(LyricText, {target, props: {line}})
        }
      `
    },
  }
  const server = await createServer({
    configFile: false,
    root,
    plugins: [fixture, svelte()],
    resolve: {alias: {'#lib': fileURLToPath(new URL('../../src/lib', import.meta.url))}},
    server: {host: '127.0.0.1', port: 0, strictPort: true},
  })
  let browser
  try {
    await server.listen()
    const address = server.httpServer?.address()
    assert.ok(address && typeof address === 'object')
    browser = await chromium.launch({headless: true})
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/`)
    await page.addStyleTag({
      content:
        'body {font: 40px sans-serif} .whitespace-pre-wrap {white-space: pre-wrap} .inline-flex {display: inline-flex} .flex-col {flex-direction: column} .align-baseline {vertical-align: baseline}',
    })
    await page.addScriptTag({type: 'module', url: `http://127.0.0.1:${address.port}/@id/${entry}`})
    await page.waitForSelector('#annotated ruby')

    assert.equal(await page.locator('#plain .lyric-autospace').count(), 2)
    assert.equal(await page.locator('#annotated .lyric-autospace').count(), 2)
    assert.equal(await page.locator('#spaces .lyric-autospace').count(), 0)
    assert.equal(await page.locator('#korean .lyric-autospace').count(), 0)
    assert.equal(await page.locator('#annotated ruby').textContent(), '日(ひ)')
    assert.match((await page.locator('#annotated').textContent()) ?? '', /히.*에이.*혼.*히 에이 혼.*해 A 책/)
    assert.deepEqual(await page.locator('#spaces .inline-flex > span:first-child').allTextContents(), [
      '日 ',
      'A',
      '、',
      '本',
    ])

    const before = await page.locator('#plain > span').evaluate((el) => el.getBoundingClientRect().width)
    await page.addStyleTag({content: '.lyric-autospace::before {content: none !important}'})
    const after = await page.locator('#plain > span').evaluate((el) => el.getBoundingClientRect().width)
    assert.ok(Math.abs(before - after - 10) < 0.1, `expected two 5px spaces, got ${before - after}px`)
  } finally {
    await browser?.close()
    await server.close()
  }
})

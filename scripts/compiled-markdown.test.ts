import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fontSamples} from '../src/lib/font-preview.ts'
import {parsePostSource} from './compiled-markdown.ts'

void test('post metadata is separate from the body and the Markdown round-trips exactly', () => {
  for (const newline of ['\n', '\r\n']) {
    const body = ['', '첫 문단', '---', '다음 문단', ''].join(newline)
    const header = ['---', 'title: "제목: 예시"', 'origDate: 2020-04-03', 'pubDate: 2026-09-04T18:36', '---', ''].join(
      newline,
    )
    const {frontmatter, data, content} = parsePostSource(header + body)
    assert.deepEqual(data, {title: '제목: 예시', origDate: '2020-04-03', pubDate: '2026-09-04T18:36'})
    assert.equal(content, body)
    assert.equal(frontmatter + content, header + body)
  }
})

void test('posts require a complete YAML header with a text title', () => {
  assert.throws(() => parsePostSource('---\ntitle: test\n'), /front matter/)
  assert.throws(() => parsePostSource('---\ntitle: 123\n---\n'), /title/)
})

void test('both specimen sizes include every available weight with editable, distinct text', () => {
  for (const [font, weights] of [
    ['astr', [200, 300, 400, 500, 600]],
    ['suifite', [100, 200, 300, 400, 500, 600, 700, 800, 900]],
  ] as const) {
    const elements = fontSamples(font)
    for (const size of ['big', 'mid']) {
      const rows = elements.filter((el) => el.properties.className?.includes(`font-preview-${size}`))
      assert.deepEqual(
        rows.map((row) => row.properties.style),
        weights.map((weight) => `font-weight: ${weight}`),
      )
      const texts = rows.map(({properties, children}) => {
        assert.equal(properties.contentEditable, 'plaintext-only')
        const [text] = children
        assert.ok(text.type === 'text' && text.value)
        return text.value
      })
      assert.equal(new Set(texts).size, weights.length)
    }
  }
})

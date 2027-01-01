import assert from 'node:assert/strict'
import {test} from 'node:test'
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

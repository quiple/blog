import assert from 'node:assert/strict'
import {test} from 'node:test'
import {needsLyricAutospace} from '../../src/lib/lyrics/autospace.ts'

void test('adds spacing at Japanese and Chinese ideograph and Latin or number boundaries', () => {
  for (const lang of ['ja', 'ja-JP', 'zh', 'zh-Hans', 'zh-TW']) {
    for (const [left, right] of [
      ['日本', 'ABC'],
      ['ABC', '日本'],
      ['かな', '2人'],
      ['2', 'カナ'],
      ['𠀀', 'A'],
      ['A', '𠀀'],
    ]) {
      assert.equal(needsLyricAutospace(left, right, lang), true, `${lang}: ${left}|${right}`)
    }
  }
})

void test('only examines the characters at the boundary', () => {
  for (const [left, right] of [
    ['', 'A'],
    ['日', ''],
    ['日 ', 'A'],
    ['日', ' A'],
    ['日\n', 'A'],
    ['日、', 'A'],
    ['日', '、A'],
    ['日本', '語'],
    ['AB', '12'],
  ]) {
    assert.equal(needsLyricAutospace(left, right, 'ja'), false, `${left}|${right}`)
  }
})

void test('does not add spacing for other or unspecified lyric languages', () => {
  for (const lang of ['ko', 'en', undefined]) {
    assert.equal(needsLyricAutospace('日本', 'ABC', lang), false, String(lang))
    assert.equal(needsLyricAutospace('한글', 'ABC', lang), false, String(lang))
  }
  assert.equal(needsLyricAutospace('한글', 'ABC', 'ja'), false)
})

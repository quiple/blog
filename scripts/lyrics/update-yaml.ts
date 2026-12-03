import {isMap, isScalar, isSeq, parseDocument, YAMLMap} from 'yaml'
import {mapYamlFields} from '../../src/lib/lyrics/yaml-fields.ts'
import {validateSongDocument} from '../../src/lib/lyrics/yaml.server.ts'
import type {SongLine} from '../../src/lib/lyrics/model.ts'
import type {ConversionMode, fromLRC} from './lrc.ts'

export type ImportedLine = ReturnType<typeof fromLRC>['lines'][number] & {background?: ImportedLine}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

let segmenter: Intl.Segmenter | undefined

/** Split the existing spelling at imported syllable boundaries without replacing its text. */
function splitOriginal(text: string, parts: string[]) {
  const imported = parts.join('')
  if (text === imported) return parts
  if (normalize(text) !== normalize(imported))
    throw Error('원문이 달라 음절을 대응시킬 수 없습니다. 원문을 확인하세요.')
  const boundaries = new Map<number, number>()
  let length = 0
  segmenter ??= new Intl.Segmenter(undefined, {granularity: 'grapheme'})
  for (const {segment, index} of segmenter.segment(text)) {
    const normalized = normalize(segment)
    if (normalized) boundaries.set(length, index)
    length += normalized.length
  }
  let start = 0
  let consumed = 0
  return parts.map((part, i) => {
    consumed += normalize(part).length
    const end = i === parts.length - 1 ? text.length : boundaries.get(consumed)
    if (end === undefined || end <= start) throw Error('기존 원문에서 음절 경계를 찾을 수 없습니다.')
    const result = text.slice(start, end)
    start = end
    return result
  })
}

export function updateLyricsYaml(
  source: string,
  converted: {lines: ImportedLine[]},
  force = false,
  mode: ConversionMode = 'auto',
  replaceText = false,
) {
  const doc = parseDocument(source, {version: '1.2', uniqueKeys: true})
  const original = validateSongDocument(doc, '갱신 대상')
  const lines = doc.get('lines')
  if (!isSeq(lines) || lines.items.length !== converted.lines.length)
    throw Error('기존 곡과 변환 가사의 행 수가 다릅니다. 번역 대응을 확인하세요.')
  function updateLine(node: unknown, old: SongLine, line: ImportedLine, i: number) {
    const text = line.words?.map((w) => w.text).join('') ?? line.text ?? ''
    if (!replaceText && !force && normalize(old.text) !== normalize(text))
      throw Error(`${i + 1}행 원문이 다릅니다. 대응하는 행이 맞다면 --force로 갱신하세요.`)
    if (isScalar(node) && typeof node.value === 'string') {
      const entry = new YAMLMap()
      entry.set('text', node)
      node = entry
    }
    if (!isMap(node)) throw Error(`${i + 1}행은 객체 형식이어야 합니다.`)
    const words = node.get('words')
    if (replaceText) {
      if (line.words) {
        const imported = doc.createNode(mapYamlFields(line.words, 'write'))
        if (!isSeq(imported)) throw Error('단어 목록이 필요합니다.')
        if (isSeq(words) && old.words && normalize(old.text) === normalize(text)) {
          const pronunciations = new Map<string, YAMLMap>()
          let offset = 0
          old.words.forEach((word, index) => {
            const start = offset
            offset += normalize(word.text).length
            const node = words.items[index]
            if (isMap(node)) pronunciations.set(`${start}:${offset}`, node)
          })
          offset = 0
          line.words.forEach((word, index) => {
            const start = offset
            offset += normalize(word.text).length
            const previous = pronunciations.get(`${start}:${offset}`)
            const entry = imported.items[index]
            if (previous?.has('pr') && isMap(entry)) entry.set('pr', previous.get('pr', true))
          })
        }
        node.set('words', imported)
        node.delete('text')
      } else {
        node.set('text', text)
        node.delete('words')
      }
    } else if (mode === 'line') {
      if (
        isSeq(words) &&
        old.words?.some((word) => word.pronunciation || word.ruby || word.obscene || word.emptyBeat)
      ) {
        for (const word of words.items) {
          if (!isMap(word)) throw Error('단어 객체가 필요합니다.')
          word.set('time', doc.createNode(line.time))
          const ruby = word.get('ruby')
          if (isSeq(ruby))
            for (const part of ruby.items) {
              if (isMap(part) && part.has('time')) part.set('time', doc.createNode(line.time))
            }
        }
      } else {
        if (isSeq(words)) node.set('text', old.text)
        node.delete('words')
      }
    } else if (isSeq(words)) {
      if (!line.words || words.items.length !== line.words.length)
        throw Error(`${i + 1}행의 단어 구분이 달라 타이밍을 대응시킬 수 없습니다.`)
      line.words.forEach((word, j) => {
        const entry = words.items[j]
        if (!isMap(entry)) throw Error('단어 객체가 필요합니다.')
        if (!force && normalize(String(entry.get('text') ?? '')) !== normalize(word.text))
          throw Error(`${i + 1}행 ${j + 1}번째 단어가 다릅니다. 대응하는 단어가 맞다면 --force로 갱신하세요.`)
        entry.set('time', doc.createNode(word.time))
      })
    } else if (line.words) {
      const texts = splitOriginal(
        old.text,
        line.words.map((word) => word.text),
      )
      const imported = doc.createNode(line.words.map((word, j) => ({text: texts[j], time: word.time})))
      const originalText = node.get('text', true)
      if (isScalar(originalText)) {
        imported.commentBefore = originalText.commentBefore
        imported.comment = originalText.comment
      }
      node.set('words', imported)
      node.delete('text')
    }
    node.set('time', doc.createNode(line.time))
    if (line.background) {
      const background = line.background
      const previous = old.background ?? {
        text: background.words?.map((word) => word.text).join('') ?? background.text ?? '',
      }
      const existing = node.get('background', true) ?? doc.createNode({text: previous.text})
      node.set('background', updateLine(existing, previous, background, i))
    }
    return node
  }
  converted.lines.forEach((line, i) => {
    lines.items[i] = updateLine(lines.items[i], original.lines[i], line, i)
  })
  return doc
}

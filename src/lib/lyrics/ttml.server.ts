import {TTMLGenerator, type LyricLine, type SubLyricContent} from '@applemusic-like-lyrics/ttml'
import {DOMImplementation, XMLSerializer, type Document} from '@xmldom/xmldom'
import {milliseconds, type Annotation, type Song, type SongLine} from './model.ts'

const tt = 'http://www.w3.org/ns/ttml'
const domImplementation = new DOMImplementation()
const serializer = new XMLSerializer()

export function songTTML(song: Song, artists: string[] = []): string {
  const annotations = (value: Annotation | undefined): SubLyricContent[] =>
    Object.entries(typeof value === 'string' ? {ko: value} : (value ?? {})).map(([language, text]) => ({
      language,
      text,
    }))
  function convert(line: SongLine): LyricLine {
    const startTime = line.time ? milliseconds(line.time[0]) : 0
    const endTime = line.time ? milliseconds(line.time[1]) : 0
    const romanizations = annotations(line.pronunciation)
    const wordPronunciations = new Map<string, NonNullable<SubLyricContent['words']>>()
    const words = line.words?.map((word) => {
      const start = word.time ? milliseconds(word.time[0]) : startTime
      const end = word.time ? milliseconds(word.time[1]) : endTime
      const pronunciation = word.pronunciation
      if (pronunciation !== undefined) {
        for (const [language, text] of typeof pronunciation === 'string'
          ? [['ko', pronunciation]]
          : Object.entries(pronunciation)) {
          const part = {text, startTime: start, endTime: end}
          const parts = wordPronunciations.get(language)
          if (parts) parts.push(part)
          else wordPronunciations.set(language, [part])
        }
      }
      const ruby = word.ruby
      return {
        text: word.text,
        startTime: start,
        endTime: end,
        obscene: word.obscene,
        emptyBeat: word.emptyBeat,
        ruby:
          typeof ruby === 'string'
            ? [{text: ruby, startTime: start, endTime: end}]
            : ruby?.map((part) => ({
                text: part.text,
                startTime: part.time ? milliseconds(part.time[0]) : start,
                endTime: part.time ? milliseconds(part.time[1]) : end,
              })),
      }
    })
    for (const [language, words] of wordPronunciations) {
      const existing = romanizations.find((entry) => entry.language === language)
      if (existing) existing.words = words
      else romanizations.push({language, text: words.map((word) => word.text).join(' '), words})
    }
    return {
      text: line.text,
      startTime,
      endTime,
      agentId: line.duet ? 'v2' : 'v1',
      translations: annotations(line.translation),
      romanizations,
      words,
      backgroundVocal: line.background ? convert(line.background) : undefined,
    }
  }
  return TTMLGenerator.generate(
    {
      metadata: {
        title: [song.title],
        artist: artists,
        language: song.lang,
        timingMode: song.lines.some((line) => line.words || line.background?.words) ? 'Word' : 'Line',
        agents: {
          v1: {id: 'v1', type: 'person'},
          ...(song.lines.some((line) => line.duet) ? {v2: {id: 'v2', type: 'person'}} : {}),
        },
      },
      lines: song.lines.map(convert),
    },
    {
      domImplementation,
      xmlSerializer: {
        serializeToString(node) {
          // The injected DOM implementation produces an xmldom document.
          const doc = node as Document
          const root = doc.documentElement!
          root.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns', tt)
          root.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
          // Untimed paragraphs keep 0/0 for TTML editors. Remove container
          // timing so paragraph offsets are interpreted as absolute times.
          for (const body of root.getElementsByTagName('body')) {
            body.removeAttribute('dur')
            for (const div of body.getElementsByTagName('div')) {
              div.removeAttribute('begin')
              div.removeAttribute('end')
            }
          }
          return serializer.serializeToString(doc)
        },
      },
    },
  )
}

import type {LyricDisplayLine, Song, SongLine} from './model.ts'

export type LyricPageSong = Pick<
  Song,
  'title' | 'titleLang' | 'titleTranslation' | 'year' | 'lang' | 'pronunciationLang' | 'offsets' | 'example'
> & {lines: LyricDisplayLine[]}

function displayLine(line: SongLine): LyricDisplayLine {
  if (!line.words && !line.background) return line
  const {text, background, ...rest} = line
  return {
    ...rest,
    // The normalized text duplicates the words and is only used for plain lines.
    ...(!line.words && {text}),
    ...(background && {background: displayLine(background)}),
  }
}

export function getLyricPageSong(song: Song): LyricPageSong {
  const {title, titleLang, titleTranslation, year, lang, pronunciationLang, offsets, example, lines} = song
  return {
    title,
    titleLang,
    titleTranslation,
    year,
    lang,
    pronunciationLang,
    offsets,
    example,
    lines: lines.map(displayLine),
  }
}

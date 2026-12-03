import {milliseconds, type Song, type SourceKey} from './model.ts'

type TimelineSource = Pick<Song, 'offsets'>

export function sourceOffset(song: TimelineSource, key: SourceKey) {
  return milliseconds(song.offsets?.[key] ?? 0)
}

export function canPlayTime(song: TimelineSource, key: SourceKey, lyricTime: number, duration = 0) {
  return duration <= 0 || lyricTime + sourceOffset(song, key) < duration
}

export function switchPosition(song: TimelineSource, target: SourceKey, lyricTime: number, duration = 0) {
  const offset = sourceOffset(song, target)
  const restarted = !(duration <= 0 || lyricTime + offset < duration)
  return {position: Math.max(0, (restarted ? 0 : lyricTime) + offset), restarted}
}

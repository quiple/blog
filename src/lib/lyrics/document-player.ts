import {DomLyricPlayer} from 'virtual:amll-document'
import '@applemusic-like-lyrics/core/style.css'
import './document-player.css'

/** Document-coordinate accessors; rendering is provided by AMLL with the document patch. */
export class DocumentLyricPlayer extends DomLyricPlayer {
  declare layoutVersion: number
  declare hasStarted: boolean
  declare interludeTop: number
  declare interlude: {startTime: number; endTime: number; anchorLineIndex: number; isNextDuet: boolean} | undefined
  private lookupIndex = 0
  private lookupTime = -Infinity

  override rebuildLyricView(initialTime?: number) {
    this.lookupIndex = 0
    this.lookupTime = -Infinity
    super.rebuildLyricView(initialTime)
  }

  resetPlayback() {
    if (!this.hasStarted) return
    this.hasStarted = false
    void this.calcLayout('config-change')
  }

  activeLine(time: number) {
    if (Number.isFinite(time)) {
      // Groups are sorted by start time. During forward playback, expired rows
      // cannot become active again, even when intervals overlap.
      if (time < this.lookupTime) this.lookupIndex = 0
      this.lookupTime = time
      while (this.lookupIndex < this.currentLyricGroups.length) {
        const {mainLine} = this.currentLyricGroups[this.lookupIndex]
        const {startTime, endTime} = mainLine.getLine()
        if (startTime > time) break
        if (time < endTime) return mainLine.getElement()
        this.lookupIndex++
      }
    }
    return this.interlude ? this.interludeDots.getElement() : undefined
  }

  documentTop() {
    return this.getElement().getBoundingClientRect().top + window.scrollY
  }

  lineTop(line: HTMLElement, exactInterlude = false, documentTop = this.documentTop()) {
    const group = line.parentElement ? this.lyricGroupElementMap.get(line.parentElement) : undefined
    // Match the next main line's anchor, including its inset inside the group.
    // The native dots themselves sit 0.4em inside the interlude slot.
    const nextLine = this.interlude
      ? this.currentLyricGroups[this.interlude.anchorLineIndex + 1]?.mainLine.getElement()
      : undefined
    const top = group
      ? group.top + line.offsetTop
      : exactInterlude
        ? this.interludeTop
        : this.interludeTop - (this.baseFontSize || 24) * 0.4 + (nextLine?.offsetTop ?? 0)
    return documentTop + top
  }

  alignmentLine(line: HTMLElement) {
    // Follow the next line's layout spring while the interlude opens its gap.
    return this.interlude && line === this.interludeDots.getElement()
      ? (this.currentLyricGroups[this.interlude.anchorLineIndex + 1]?.mainLine.getElement() ?? line)
      : line
  }

  refreshMasks() {
    for (const group of this.currentLyricGroups) {
      group.mainLine.updateMaskImageSync()
      group.bgLine?.updateMaskImageSync()
    }
  }

  lastLine() {
    return this.currentLyricGroups.at(-1)?.mainLine.getElement()
  }
}

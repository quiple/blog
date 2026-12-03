// PCM correlation at 4 kHz; all offsets use target time minus reference time.
export const sampleRate = 4000
const hop = 40
function envelope(pcm: Float32Array) {
  const result = new Float32Array(Math.floor(pcm.length / hop))
  for (let i = 0; i < result.length; i++) {
    let sum = 0
    for (let j = 0; j < hop; j++) sum += pcm[i * hop + j] ** 2
    result[i] = Math.log(1e-7 + sum / hop)
  }
  return result
}
/** Reuse the reference window's statistics across all candidate offsets. */
function prepareCorrelation(reference: Float32Array, start: number, length: number) {
  let x = 0,
    xx = 0
  for (let j = 0; j < length; j += 2) {
    const sample = reference[start + j]
    x += sample
    xx += sample * sample
  }
  const n = Math.ceil(length / 2)
  const variance = xx - (x * x) / n
  return (target: Float32Array, offset: number) => {
    let y = 0,
      yy = 0,
      xy = 0
    for (let j = 0; j < length; j += 2) {
      const sample = target[offset + j]
      y += sample
      yy += sample * sample
      xy += reference[start + j] * sample
    }
    const denominator = Math.sqrt(Math.max(0, variance * (yy - (y * y) / n)))
    return denominator > 1e-10 ? (xy - (x * y) / n) / denominator : 0
  }
}
export function compareAudio(reference: Float32Array, target: Float32Array) {
  const a = envelope(reference),
    b = envelope(target)
  const length = Math.min(800, Math.floor(Math.min(a.length, b.length) / 3))
  if (length < 200) throw new Error('비교하려면 양쪽에 최소 6초의 오디오가 필요합니다.')
  const scores = new Float64Array(b.length - length + 1)
  type Match = {at: number; offset: number; score: number}
  function match(start: number): Match | undefined {
    let best = -1,
      bestIndex = 0
    const envelopeCorrelation = prepareCorrelation(a, start, length)
    for (let i = 0; i < scores.length; i++) {
      const score = envelopeCorrelation(b, i)
      scores[i] = score
      if (score > best) {
        best = score
        bestIndex = i
      }
    }
    let alternative = -1
    for (let i = 0; i < scores.length; i++) {
      if (Math.abs(i - bestIndex) > 50) alternative = Math.max(alternative, scores[i])
    }
    if (best < 0.65 || best - alternative < 0.025) return
    let fineScore = 0,
      fineIndex = bestIndex * hop
    const samples = length * hop
    const pcmCorrelation = prepareCorrelation(reference, start * hop, samples)
    for (
      let i = Math.max(0, fineIndex - 160), end = Math.min(target.length - samples, fineIndex + 160);
      i <= end;
      i++
    ) {
      const score = Math.abs(pcmCorrelation(target, i))
      if (score > fineScore) {
        fineScore = score
        fineIndex = i
      }
    }
    // Different masters/codecs can preserve the energy envelope but change phase.
    // Keep only unique envelope matches; the independent probes below must still
    // agree within 25 ms. Envelope-only offsets have 10 ms resolution.
    if (fineScore < 0.35) return {at: start / 100, offset: (bestIndex - start) / 100, score: best}
    return {at: start / 100, offset: (fineIndex - start * hop) / sampleRate, score: fineScore}
  }
  function scan(from: number, to: number) {
    return [0.05, 0.25, 0.45, 0.65, 0.85]
      .map((fraction) => match(Math.floor(from + (to - from) * fraction)))
      .filter((value): value is Match => value !== undefined)
  }
  let matches = scan(0, Math.min(a.length, b.length) - length)
  // A long intro leaves some initial probes outside the shared audio. Use a
  // consensus only to locate that overlap, then independently verify across it.
  const cluster = matches
    .map((candidate) => matches.filter((other) => Math.abs(other.offset - candidate.offset) <= 0.025))
    .sort((left, right) => right.length - left.length)[0]
  if (cluster && cluster.length >= 2 && (matches.length < 3 || cluster.length !== matches.length)) {
    const offsets = cluster.map((value) => value.offset).sort((left, right) => left - right)
    const shift = offsets[Math.floor(offsets.length / 2)] * 100
    const from = Math.ceil(Math.max(0, -shift))
    const to = Math.floor(Math.min(a.length, b.length - shift) - length)
    if (to - from >= length * 2) matches = scan(from, to)
  }
  const ordered = matches.map((match) => match.offset).sort((a, b) => a - b)
  const spread = ordered.length ? ordered.at(-1)! - ordered[0] : Infinity
  const stable = matches.length >= 3 && spread <= 0.025
  return {
    matches,
    stable,
    offset: stable ? Math.round(ordered[Math.floor(ordered.length / 2)] * 1000) / 1000 : undefined,
  }
}

const ideograph = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const western = /[\p{Script=Latin}\p{Number}]/u
const autospaceLanguages = /^(ja|zh)(-|$)/i

/** Match the synced player's spacing where atomic word boxes interrupt text-autospace. */
export function needsLyricAutospace(left: string, right: string, lang?: string): boolean {
  if (!left || !right || !autospaceLanguages.test(lang ?? '')) return false

  const end = left.length - 1
  const trailing = left.charCodeAt(end)
  const leading = left.charCodeAt(end - 1)
  // Keep supplementary-plane characters together at the word boundary.
  const last =
    0xdc00 <= trailing && trailing <= 0xdfff && 0xd800 <= leading && leading <= 0xdbff ? left.slice(end - 1) : left[end]
  const first = String.fromCodePoint(right.codePointAt(0)!)
  return (ideograph.test(last) && western.test(first)) || (western.test(last) && ideograph.test(first))
}

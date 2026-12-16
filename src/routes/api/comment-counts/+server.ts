import {json} from '@sveltejs/kit'
import {GISCUS_CATEGORY, GISCUS_DISCUSSION_NUMBERS, GISCUS_REPO} from '#lib/constants.js'
import type {RequestHandler} from './$types'

type Discussion = {
  number: number
  title: string
  html_url: string
  comments: number
  category: {name: string}
}

const termsByNumber = new Map(Object.entries(GISCUS_DISCUSSION_NUMBERS).map(([term, number]) => [number, term]))

async function resolveCount(term: string, matches: Discussion[], signal: AbortSignal) {
  const discussionNumber = GISCUS_DISCUSSION_NUMBERS[term]
  if (discussionNumber !== undefined) return matches.find(({number}) => number === discussionNumber)?.comments ?? null
  if (matches.length === 1) return matches[0].comments

  // Match the widget's choice when multiple discussions have the same title.
  const url = new URL('https://giscus.app/api/discussions')
  url.search = new URLSearchParams({
    repo: GISCUS_REPO,
    category: GISCUS_CATEGORY,
    term,
    number: '0',
    first: '1',
  }).toString()
  try {
    const response = await fetch(url, {signal})
    if (!response.ok) return null
    const {discussion} = (await response.json()) as {discussion?: {url: string}}
    return matches.find(({html_url}) => html_url === discussion?.url)?.comments ?? null
  } catch {
    return null
  }
}

async function getCommentCounts() {
  const discussions = new Map<string, Discussion[]>(Object.keys(GISCUS_DISCUSSION_NUMBERS).map((term) => [term, []]))
  const signal = AbortSignal.timeout(6000)
  const url = new URL(`https://api.github.com/repos/${GISCUS_REPO}/discussions?per_page=100`)
  for (let page = 1; ; page++) {
    url.searchParams.set('page', String(page))
    const response = await fetch(url, {
      headers: {accept: 'application/vnd.github+json', 'user-agent': 'quiple-blog'},
      signal,
    })
    if (!response.ok) throw new Error(`GitHub Discussions returned ${response.status}`)
    const entries = (await response.json()) as Discussion[]
    if (!Array.isArray(entries)) throw new Error('Invalid GitHub Discussions response')
    for (const entry of entries) {
      if (typeof entry?.category?.name !== 'string') throw new Error('Missing GitHub discussion category')
      if (entry.category?.name !== GISCUS_CATEGORY) continue
      if (typeof entry.title !== 'string' || !Number.isSafeInteger(entry.comments) || entry.comments < 0) {
        throw new Error('Invalid GitHub discussion count')
      }
      const term = termsByNumber.get(entry.number) ?? entry.title
      const matches = discussions.get(term)
      if (matches) matches.push(entry)
      else discussions.set(term, [entry])
    }
    if (!response.headers.get('link')?.includes('rel="next"')) break
  }

  const entries = await Promise.all(
    [...discussions].map(async ([term, matches]) => [term, await resolveCount(term, matches, signal)] as const),
  )
  return Object.fromEntries(entries)
}

export const GET: RequestHandler = async ({url}) => {
  const cache = (globalThis.caches as (CacheStorage & {default?: Cache}) | undefined)?.default
  const key = new Request(new URL(url.pathname, url.origin))
  const cached = await cache?.match(key).catch(() => undefined)
  if (cached) return cached

  const counts = await getCommentCounts().catch(() => null)
  const response = json(counts, {
    headers: {'cache-control': counts ? 'public, max-age=300, s-maxage=900' : 'public, max-age=60'},
  })
  if (cache) await cache.put(key, response.clone()).catch(() => {})
  return response
}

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

type GiscusDiscussion = {
  url: string
  totalCommentCount: number
  totalReplyCount: number
  pageInfo: {hasNextPage: boolean; endCursor: string | null}
}

type CommentCounts = Record<string, number | null>

const termsByNumber = new Map(Object.entries(GISCUS_DISCUSSION_NUMBERS).map(([term, number]) => [number, term]))

async function getGiscusDiscussion(params: URLSearchParams, signal: AbortSignal) {
  const url = new URL('https://giscus.app/api/discussions')
  url.search = params.toString()
  url.searchParams.set('repo', GISCUS_REPO)
  url.searchParams.set('category', GISCUS_CATEGORY)
  const response = await fetch(url, {signal})
  if (!response.ok) throw new Error(`giscus returned ${response.status}`)
  const {discussion} = (await response.json()) as {discussion?: GiscusDiscussion}
  if (!discussion) throw new Error('Missing giscus discussion')
  return discussion
}

async function resolveCount(term: string, matches: Discussion[], signal: AbortSignal) {
  const discussionNumber = GISCUS_DISCUSSION_NUMBERS[term]
  if (discussionNumber !== undefined) return matches.find(({number}) => number === discussionNumber)?.comments ?? null
  if (matches.length === 1) return matches[0].comments

  // Match the widget's choice when multiple discussions have the same title.
  try {
    const discussion = await getGiscusDiscussion(new URLSearchParams({term, number: '0', first: '1'}), signal)
    return matches.find(({html_url}) => html_url === discussion.url)?.comments ?? null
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

async function getGiscusCount(number: number, signal: AbortSignal) {
  const params = new URLSearchParams({number: String(number), first: '20'})
  const {totalCommentCount, totalReplyCount, pageInfo} = await getGiscusDiscussion(params, signal)
  let replies = totalReplyCount
  let page = pageInfo
  while (page.hasNextPage) {
    const cursor = page.endCursor
    if (!cursor || cursor === params.get('after')) throw new Error('Invalid giscus reply cursor')
    params.set('after', cursor)
    const next = await getGiscusDiscussion(params, signal)
    replies += next.totalReplyCount
    page = next.pageInfo
  }
  return totalCommentCount + replies
}

async function getKnownCommentCounts() {
  const signal = AbortSignal.timeout(6000)
  const entries = await Promise.all(
    [...termsByNumber].map(async ([number, term]) => {
      const count = number === undefined ? null : await getGiscusCount(number, signal).catch(() => null)
      return [term, count] as const
    }),
  )
  return entries.some(([, count]) => count !== null) ? Object.fromEntries(entries) : null
}

function countsResponse(counts: CommentCounts | null) {
  return json(counts, {
    status: counts ? 200 : 503,
    headers: {'cache-control': 'no-store'},
  })
}

export const GET: RequestHandler = async ({url}) => {
  const cache = (globalThis.caches as (CacheStorage & {default?: Cache}) | undefined)?.default
  const key = new Request(new URL('/api/comment-counts/edge', url.origin))
  const cached = await cache
    ?.match(key)
    .then((response) => response?.json())
    .catch(() => undefined)
  if (cached !== undefined) return countsResponse(cached)

  let ttl = 900
  const counts = await getCommentCounts().catch(async (error) => {
    console.warn('[comment-counts] GitHub lookup failed', error)
    const known = await getKnownCommentCounts()
    ttl = known ? 300 : 60
    return known
  })
  if (cache) {
    const response = json(counts, {headers: {'cache-control': `public, max-age=${ttl}`}})
    await cache.put(key, response).catch(() => {})
  }
  return countsResponse(counts)
}

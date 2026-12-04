// Provider Manager: the single server-side gateway for manga content.
// React never talks to a provider directly — it consumes normalized shapes
// through the /api/manga/* endpoints, and opaque ids like "allmanga:<ref>".
//
// List endpoints (search/trending/latest) query EVERY provider in parallel and
// merge the results, so a title that only exists on one provider still shows up.
// Single-item operations (detail/chapters/pages/lookup) route by opaque id or
// fall back through the readable providers (Kitsu adds lookup coverage only,
// since it has no reader). More adapters can be added to the registry without
// touching the API layer.

import * as mangadex from './mangadex.js'
import * as comick from './comick.js'
import * as allmanga from './allmanga.js'
import * as asurascans from './asurascans.js'
import * as mangapill from './mangapill.js'
import * as atsu from './atsu.js'
import * as lunarx from './lunarx.js'
import * as kitsu from './kitsu.js'
import { normalizeTitle, titleScore, encodeHeaders } from './util.js'
import { validPageUrls } from './interface.js'
import { rememberProvider, rememberedProvider } from './prefs.js'

// Every adapter is normalized onto the shared interface (interface.js) so the
// manager can route and fall back between providers uniformly.
const PROVIDERS = {
  mangadex: mangadex.provider,
  comick: comick.provider,
  allmanga: allmanga.provider,
  asurascans: asurascans.provider,
  mangapill: mangapill.provider,
  atsu: atsu.provider,
  lunarx: lunarx.provider,
  kitsu: kitsu.provider,
}
// Only providers that can serve a manga end to end are fanned out. The others
// stay registered above so older ids still resolve, but they are out of every
// automatic list/fallback:
//   - atsu     answers Cloudflare 403 to every request from a datacenter IP;
//   - lunarx   no longer accepts API connections at all (7-10s of hanging per
//              call, which is what stretched list requests to ~20s);
//   - comick   has open /v1.0/search but Cloudflare-challenges /comic/* and
//              /chapter/*, so its cards showed up in lists and then dead-ended
//              on detail, chapters and pages;
//   - allmanga returns metadata and chapter lists but its reader answers
//              NEED_CAPTCHA, so an AllManga-only title could never be read
//              (the cross-provider page fallback only rescues the ~2 in 6 that
//              also exist on a readable source).
const FALLBACK_ORDER = ['mangadex', 'asurascans', 'mangapill']

// ── Cover proxying ────────────────────────────────────────────
// Chrome refuses several provider cover hosts when they are loaded straight
// from our origin (MangaDex, Atsu and LunarX all fail with
// ERR_BLOCKED_BY_ORB; Asura's CDN answers 403 without its site Referer), which
// left cards showing initials placeholders. Every cover goes through the media
// proxy instead, tagged with that provider's own site as Referer.
const COVER_REFERER = {
  comick: 'https://comick.io/',
  asurascans: 'https://asurascans.com/',
  mangapill: 'https://mangapill.com/',
  atsu: 'https://atsu.moe/',
  allmanga: 'https://allmanga.to/',
  lunarx: 'https://lunarx.to/',
  kitsu: 'https://kitsu.io/',
}
const COVER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
// MangaDex answers browser-like User-Agents with a bot challenge page (302 to
// /edge/challenge), so its covers are fetched with a plain client UA instead.
const COVER_UA_OVERRIDE = { mangadex: 'MangaReader/1.0' }

function proxyCover(url, providerName) {
  const s = String(url || '')
  if (!s || s.startsWith('/api/media/proxy?') || !/^https?:\/\//i.test(s)) return url
  let referer = COVER_REFERER[providerName]
  if (!referer) {
    try { referer = `${new URL(s).origin}/` } catch { referer = '' }
  }
  const userAgent = COVER_UA_OVERRIDE[providerName] || COVER_UA
  const headers = encodeHeaders({ Referer: referer, 'User-Agent': userAgent })
  return `/api/media/proxy?url=${encodeURIComponent(s)}&h=${headers}`
}

// Rewrites covers on a single-manga or list response, using each item's own
// provider so a merged list keeps the right Referer per host.
function withProxiedCovers(res) {
  if (!res || !res.data) return res
  const one = (item) =>
    item && item.coverImage
      ? { ...item, coverImage: proxyCover(item.coverImage, item.provider) }
      : item
  return Array.isArray(res.data)
    ? { ...res, data: res.data.map(one) }
    : { ...res, data: one(res.data) }
}
const MERGE_ORDER = ['mangadex', 'asurascans', 'mangapill']

// Parallel fan-out needs a hard ceiling. Providers answer in ~0.3-1s, so a
// provider still silent after this long is stalled (dead host, hung TLS
// handshake, Cloudflare challenge) and must not hold up the merged list that
// every other provider has already produced.
const LIST_BUDGET_MS = 6000
const SEARCH_BUDGET_MS = 5000
const READ_BUDGET_MS = 10000
// Chapter lists can legitimately take longer (ComicK pages through its whole
// catalog), so they get a looser ceiling — still bounded, so a stalled provider
// cannot hold the reader hostage.
const CHAPTER_BUDGET_MS = 15000

const NO_PAGES = { pages: [], pagesSd: [], hash: null, baseUrl: null }

function withBudget(promise, ms, label, fallback = { data: [], total: 0 }) {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      console.warn(`[manga] ${label} exceeded ${ms}ms budget`)
      resolve(fallback)
    }, ms)
    promise.then(
      (value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

// Cross-link lookups additionally fall back to Kitsu (metadata only, no reader)
// as a last resort so obscure titles still surface as manga info.
const LOOKUP_ORDER = [...FALLBACK_ORDER, 'kitsu']

// `mangadex:<uuid>`, `comick:<hid>`, `allmanga:<ref>`, `asurascans:<slug>`,
// `mangapill:<id>`, `atsu:<mangaId>:<chapterId>`.
// Bare ids are treated as MangaDex for backwards compatibility with any old
// links that were stored without a prefix.
export function splitId(id) {
  const s = String(id || '')
  const i = s.indexOf(':')
  if (i === -1) return { provider: 'mangadex', ref: s }
  const name = s.slice(0, i)
  return {
    provider: PROVIDERS[name] ? name : 'mangadex',
    ref: s.slice(i + 1),
  }
}

function isEmpty(res) {
  if (!res) return true
  if (Array.isArray(res.data)) return res.data.length === 0
  return res.data == null
}

async function withFallback(fn) {
  let lastError = null
  for (const name of FALLBACK_ORDER) {
    try {
      const res = await fn(PROVIDERS[name])
      if (!isEmpty(res)) return { ...res, provider: name }
      lastError = new Error(`${name}: no results`)
    } catch (err) {
      lastError = err
      console.error(`[manga] ${name} failed:`, err.message)
    }
  }
  throw lastError || new Error('All manga providers failed')
}

// ── Cross-provider result merging ─────────────────────────────

function dedupeByTitle(items) {
  const seen = new Map()
  for (const item of items) {
    const key = normalizeTitle(item.title)
    if (!key) continue
    if (!seen.has(key)) seen.set(key, item) // first occurrence wins (MangaDex first)
  }
  return [...seen.values()]
}

// When both "Solo Leveling" and "Solo Leveling (Book Version)" appear in the
// same result set, drop the "(Book Version)" duplicate — it's the same series
// re-uploaded on MangaDex and just clutters the grid.
function dropBookVersionDupes(items) {
  const normTitles = new Set(items.map((i) => normalizeTitle(i.title)))
  return items.filter((i) => {
    const m = String(i.title || '').match(/^(.+?)\s*\(book\s*version\)\s*$/i)
    if (!m) return true
    return !normTitles.has(normalizeTitle(m[1]))
  })
}

function settledData(r) {
  if (r.status === 'fulfilled') return r.value
  console.error(`[manga] provider failed:`, r.reason?.message)
  return { data: [], total: 0 }
}

// Fetch every provider at once, merge, and re-rank by how well each result
// matches the query (exact/subset titles first). Each item keeps its opaque
// prefixed id, so detail/chapters still route to the right provider.
async function mergeSearch(query, limit, offset) {
  // Fetch extra from each provider because deduping can shrink the set.
  const want = Math.max(limit * 2, 30)
  const settled = await Promise.allSettled(
    MERGE_ORDER.map((name) => withBudget(PROVIDERS[name].search(query, want, offset), LIST_BUDGET_MS, `${name} search`))
  )
  const results = settled.flatMap((r) => settledData(r).data)
  const merged = dropBookVersionDupes(dedupeByTitle(results))
  const q = String(query || '')
  merged.sort((a, b) => {
    const sa = titleScore(q, a.title)
    const sb = titleScore(q, b.title)
    if (sa !== sb) return sb - sa
    return a.provider === 'mangadex' ? -1 : 1
  })
  const total = Math.max(...settled.map((r) => (r.status === 'fulfilled' ? r.value.total : 0)))
  return { data: merged.slice(0, limit), total }
}

// Interleave the independently-ranked lists round-robin (md[0], am[0], t1[0],
// as[0], md[1], ...) with title dedupe, so curated lists mix Japanese mainstream
// with manhwa/webtoon titles that may only rank on one provider.
async function mergeLists(fetchByName, limit) {
  const settled = await Promise.allSettled(
    MERGE_ORDER.map((name) => withBudget(fetchByName(name), LIST_BUDGET_MS, `${name} list`))
  )
  const lists = Object.fromEntries(
    MERGE_ORDER.map((name, i) => [name, settledData(settled[i]).data])
  )
  const interleaved = []
  const seen = new Set()
  const len = Math.max(...MERGE_ORDER.map((name) => lists[name].length))
  for (let i = 0; i < len; i++) {
    for (const name of MERGE_ORDER) {
      const item = lists[name][i]
      if (!item) continue
      const key = normalizeTitle(item.title)
      if (!key || seen.has(key)) continue
      seen.add(key)
      interleaved.push(item)
    }
  }
  const total = Math.max(...MERGE_ORDER.map((name) => {
    const r = settled[MERGE_ORDER.indexOf(name)]
    return r.status === 'fulfilled' ? r.value.total : 0
  }))
  return { data: interleaved.slice(0, limit), total }
}

export async function search(query, limit = 20, offset = 0) {
  return withProxiedCovers(await mergeSearch(query, limit, offset))
}

export async function trending(limit = 20, offset = 0) {
  return withProxiedCovers(await mergeLists((name) => PROVIDERS[name].trending(limit, offset), limit))
}

export async function latest(limit = 20, offset = 0) {
  return withProxiedCovers(await mergeLists((name) => PROVIDERS[name].latest(limit, offset), limit))
}

export async function random() {
  return withProxiedCovers(await withFallback((p) => p.random()))
}

export async function lookup(candidates, strict = false) {
  for (const name of LOOKUP_ORDER) {
    try {
      const found = await PROVIDERS[name].lookup(candidates, strict)
      if (found) return withProxiedCovers({ data: found, provider: name })
    } catch (err) {
      console.error(`[manga] ${name} lookup failed:`, err.message)
    }
  }
  return { data: null, provider: null }
}

export async function detail(id) {
  const { provider, ref } = splitId(id)
  return withProxiedCovers(await PROVIDERS[provider].detail(ref))
}

function byChapterAsc(a, b) {
  const na = a.chapter
  const nb = b.chapter
  if (na != null && nb != null) return na - nb
  if (na == null && nb == null) return 0
  return na == null ? 1 : -1
}

// Complete chapter lists are cached per (provider, ref, lang) so paginated
// requests stay fast and every page is an ascending slice of the same list.
const chapterCache = new Map()
const CHAPTER_CACHE_TTL = 10 * 60 * 1000
const CHAPTER_CACHE_MAX = 200

function chapterCacheKey(providerName, ref, lang) {
  return `${providerName}:${ref}:${lang}`
}

function getCachedChapters(providerName, ref, lang) {
  const entry = chapterCache.get(chapterCacheKey(providerName, ref, lang))
  if (!entry || Date.now() > entry.exp) return null
  return entry.data
}

function setCachedChapters(providerName, ref, lang, data) {
  if (chapterCache.size >= CHAPTER_CACHE_MAX) {
    const oldest = chapterCache.keys().next().value
    chapterCache.delete(oldest)
  }
  chapterCache.set(chapterCacheKey(providerName, ref, lang), { data, exp: Date.now() + CHAPTER_CACHE_TTL })
}

// Fetch the complete chapter list from a provider, ascending. Providers either
// hand over the whole series in one call (when asked for a large page) or page
// by offset — loop until a page comes back short or empty.
async function fetchAllChapters(provider, ref, lang) {
  const all = []
  const pageSize = 500
  for (let i = 0; i < 40; i++) {
    const res = await provider.chapters(ref, lang, pageSize, all.length)
    const batch = Array.isArray(res?.data) ? res.data : []
    if (!batch.length) break
    all.push(...batch)
    if (batch.length < pageSize) break
  }
  return [...all].sort(byChapterAsc)
}

// Normalize a chapter list for the client: ascending order (Chapter 1 → latest)
// regardless of the provider's native order, plus a real total. The provider's
// reported total is preferred; when it's missing, the count comes from fetching
// the complete chapter list so it isn't just the size of the current page.
async function normalizeChapters(res, providerName, ref, lang, limit, offset) {
  let data = Array.isArray(res?.data) ? res.data : []
  const providerTotal = Number(res?.total)
  let total = Number.isFinite(providerTotal) && providerTotal > 0 ? providerTotal : 0
  const hasTotal = total > 0

  // A provider may return only a page of its full list (e.g. a descending slice
  // of the newest chapters) — sorting just that page would break the global
  // ascending order once the client pages further, so pull the whole list.
  if (!hasTotal || data.length !== total) {
    let full = getCachedChapters(providerName, ref, lang)
    if (!full) {
      try {
        full = await fetchAllChapters(PROVIDERS[providerName], ref, lang)
        setCachedChapters(providerName, ref, lang, full)
      } catch (err) {
        console.error(`[manga] full chapter list for ${providerName}:${ref} failed:`, err.message)
      }
    }
    if (full) {
      data = full
      if (!hasTotal) total = data.length
    }
  }

  const sorted = [...data].sort(byChapterAsc)
  return { data: sorted.slice(offset, offset + limit), total, provider: providerName }
}

export async function chapters(id, lang = 'en', limit = 100, offset = 0) {
  const { provider, ref } = splitId(id)
  let resolved = null
  let sourceProvider = provider
  let source = null

  // The owning provider serves the list directly when it has readable chapters.
  try {
    const primary = await withBudget(
      PROVIDERS[provider].chapters(ref, lang, limit, offset),
      CHAPTER_BUDGET_MS,
      `${provider} chapters`
    )
    if (!isEmpty(primary)) resolved = primary
  } catch (err) {
    console.error(`[manga] ${provider} chapters failed:`, err.message)
  }

  // The owning provider has no readable chapters here (licensed/removed/external
  // chapters only). First try a previously remembered fallback provider for this
  // manga id — repeat visits skip the expensive cross-provider search entirely.
  if (!resolved) {
    const byId = rememberedProvider(id)
    if (byId?.provider && byId.provider !== provider && byId.sourceId) {
      try {
        const res = await withBudget(
          PROVIDERS[byId.provider].chapters(splitId(byId.sourceId).ref, lang, limit, offset),
          CHAPTER_BUDGET_MS,
          `${byId.provider} chapters`
        )
        if (!isEmpty(res)) {
          rememberProvider(id, byId.provider, byId.sourceId)
          resolved = res
          sourceProvider = byId.provider
          source = byId.sourceId
        } else {
          console.warn(`[manga] remembered provider ${byId.provider} no longer serves chapters for ${id}`)
        }
      } catch (err) {
        console.error(`[manga] remembered provider ${byId.provider} chapters failed:`, err.message)
      }
    }
  }

  // No memory for this exact id — find the same title on another provider. A
  // title-keyed memory hit covers the same series reached via a different
  // provider card, so check that before searching every provider.
  if (!resolved) {
    try {
      const det = await PROVIDERS[provider].detail(ref)
      const d = det?.data
      const seen = new Set()
      for (const title of [d?.title, ...(Array.isArray(d?.altTitles) ? d.altTitles : [])]) {
        if (!title) continue
        const key = normalizeTitle(title)
        if (!key || seen.has(key)) continue
        seen.add(key)

        const byTitle = rememberedProvider(key)
        if (byTitle?.provider && byTitle.provider !== provider && byTitle.sourceId) {
          try {
            const res = await withBudget(
              PROVIDERS[byTitle.provider].chapters(splitId(byTitle.sourceId).ref, lang, limit, offset),
              CHAPTER_BUDGET_MS,
              `${byTitle.provider} chapters`
            )
            if (!isEmpty(res)) {
              rememberProvider(id, byTitle.provider, byTitle.sourceId)
              resolved = res
              sourceProvider = byTitle.provider
              source = byTitle.sourceId
              break
            }
          } catch (err) {
            console.error(`[manga] remembered provider ${byTitle.provider} chapters failed:`, err.message)
          }
        }
        if (resolved) break

        // Try every provider that matched the title, best match first. One
        // provider's failure (Cloudflare 403, removed series) must not throw
        // away the answer another provider can serve.
        const sources = await findChapterSources(title, provider)
        for (const src of sources) {
          try {
            const res = await withBudget(
              PROVIDERS[src.name].chapters(splitId(src.id).ref, lang, limit, offset),
              CHAPTER_BUDGET_MS,
              `${src.name} chapters`
            )
            if (isEmpty(res)) continue
            rememberProvider(id, src.name, src.id)
            rememberProvider(key, src.name, src.id)
            resolved = res
            sourceProvider = src.name
            source = src.id
            break
          } catch (err) {
            console.error(`[manga] ${src.name} chapters failed:`, err.message)
          }
        }
        if (resolved) break
      }
    } catch (err) {
      console.error('[manga] chapter fallback failed:', err.message)
    }
  }

  if (!resolved) return normalizeChapters({ data: [], total: 0 }, provider, ref, lang, limit, offset)
  const normRef = source ? splitId(source).ref : ref
  return normalizeChapters(resolved, sourceProvider, normRef, lang, limit, offset)
}

// Search each readable provider for the closest title match so the chapter
// fallback lands on the same series and not a sequel or spin-off. Exact and
// strict word-subset matches (titleScore) are preferred; a fuzzy Dice score is
// used for titles that differ only by localization (e.g. "wa Koi o Suru" vs
// "wa Koi wo Suru") where a strict match would miss the same series.
//
// Returns every provider that matched, best first (one entry per provider).
// Callers walk the list until one actually serves data, because the
// best-scoring provider can be the one that is failing right now.
async function findChapterSources(title, excludeProvider) {
  const names = FALLBACK_ORDER.filter((name) => name !== excludeProvider)
  const settled = await Promise.allSettled(
    names.map((name) =>
      withBudget(PROVIDERS[name].search(title, 20, 0), SEARCH_BUDGET_MS, `${name} chapter-source search`).catch(
        (err) => {
          console.error(`[manga] ${name} chapter-source search failed:`, err.message)
          return { data: [] }
        }
      )
    )
  )
  const ranked = []
  settled.forEach((r, i) => {
    if (r.status === 'rejected') return
    let best = null
    let bestScore = 0
    for (const item of r.value.data) {
      const score = scoreCandidate(title, item)
      if (score > bestScore) {
        bestScore = score
        best = item
      }
    }
    if (best && bestScore >= 0.6) ranked.push({ score: bestScore, name: names[i], id: best.id })
  })
  ranked.sort((a, b) => b.score - a.score)
  return ranked
}

function fuzzyTitleScore(query, title) {
  if (titleScore(query, title)) return 0
  const a = normalizeTitle(query).split(' ').filter(Boolean)
  const b = normalizeTitle(title).split(' ').filter(Boolean)
  if (!a.length || !b.length) return 0
  const common = a.filter((w) => b.includes(w)).length
  return (common * 2) / (a.length + b.length)
}

// Score a provider result against a query title. The display title is matched
// leniently (fuzzy), but alternate titles only count on a strict exact match —
// otherwise localized spin-offs/sequels (e.g. "…: Senjou wo Kakeru Kaifuku
// Youin") would alias to their parent series and show the wrong chapters.
function scoreCandidate(query, item) {
  let best = Math.max(titleScore(query, item.title), fuzzyTitleScore(query, item.title))
  for (const alt of item.altTitles || []) {
    const s = titleScore(query, alt)
    if (s > best) best = s
  }
  return best
}

// Recover the owning manga's opaque id from a chapter id where possible.
// MangaDex chapter ids are chapter uuids, so the caller passes the manga id.
function deriveMangaId(chapterId) {
  const s = String(chapterId || '')
  const i = s.indexOf(':')
  if (i === -1) return null
  const provider = s.slice(0, i)
  const rest = s.slice(i + 1)
  if (!rest) return null
  const [first] = rest.split(':')
  if (!first) return null
  if (provider === 'allmanga' || provider === 'asurascans' || provider === 'mangapill' || provider === 'atsu') {
    return `${provider}:${first}`
  }
  return null
}

function deriveChapterNum(chapterId) {
  const s = String(chapterId || '')
  const m = s.match(/chapter-([\d.]+)/i)
  if (m) return parseFloat(m[1])
  const i = s.indexOf(':')
  if (i === -1) return null
  const provider = s.slice(0, i)
  const rest = s.slice(i + 1)
  if (provider === 'allmanga') {
    const [, ch] = rest.split(':')
    return ch != null ? parseFloat(ch) : null
  }
  return null
}

// Pages came back empty or with unusable URLs (e.g. AllManga now captcha-gates
// chapter reads). Resolve the same chapter number on another provider for the
// same series so the reader renders real pages instead of a black screen.
async function fallbackPages(chapterId, provider, mangaId, chapterNum) {
  const ownManga = mangaId || deriveMangaId(chapterId)
  if (!ownManga) {
    console.error(`[manga] pages fallback: no mangaId for ${chapterId}`)
    return null
  }

  let title
  let altTitles = []
  try {
    const d = (await PROVIDERS[splitId(ownManga).provider].detail(splitId(ownManga).ref))?.data
    title = d?.title
    altTitles = Array.isArray(d?.altTitles) ? d.altTitles : []
  } catch (err) {
    console.error('[manga] pages fallback: detail failed:', err.message)
    return null
  }
  if (!title) {
    console.error('[manga] pages fallback: no title to match on')
    return null
  }

  // Resolve the chapter number: caller-supplied, derived from the id, or for
  // MangaDex look it up by matching the chapter uuid in the feed.
  let num = chapterNum
  if (num == null) {
    if (provider === 'mangadex') {
      try {
        const { data } = await PROVIDERS.mangadex.chapters(splitId(ownManga).ref, 'en', 500, 0)
        const cur = data.find((c) => splitId(c.id).ref === chapterId.slice('mangadex:'.length))
        if (cur?.chapter != null) num = cur.chapter
      } catch (err) {
        console.error('[manga] pages fallback: mangadex chapter lookup failed:', err.message)
      }
    } else if (provider === 'comick') {
      try {
        num = await comick.chapterNumber(splitId(chapterId).ref)
      } catch (err) {
        console.error('[manga] pages fallback: comick chapter lookup failed:', err.message)
      }
    } else {
      num = deriveChapterNum(chapterId)
    }
  }
  if (num == null) {
    console.error(`[manga] pages fallback: could not resolve chapter number for ${chapterId}`)
    return null
  }

  const seen = new Set()
  for (const t of [title, ...altTitles]) {
    if (!t) continue
    const key = normalizeTitle(t)
    if (!key || seen.has(key)) continue
    seen.add(key)
    // Providers are searched in parallel, then tried best-match first: doing
    // this one provider at a time meant a chapter could wait on four slow
    // searches before reaching the provider that actually had the pages.
    const sources = await findChapterSources(t, provider)
    for (const src of sources) {
      try {
        const { data } = await PROVIDERS[src.name].chapters(splitId(src.id).ref, 'en', 500, 0)
        const match = data.find((c) => c.chapter != null && Math.abs(c.chapter - num) < 0.001)
        if (!match) continue
        const pagesRes = await PROVIDERS[src.name].pages(splitId(match.id).ref)
        if (validPageUrls(pagesRes.pages)) {
          console.log(`[manga] pages fallback ok | chapter=${match.id} | provider=${src.name} | pages=${pagesRes.pages.length}`)
          return { ...pagesRes, provider: src.name, source: match.id }
        }
        console.warn(`[manga] pages fallback ${src.name}: chapter ${match.id} has no readable pages`)
      } catch (err) {
        console.error(`[manga] pages fallback ${src.name} failed:`, err.message)
      }
    }
  }
  return null
}

export async function pages(chapterId, { mangaId, chapterNum } = {}) {
  const { provider, ref } = splitId(chapterId)
  let primary
  try {
    primary = await withBudget(PROVIDERS[provider].pages(ref), READ_BUDGET_MS, `${provider} pages`, NO_PAGES)
  } catch (err) {
    console.error(`[manga] ${provider} pages failed:`, err.message)
    primary = NO_PAGES
  }
  if (validPageUrls(primary.pages)) return { ...primary, provider }

  console.warn(`[manga] pages empty/invalid | chapterId=${chapterId} | provider=${provider} | pages=${(primary.pages || []).length}`)
  const fallback = await fallbackPages(chapterId, provider, mangaId, chapterNum)
  if (fallback) {
    const mangaKey = mangaId || deriveMangaId(chapterId)
    if (mangaKey) rememberProvider(mangaKey, fallback.provider, fallback.source)
    return fallback
  }
  return { ...primary, provider }
}

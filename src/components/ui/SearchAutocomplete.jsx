import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2 } from 'lucide-react'
import { searchAnime } from '../../api/anilist'
import { searchManga } from '../../api/manga'

// Live suggestions under a search input: as the user types, matching titles are
// listed with their cover so one can be picked directly instead of always
// landing on a results page. Arrow keys move through the list, Enter opens the
// highlighted title, Escape closes it.
//
// kind="all" (used by the navbar, which appears on every page) asks anime and
// manga at the same time and shows them under "Anime" / "Manga" headings, so a
// manga title is reachable from anywhere on the site.

// Each content type knows how to search itself, where a pick leads, and what
// secondary line to print under the title.
const SOURCES = {
  anime: {
    label: 'Anime',
    searchPath: '/search',
    search: (q) =>
      searchAnime(q, 1, 8).then((res) => res.results || []),
    linkFor: (item) => `/anime/${item.id}`,
    meta: (item) => [
      item.releaseYear,
      item.format ? String(item.format).replace(/_/g, ' ').toLowerCase() : null,
      item.episodes ? `${item.episodes} ep` : null,
      item.rating ? `${item.rating.toFixed(1)}★` : null,
    ],
  },
  manga: {
    label: 'Manga',
    searchPath: '/manga/search',
    search: (q) =>
      searchManga(q, 8).then((res) => res.data || []),
    linkFor: (item) => `/manga/${encodeURIComponent(item.id)}`,
    meta: (item) => [item.year, item.status, item.author && item.author !== 'Unknown' ? item.author : null],
  },
}

const KINDS = {
  anime: {
    label: 'anime',
    placeholder: 'Search anime...',
    sources: ['anime'],
    empty: 'No anime found',
  },
  manga: {
    label: 'manga',
    placeholder: 'Search manga...',
    sources: ['manga'],
    empty: 'No manga found',
  },
  all: {
    label: 'anime or manga',
    placeholder: 'Search anime or manga...',
    sources: ['anime', 'manga'],
    empty: 'No anime or manga found',
  },
}

// Runs every source in parallel and tags each row with the type that found it.
// One blocked/failed source must not hide the other's results.
async function searchAll(sources, query) {
  const settled = await Promise.allSettled(sources.map((key) => SOURCES[key].search(query)))
  const rows = []
  settled.forEach((result, i) => {
    if (result.status !== 'fulfilled') return
    for (const item of result.value) rows.push({ ...item, _kind: sources[i] })
  })
  return rows
}

const VARIANTS = {
  compact: {
    input:
      'w-full pl-9 pr-9 py-2 bg-white/10 border border-white/10 rounded-full text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50',
    icon: 'absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400',
    spinner: 'absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4',
    // On phones the input is squeezed into a corner of the navbar, so a panel
    // anchored to it would run off the screen. Below `sm` the list is pinned to
    // the viewport instead (the navbar is fixed at the top, so its box and the
    // viewport agree on where 3 and 72px are), which keeps every row visible.
    dropdown:
      'fixed left-3 right-3 top-[4.5rem] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[min(24rem,calc(100vw-2rem))]',
  },
  large: {
    input:
      'w-full pl-12 pr-12 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all text-sm',
    icon: 'absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400',
    spinner: 'absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5',
    dropdown: 'absolute left-0 right-0 top-full mt-2',
  },
}

const MIN_QUERY = 2
const DEBOUNCE_MS = 300

export default function SearchAutocomplete({
  kind = 'anime',
  variant = 'compact',
  visible = true,
  autoFocus = false,
  placeholder,
  className = '',
  onSubmit,
  onSelect,
}) {
  const cfg = KINDS[kind] || KINDS.anime
  const style = VARIANTS[variant] || VARIANTS.compact
  const grouped = cfg.sources.length > 1
  const navigate = useNavigate()
  // Two search bars can be mounted at once (navbar + a page), so the listbox
  // needs its own id rather than a shared constant.
  const listId = useId()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [failedCovers, setFailedCovers] = useState(() => new Set())

  const boxRef = useRef(null)
  // Every search gets a sequence number so a slow, out-of-order reply can never
  // overwrite the results for what the user has typed since.
  const seqRef = useRef(0)
  const trimmed = query.trim()

  // Closing the search box (navbar) should not leave a stale query or list
  // behind for the next time it is opened.
  useEffect(() => {
    if (visible) return
    setQuery('')
    setResults([])
    setOpen(false)
    setActive(-1)
  }, [visible])

  useEffect(() => {
    if (trimmed.length < MIN_QUERY) {
      seqRef.current += 1
      setResults([])
      setLoading(false)
      setOpen(false)
      setActive(-1)
      return
    }

    const id = ++seqRef.current
    setLoading(true)
    const timer = setTimeout(() => {
      searchAll(cfg.sources, trimmed)
        .then((items) => {
          if (seqRef.current !== id) return
          setResults(items)
          setOpen(true)
          setActive(-1)
        })
        .catch(() => {
          if (seqRef.current !== id) return
          setResults([])
          setOpen(true)
        })
        .finally(() => {
          if (seqRef.current === id) setLoading(false)
        })
    }, DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [trimmed, cfg])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (boxRef.current?.contains(e.target)) return
      setOpen(false)
      setActive(-1)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const closeList = () => {
    setOpen(false)
    setActive(-1)
  }

  const pick = (item) => {
    const source = SOURCES[item._kind] || SOURCES[cfg.sources[0]]
    setQuery('')
    setResults([])
    closeList()
    onSelect?.(item)
    navigate(source.linkFor(item))
  }

  // Typing a query and pressing Enter without highlighting a row lands on the
  // anime results page — unless the only matches were manga, in which case the
  // manga results page is the one that can actually show them.
  const defaultSearchPath = () => {
    if (!grouped) return SOURCES[cfg.sources[0]].searchPath
    const hasAnime = results.some((item) => item._kind === 'anime')
    if (!hasAnime && results.some((item) => item._kind === 'manga')) return SOURCES.manga.searchPath
    return SOURCES.anime.searchPath
  }

  const goToResults = (path, q) => {
    setQuery('')
    setResults([])
    closeList()
    onSubmit?.(q)
    navigate(`${path}?q=${encodeURIComponent(q)}`)
  }

  const submit = (e) => {
    e?.preventDefault()
    if (!trimmed) return
    goToResults(defaultSearchPath(), trimmed)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeList()
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return
      e.preventDefault()
      if (!open) {
        setOpen(true)
        setActive(e.key === 'ArrowDown' ? 0 : results.length - 1)
        return
      }
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((prev) => (prev + step + results.length) % results.length)
      return
    }
    if (e.key === 'Enter') {
      if (open && active >= 0 && results[active]) {
        e.preventDefault()
        pick(results[active])
      }
    }
  }

  const showList = open && trimmed.length >= MIN_QUERY

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <form onSubmit={submit} role="search">
        <div className="relative">
          <Search className={style.icon} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => { if (results.length) setOpen(true) }}
            onKeyDown={onKeyDown}
            placeholder={placeholder || cfg.placeholder}
            autoFocus={autoFocus}
            autoComplete="off"
            aria-label={`Search ${cfg.label}`}
            aria-expanded={showList}
            role="combobox"
            aria-controls={listId}
            className={style.input}
          />
          {loading && <Loader2 className={`${style.spinner} text-primary-light animate-spin`} aria-hidden="true" />}
        </div>
      </form>

      {showList && (
        <div
          id={listId}
          role="listbox"
          className={`z-[60] ${style.dropdown} rounded-xl border border-white/10 shadow-2xl shadow-black/50 overflow-hidden`}
          style={{ background: '#1E293B' }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {loading && !results.length ? (
            <div className="px-4 py-5 text-center text-sm text-gray-400">Searching…</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-5 text-center text-sm text-gray-400">
              {cfg.empty} for &ldquo;{trimmed}&rdquo;
            </div>
          ) : (
            <ul className="max-h-[min(24rem,calc(100dvh-13rem))] sm:max-h-[min(24rem,60vh)] overflow-y-auto overscroll-contain">
              {results.map((item, i) => {
                const source = SOURCES[item._kind] || SOURCES.anime
                const coverKey = `${item._kind}-${item.id}`
                const meta = source.meta(item).filter(Boolean).join(' • ')
                const coverOk = item.coverImage && !failedCovers.has(coverKey)
                const heading = grouped && (i === 0 || results[i - 1]._kind !== item._kind)
                return (
                  <Fragment key={coverKey}>
                    {heading && (
                      <li
                        role="presentation"
                        className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400"
                      >
                        {source.label}
                      </li>
                    )}
                    <li role="option" aria-selected={i === active}>
                      <button
                        type="button"
                        onClick={() => pick(item)}
                        onMouseEnter={() => setActive(i)}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                          i === active ? 'bg-primary/20' : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="w-9 h-12 shrink-0 rounded overflow-hidden bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center">
                          {coverOk && (
                            <img
                              src={item.coverImage}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={() => setFailedCovers((prev) => new Set(prev).add(coverKey))}
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-white truncate">{item.title}</span>
                          {meta && <span className="block text-[11px] text-gray-400 truncate">{meta}</span>}
                        </span>
                        {grouped && (
                          <span className="shrink-0 text-[10px] font-semibold uppercase text-gray-500">
                            {source.label}
                          </span>
                        )}
                      </button>
                    </li>
                  </Fragment>
                )
              })}
            </ul>
          )}

          {grouped ? (
            <div className="border-t border-white/[0.06]">
              {cfg.sources.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => goToResults(SOURCES[key].searchPath, trimmed)}
                  className="w-full px-3 py-2.5 text-left text-xs font-medium text-primary-light hover:bg-white/[0.06] border-b border-white/[0.06] last:border-b-0 transition-colors"
                >
                  See all {SOURCES[key].label.toLowerCase()} results for &ldquo;{trimmed}&rdquo;
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={submit}
              className="w-full px-3 py-2.5 text-left text-xs font-medium text-primary-light hover:bg-white/[0.06] border-t border-white/[0.06] transition-colors"
            >
              See all results for &ldquo;{trimmed}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  )
}

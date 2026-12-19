import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Play, Info, Star, ChevronLeft, ChevronRight } from 'lucide-react'
import ShowMore from './ShowMore'
import { getHeroFocal } from '../../utils/heroFocal'

const reduceMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Small utility image for the blurred backdrop only; never shown sharp.
function backdropSrc(a) {
  return a.bannerImage || a.coverImage || ''
}

export default function HeroBanner({ animeList = [] }) {
  const [current, setCurrent] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [failed, setFailed] = useState({})
  const [ratios, setRatios] = useState({})
  const transitionTimer = useRef(null)
  const count = animeList.length

  const goTo = useCallback(
    (index) => {
      if (isTransitioning || count === 0) return
      const nextIndex = ((index % count) + count) % count
      if (nextIndex === current) return
      setIsTransitioning(true)
      setCurrent(nextIndex)
      clearTimeout(transitionTimer.current)
      transitionTimer.current = setTimeout(() => setIsTransitioning(false), 600)
    },
    [isTransitioning, count, current]
  )

  const next = useCallback(() => {
    if (count === 0) return
    goTo((current + 1) % count)
  }, [current, count, goTo])

  const prev = useCallback(() => {
    if (count === 0) return
    goTo((current - 1 + count) % count)
  }, [current, count, goTo])

  useEffect(() => () => clearTimeout(transitionTimer.current), [])

  // Pauses while the pointer or keyboard focus is on the banner, and never
  // auto-advances for visitors who asked their OS for reduced motion.
  useEffect(() => {
    if (paused || reduceMotion || count < 2) return
    const timer = setInterval(next, 8000)
    return () => clearInterval(timer)
  }, [next, paused, count])

  if (count === 0) return null

  const anime = animeList[current] || animeList[0]

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured anime"
      className="relative w-full h-[440px] sm:h-[68vh] sm:min-h-[520px] sm:max-h-[760px] xl:h-[72vh] xl:max-h-[860px] overflow-hidden bg-[#070b13] group/hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {animeList.map((a, i) => {
        const active = i === current
        const art = a.bannerImage || a.coverImage
        // Phones use the portrait cover because a wide banner would show only
        // a thin middle slice. Wider screens use the wide banner image.
        const mobilePos = getHeroFocal(a, 'mobile')
        const desktopPos = getHeroFocal(a, 'desktop')
        return (
          <div
            key={a.id ?? i}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-[1100ms] ease-out ${
              active ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
            }`}
            style={{ backgroundColor: a.bannerColor || '#0b1220' }}
          >
            {/* Backdrop: blurred fill so no slide is ever blank and wide or
                tall artwork never leaves dark bars. */}
            <img
              src={backdropSrc(a)}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchpriority={i === 0 ? 'high' : 'auto'}
              decoding="async"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-60"
            />

            {/* Mobile artwork (portrait cover), focal point near faces. */}
            <img
              src={a.coverImage}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchpriority={i === 0 ? 'high' : 'auto'}
              decoding="async"
              alt={active ? a.title : ''}
              onError={() => setFailed((f) => ({ ...f, [`${i}-m`]: true }))}
              style={{ objectPosition: mobilePos }}
              className={`absolute inset-0 w-full h-full object-cover sm:hidden ${
                failed[`${i}-m`] ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {/* Desktop artwork: full-bleed banner, no stretch, per-anime focal
                point. If a title has no banner, the portrait cover is shown
                whole on the right over the blurred backdrop (no heavy zoom). */}
            {art && !failed[`${i}-d`] && (
              <img
                src={art}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchpriority={i === 0 ? 'high' : 'auto'}
                decoding="async"
                alt={active ? a.title : ''}
                onLoad={(e) => {
                  const im = e.currentTarget
                  const r = im.naturalWidth / (im.naturalHeight || 1)
                  if (r > 0) setRatios((prev) => (prev[i] === r ? prev : { ...prev, [i]: r }))
                }}
                onError={() => setFailed((f) => ({ ...f, [`${i}-d`]: true }))}
                style={{ objectPosition: desktopPos }}
                className={`absolute inset-0 w-full h-full hidden sm:block ${
                  // Very tall or square art would be zoomed heavily by a
                  // full-bleed cover crop, so show it whole on the right.
                  !a.bannerImage || (ratios[i] != null && ratios[i] < 1.2)
                    ? 'object-contain object-right'
                    : 'object-cover'
                }`}
              />
            )}
          </div>
        )
      })}

      {/* Gradient: dark on the left and bottom, artwork stays visible right. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] sm:hidden bg-gradient-to-t from-[#070b13] via-[#070b13]/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] sm:hidden bg-gradient-to-r from-[#070b13]/90 via-[#070b13]/40 to-transparent"
      />
      <div aria-hidden="true" className="absolute inset-0 z-[2] hidden sm:block bg-gradient-hero" />

      {/* Left-aligned copy */}
      <div className="absolute inset-x-0 bottom-0 z-[5]">
        <div className="pb-12 sm:pb-20 px-4 sm:px-6 lg:px-8 2xl:px-12 max-w-[1400px]">
          <div
            className={`max-w-xl lg:max-w-2xl transition-all duration-500 ease-out ${
              isTransitioning ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {(anime.genresRaw?.length ? anime.genresRaw : anime.genres || [])
                .slice(0, 3)
                .map((g, gi) => (
                  <span
                    key={g}
                    className={`px-2.5 py-1 rounded-[3px] text-[11px] font-semibold uppercase tracking-[0.08em] backdrop-blur-sm border ${
                      gi === 0
                        ? 'bg-primary-light/10 text-primary-light border-primary-light/40'
                        : 'bg-white/[0.07] text-white/85 border-white/15'
                    }`}
                  >
                    {g}
                  </span>
                ))}
            </div>

            <h1 className="font-display text-2xl sm:text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight text-white mb-2 sm:mb-3 leading-[1.02] drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] max-w-3xl line-clamp-2 sm:line-clamp-3">
              {anime.title}
            </h1>

            <div className="text-sm sm:text-base text-gray-200/90 max-w-xl mb-2 sm:mb-3 hidden sm:block drop-shadow">
              <ShowMore text={anime.description} lines={2} />
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 mb-4 sm:mb-6 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-400 fill-yellow-400" />
                <span className="text-sm sm:text-lg font-bold text-white">{anime.rating}</span>
              </div>
              <span className="text-xs sm:text-sm text-gray-300">{anime.episodes} Episodes</span>
              <span className="text-xs sm:text-sm text-gray-300">{anime.releaseYear}</span>
              <span className="px-2 py-0.5 rounded-[3px] text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-anime-red/15 text-anime-red border border-anime-red/35">
                {anime.status}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to={`/watch/${anime.id}/1?total=${anime.episodes || 0}`}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 bg-primary-light hover:bg-[#7dd3fc] text-[#04121f] text-sm sm:text-base font-display font-bold rounded-lg transition-colors active:scale-[0.98]"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#04121f]" /> Watch Now
              </Link>
              <Link
                to={`/anime/${anime.id}`}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 bg-white/[0.07] hover:bg-white/15 text-white text-sm sm:text-base font-semibold rounded-lg backdrop-blur-sm border border-white/20 transition-colors active:scale-[0.98]"
              >
                <Info className="w-4 h-4 sm:w-5 sm:h-5" /> More Info
              </Link>
            </div>
          </div>
        </div>
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous featured anime"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-sm border border-white/10 hidden sm:flex items-center justify-center text-white opacity-70 hover:opacity-100 focus-visible:opacity-100 transition-all duration-200"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next featured anime"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-sm border border-white/10 hidden sm:flex items-center justify-center text-white opacity-70 hover:opacity-100 focus-visible:opacity-100 transition-all duration-200"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          <div className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
            {animeList.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show featured anime ${i + 1} of ${count}`}
                aria-current={i === current}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i === current ? 'w-8 bg-primary-light' : 'w-2 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

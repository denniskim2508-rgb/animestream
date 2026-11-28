import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Play, Info, Star, ChevronLeft, ChevronRight } from 'lucide-react'
import ShowMore from './ShowMore'

const reduceMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function HeroBanner({ animeList }) {
  const [current, setCurrent] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [paused, setPaused] = useState(false)

  const goTo = useCallback((index) => {
    if (isTransitioning) return
    setIsTransitioning(true)
    setCurrent(index)
    setTimeout(() => setIsTransitioning(false), 600)
  }, [isTransitioning])

  const next = useCallback(() => {
    goTo((current + 1) % animeList.length)
  }, [current, animeList.length, goTo])

  const prev = useCallback(() => {
    goTo((current - 1 + animeList.length) % animeList.length)
  }, [current, animeList.length, goTo])

  // Pauses while the pointer or keyboard focus is on the banner, and never
  // auto-advances for visitors who asked their OS for reduced motion.
  useEffect(() => {
    if (paused || reduceMotion) return
    const timer = setInterval(next, 8000)
    return () => clearInterval(timer)
  }, [next, paused])

  const anime = animeList[current]

  return (
    <div
      className="relative w-full h-[440px] sm:h-[55vh] sm:min-h-[460px] sm:max-h-[720px] overflow-hidden group/hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {animeList.map((a, i) => (
        <div
          key={a.id}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            i === current ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Banner art is ~19:4, so on a phone it would only show a narrow
              middle slice. Phones get the portrait cover art instead, and a
              blurred copy of it backs the wide art on larger screens. */}
          <img
            src={a.coverImage}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            alt={a.title}
            className="absolute inset-0 w-full h-full object-cover object-top sm:hidden"
          />
          <img
            src={a.bannerImage || a.coverImage}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-70 hidden sm:block"
          />
          <img
            src={a.bannerImage}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center hidden sm:block"
          />
        </div>
      ))}

      <div className="absolute inset-0 bg-gradient-to-t from-[#030712] via-[#030712]/60 to-transparent sm:hidden" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#030712]/90 via-[#030712]/40 to-transparent sm:hidden" />
      <div className="absolute inset-0 bg-gradient-hero hidden sm:block" />

      <div className="absolute bottom-0 left-0 right-0 pb-12 sm:pb-20 px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto">
        <div
          className={`transition-all duration-600 ${
            isTransitioning ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {(anime.genres || []).slice(0, 3).map((g) => (
              <span
                key={g}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-white/10 text-white/80 backdrop-blur-sm"
              >
                {g}
              </span>
            ))}
          </div>

          <h1 className="text-2xl sm:text-5xl lg:text-6xl font-black text-white mb-2 leading-tight max-w-3xl line-clamp-2 sm:line-clamp-3">
            {anime.title}
          </h1>
          <div className="text-sm sm:text-base text-gray-300 max-w-2xl mb-2 hidden sm:block">
            <ShowMore text={anime.description} lines={2} />
          </div>

          <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-400 fill-yellow-400" />
              <span className="text-sm sm:text-lg font-bold text-white">{anime.rating}</span>
            </div>
            <span className="text-xs sm:text-sm text-gray-400">{anime.episodes} Episodes</span>
            <span className="text-xs sm:text-sm text-gray-400">{anime.releaseYear}</span>
            <span className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-anime-red/20 text-anime-red border border-anime-red/30">
              {anime.status}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to={`/watch/${anime.id}/1?total=${anime.episodes || 0}`}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 bg-primary hover:bg-primary-dark text-white text-sm sm:text-base font-semibold rounded-full transition-all hover:shadow-lg hover:shadow-primary/25 active:scale-95"
            >
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white" /> Watch Now
            </Link>
            <Link
              to={`/anime/${anime.id}`}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 bg-white/10 hover:bg-white/20 text-white text-sm sm:text-base font-semibold rounded-full backdrop-blur-sm transition-all active:scale-95"
            >
              <Info className="w-4 h-4 sm:w-5 sm:h-5" /> More Info
            </Link>
          </div>
        </div>
      </div>

      <button
        onClick={prev}
        aria-label="Previous featured anime"
        className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-sm hidden sm:flex items-center justify-center text-white opacity-0 pointer-events-none group-hover/hero:opacity-100 group-hover/hero:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-opacity duration-200"
      >
        <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>
      <button
        onClick={next}
        aria-label="Next featured anime"
        className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-sm hidden sm:flex items-center justify-center text-white opacity-0 pointer-events-none group-hover/hero:opacity-100 group-hover/hero:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-opacity duration-200"
      >
        <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>

      <div className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2">
        {animeList.map((_, i) => (
          <button
            key={i}
            onClick={() => goTo(i)}
            aria-label={`Show featured anime ${i + 1} of ${animeList.length}`}
            aria-current={i === current}
            className={`h-1 rounded-full transition-all duration-300 ${
              i === current ? 'w-8 bg-primary' : 'w-2 bg-white/30 hover:bg-white/50'
            }`}
          />
        ))}
      </div>
    </div>
  )
}

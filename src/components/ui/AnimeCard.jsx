import { Link } from 'react-router-dom'
import { Star, Play, Plus, Check, Heart, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { WATCH_STATUSES, watchStatusMeta } from '../../utils/watchlist'

export default function AnimeCard({ anime, size = 'normal' }) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const menuRef = useRef(null)
  const { user, toggleFavorite, toggleWatchlist, setWatchlistStatus } = useAuth()

  const isFav = user?.favorites?.some((item) => (typeof item === 'object' ? item.id : item) === anime.id)
  const watchEntry = user?.watchlist?.find((item) => (typeof item === 'object' ? item.id : item) === anime.id)
  const inWatchlist = Boolean(watchEntry)
  const currentStatus = watchStatusMeta(
    watchEntry && typeof watchEntry === 'object' ? watchEntry.watchStatus : undefined
  )

  useEffect(() => {
    if (!statusOpen) return
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target)) return
      if (e.target.closest?.('[data-watchlist-toggle]')) return
      setStatusOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setStatusOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [statusOpen])

  // A dead cover URL or a missing image leaves a blank tile, so fall back to a
  // generated initials image (guarded so a failing fallback cannot loop).
  const handleCoverError = (e) => {
    if (e.currentTarget.dataset.fallback) return
    e.currentTarget.dataset.fallback = '1'
    const initials = encodeURIComponent((anime.title || '?').slice(0, 2))
    e.currentTarget.src = `https://ui-avatars.com/api/?name=${initials}&background=0d7fb5&color=fff&size=300`
    setImageLoaded(true)
  }

  const pickStatus = async (status) => {
    setStatusOpen(false)
    if (inWatchlist) await setWatchlistStatus(anime.id, status)
    else await toggleWatchlist(anime, status)
  }

  const sizeClasses = {
    small: 'w-[140px] sm:w-[160px]',
    normal: 'w-[160px] sm:w-[200px]',
    large: 'w-[200px] sm:w-[240px]',
  }

  const statusLabel = anime.format === 'MOVIE' ? 'Movie'
    : anime.format === 'OVA' ? 'OVA'
    : anime.format === 'ONA' ? 'ONA'
    : anime.format === 'SPECIAL' ? 'Special'
    : anime.format === 'TV_SHORT' ? 'TV Short'
    : anime.episodes ? `${anime.episodes} eps`
    : 'Ongoing'

  const airing = anime.nextAiringEpisode
  const airingLabel = airing ? formatAiring(airing.timeUntilAiring, airing.episode) : null

  // Touch devices have no hover, so the action row stays visible on small
  // screens and only reveals itself on hover from `sm` upwards. It lives next
  // to the card link (not inside it) so the buttons are not nested in an <a>.
  const actionBg = 'bg-black/60 backdrop-blur-sm hover:bg-black/80 sm:bg-white/10 sm:hover:bg-white/20'
  const actionSize = 'w-9 h-9 sm:w-8 sm:h-8'
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950'

  return (
    <div className={`${sizeClasses[size]} shrink-0 group relative`}>
      <Link to={`/anime/${anime.id}`} className="block">
        <div className="aspect-[3/4] rounded-lg overflow-hidden relative anime-card-hover">
          {!imageLoaded && <div className="absolute inset-0 skeleton rounded-lg" />}
          <img
            src={anime.coverImage}
            loading="lazy"
            decoding="async"
            onError={handleCoverError}
            alt={anime.title}
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-cover transition-opacity ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          <div className="absolute top-2 right-2">
            <span className="px-2 py-0.5 rounded-[3px] bg-black/65 text-[10px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm">
              {statusLabel}
            </span>
          </div>

          {airingLabel && (
            <div className="absolute top-2 left-2">
              <span className="px-2 py-0.5 rounded-[3px] bg-primary-light/90 text-[10px] font-bold text-[#04121f] backdrop-blur-sm">
                {airingLabel}
              </span>
            </div>
          )}
        </div>

        <div className="mt-2 px-1">
          <h3 className="font-display text-[15px] font-semibold text-white/95 truncate group-hover:text-primary-light transition-colors">
            {anime.title}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            {anime.rating != null && (
              <div className="flex items-center gap-1">
                <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                <span className="text-xs font-medium text-gray-300">{anime.rating}</span>
              </div>
            )}
            {anime.rating != null && <span className="text-[10px] text-gray-400">·</span>}
            <span className="text-xs text-gray-400">{anime.releaseYear || '—'}</span>
          </div>
        </div>
      </Link>

      <div className="absolute top-0 left-0 right-0 aspect-[3/4] p-3 flex flex-col justify-end pointer-events-none transition-opacity duration-300">
        <div className={`flex items-center gap-2 pointer-events-auto ${statusOpen ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'}`}>
          <Link
            to={`/watch/${anime.id}/1?total=${anime.episodes || 0}`}
            aria-label={`Play ${anime.title}`}
            className={`${actionSize} rounded-full bg-primary flex items-center justify-center hover:bg-primary-dark transition-colors ${focusRing}`}
          >
            <Play className="w-4 h-4 text-white fill-white" />
          </Link>
          {user && (
            <>
              <button
                type="button"
                data-watchlist-toggle
                onClick={() => setStatusOpen((open) => !open)}
                title={inWatchlist ? `Watchlist: ${currentStatus.label}` : 'Add to watchlist'}
                aria-label={inWatchlist ? `Watchlist status: ${currentStatus.label}` : 'Add to watchlist'}
                aria-expanded={statusOpen}
                className={`${actionSize} rounded-full ${actionBg} flex items-center justify-center transition-colors ${focusRing}`}
              >
                {inWatchlist
                  ? <span className={`w-2.5 h-2.5 rounded-full ${currentStatus.dot}`} />
                  : <Plus className="w-4 h-4 text-white" />}
              </button>
              <button
                type="button"
                onClick={() => toggleFavorite(anime)}
                aria-label={isFav ? `Remove ${anime.title} from favorites` : `Add ${anime.title} to favorites`}
                className={`${actionSize} rounded-full ${actionBg} flex items-center justify-center transition-colors ${focusRing}`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'text-anime-red fill-anime-red' : 'text-white'}`} />
              </button>
            </>
          )}
        </div>
      </div>

      {statusOpen && (
        <div
          ref={menuRef}
          className="absolute z-40 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[152px] rounded-lg border border-white/10 bg-[#0f172a]/95 backdrop-blur-md shadow-xl shadow-black/60 p-1.5"
        >
          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500">Watchlist</p>
          {WATCH_STATUSES.map((s) => {
            const active = inWatchlist && currentStatus.value === s.value
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => pickStatus(s.value)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                  active ? 'bg-white/10 text-white' : 'text-gray-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${s.dot}`} />
                {s.label}
                {active && <Check className="w-3 h-3 ml-auto text-green-400" />}
              </button>
            )
          })}
          {inWatchlist && (
            <button
              type="button"
              onClick={() => {
                setStatusOpen(false)
                toggleWatchlist(anime)
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 mt-1 rounded-lg text-xs font-medium text-left text-red-300 hover:bg-red-500/15 border-t border-white/10 transition-colors"
            >
              <X className="w-3 h-3" /> Remove from list
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function formatAiring(seconds, episode) {
  if (!seconds || seconds <= 0) return `Ep ${episode} today`
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const parts = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (parts.length === 0) parts.push(`${mins}m`)
  return `Ep ${episode} in ${parts.join(' ')}`
}

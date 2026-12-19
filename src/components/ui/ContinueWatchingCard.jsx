import { Link } from 'react-router-dom'
import { Play, X } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'

function formatTimestamp(seconds) {
  if (!seconds || seconds <= 0) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export default function ContinueWatchingCard({ item, onRemove }) {
  const [hovered, setHovered] = useState(false)
  // Resume in the audio the viewer prefers now, not the one recorded on the
  // entry: an old entry would otherwise pin this title to the other language
  // on every visit and keep recording that choice.
  const { audioMode } = useAuth()
  const progress = item.duration > 0 ? Math.min((item.currentTime / item.duration) * 100, 100) : 0

  return (
    <div
      className="w-[160px] sm:w-[200px] shrink-0 group relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link
        to={`/watch/${item.animeId}/${item.episode}?total=${item.totalEpisodes || 0}&audio=${audioMode || item.audioMode || 'sub'}`}
        className="block"
      >
        <div className="aspect-video rounded-lg overflow-hidden relative bg-gray-900 ring-1 ring-white/[0.06] transition-shadow duration-200 group-hover:ring-primary-light/50">
          <img
            src={item.coverImage}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(item.title?.slice(0,2) || '?')}&background=0d7fb5&color=fff&size=200` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

          {hovered && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-primary-light/95 flex items-center justify-center shadow-lg shadow-black/40 backdrop-blur-sm transition-transform scale-100 group-hover:scale-105">
                <Play className="w-5 h-5 text-[#04121f] fill-[#04121f] ml-0.5" />
              </div>
            </div>
          )}

          <div className="absolute top-2 left-2">
            <span className="px-2 py-0.5 rounded-[3px] bg-primary-light/90 text-[10px] font-bold text-[#04121f] backdrop-blur-sm">
              Ep {item.episode}
            </span>
          </div>

          {item.totalEpisodes > 0 && (
            <div className="absolute top-2 right-2">
              <span className="px-2 py-0.5 rounded-[3px] bg-black/65 text-[10px] font-medium text-gray-200 backdrop-blur-sm">
                {item.episode}/{item.totalEpisodes}
              </span>
            </div>
          )}

          <div className="absolute bottom-0 left-0 right-0">
            <div className="h-[3px] bg-white/15 w-full">
              <div
                className="h-full bg-primary-light transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </Link>

      <div className="mt-2 px-1">
        <h3 className="font-display text-[15px] font-semibold text-white/95 truncate group-hover:text-primary-light transition-colors">
          {item.title}
        </h3>
        <p className="text-[11px] text-gray-400 mt-0.5">
          {formatTimestamp(item.currentTime)} / {formatTimestamp(item.duration)}
        </p>
      </div>

      {onRemove && (
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onRemove(item.animeId)
          }}
          className="absolute -top-1 -right-1 w-8 h-8 sm:w-6 sm:h-6 rounded-full bg-gray-900/90 border border-white/10 flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity hover:bg-red-500/80 z-10"
          title="Remove"
        >
          <X className="w-3 h-3 text-gray-400 hover:text-white" />
        </button>
      )}
    </div>
  )
}

import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { TrendingUp, Clock, Shuffle, BookOpen, Eye, History, X } from 'lucide-react'
import { getTrendingManga, getLatestManga, getRandomManga } from '../api/manga'
import { SkeletonCarousel } from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import SearchAutocomplete from '../components/ui/SearchAutocomplete'
import ScrollRow from '../components/ui/ScrollRow'
import { useAuth } from '../context/AuthContext'
import { loadRecentMangaProgress, removeMangaProgress } from '../utils/mangaProgress'

function MangaCard({ manga }) {
  return (
    <Link
      to={`/manga/${manga.id}`}
      className="w-[160px] sm:w-[200px] shrink-0 group"
    >
      <div className="aspect-[3/4] rounded-lg overflow-hidden relative bg-gray-900 ring-1 ring-white/[0.06] transition-all duration-200 group-hover:-translate-y-1 group-hover:ring-primary-light/55">
        {manga.coverImage ? (
          <img
            src={manga.coverImage}
            alt={manga.title}
            className="w-full h-full object-cover"
            onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(manga.title?.slice(0, 2) || '?')}&background=0d7fb5&color=fff&size=200` }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <BookOpen className="w-8 h-8 text-gray-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
          {manga.tags?.slice(0, 2).map((t) => (
            <span key={t} className="px-1.5 py-0.5 rounded-[3px] bg-black/65 text-[9px] font-medium text-gray-200 backdrop-blur-sm">
              {t}
            </span>
          ))}
        </div>
        {manga.followedCount > 0 && (
          <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-black/65 text-[10px] text-gray-200 backdrop-blur-sm">
            <Eye className="w-3 h-3" />
            {(manga.followedCount / 1000).toFixed(manga.followedCount >= 10000 ? 0 : 1)}k
          </div>
        )}
      </div>
      <div className="mt-2 px-1">
        <h3 className="font-display text-[15px] font-semibold text-white/95 truncate group-hover:text-primary-light transition-colors">
          {manga.title}
        </h3>
        <p className="text-[11px] text-gray-500 mt-0.5 truncate">{manga.author}</p>
      </div>
    </Link>
  )
}

export default function MangaHome() {
  const [randomManga, setRandomManga] = useState(null)
  const [continueReading, setContinueReading] = useState([])
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const { data: trending, isLoading: trendingLoading, isError: trendingError, refetch: refetchTrending } = useQuery({
    queryKey: ['mangaTrending'],
    queryFn: () => getTrendingManga(20),
    staleTime: 5 * 60 * 1000,
  })

  const { data: latest, isLoading: latestLoading, isError: latestError, refetch: refetchLatest } = useQuery({
    queryKey: ['mangaLatest'],
    queryFn: () => getLatestManga(20),
    staleTime: 5 * 60 * 1000,
  })

  useEffect(() => {
    getRandomManga().then(setRandomManga).catch(() => {})
  }, [])

  useEffect(() => {
    setContinueReading(loadRecentMangaProgress(user?.uid))
  }, [user?.uid])

  const handleRemoveContinue = (mangaId) => {
    removeMangaProgress(mangaId, user?.uid)
    setContinueReading((prev) => prev.filter((entry) => entry.mangaId !== mangaId))
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {randomManga && (
        <div className="relative h-[50vh] min-h-[400px] overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-gray-950 via-gray-950/80 to-transparent z-10" />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/30 to-transparent z-10" />
          {randomManga.coverImage ? (
            <img
              src={randomManga.coverImage.replace('.256.jpg', '.512.jpg')}
              alt=""
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20" />
          )}
          <div className="absolute bottom-0 left-0 right-0 z-20 p-6 sm:p-10 max-w-5xl">
            <div className="flex items-center gap-2 mb-2">
              <Shuffle className="w-3.5 h-3.5 text-primary-light" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-primary-light">Random Pick</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-2 drop-shadow-lg">{randomManga.title}</h1>
            <p className="text-sm text-gray-300 mb-4 line-clamp-2 max-w-xl">{randomManga.description}</p>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to={`/manga/${randomManga.id}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-light hover:bg-[#7dd3fc] text-[#04121f] font-display font-bold rounded-lg transition-colors active:scale-[0.98]"
              >
                <BookOpen className="w-4 h-4" /> View Details
              </Link>
              <button
                onClick={() => getRandomManga().then(setRandomManga).catch(() => {})}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.07] hover:bg-white/15 text-white font-semibold rounded-lg border border-white/20 transition-colors"
              >
                <Shuffle className="w-4 h-4" /> Another Random
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 sm:px-6 lg:px-8 -mt-6 relative z-30 mb-6 max-w-2xl">
        <SearchAutocomplete kind="manga" variant="large" />
      </div>

      {continueReading.length > 0 && (
        <section className="mb-8 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-primary-light" /> Continue Reading
            </h2>
          </div>
          <ScrollRow label="Continue Reading" gapClass="gap-3">
            {continueReading.map((entry) => (
              <div key={entry.mangaId} className="w-[160px] sm:w-[200px] shrink-0 group relative">
                <Link
                  to={`/manga/${entry.mangaId}/read/${encodeURIComponent(entry.chapterId)}`}
                  className="block"
                >
                  <div className="aspect-[3/4] rounded-xl overflow-hidden relative bg-gray-900">
                    {entry.coverImage ? (
                      <img
                        src={entry.coverImage}
                        alt={entry.title || 'Manga cover'}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent((entry.title || '?').slice(0, 2))}&background=7c3aed&color=fff&size=200` }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-800">
                        <BookOpen className="w-8 h-8 text-gray-600" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                    <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white backdrop-blur-sm">
                      {entry.chapterNum ? `Ch. ${entry.chapterNum}` : 'Resume'}
                    </span>
                  </div>
                  <div className="mt-2 px-1">
                    <h3 className="font-display text-[15px] font-semibold text-white/95 truncate group-hover:text-primary-light transition-colors">
                      {entry.title || 'Manga'}
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                      {entry.pageCount > 0
                        ? `Page ${(entry.page || 0) + 1} of ${entry.pageCount}`
                        : 'Continue reading'}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemoveContinue(entry.mangaId)}
                  aria-label={`Remove ${entry.title || 'manga'} from Continue Reading`}
                  title="Remove from Continue Reading"
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 border border-white/15 flex items-center justify-center text-gray-200 hover:bg-red-500 hover:text-white transition-colors z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </ScrollRow>
        </section>
      )}

      {trendingLoading || latestLoading ? (
        <div className="px-4 sm:px-6 lg:px-8">
          <SkeletonCarousel />
          <SkeletonCarousel />
        </div>
      ) : (trendingError || latestError) && !trending && !latest ? (
        <ErrorState
          title="Couldn't load manga"
          message="The manga catalog didn't respond. Check your connection or try again in a moment."
          onRetry={() => { refetchTrending(); refetchLatest() }}
        />
      ) : (
        <>
          <section className="mb-8 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary-light" /> Trending Manga
              </h2>
              <Link to="/manga/search?sort=trending" className="text-xs text-primary-light hover:underline">See All</Link>
            </div>
            <ScrollRow label="Trending Manga" gapClass="gap-3">
              {(trending?.data || []).map((manga) => (
                <MangaCard key={manga.id} manga={manga} />
              ))}
            </ScrollRow>
          </section>

          <section className="mb-8 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary-light" /> Latest Updates
              </h2>
              <Link to="/manga/search?sort=latest" className="text-xs text-primary-light hover:underline">See All</Link>
            </div>
            <ScrollRow label="Latest Updates" gapClass="gap-3">
              {(latest?.data || []).map((manga) => (
                <MangaCard key={manga.id} manga={manga} />
              ))}
            </ScrollRow>
          </section>
        </>
      )}
    </div>
  )
}

import { useParams, Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { Star, Play, Plus, Check, Heart, Clock, Calendar, Film, Tv, BookOpen, ChevronRight } from 'lucide-react'
import { fetchMediaById, fetchRecommendations } from '../api/anilist'
import { getAnimeDetails, getEpisodes } from '../api/anikoto'
import { useAuth } from '../context/AuthContext'
import { getStatusLabel, getFormatLabel } from '../data/mockData'
import GenreTag from '../components/ui/GenreTag'
import AnimeCard from '../components/ui/AnimeCard'
import ScrollRow from '../components/ui/ScrollRow'
import ShowMore from '../components/ui/ShowMore'
import { SkeletonPage } from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import { findMangaForAnime } from '../api/crosslink'

export default function AnimeDetail() {
  const { id } = useParams()
  const [anime, setAnime] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [activeTab, setActiveTab] = useState('overview')
  const [epPage, setEpPage] = useState(0)
  const [hasSub, setHasSub] = useState(false)
  const [hasDub, setHasDub] = useState(false)
  const [linkedManga, setLinkedManga] = useState(null)
  const [mangaLoading, setMangaLoading] = useState(false)
  const { user, toggleFavorite, toggleWatchlist, audioMode, setAudioMode } = useAuth()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setEpPage(0)

    Promise.all([
      fetchMediaById(id).catch(() => null),
      fetchRecommendations(Number(id)).catch(() => []),
    ])
      .then(([animeData, recs]) => {
        if (!cancelled) {
          setAnime(animeData)
          setRecommendations(recs)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load anime')
          setLoading(false)
        }
      })

    return () => { cancelled = true }
  }, [id, reloadKey])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getAnimeDetails(id)
      .then(async (details) => {
        const slug = details?.data?.id || details?.slug || details?.id
        if (cancelled || !slug) return
        const res = await getEpisodes(slug)
        const eps = Array.isArray(res) ? res : (res?.data || res?.episodes || [])
        if (cancelled) return
        const sub = eps.some((e) => e.hasSub)
        const dub = eps.some((e) => e.hasDub)
        setHasSub(sub)
        setHasDub(dub)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [id])

  useEffect(() => {
    if (!anime?.relations?.length) return
    let cancelled = false
    setMangaLoading(true)
    findMangaForAnime(anime.relations, anime.title)
      .then((m) => { if (!cancelled) setLinkedManga(m) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setMangaLoading(false) })
    return () => { cancelled = true }
  }, [anime?.relations, anime?.title])

  if (loading) return <SkeletonPage />

  if (!anime || error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <ErrorState
          title="Couldn't load this anime"
          message={error || 'This anime could not be loaded. It may have been removed, or the catalog is temporarily unavailable.'}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </div>
    )
  }

  const isFav = user?.favorites?.some((item) => (typeof item === 'object' ? item.id : item) === anime.id)
  const inWatchlist = user?.watchlist?.some((item) => (typeof item === 'object' ? item.id : item) === anime.id)
  const epCount = anime.episodes || (anime.nextAiringEpisode ? anime.nextAiringEpisode.episode - 1 : 0)
  const watchUrl = `/watch/${anime.id}/1?total=${epCount}&audio=${audioMode}`
  const EP_PAGE_SIZE = 100

  return (
    <div>
      <div className="relative w-full h-60 md:h-[550px] overflow-hidden">
        <img
          src={anime.bannerImage || anime.coverImage}
          alt={anime.title}
          className="w-full h-full object-cover"
          onError={(e) => { e.target.src = anime.coverImage }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-gray-950/80 to-transparent hidden md:block" />
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 -mt-28 md:-mt-48 relative z-10">
        <div className="flex flex-col md:flex-row gap-4 md:gap-10">
          <div className="w-32 md:w-56 shrink-0 mx-auto md:mx-0">
            <div className="aspect-[3/4] rounded-lg overflow-hidden shadow-2xl shadow-black/50 ring-1 ring-white/15">
              <img
                src={anime.coverImage}
                alt={anime.title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 max-w-full pt-2 md:pt-8">
            <h1 className="font-display text-2xl sm:text-3xl md:text-5xl font-extrabold tracking-tight text-white mb-1 leading-[1.05] text-center md:text-left">
              {anime.title}
            </h1>
            {anime.romajiTitle && anime.romajiTitle !== anime.title && (
              <p className="text-sm md:text-lg text-gray-400 mb-0.5 md:mb-1 font-medium text-center md:text-left">{anime.romajiTitle}</p>
            )}
            {anime.japaneseTitle && (
              <p className="text-xs md:text-base text-gray-500 mb-3 md:mb-4 text-center md:text-left">{anime.japaneseTitle}</p>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-3">
              {anime.genresRaw.slice(0, 4).map((g) => (
                <Link key={g} to={`/genres/${g.toLowerCase().replace(/ /g, '')}`}>
                  <GenreTag genreName={g} size="md" />
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 md:gap-3 mb-4">
              {hasSub && (
                <span className="px-2.5 py-0.5 rounded-[3px] text-xs font-bold bg-primary-light/10 text-primary-light border border-primary-light/40">SUB</span>
              )}
              {hasDub && (
                <span className="px-2.5 py-0.5 rounded-[3px] text-xs font-bold bg-accent/15 text-accent-light border border-accent/35">DUB</span>
              )}
              {anime.rating != null && (
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                  <span className="text-base font-bold text-white">{anime.rating}</span>
                </div>
              )}
              {anime.releaseYear && (
                <span className="text-xs md:text-sm text-gray-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {anime.releaseYear}
                </span>
              )}
              {epCount > 0 && (
                <span className="text-xs md:text-sm text-gray-400 flex items-center gap-1">
                  <Film className="w-3.5 h-3.5" /> {epCount} Episodes
                </span>
              )}
              {anime.duration && (
                <span className="text-xs md:text-sm text-gray-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {anime.duration} min/ep
                </span>
              )}
              {anime.format && (
                <span className="text-xs md:text-sm text-gray-400 flex items-center gap-1">
                  <Tv className="w-3.5 h-3.5" /> {getFormatLabel(anime.format)}
                </span>
              )}
              {anime.status && (
                <span className={`px-2 py-0.5 rounded-[3px] text-[10px] md:text-xs font-bold uppercase tracking-wider ${
                  anime.status === 'RELEASING' ? 'bg-green-400/20 text-green-400 border border-green-400/30'
                  : anime.status === 'FINISHED' ? 'bg-blue-400/20 text-blue-400 border border-blue-400/30'
                  : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                }`}>
                  {getStatusLabel(anime.status)}
                </span>
              )}
            </div>

            <div className="w-full flex gap-2 mb-4">
              <button
                onClick={() => setAudioMode('sub')}
                className={`flex-1 h-11 rounded-lg text-sm font-semibold transition-colors ${
                  audioMode === 'sub'
                    ? 'bg-primary text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Sub (Japanese)
              </button>
              <button
                onClick={() => setAudioMode('dub')}
                className={`flex-1 h-11 rounded-lg text-sm font-semibold transition-colors ${
                  audioMode === 'dub'
                    ? 'bg-primary text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Dub (English)
              </button>
            </div>

            {anime.description && (
              <ShowMore text={anime.description} lines={4} className="mb-5 text-[15px] md:text-base leading-relaxed md:leading-normal max-w-3xl" />
            )}

            <div className="flex flex-wrap items-center gap-3 mb-4 max-w-full max-sm:flex-col max-sm:w-full">
              <Link
                to={watchUrl}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-light hover:bg-[#7dd3fc] text-[#04121f] font-display font-bold rounded-lg transition-colors active:scale-[0.98] max-sm:w-full"
              >
                <Play className="w-5 h-5 fill-[#04121f]" /> Watch Now
                <span className="text-xs opacity-70 uppercase">{audioMode === 'sub' ? 'JP' : 'EN'}</span>
              </Link>
              {user && (
                <>
                  <button
                    onClick={() => toggleWatchlist(anime)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white/[0.07] hover:bg-white/15 text-white font-semibold rounded-lg border border-white/15 backdrop-blur-sm transition-colors active:scale-[0.98] max-sm:w-full"
                  >
                    {inWatchlist ? <Check className="w-5 h-5 text-green-400" /> : <Plus className="w-5 h-5" />}
                    {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
                  </button>
                  <button
                    onClick={() => toggleFavorite(anime)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white/[0.07] hover:bg-white/15 text-white font-semibold rounded-lg border border-white/15 backdrop-blur-sm transition-colors active:scale-[0.98] max-sm:w-full"
                  >
                    <Heart className={`w-5 h-5 ${isFav ? 'text-anime-red fill-anime-red' : ''}`} />
                    {isFav ? 'Favorited' : 'Favorite'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12">
          <div className="flex items-center gap-1 border-b border-white/10 mb-6 overflow-x-auto scrollbar-hide">
            {['overview', 'episodes', 'trailer', 'relations', 'characters'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-3 text-sm font-semibold capitalize border-b-2 transition-colors ${
                  activeTab === tab
                    ? 'text-white border-primary-light'
                    : 'text-gray-400 border-transparent hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
              {[
                anime.releaseYear && { label: 'Release Year', value: anime.releaseYear },
                epCount > 0 && { label: 'Episodes', value: epCount },
                anime.duration && { label: 'Episode Duration', value: `${anime.duration} min` },
                anime.format && { label: 'Format', value: getFormatLabel(anime.format) },
                anime.status && { label: 'Status', value: getStatusLabel(anime.status) },
                anime.studio && { label: 'Studio', value: anime.studio },
                anime.season && { label: 'Season', value: `${anime.season} ${anime.releaseYear}` },
                anime.rating != null && { label: 'Score', value: `${anime.rating} / 10` },
                anime.meanScore != null && { label: 'Mean Score', value: `${anime.meanScore} / 10` },
                { label: 'Genres', value: anime.genresRaw.join(', ') },
              ].filter(Boolean).map((item) => (
                <div key={item.label} className="flex items-start gap-3 bg-white/[0.02] rounded-lg p-3">
                  <span className="text-sm text-gray-500 w-32 shrink-0">{item.label}</span>
                  <span className="text-sm text-white font-medium">{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'episodes' && (
            <div className="max-w-3xl">
              {epCount > 0 ? (
                <div>
                  {epCount > EP_PAGE_SIZE && (
                    <div className="flex items-center gap-2 mb-4 flex-wrap">
                      {Array.from({ length: Math.ceil(epCount / EP_PAGE_SIZE) }, (_, i) => i).map((p) => {
                        const start = p * EP_PAGE_SIZE + 1
                        const end = Math.min((p + 1) * EP_PAGE_SIZE, epCount)
                        return (
                          <button
                            key={p}
                            onClick={() => setEpPage(p)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                              epPage === p
                                ? 'bg-primary-light/15 text-primary-light border border-primary-light/40'
                                : 'bg-white/5 border border-transparent text-gray-400 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {start}-{end}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <div className="space-y-1">
                    {Array.from(
                      { length: Math.min(EP_PAGE_SIZE, epCount - epPage * EP_PAGE_SIZE) },
                      (_, i) => epPage * EP_PAGE_SIZE + i + 1
                    ).map((ep) => (
                      <Link
                        key={ep}
                        to={`/watch/${anime.id}/${ep}?total=${epCount}&audio=${audioMode}`}
                        className="flex items-center gap-4 px-4 py-3 rounded-lg hover:bg-white/[0.04] transition-colors group"
                      >
                        <span className="text-sm font-mono text-gray-500 w-8 shrink-0 text-right">{ep}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-200 truncate group-hover:text-white transition-colors">
                            Episode {ep}
                          </p>
                        </div>
                        <Play className="w-4 h-4 text-gray-500 group-hover:text-primary-light transition-colors shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-16">
                  <Play className="w-10 h-10 text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-400">No episodes available for this anime</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'trailer' && (
            <div>
              {anime.trailer ? (
                <div className="max-w-3xl">
                  <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-gray-900 shadow-2xl">
                    <iframe
                      src={`https://www.youtube.com/embed/${anime.trailer.id}?rel=0`}
                      title={`${anime.title} - Trailer`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full"
                    />
                  </div>
                  <p className="text-sm text-gray-500 mt-3">Official trailer on YouTube</p>
                </div>
              ) : anime.streamingEpisodes?.length > 0 ? (
                <div className="max-w-3xl">
                  <p className="text-sm text-gray-400 mb-4">Available streaming episodes</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {anime.streamingEpisodes.slice(0, 8).map((ep, i) => (
                      <div key={i} className="bg-white/[0.03] rounded-xl overflow-hidden">
                        {ep.thumbnail && (
                          <img src={ep.thumbnail} alt={ep.title} className="w-full aspect-video object-cover" />
                        )}
                        <div className="p-3">
                          <p className="text-sm text-gray-200 truncate">{ep.title}</p>
                          {ep.site && <p className="text-xs text-gray-500 mt-1">{ep.site}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-16 max-w-3xl">
                  <Play className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-400">No trailer available for this anime</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'relations' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {anime.relations.filter((r) => ['PREQUEL', 'SEQUEL', 'SIDE_STORY', 'SPIN_OFF', 'ALTERNATIVE', 'ADAPTATION'].includes(r.type)).length === 0 ? (
                <p className="text-gray-500 col-span-full py-10 text-center">No related anime found</p>
              ) : (
                anime.relations
                  .filter((r) => ['PREQUEL', 'SEQUEL', 'SIDE_STORY', 'SPIN_OFF', 'ALTERNATIVE', 'ADAPTATION'].includes(r.type))
                  .map((rel) => (
                    <Link key={rel.id} to={`/anime/${rel.id}`} className="group">
                      <div className="aspect-[3/4] rounded-xl overflow-hidden anime-card-hover">
                        <img src={rel.coverImage} alt={rel.title} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">{rel.type.replace(/_/g, ' ').toLowerCase()}</p>
                      <p className="text-sm text-white truncate group-hover:text-primary-light transition-colors">{rel.title}</p>
                    </Link>
                  ))
              )}
            </div>
          )}

          {activeTab === 'characters' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {anime.characters.length === 0 ? (
                <p className="text-gray-500 col-span-full py-10 text-center">No character data available</p>
              ) : (
                anime.characters.map((char) => (
                  <div key={char.id} className="flex items-center gap-3 bg-white/[0.02] rounded-xl p-3">
                    {char.image ? (
                      <img src={char.image} alt={char.name} className="w-12 h-12 rounded-full object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-gray-500 text-sm font-bold">
                        {char.name[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm text-white truncate">{char.name}</p>
                      <p className="text-[10px] text-gray-500 uppercase tracking-wider">{char.role}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {recommendations.length > 0 && (
          <section className="mt-16">
            <h2 className="text-xl font-bold text-white mb-6">You Might Also Like</h2>
            <ScrollRow label="You Might Also Like" gapClass="gap-4" scrollClassName="pb-4">
              {recommendations.map((a) => (
                <AnimeCard key={a.id} anime={a} size="normal" />
              ))}
            </ScrollRow>
          </section>
        )}

        {!mangaLoading && linkedManga && (
          <section className="mt-10 animate-[fadeSlideUp_300ms_ease-out]">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-5 h-5 text-primary-light" />
              <h2 className="text-lg font-bold text-white">Read the Manga</h2>
            </div>
            <Link
              to={`/manga/${linkedManga.mangaId}`}
              className="block group"
            >
              <div className="bg-[#0f172a] rounded-xl border border-white/[0.08] shadow-xl shadow-black/30 overflow-hidden hover:border-primary-light/40 transition-colors duration-300">
                <div className="flex flex-col md:flex-row items-stretch">
                  <div className="w-full md:w-32 shrink-0">
                    <div className="aspect-[3/4] md:aspect-auto md:h-full">
                      {linkedManga.coverImage ? (
                        <img
                          src={linkedManga.coverImage}
                          alt={linkedManga.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                          <BookOpen className="w-8 h-8 text-gray-600" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 p-4 md:p-6 flex flex-col justify-between gap-3">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-[3px] text-[10px] font-bold uppercase tracking-wider bg-accent/15 text-accent-light border border-accent/35 mb-2">
                        Manga Adaptation
                      </span>
                      <h3 className="font-display text-lg font-bold text-white group-hover:text-primary-light transition-colors">
                        {linkedManga.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-400">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          linkedManga.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                          linkedManga.status === 'ongoing' ? 'bg-blue-500/20 text-blue-400' :
                          'bg-yellow-500/20 text-yellow-400'
                        }`}>
                          {linkedManga.status}
                        </span>
                        {linkedManga.author && <span>Author: {linkedManga.author}</span>}
                        {linkedManga.latestChapter && <span>Latest: Chapter {linkedManga.latestChapter}</span>}
                      </div>
                      {linkedManga.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {linkedManga.tags.slice(0, 4).map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded-full bg-white/5 text-gray-400 text-[10px] border border-white/5">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                      {linkedManga.description && (
                        <p className="text-sm text-gray-500 mt-2 line-clamp-2">{linkedManga.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-light hover:bg-[#7dd3fc] text-[#04121f] text-sm font-display font-bold rounded-lg transition-colors active:scale-[0.98]">
                        <BookOpen className="w-4 h-4" />
                        Read from Chapter 1
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </section>
        )}
      </div>
    </div>
  )
}

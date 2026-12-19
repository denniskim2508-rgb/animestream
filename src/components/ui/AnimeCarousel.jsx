import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import AnimeCard from './AnimeCard'

const arrowClass =
  'absolute top-0 bottom-0 w-12 bg-gradient-to-r from-gray-950/90 to-transparent z-10 flex items-center justify-center opacity-0 group-hover/section:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-light transition-opacity'

export default function AnimeCarousel({ title, animeList, size = 'normal', seeAllLink }) {
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)

  const checkScroll = () => {
    if (!scrollRef.current) return
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current
    setCanScrollLeft(scrollLeft > 10)
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10)
  }

  const scroll = (direction) => {
    if (!scrollRef.current) return
    const amount = scrollRef.current.clientWidth * 0.75
    scrollRef.current.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' })
    setTimeout(checkScroll, 400)
  }

  return (
    <div className="relative group/section">
      <div className="flex items-center justify-between mb-4 px-4 sm:px-6 lg:px-8 2xl:px-12">
        <h2 className="flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-white">
          <span aria-hidden="true" className="w-[3px] h-5 rounded-full bg-primary-light" />
          {title}
        </h2>
        {seeAllLink && (
          <Link
            to={seeAllLink}
            className="text-sm text-primary-light hover:text-white transition-colors font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-light focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950"
          >
            See All →
          </Link>
        )}
      </div>

      <div className="relative">
        {canScrollLeft && (
          <button
            onClick={() => scroll('left')}
            aria-label={`Scroll ${title} left`}
            className={`${arrowClass} left-0`}
          >
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
        )}
        {canScrollRight && (
          <button
            onClick={() => scroll('right')}
            aria-label={`Scroll ${title} right`}
            className={`${arrowClass} right-0 bg-gradient-to-l`}
          >
            <ChevronRight className="w-6 h-6 text-white" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex gap-3 overflow-x-auto scrollbar-hide px-4 sm:px-6 lg:px-8 2xl:px-12 pb-4"
        >
          {animeList.map((anime) => (
            <AnimeCard key={anime.id} anime={anime} size={size} />
          ))}
        </div>
      </div>
    </div>
  )
}

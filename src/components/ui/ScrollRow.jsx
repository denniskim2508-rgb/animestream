import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const arrowClass =
  'absolute top-0 bottom-0 w-10 sm:w-12 bg-gradient-to-r from-gray-950/90 to-transparent z-10 hidden sm:flex items-center justify-center opacity-0 group-hover/section:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary transition-opacity'

// Horizontal strip with left/right arrow buttons, the same way the home page
// rows scroll. Touch screens still swipe; the arrows show on hover with a mouse.
export default function ScrollRow({
  children,
  label = 'items',
  className = '',
  scrollClassName = '',
  gapClass = 'gap-3',
  arrowClassName = '',
}) {
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 10)
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10)
  }, [])

  useEffect(() => {
    checkScroll()
    const el = scrollRef.current
    if (!el) return
    window.addEventListener('resize', checkScroll)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkScroll) : null
    ro?.observe(el)
    return () => {
      window.removeEventListener('resize', checkScroll)
      ro?.disconnect()
    }
  }, [checkScroll, children])

  const scroll = (direction) => {
    if (!scrollRef.current) return
    const amount = scrollRef.current.clientWidth * 0.75
    scrollRef.current.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' })
    setTimeout(checkScroll, 400)
  }

  return (
    <div className={`relative group/section ${className}`}>
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scroll('left')}
          aria-label={`Scroll ${label} left`}
          className={`${arrowClass} left-0 ${arrowClassName}`}
        >
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => scroll('right')}
          aria-label={`Scroll ${label} right`}
          className={`${arrowClass} right-0 bg-gradient-to-l ${arrowClassName}`}
        >
          <ChevronRight className="w-6 h-6 text-white" />
        </button>
      )}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className={`flex ${gapClass} overflow-x-auto scrollbar-hide pb-2 ${scrollClassName}`}
      >
        {children}
      </div>
    </div>
  )
}

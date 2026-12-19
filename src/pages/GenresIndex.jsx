import { Link } from 'react-router-dom'
import { getAllGenres } from '../data/mockData'

export default function GenresIndex() {
  const genres = getAllGenres()

  return (
    <div className="min-h-screen bg-gray-950 pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto">
      <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold tracking-tight text-white mb-2">
        <span aria-hidden="true" className="w-1 h-7 rounded-full bg-primary-light" />
        Browse by Genre
      </h1>
      <p className="text-gray-400 mb-8">Explore anime across every genre and find your next favorite series</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {genres.map((genre) => (
          <Link
            key={genre.id}
            to={`/genres/${genre.id}`}
            className="group relative overflow-hidden rounded-lg aspect-[3/4] flex items-end ring-1 ring-white/[0.06] transition-all duration-200 hover:-translate-y-1 hover:ring-primary-light/55"
          >
            <img
              src={genre.image}
              alt={genre.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <span className="relative z-10 w-full text-center font-display text-sm font-bold text-white pb-3 drop-shadow-lg">
              {genre.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}

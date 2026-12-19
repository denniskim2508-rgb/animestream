import { Link } from 'react-router-dom'
import { Film } from 'lucide-react'

export const inputClass =
  'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[15px] text-white placeholder-gray-600 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25'

export const labelClass = 'block text-sm font-medium text-gray-300 mb-1.5'

export const buttonClass =
  'w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60'

function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2.5 w-fit">
      <span className="w-9 h-9 rounded-md bg-[#0b1424] border border-primary-light/40 flex items-center justify-center">
        <Film className="w-5 h-5 text-primary-light" />
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight text-white">
        Kaisen<span className="text-primary-light"> X</span>
      </span>
    </Link>
  )
}

// One frame for sign-in, sign-up, and password reset: a plain two-column page
// on desktop, a single column on phones.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-gray-950 text-white lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden lg:flex flex-col justify-between border-r border-white/[0.07] bg-[#0a101d] px-12 py-10">
        <Wordmark />
        <div className="max-w-md">
          <span aria-hidden="true" className="block w-8 h-[3px] rounded-full bg-primary-light mb-5" />
          <p className="font-display text-3xl font-semibold leading-snug tracking-tight">
            Anime, manga, and your list in one place.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-gray-400">
            Keep your watchlist, favorites, and episode progress on every device.
            Sign in once and pick up where you stopped.
          </p>
        </div>
        <p className="text-xs text-gray-600">Kaisen X Anime</p>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm mx-auto">
          <div className="lg:hidden mb-8">
            <Wordmark />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-gray-400">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-6 text-sm text-gray-400">{footer}</div>}
        </div>
      </main>
    </div>
  )
}

import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE = 'Kaisen X Anime'

const EXACT_TITLES = {
  '/': 'Home',
  '/home': 'Home',
  '/browse': 'Browse Anime',
  '/genres': 'Genres',
  '/manga': 'Manga',
  '/manga/search': 'Manga Search',
  '/search': 'Search',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/notifications': 'Notifications',
  '/about': 'About',
  '/login': 'Sign In',
  '/signup': 'Create Account',
  '/forgot-password': 'Reset Password',
  '/terms': 'Terms of Service',
  '/privacy': 'Privacy Policy',
  '/dmca': 'DMCA',
  '/help': 'Help Center',
  '/admin/providers': 'Provider Dashboard',
}

const PREFIX_TITLES = [
  ['/anime/', 'Anime'],
  ['/watch/', 'Player'],
  ['/genres/', 'Genre'],
  ['/manga/', 'Manga'],
]

function titleFor(pathname) {
  if (EXACT_TITLES[pathname]) return EXACT_TITLES[pathname]
  const match = PREFIX_TITLES.find(([prefix]) => pathname.startsWith(prefix))
  return match ? match[1] : null
}

// Gives every route a readable tab / history title instead of one static title
// for the whole app.
export default function RouteTitle() {
  const { pathname } = useLocation()

  useEffect(() => {
    const page = titleFor(pathname)
    document.title = page ? `${page} · ${SITE}` : SITE
  }, [pathname])

  return null
}

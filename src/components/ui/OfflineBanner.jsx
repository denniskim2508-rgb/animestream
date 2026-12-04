import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

// Shown only when the OS reports no connection, so the app never looks empty or
// broken on a dead network (the service worker keeps the shell usable offline).
export default function OfflineBanner() {
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  )

  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => setOffline(false)
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (!offline) return null

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[200] flex items-center gap-2 px-4 py-2.5 rounded-full bg-gray-900 border border-white/10 shadow-xl text-sm text-white">
      <WifiOff className="w-4 h-4 text-amber-400" />
      You&rsquo;re offline — check your connection
    </div>
  )
}

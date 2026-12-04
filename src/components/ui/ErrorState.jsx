import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, WifiOff, RotateCcw } from 'lucide-react'

// Live connection state, so a failed request can say "you're offline" instead
// of blaming the server (or showing an empty page).
function useOnlineStatus() {
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false,
  )

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return online
}

/**
 * Message shown in place of content that could not be loaded.
 *
 * Offline-aware: when the device has no connection it says so (and keeps the
 * wording honest about what the app can do without one), and it retries by
 * itself once the connection returns, so a viewer who walked out of signal does
 * not have to tap anything when they walk back in.
 */
export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) {
  const online = useOnlineStatus()
  const offline = !online
  const [retrying, setRetrying] = useState(false)

  const retry = useCallback(async () => {
    if (!onRetry) return
    setRetrying(true)
    try {
      await onRetry()
    } finally {
      setRetrying(false)
    }
  }, [onRetry])

  // Only react to a transition, never to mount, so a page that is already
  // online does not immediately re-run its request.
  const wasOfflineRef = useRef(offline)
  useEffect(() => {
    const cameBackOnline = wasOfflineRef.current && !offline
    wasOfflineRef.current = offline
    if (cameBackOnline) retry()
  }, [offline, retry])

  const Icon = offline ? WifiOff : AlertTriangle

  return (
    <div className={`flex items-center justify-center px-4 py-16 sm:py-20 ${className}`}>
      <div className="text-center max-w-md">
        <div
          className={`mx-auto mb-4 w-14 h-14 rounded-full flex items-center justify-center ${
            offline ? 'bg-amber-400/10 text-amber-300' : 'bg-red-400/10 text-red-300'
          }`}
        >
          <Icon className="w-7 h-7" />
        </div>
        <p className="text-lg font-semibold text-white">{offline ? "You're offline" : title}</p>
        <p className="text-sm text-gray-400 mt-2">
          {offline
            ? 'This needs a connection. It will load as soon as you are back online.'
            : message || 'Something went wrong while loading this. Please try again.'}
        </p>
        {onRetry && (
          <button
            onClick={retry}
            disabled={retrying}
            className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-full transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950"
          >
            <RotateCcw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'Trying…' : retryLabel}
          </button>
        )}
      </div>
    </div>
  )
}

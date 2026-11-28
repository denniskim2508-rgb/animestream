// Watchlist tracking states, modelled on the status lists most anime trackers
// use (planning -> watching -> completed, plus on-hold and dropped).
export const WATCH_STATUSES = [
  { value: 'planning', label: 'Planning', badge: 'bg-sky-400/15 text-sky-300 border-sky-400/30', dot: 'bg-sky-400' },
  { value: 'watching', label: 'Watching', badge: 'bg-green-400/15 text-green-300 border-green-400/30', dot: 'bg-green-400' },
  { value: 'completed', label: 'Completed', badge: 'bg-blue-400/15 text-blue-300 border-blue-400/30', dot: 'bg-blue-400' },
  { value: 'onhold', label: 'On Hold', badge: 'bg-amber-400/15 text-amber-300 border-amber-400/30', dot: 'bg-amber-400' },
  { value: 'dropped', label: 'Dropped', badge: 'bg-red-400/15 text-red-300 border-red-400/30', dot: 'bg-red-400' },
]

export const DEFAULT_WATCH_STATUS = 'planning'

export function isValidWatchStatus(value) {
  return WATCH_STATUSES.some((s) => s.value === value)
}

export function watchStatusMeta(value) {
  return WATCH_STATUSES.find((s) => s.value === value) || WATCH_STATUSES[0]
}

// Older entries were saved without a tracking state (or as a bare id), so every
// read path normalizes them to "planning" instead of showing a blank status.
export function normalizeWatchEntry(item) {
  if (item && typeof item === 'object') {
    return isValidWatchStatus(item.watchStatus)
      ? item
      : { ...item, watchStatus: DEFAULT_WATCH_STATUS }
  }
  return {
    id: item,
    title: `Anime #${item}`,
    coverImage: null,
    episodes: 0,
    status: null,
    watchStatus: DEFAULT_WATCH_STATUS,
  }
}

export function normalizeWatchlist(list) {
  return (Array.isArray(list) ? list : []).map(normalizeWatchEntry)
}

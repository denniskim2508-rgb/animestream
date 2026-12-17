// Manga reading history: the chapter (and page) a title was last left at.
//
// Stored on the device and scoped per account, so two people sharing a browser
// keep their own place in the same series. This is what powers "Continue
// Reading" on the manga page and the Continue Reading row on the manga home.
// The reader's own rememberLastPage setting still decides whether a chapter
// resumes mid-page; this history is what the "continue" links point at.

const STORAGE_KEY = 'mangaReadingProgress'
const MAX_ENTRIES = 40

function keyFor(uid) {
  return uid ? `${STORAGE_KEY}:${uid}` : STORAGE_KEY
}

function readAll(uid) {
  try {
    const raw = JSON.parse(localStorage.getItem(keyFor(uid)) || '{}')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}

function writeAll(uid, map) {
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(map))
  } catch { /* silent: storage can be full or blocked */ }
}

export function saveMangaProgress(entry, uid) {
  if (!entry?.mangaId || !entry?.chapterId) return
  const map = readAll(uid)
  map[entry.mangaId] = {
    ...map[entry.mangaId],
    ...entry,
    updatedAt: Date.now(),
  }
  const entries = Object.entries(map)
  if (entries.length > MAX_ENTRIES) {
    entries.sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
    writeAll(uid, Object.fromEntries(entries.slice(0, MAX_ENTRIES)))
    return
  }
  writeAll(uid, map)
}

export function loadMangaProgress(mangaId, uid) {
  if (!mangaId) return null
  const entry = readAll(uid)[mangaId]
  return entry?.chapterId ? entry : null
}

export function removeMangaProgress(mangaId, uid) {
  if (!mangaId) return
  const map = readAll(uid)
  if (!(mangaId in map)) return
  delete map[mangaId]
  writeAll(uid, map)
}

export function loadRecentMangaProgress(uid, limit = 12) {
  return Object.entries(readAll(uid))
    .map(([mangaId, entry]) => ({ mangaId, ...entry }))
    .filter((entry) => entry.chapterId)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, limit)
}

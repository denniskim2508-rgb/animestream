import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  writeBatch,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db } from '../firebase'
import { getRandomAvatar } from '../data/avatars'
import { THEMES, DEFAULT_THEME } from '../data/themes'
import { ADMIN_EMAILS } from '../config/admin'
import {
  loadAudioPreference,
  saveAudioPreference,
  loadAudioPreferenceManual,
  saveAudioPreferenceManual,
  derivePreferredAudio,
} from '../utils/videoSettings'
import { DEFAULT_WATCH_STATUS, isValidWatchStatus, normalizeWatchlist } from '../utils/watchlist'

// An imported list can be long; this keeps a single Firestore document well
// inside its size limit (entries carry a title and a cover URL each).
const WATCHLIST_IMPORT_LIMIT = 500

const AuthContext = createContext(null)

function isAdminEmail(email) {
  const e = String(email || '').trim().toLowerCase()
  return e.length > 0 && ADMIN_EMAILS.some((a) => String(a).trim().toLowerCase() === e)
}

function applyAccent(name) {
  const theme = THEMES[name] || THEMES[DEFAULT_THEME]
  const root = document.documentElement
  root.style.setProperty('--color-primary', theme.primary)
  root.style.setProperty('--color-primary-light', theme.primaryLight)
  root.style.setProperty('--color-primary-dark', theme.primaryDark)
}

function getLocalAccent() {
  try { return localStorage.getItem('appAccent') || DEFAULT_THEME } catch { return DEFAULT_THEME }
}

function saveLocalAccent(name) {
  try { localStorage.setItem('appAccent', name) } catch { /* silent */ }
}

async function getProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? snap.data() : null
}

async function ensureProfile(firebaseUser, name) {
  const existing = await getProfile(firebaseUser.uid)
  if (existing) return existing
  const avatar = getRandomAvatar()
  const profile = {
    name: name || firebaseUser.displayName || 'User',
    email: firebaseUser.email,
    avatar: avatar.image,
    avatarName: avatar.name,
    plan: 'free',
    joinDate: new Date().toISOString().split('T')[0],
    favorites: [],
    watchlist: [],
    continueWatching: [],
    watchMinutes: 0,
    badges: [],
    commentsPosted: 0,
    accent: getLocalAccent(),
    preferredAudio: loadAudioPreference() || 'sub',
    dubWatchCount: 0,
    subWatchCount: 0,
    createdAt: serverTimestamp(),
  }
  await setDoc(doc(db, 'users', firebaseUser.uid), profile)
  return profile
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [audioMode, setAudioModeState] = useState(() => loadAudioPreference() || 'sub')
  const audioOverrideRef = useRef(false)
  const [notifications, setNotifications] = useState([])
  const [accent, setAccentState] = useState(() => getLocalAccent())
  const userRef = useRef(null)
  userRef.current = user

  // Latest in-memory Continue Watching list plus a serialized Firestore write
  // queue. Every CW update builds on the most recent list and writes land one
  // at a time, so overlapping saves can never clobber each other out of order
  // (an older episode write must not overwrite a newer one).
  const latestCwRef = useRef(null)
  const cwWriteQueueRef = useRef(Promise.resolve())
  useEffect(() => {
    latestCwRef.current = user?.continueWatching || []
  }, [user?.continueWatching])

  const unreadCount = notifications.filter((n) => !n.read).length
  const isAdmin = isAdminEmail(user?.email)

  // Choosing a language is an explicit user action: it wins over any stored or
  // learned preference for this session and persists as the new preference
  // (Firestore for signed-in users, localStorage for guests).
  const setAudioMode = useCallback((mode) => {
    const next = mode === 'dub' ? 'dub' : 'sub'
    const uid = userRef.current?.uid
    setAudioModeState(next)
    audioOverrideRef.current = true
    // Stored on this device first so the choice is remembered even if the
    // profile write below is rejected or the connection drops.
    saveAudioPreference(next, uid)
    // Remember that this was a deliberate choice so behaviour-based learning
    // never silently overrides it on a later session.
    saveAudioPreferenceManual(uid)
    if (uid) {
      updateDoc(doc(db, 'users', uid), { preferredAudio: next }).catch(() => {})
    }
  }, [])

  const setAccent = useCallback(async (name) => {
    const valid = THEMES[name] ? name : DEFAULT_THEME
    setAccentState(valid)
    applyAccent(valid)
    saveLocalAccent(valid)
    const u = userRef.current
    if (u) {
      try {
        await updateDoc(doc(db, 'users', u.uid), { accent: valid })
        setUser((prev) => ({ ...prev, accent: valid }))
      } catch { /* silent */ }
    }
  }, [])

  useEffect(() => {
    applyAccent(accent)
  }, [])

  useEffect(() => {
    if (!user) { setNotifications([]); return }
    const q = query(collection(db, 'users', user.uid, 'notifications'), orderBy('createdAt', 'desc'))
    return onSnapshot(q, (snap) => {
      setNotifications(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
  }, [user?.uid])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profile = await getProfile(fbUser.uid)
        if (profile) {
          setUser({ uid: fbUser.uid, ...profile })
          if (!audioOverrideRef.current) {
            // A choice made on this device wins over the profile: it is what
            // the viewer last picked here, and it still applies when the
            // profile write never landed. A different account on the same
            // device has its own entry, so it does not inherit this one.
            const localAudio = loadAudioPreference(fbUser.uid)
            const pref = localAudio || profile.preferredAudio
            if (pref) setAudioModeState(pref === 'dub' ? 'dub' : 'sub')
            if (localAudio && localAudio !== profile.preferredAudio) {
              updateDoc(doc(db, 'users', fbUser.uid), { preferredAudio: localAudio }).catch(() => {})
            }
          }
          if (profile.accent) {
            setAccentState(profile.accent)
            applyAccent(profile.accent)
          }
        } else {
          const profile2 = await ensureProfile(fbUser)
          setUser({ uid: fbUser.uid, ...profile2 })
        }
      } else {
        setUser(null)
        applyAccent(getLocalAccent())
      }
      setLoading(false)
    })
    return unsub
  }, [])

  const login = useCallback(async (email, password) => {
    setLoading(true)
    try {
      await signInWithEmailAndPassword(auth, email, password)
      setLoading(false)
      return true
    } catch (err) {
      setLoading(false)
      throw err
    }
  }, [])

  const signup = useCallback(async (name, email, password) => {
    setLoading(true)
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      await updateProfile(cred.user, { displayName: name })
      const profile = await ensureProfile(cred.user, name)
      setUser({ uid: cred.user.uid, ...profile })
      await addDoc(collection(db, 'users', cred.user.uid, 'notifications'), {
        title: 'Welcome to Kaisen X Anime!',
        body: `Hey ${name || 'there'}! Your account is set up. Start exploring anime, build your watchlist, and track your favorites.`,
        type: 'welcome',
        link: '/browse',
        read: false,
        createdAt: serverTimestamp(),
      })
      setLoading(false)
      return true
    } catch (err) {
      setLoading(false)
      throw err
    }
  }, [])

  const logout = useCallback(async () => {
    await signOut(auth)
    setUser(null)
  }, [])

  const resetPassword = useCallback((email) => {
    return sendPasswordResetEmail(auth, email)
  }, [])

  const updateProfileField = useCallback(async (fields) => {
    if (!user) return
    await updateDoc(doc(db, 'users', user.uid), fields)
    setUser((prev) => ({ ...prev, ...fields }))
  }, [user])

  const toggleFavorite = useCallback(async (anime) => {
    if (!user) return
    const id = typeof anime === 'object' ? anime.id : anime
    const existing = user.favorites || []
    const isFav = existing.some((item) => (typeof item === 'object' ? item.id : item) === id)
    const updated = isFav
      ? existing.filter((item) => (typeof item === 'object' ? item.id : item) !== id)
      : [...existing, { id: anime.id, title: anime.title, coverImage: anime.coverImage, episodes: anime.episodes || 0, status: anime.status || null }]
    await updateDoc(doc(db, 'users', user.uid), { favorites: updated })
    setUser((prev) => ({ ...prev, favorites: updated }))
  }, [user])

  // Adding to the watchlist defaults to "Planning"; `watchStatus` is kept
  // separate from `status`, which is the anime's own airing status.
  const toggleWatchlist = useCallback(async (anime, watchStatus = DEFAULT_WATCH_STATUS) => {
    if (!user) return
    const id = typeof anime === 'object' ? anime.id : anime
    const existing = user.watchlist || []
    const isIn = existing.some((item) => (typeof item === 'object' ? item.id : item) === id)
    const updated = isIn
      ? existing.filter((item) => (typeof item === 'object' ? item.id : item) !== id)
      : [...existing, {
        id: anime.id,
        title: anime.title,
        coverImage: anime.coverImage,
        episodes: anime.episodes || 0,
        status: anime.status || null,
        watchStatus: isValidWatchStatus(watchStatus) ? watchStatus : DEFAULT_WATCH_STATUS,
        addedAt: Date.now(),
      }]
    await updateDoc(doc(db, 'users', user.uid), { watchlist: updated })
    setUser((prev) => ({ ...prev, watchlist: updated }))
  }, [user])

  // Bulk add for list imports: one write instead of one per title, entries
  // already in the watchlist keep their current tracking state, and anything
  // duplicated inside the import is only added once.
  const importWatchlist = useCallback(async (entries) => {
    const u = userRef.current
    const incoming = Array.isArray(entries) ? entries : []
    if (!u) return { added: 0, duplicates: 0, overflow: 0 }

    const existing = normalizeWatchlist(u.watchlist || [])
    const seen = new Set(existing.map((item) => String(item.id)))
    const fresh = []
    for (const entry of incoming) {
      if (!entry || entry.id == null) continue
      const key = String(entry.id)
      if (seen.has(key)) continue
      seen.add(key)
      fresh.push({
        id: entry.id,
        title: entry.title || `Anime #${entry.id}`,
        coverImage: entry.coverImage || null,
        episodes: entry.episodes || 0,
        status: entry.status || null,
        watchStatus: isValidWatchStatus(entry.watchStatus) ? entry.watchStatus : DEFAULT_WATCH_STATUS,
        addedAt: entry.addedAt || Date.now(),
      })
    }

    const added = fresh.slice(0, WATCHLIST_IMPORT_LIMIT)
    const updated = [...existing, ...added]
    await updateDoc(doc(db, 'users', u.uid), { watchlist: updated })
    setUser((prev) => ({ ...prev, watchlist: updated }))
    return {
      added: added.length,
      duplicates: incoming.length - fresh.length,
      overflow: fresh.length - added.length,
    }
  }, [])

  const setWatchlistStatus = useCallback(async (animeId, watchStatus) => {
    if (!user || !isValidWatchStatus(watchStatus)) return
    const updated = (user.watchlist || []).map((item) => {
      const id = typeof item === 'object' ? item.id : item
      if (String(id) !== String(animeId)) return item
      return typeof item === 'object'
        ? { ...item, watchStatus }
        : { id, title: `Anime #${id}`, coverImage: null, episodes: 0, status: null, watchStatus }
    })
    await updateDoc(doc(db, 'users', user.uid), { watchlist: updated })
    setUser((prev) => ({ ...prev, watchlist: updated }))
  }, [user])

  const getLocalContinueWatching = () => {
    try { return JSON.parse(localStorage.getItem('cw_guest') || '[]') } catch { return [] }
  }
  const saveLocalContinueWatching = (list) => {
    localStorage.setItem('cw_guest', JSON.stringify(list))
  }

  const addContinueWatching = useCallback(async (animeId, episode, title, coverImage, totalEpisodes, audioMode, provider) => {
    const u = userRef.current
    const list = u ? (latestCwRef.current ?? (u.continueWatching || [])) : getLocalContinueWatching()
    const prev = list.find((e) => e.animeId === String(animeId))
    const now = Date.now()
    const sameEpisode = prev?.episode === Number(episode)
    const audio = audioMode === 'dub' ? 'dub' : 'sub'
    const entry = {
      animeId: String(animeId),
      episode: Number(episode),
      title: title || prev?.title || '',
      coverImage: coverImage || prev?.coverImage || '',
      totalEpisodes: Number(totalEpisodes) || prev?.totalEpisodes || 0,
      audioMode: audio,
      audioLanguage: audio,
      provider: provider || prev?.provider || null,
      currentTime: sameEpisode && !prev?.completed ? prev?.currentTime || 0 : 0,
      duration: prev?.duration || 0,
      progressPercent: sameEpisode && !prev?.completed ? prev?.progressPercent || 0 : 0,
      completed: false,
      completedAt: null,
      updatedAt: prev?.updatedAt || now,
    }
    if (!u) {
      const filtered = getLocalContinueWatching().filter(
        (e) => e.animeId !== String(animeId)
      )
      saveLocalContinueWatching([entry, ...filtered].slice(0, 10))
      return
    }
    // Starting an episode moves a planned/on-hold watchlist entry to Watching,
    // the way most tracking sites do, without touching entries the user has
    // already marked completed or dropped.
    const watchlist = u.watchlist || []
    const wlIndex = watchlist.findIndex((item) => String(typeof item === 'object' ? item.id : item) === String(animeId))
    let nextWatchlist = watchlist
    if (wlIndex !== -1) {
      const current = watchlist[wlIndex]
      const prevStatus = typeof current === 'object' ? current.watchStatus : undefined
      if (!prevStatus || prevStatus === 'planning' || prevStatus === 'onhold') {
        const base = typeof current === 'object'
          ? current
          : { id: current, title: title || '', coverImage: coverImage || '', episodes: 0, status: null }
        nextWatchlist = watchlist.map((item, i) => (i === wlIndex ? { ...base, watchStatus: 'watching' } : item))
      }
    }
    const watchlistChanged = nextWatchlist !== watchlist

    const existing = list.filter((e) => e.animeId !== String(animeId))
    const updated = [entry, ...existing].slice(0, 20)
    latestCwRef.current = updated
    // Count a watch once per (episode, audio) pairing: retries, provider
    // switches and re-renders of the same episode must not inflate the signal.
    const counts = !(sameEpisode && prev?.audioMode === audio)
    const nextSub = (u.subWatchCount || 0) + (counts && audio === 'sub' ? 1 : 0)
    const nextDub = (u.dubWatchCount || 0) + (counts && audio === 'dub' ? 1 : 0)
    // Learn the viewer's audio habit: a clear dub majority means they watch
    // dubs, a clear sub majority means subs. Manual picks always win.
    const learned = loadAudioPreferenceManual(u.uid) ? null : derivePreferredAudio(nextSub, nextDub)
    const learnedChanged = learned && learned !== u.preferredAudio
    if (learnedChanged) {
      saveAudioPreference(learned, u.uid)
      setAudioModeState(learned)
    }
    setUser((prev) => ({
      ...prev,
      continueWatching: updated,
      subWatchCount: nextSub,
      dubWatchCount: nextDub,
      ...(learnedChanged ? { preferredAudio: learned } : {}),
      ...(watchlistChanged ? { watchlist: nextWatchlist } : {}),
    }))
    cwWriteQueueRef.current = cwWriteQueueRef.current
      .catch(() => {})
      .then(() => updateDoc(doc(db, 'users', u.uid), {
        continueWatching: updated,
        subWatchCount: nextSub,
        dubWatchCount: nextDub,
        ...(learnedChanged ? { preferredAudio: learned } : {}),
        ...(watchlistChanged ? { watchlist: nextWatchlist } : {}),
      }))
  }, [])

  const updateContinueWatchingProgress = useCallback(async (animeId, episode, currentTime, duration, provider) => {
    const u = userRef.current
    const progressPercent = duration > 0 ? Math.min(Math.round((currentTime / duration) * 100), 100) : 0
    const mapEntry = (e) => {
      if (e.animeId === String(animeId)) {
        const finished = duration > 0 && currentTime / duration >= 0.95
        return {
          ...e,
          provider: provider || e.provider,
          episode: Number(episode),
          currentTime,
          duration,
          progressPercent,
          completed: finished,
          completedAt: finished ? Date.now() : null,
          updatedAt: Date.now(),
        }
      }
      return e
    }
    if (!u) {
      saveLocalContinueWatching(getLocalContinueWatching().map(mapEntry))
      return
    }
    const updated = (latestCwRef.current ?? (u.continueWatching || []))
      .map(mapEntry)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    latestCwRef.current = updated
    setUser((prev) => ({ ...prev, continueWatching: updated }))
    cwWriteQueueRef.current = cwWriteQueueRef.current
      .catch(() => {})
      .then(() => updateDoc(doc(db, 'users', u.uid), { continueWatching: updated }))
  }, [])

  const removeContinueWatching = useCallback(async (animeId) => {
    const u = userRef.current
    if (!u) {
      const list = getLocalContinueWatching().filter((e) => e.animeId !== String(animeId))
      saveLocalContinueWatching(list)
      return
    }
    const updated = (latestCwRef.current ?? (u.continueWatching || [])).filter((e) => e.animeId !== String(animeId))
    latestCwRef.current = updated
    setUser((prev) => ({ ...prev, continueWatching: updated }))
    cwWriteQueueRef.current = cwWriteQueueRef.current
      .catch(() => {})
      .then(() => updateDoc(doc(db, 'users', u.uid), { continueWatching: updated }))
  }, [])

  const addWatchMinutes = useCallback(async (minutes) => {
    if (!user) return
    const mins = Math.round(minutes)
    if (mins <= 0) return
    await updateDoc(doc(db, 'users', user.uid), {
      watchMinutes: (user.watchMinutes || 0) + mins,
    })
    setUser((prev) => ({ ...prev, watchMinutes: (prev.watchMinutes || 0) + mins }))
  }, [user])

  const setAvatar = useCallback((image, name) => {
    if (!user) return
    updateDoc(doc(db, 'users', user.uid), { avatar: image, avatarName: name })
    setUser((prev) => ({ ...prev, avatar: image, avatarName: name }))
  }, [user])

  const addNotification = useCallback(async (title, body, type, link) => {
    if (!user) return
    await addDoc(collection(db, 'users', user.uid, 'notifications'), {
      title,
      body,
      type: type || 'info',
      link: link || null,
      read: false,
      createdAt: serverTimestamp(),
    })
  }, [user])

  const markRead = useCallback(async (notifId) => {
    if (!user) return
    await updateDoc(doc(db, 'users', user.uid, 'notifications', notifId), { read: true })
  }, [user])

  const markAllRead = useCallback(async () => {
    if (!user) return
    const snap = await getDocs(query(collection(db, 'users', user.uid, 'notifications')))
    const batch = writeBatch(db)
    snap.docs.forEach((d) => { batch.update(d.ref, { read: true }) })
    await batch.commit()
  }, [user])

  const clearAll = useCallback(async () => {
    if (!user) return
    const snap = await getDocs(query(collection(db, 'users', user.uid, 'notifications')))
    const batch = writeBatch(db)
    snap.docs.forEach((d) => { batch.delete(d.ref) })
    await batch.commit()
  }, [user])

  const sendNotification = useCallback(async (title, body, type, link) => {
    if (!user) return
    await addNotification(title, body, type, link)
  }, [user, addNotification])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        login,
        signup,
        logout,
        resetPassword,
        toggleFavorite,
        toggleWatchlist,
        importWatchlist,
        setWatchlistStatus,
        addContinueWatching,
        updateContinueWatchingProgress,
        removeContinueWatching,
        addWatchMinutes,
        updateProfileField,
        setAvatar,
        audioMode,
        setAudioMode,
        notifications,
        unreadCount,
        addNotification,
        markRead,
        markAllRead,
        clearAll,
        sendNotification,
        accent,
        setAccent,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

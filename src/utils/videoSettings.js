// Video player settings: schema, defaults, and persistence.
// Persisted under the same `appSettings` key the player already uses for
// autoplay, so the in-player settings panel and the rest of the app share one
// localStorage record.

const STORAGE_KEY = 'appSettings'

export const DEFAULT_VIDEO_SETTINGS = {
  autoplay: true,
  playbackRate: 1,
  autoSkip: true,
  subsDefault: true,
}

const VALID_KEYS = new Set(Object.keys(DEFAULT_VIDEO_SETTINGS))

export function loadVideoSettings() {
  let raw = {}
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch { /* silent */ }
  const out = { ...DEFAULT_VIDEO_SETTINGS }
  for (const key of VALID_KEYS) {
    if (raw[key] !== undefined) out[key] = raw[key]
  }
  return out
}

export function saveVideoSetting(key, value) {
  if (!VALID_KEYS.has(key)) return
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    raw[key] = value
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw))
  } catch { /* silent */ }
}

// The viewer's usual audio ('sub' | 'dub'): what the player starts in for every
// anime. It is one preference for the whole account, not per show. When an
// anime has no stream in that audio, the player falls back for that anime only
// and leaves this value alone. Guests store it once; a signed-in viewer gets a
// per-account entry (`audioPreference:<uid>`) so two people sharing a device
// keep their own choice, and so the preference still survives when the profile
// write is refused by the server.
const AUDIO_KEY = 'audioPreference'

const audioKey = (base, uid) => (uid ? `${base}:${uid}` : base)

export function loadAudioPreference(uid) {
  try {
    const v = localStorage.getItem(audioKey(AUDIO_KEY, uid))
    return v === 'dub' || v === 'sub' ? v : null
  } catch { /* silent */ }
  return null
}

export function saveAudioPreference(value, uid) {
  if (value !== 'dub' && value !== 'sub') return
  try { localStorage.setItem(audioKey(AUDIO_KEY, uid), value) } catch { /* silent */ }
}


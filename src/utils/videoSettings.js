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

// Guest-side audio preference ('sub' | 'dub'), used to fill the player's audio
// when a /watch link arrives without an ?audio= param.
const AUDIO_KEY = 'audioPreference'

export function loadAudioPreference() {
  try {
    const v = localStorage.getItem(AUDIO_KEY)
    return v === 'dub' || v === 'sub' ? v : null
  } catch { /* silent */ }
  return null
}

export function saveAudioPreference(value) {
  if (value !== 'dub' && value !== 'sub') return
  try { localStorage.setItem(AUDIO_KEY, value) } catch { /* silent */ }
}

// True once the viewer has picked sub/dub themselves on this device. A manual
// pick outranks anything inferred from viewing behaviour, so learning stops.
const AUDIO_MANUAL_KEY = 'audioPreferenceManual'

export function loadAudioPreferenceManual() {
  try { return localStorage.getItem(AUDIO_MANUAL_KEY) === '1' } catch { /* silent */ }
  return false
}

export function saveAudioPreferenceManual() {
  try { localStorage.setItem(AUDIO_MANUAL_KEY, '1') } catch { /* silent */ }
}

/** Flip to the learned preference only on a clear majority over a real sample. */
export const AUDIO_LEARN_MIN_SAMPLE = 3

export function derivePreferredAudio(subCount, dubCount) {
  const sub = Number(subCount) || 0
  const dub = Number(dubCount) || 0
  if (dub >= AUDIO_LEARN_MIN_SAMPLE && dub > sub * 2) return 'dub'
  if (sub >= AUDIO_LEARN_MIN_SAMPLE && sub > dub * 2) return 'sub'
  return null
}

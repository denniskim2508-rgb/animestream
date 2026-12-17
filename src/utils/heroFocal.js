// Focal points for hero banner artwork.
// AniList banner images are wide and each one puts its characters in a
// different place. "object-position" moves the crop window so faces and key
// art stay in view instead of forcing every banner into the same center crop.
// Values are CSS object-position strings: "<x> <y>".
//
// Add an entry here for any anime whose banner needs a special crop. Key by
// AniList id or by lowercase title. A single value applies to all screens; an
// object with { desktop, mobile } sets a separate position per layout.

export const HERO_FOCAL_POINTS = {
  // Examples kept as a starting guide; adjust as new banners are reviewed.
  'one piece': { desktop: '50% 30%', mobile: '50% 22%' },
  'solo leveling': { desktop: '50% 28%', mobile: '50% 22%' },
  'jujutsu kaisen': { desktop: '50% 30%', mobile: '50% 24%' },
  'demon slayer: kimetsu no yaiba': { desktop: '50% 32%', mobile: '50% 24%' },
  'attack on titan': { desktop: '50% 30%', mobile: '50% 22%' },
  'chainsaw man': { desktop: '50% 30%', mobile: '50% 22%' },
  'frieren: beyond journey\'s end': { desktop: '50% 30%', mobile: '50% 22%' },
  'my hero academia': { desktop: '50% 28%', mobile: '50% 22%' },
  'spy x family': { desktop: '50% 30%', mobile: '50% 24%' },
  'dandadan': { desktop: '50% 30%', mobile: '50% 24%' },
}

// Safe fallback positions. Vertical values stay near the top half because
// banner art usually puts faces there; horizontal shifts add variety so a row
// of banners does not all look center-cropped.
const FALLBACK_DESKTOP = [
  '50% 30%',
  '50% 26%',
  '45% 30%',
  '55% 30%',
  '50% 34%',
]

const FALLBACK_MOBILE = [
  '50% 22%',
  '50% 20%',
  '45% 22%',
  '55% 22%',
  '50% 25%',
]

function hashKey(key) {
  let h = 0
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

export function getHeroFocal(anime, variant = 'desktop') {
  if (!anime) return variant === 'mobile' ? FALLBACK_MOBILE[0] : FALLBACK_DESKTOP[0]

  // Explicit value on the anime object wins (usable for future data sources).
  const direct = variant === 'mobile' ? anime.heroFocalMobile : anime.heroFocal
  if (typeof direct === 'string' && direct) return direct

  const titleKey = (anime.title || '').toLowerCase().trim()
  const entry =
    HERO_FOCAL_POINTS[String(anime.id)] || (titleKey ? HERO_FOCAL_POINTS[titleKey] : null)
  if (entry) {
    if (typeof entry === 'string') return entry
    if (variant === 'mobile') return entry.mobile || entry.desktop || FALLBACK_MOBILE[0]
    return entry.desktop || entry.mobile || FALLBACK_DESKTOP[0]
  }

  const seed = hashKey(`${anime.id ?? ''}:${titleKey}`)
  const list = variant === 'mobile' ? FALLBACK_MOBILE : FALLBACK_DESKTOP
  return list[seed % list.length]
}

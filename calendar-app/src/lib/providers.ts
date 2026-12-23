import type {
  EntryKind,
  ExternalMusicLink,
  LinkType,
  MusicProviderId,
  ProviderSearchStatus,
  Track,
  UnifiedMusicResult,
  VideoClassification,
} from './types'

export interface ProviderMeta {
  id: MusicProviderId
  label: string
  shortLabel: string
  badgeClass: string
}

export const PROVIDER_META: Record<MusicProviderId, ProviderMeta> = {
  yandex_music: { id: 'yandex_music', label: 'Яндекс Музыка', shortLabel: 'Яндекс', badgeClass: 'is-yandex' },
  apple_music: { id: 'apple_music', label: 'Apple Music', shortLabel: 'Apple', badgeClass: 'is-apple' },
  youtube: { id: 'youtube', label: 'YouTube', shortLabel: 'YouTube', badgeClass: 'is-youtube' },
  spotify: { id: 'spotify', label: 'Spotify', shortLabel: 'Spotify', badgeClass: 'is-spotify' },
  soundcloud: { id: 'soundcloud', label: 'SoundCloud', shortLabel: 'SoundCloud', badgeClass: 'is-soundcloud' },
  tidal: { id: 'tidal', label: 'TIDAL', shortLabel: 'TIDAL', badgeClass: 'is-tidal' },
}

export function getProviderMeta(id: string | null | undefined): ProviderMeta {
  if (id && id in PROVIDER_META) return PROVIDER_META[id as MusicProviderId]
  return { id: 'yandex_music', label: 'Ссылка', shortLabel: 'Ссылка', badgeClass: '' }
}

export function isUrlLike(input: string): boolean {
  const s = input.trim()
  return /^https?:\/\//i.test(s) || /^(?:www\.)?(?:music\.yandex\.|music\.apple\.com|itunes\.apple\.com|youtube\.com|youtu\.be|music\.youtube\.com|open\.spotify\.com|soundcloud\.com|tidal\.com)/i.test(s)
}

export function normalizeInputUrl(input: string): string {
  const s = input.trim()
  return /^https?:\/\//i.test(s) ? s : `https://${s}`
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/
const APPLE_ID_RE = /^\d{1,20}$/
const SPOTIFY_ID_RE = /^[A-Za-z0-9]{22}$/

/**
 * Client-side multi-platform URL check (the Edge Function remains the authoritative parser).
 * Returns `null` when valid or a clear Russian validation message when invalid/unsupported.
 */
export function checkMusicUrl(raw: string): string | null {
  let url: URL
  try {
    url = new URL(normalizeInputUrl(raw))
  } catch {
    return 'Это не похоже на ссылку'
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    return 'Нужна публичная HTTPS-ссылка без логина и пароля'
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)

  if (/^music\.yandex\.[a-z.]{2,10}$/i.test(host)) {
    const clean = parts[0] && /^[a-z]{2}$/i.test(parts[0]) ? parts.slice(1) : parts
    const ok =
      (clean[0] === 'track' && /^\d+$/.test(clean[1] ?? '')) ||
      (clean[0] === 'album' &&
        /^\d+$/.test(clean[1] ?? '') &&
        (clean.length === 2 || (clean[2] === 'track' && /^\d+$/.test(clean[3] ?? ''))))
    return ok ? null : 'Поддерживаются ссылки на трек или альбом Яндекс Музыки'
  }

  if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com' || host === 'm.youtube.com') {
    if (parts[0] === 'playlist' || (!url.searchParams.get('v') && url.searchParams.has('list') && host !== 'youtu.be')) {
      return 'Плейлисты YouTube не импортируются как альбомы — вставьте ссылку на конкретное видео'
    }
    if (parts[0] === 'channel' || parts[0]?.startsWith('@') || parts[0] === 'c' || parts[0] === 'user') {
      return 'Поддерживаются ссылки на конкретные видео YouTube, а не на каналы'
    }
    const vid =
      host === 'youtu.be'
        ? parts[0]
        : parts[0] === 'watch'
          ? url.searchParams.get('v')
          : parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live'
            ? parts[1]
            : null
    return vid && YOUTUBE_ID_RE.test(vid) ? null : 'Не удалось распознать ID видео YouTube'
  }

  if (host === 'music.apple.com' || host === 'itunes.apple.com' || host === 'geo.music.apple.com' || host === 'geo.itunes.apple.com') {
    const clean = parts[0] && /^[a-z]{2}$/i.test(parts[0]) ? parts.slice(1) : parts
    const kind = clean[0]?.toLowerCase()
    const id = (clean[clean.length - 1] ?? '').replace(/^id/i, '')
    if (kind === 'playlist' || kind === 'artist' || kind === 'station') {
      return 'Поддерживаются ссылки Apple Music на отдельный трек или альбом'
    }
    if ((kind === 'song' || kind === 'album') && APPLE_ID_RE.test(id)) {
      const trackParam = url.searchParams.get('i')?.trim()
      if (trackParam && !APPLE_ID_RE.test(trackParam)) return 'Некорректный ID трека в ссылке Apple Music'
      return null
    }
    return 'Нужна ссылка Apple Music на трек (/song/… или /album/…?i=…) или альбом (/album/…)'
  }

  if (host === 'open.spotify.com') {
    const clean = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts
    if ((clean[0] === 'track' || clean[0] === 'album') && clean[1] && SPOTIFY_ID_RE.test(clean[1])) return null
    return 'Поддерживаются ссылки Spotify на конкретный трек или альбом'
  }

  if (host === 'soundcloud.com' || host === 'on.soundcloud.com' || host === 'm.soundcloud.com') {
    return parts.length >= 1 ? null : 'Нужна ссылка на конкретный трек SoundCloud'
  }

  if (host === 'tidal.com' || host === 'listen.tidal.com') {
    return parts.length >= 2 ? null : 'Нужна ссылка TIDAL на конкретный трек или альбом'
  }

  return 'Поддерживаются Яндекс Музыка, Apple Music, YouTube, Spotify и SoundCloud'
}

/** Parses a pasted URL into an ExternalMusicLink suitable for attaching as an additional destination. */
export function parseClientAdditionalLink(raw: string): ExternalMusicLink | { error: string } {
  const err = checkMusicUrl(raw)
  if (err) return { error: err }
  const url = new URL(normalizeInputUrl(raw))
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)

  if (/^music\.yandex\.[a-z.]{2,10}$/i.test(host)) {
    const clean = parts[0] && /^[a-z]{2}$/i.test(parts[0]) ? parts.slice(1) : parts
    const isAlbum = clean[0] === 'album' && clean.length === 2
    const externalId = isAlbum ? clean[1] : clean[0] === 'track' ? clean[1] : clean[3] ?? null
    return {
      provider: 'yandex_music',
      external_id: externalId,
      url: url.href,
      link_type: isAlbum ? 'album' : 'track',
      verification_status: 'unverified',
    }
  }

  if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com' || host === 'm.youtube.com') {
    const vid =
      host === 'youtu.be'
        ? parts[0]
        : parts[0] === 'watch'
          ? url.searchParams.get('v')
          : parts[1]
    return {
      provider: 'youtube',
      external_id: vid ?? null,
      url: vid ? `https://www.youtube.com/watch?v=${vid}` : url.href,
      link_type: 'video',
      verification_status: 'unverified',
    }
  }

  if (host === 'music.apple.com' || host === 'itunes.apple.com' || host === 'geo.music.apple.com' || host === 'geo.itunes.apple.com') {
    const clean = parts[0] && /^[a-z]{2}$/i.test(parts[0]) ? parts.slice(1) : parts
    const kind = clean[0]?.toLowerCase()
    const lastId = (clean[clean.length - 1] ?? '').replace(/^id/i, '')
    const trackParam = url.searchParams.get('i')?.trim()
    const isAlbum = kind === 'album' && !trackParam
    return {
      provider: 'apple_music',
      external_id: trackParam || lastId || null,
      url: url.href,
      link_type: isAlbum ? 'album' : 'track',
      verification_status: 'unverified',
    }
  }

  if (host === 'open.spotify.com') {
    const clean = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts
    return {
      provider: 'spotify',
      external_id: clean[1] ?? null,
      url: `https://open.spotify.com/${clean[0]}/${clean[1]}`,
      link_type: clean[0] === 'album' ? 'album' : 'track',
      verification_status: 'unverified',
    }
  }

  if (host === 'tidal.com' || host === 'listen.tidal.com') {
    const isAlbum = parts.includes('album')
    return {
      provider: 'tidal',
      external_id: parts[parts.length - 1] ?? null,
      url: url.href,
      link_type: isAlbum ? 'album' : 'track',
      verification_status: 'unverified',
    }
  }

  return {
    provider: 'soundcloud',
    external_id: null,
    url: url.href,
    link_type: 'track',
    verification_status: 'unverified',
  }
}

export function formatDuration(ms: number | null | undefined): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null
  const totalSec = Math.round(ms / 1000)
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  if (hours > 0) return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function videoBadgeLabel(cls: VideoClassification | null | undefined): string {
  if (cls === 'topic_release') return 'Topic'
  if (cls === 'official_audio') return 'Audio'
  if (cls === 'official_music_video') return 'Клип'
  return 'Видео'
}

export type SourceFilter = 'all' | MusicProviderId
export type EntityFilter = 'all' | EntryKind

/** Client-side filtering across already-fetched unified results (zero extra API calls). */
export function filterUnifiedResults(
  results: readonly UnifiedMusicResult[],
  sourceFilter: SourceFilter,
  entityFilter: EntityFilter,
): UnifiedMusicResult[] {
  return results.filter((r) => {
    if (entityFilter !== 'all' && r.entity_type !== entityFilter) return false
    if (sourceFilter !== 'all') {
      const hasProvider =
        r.primary_provider === sourceFilter ||
        r.available_links.some((l) => l.provider === sourceFilter)
      if (!hasProvider) return false
    }
    return true
  })
}

/** Summarizes provider statuses into clear user-facing diagnostics (distinguishing empty results vs provider failure). */
export function summarizeProviderStatuses(
  statuses: readonly ProviderSearchStatus[],
  resultCount: number,
): { level: 'none' | 'partial' | 'all_failed'; text: string } {
  const primary = statuses.filter((s) => s.provider !== 'musicbrainz')
  if (!primary.length) return { level: 'none', text: '' }

  const ok = primary.filter((s) => s.status === 'ok')
  const failed = primary.filter((s) => s.status !== 'ok' && s.status !== 'disabled')

  if (ok.length === 0 && failed.length > 0) {
    return {
      level: 'all_failed',
      text: 'Все сервисы поиска временно недоступны. Попробуйте позже или вставьте прямую ссылку.',
    }
  }

  if (failed.length > 0) {
    const reasons = failed.map((s) => {
      const name = getProviderMeta(s.provider).shortLabel
      if (s.status === 'quota_exceeded') return `${name}: лимит квоты исчерпан`
      if (s.status === 'rate_limited') return `${name}: ограничение частоты`
      if (s.status === 'timeout') return `${name}: таймаут`
      return `${name}: временно недоступен`
    })
    const prefix = resultCount > 0 ? 'Частичные результаты — ' : 'Часть сервисов не ответила — '
    return { level: 'partial', text: `${prefix}${reasons.join('; ')}` }
  }

  return { level: 'none', text: '' }
}

/** Collects deduplicated `[primary, ...additional]` platform links for an existing saved track or album. */
export function collectEntryLinks(entry: Pick<Track, 'source' | 'external_url' | 'primary_external_id' | 'link_type' | 'kind' | 'additional_links'>): {
  primary: ExternalMusicLink
  additional: ExternalMusicLink[]
} {
  const provider: MusicProviderId = (entry.source in PROVIDER_META ? entry.source : 'yandex_music') as MusicProviderId
  const linkType: LinkType =
    entry.link_type ??
    (entry.kind === 'album' ? 'album' : provider === 'youtube' ? 'video' : 'track')

  const primary: ExternalMusicLink = {
    provider,
    external_id: entry.primary_external_id ?? null,
    url: entry.external_url,
    link_type: linkType,
    verification_status: 'verified',
  }

  const seen = new Set([entry.external_url.trim().toLowerCase()])
  const additional: ExternalMusicLink[] = []
  for (const link of entry.additional_links ?? []) {
    if (!link?.url) continue
    const norm = link.url.trim().toLowerCase()
    if (seen.has(norm)) continue
    seen.add(norm)
    additional.push(link)
  }

  return { primary, additional }
}

/** Promotes one of the available links to be primary while preserving the previous primary in `additional`. */
export function switchPrimaryLink(
  primary: ExternalMusicLink,
  additional: readonly ExternalMusicLink[],
  targetUrl: string,
): { primary: ExternalMusicLink; additional: ExternalMusicLink[] } {
  const targetNorm = targetUrl.trim().toLowerCase()
  if (primary.url.trim().toLowerCase() === targetNorm) {
    return { primary, additional: [...additional] }
  }
  const idx = additional.findIndex((l) => l.url.trim().toLowerCase() === targetNorm)
  if (idx === -1) return { primary, additional: [...additional] }
  const nextPrimary = additional[idx]
  const nextAdditional = [primary, ...additional.filter((_, i) => i !== idx)]
  return { primary: nextPrimary, additional: nextAdditional }
}

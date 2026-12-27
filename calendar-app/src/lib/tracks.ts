import { isRealDate } from './date'
import type { CalendarCoverRow, EntryKind, ReleaseType, Track } from './types'

const VALID_RELEASE_TYPES = new Set<ReleaseType>(['single', 'album', 'ep', 'compilation', 'unknown'])

/** Resolves effective canonical release type while keeping legacy `kind`-only records backward-compatible. */
export function resolveEntryReleaseType(entry: Pick<Track, 'kind' | 'release_type'>): ReleaseType | null {
  if (entry.release_type && VALID_RELEASE_TYPES.has(entry.release_type)) {
    return entry.release_type
  }
  return entry.kind === 'album' ? 'album' : null
}

/** True only when an entry should be treated as a multi-track / album container (never true for a verified single). */
export function isAlbumEntry(entry: Pick<Track, 'kind' | 'release_type'>): boolean {
  return entry.kind === 'album' && entry.release_type !== 'single'
}

/** Returns the Russian badge label for a release type (or `null` when no badge should be rendered). */
export function releaseBadgeLabel(
  releaseType: ReleaseType | null | undefined,
  kind?: EntryKind,
  forPng = false,
): string | null {
  const effective = releaseType && VALID_RELEASE_TYPES.has(releaseType)
    ? releaseType
    : kind === 'album'
      ? 'album'
      : null
  if (effective === 'single') return forPng ? null : 'Сингл'
  if (effective === 'ep') return 'EP'
  if (effective === 'compilation') return forPng ? 'СБОРНИК' : 'Сборник'
  if (effective === 'unknown') return kind === 'album' ? (forPng ? 'РЕЛИЗ' : 'Релиз') : null
  if (effective === 'album') return forPng ? 'АЛЬБОМ' : 'Альбом'
  return null
}

export interface TrackGroup {
  key: string
  nickname: string
  userId: string | null
  isDelegated: boolean
  submittedByNickname: string | null
  entries: Track[]
}

export function isDelegatedTrack(t: Pick<Track, 'is_delegated' | 'requested_by_nickname'>): boolean {
  return Boolean(t.is_delegated || (t.requested_by_nickname && t.requested_by_nickname.trim()))
}

export function authorGroupKey(entry: Pick<Track, 'id' | 'user_id' | 'nickname' | 'is_delegated' | 'requested_by_nickname'>): string {
  const delegated = isDelegatedTrack(entry)
  const displayNick = delegated
    ? (entry.requested_by_nickname?.trim() || entry.nickname?.trim() || 'Слушатель')
    : (entry.nickname?.trim() || 'Удалённый пользователь')
  if (delegated) return `delegated:${displayNick.toLowerCase()}`
  if (entry.user_id) return `user:${entry.user_id}`
  return `deleted:${entry.id}`
}

/**
 * Groups a day's publications by actual author identity:
 * - Normal submissions use stable `user_id` (`user:<uuid>`), never merging distinct accounts even if display names collide.
 * - Deleted accounts (`user_id === null`) stay isolated (`deleted:<track_id>`) so unrelated deleted users are not merged.
 * - Admin-delegated submissions use a separate namespace (`delegated:<normalized_requester>`) so they never merge with registered accounts.
 * Preserves first-seen group order on the day, and orders entries inside each group by persisted `sort_order` (falling back to arrival index).
 */
export function groupTracksByAuthor(tracks: Track[]): TrackGroup[] {
  const map = new Map<string, { group: TrackGroup; indexed: { entry: Track; idx: number }[] }>()
  tracks.forEach((entry, idx) => {
    const delegated = isDelegatedTrack(entry)
    const displayNick = delegated
      ? (entry.requested_by_nickname?.trim() || entry.nickname?.trim() || 'Слушатель')
      : (entry.nickname?.trim() || 'Удалённый пользователь')
    const key = authorGroupKey(entry)

    const existing = map.get(key)
    if (existing) {
      existing.indexed.push({ entry, idx })
    } else {
      map.set(key, {
        group: {
          key,
          nickname: displayNick,
          userId: entry.user_id,
          isDelegated: delegated,
          submittedByNickname: delegated ? (entry.submitted_by_nickname ?? null) : null,
          entries: [],
        },
        indexed: [{ entry, idx }],
      })
    }
  })

  return Array.from(map.values()).map(({ group, indexed }) => {
    indexed.sort((a, b) => {
      const sa = typeof a.entry.sort_order === 'number' && a.entry.sort_order > 0 ? a.entry.sort_order : Number.MAX_SAFE_INTEGER
      const sb = typeof b.entry.sort_order === 'number' && b.entry.sort_order > 0 ? b.entry.sort_order : Number.MAX_SAFE_INTEGER
      return sa !== sb ? sa - sb : a.idx - b.idx
    })
    group.entries = indexed.map((x) => x.entry)
    return group
  })
}

type CoverCandidate = Pick<
  Track,
  'id' | 'user_id' | 'cover_url' | 'is_delegated' | 'requested_by_nickname'
> & { sort_order?: number | null; created_at?: string | null }

function compareSavedOrder(a: { entry: CoverCandidate; idx: number }, b: { entry: CoverCandidate; idx: number }): number {
  const sa = typeof a.entry.sort_order === 'number' && a.entry.sort_order > 0 ? a.entry.sort_order : Number.MAX_SAFE_INTEGER
  const sb = typeof b.entry.sort_order === 'number' && b.entry.sort_order > 0 ? b.entry.sort_order : Number.MAX_SAFE_INTEGER
  if (sa !== sb) return sa - sb
  const ca = a.entry.created_at ?? ''
  const cb = b.entry.created_at ?? ''
  if (ca !== cb) return ca < cb ? -1 : 1
  if (a.entry.id !== b.entry.id) return a.entry.id < b.entry.id ? -1 : 1
  return a.idx - b.idx
}

/**
 * Selects the cover URL of the currently authenticated user's first eligible publication on a day.
 * - Strictly filters by exact `user_id === userId` (never by display nickname).
 * - Excludes admin-delegated submissions made on behalf of other people (`requested_by_nickname`).
 * - Orders strictly by saved `sort_order` (then `created_at`, then `id`).
 * - Falls back ONLY to the next publication with a cover from the SAME authenticated user,
 *   never to another user's publication.
 */
export function firstAvailableUserCover(
  tracks: readonly CoverCandidate[],
  userId: string | null | undefined,
): string | null {
  if (!userId) return null
  const own = tracks
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.user_id === userId && !isDelegatedTrack(entry))
    .sort(compareSavedOrder)

  for (const { entry } of own) {
    const url = entry.cover_url?.trim()
    if (url) return url
  }
  return null
}

/**
 * Groups minimal month publication rows by `day_date` and picks the authenticated user's
 * first eligible cover per day in saved order.
 */
export function buildUserCoversByDay(
  rows: readonly CalendarCoverRow[],
  userId: string | null | undefined,
): Record<string, string> {
  if (!userId || !rows.length) return {}
  const byDay = new Map<string, CalendarCoverRow[]>()
  for (const row of rows) {
    if (row.user_id !== userId || isDelegatedTrack(row)) continue
    const list = byDay.get(row.day_date)
    if (list) list.push(row)
    else byDay.set(row.day_date, [row])
  }
  const result: Record<string, string> = {}
  for (const [dayDate, dayRows] of byDay.entries()) {
    const cover = firstAvailableUserCover(dayRows, userId)
    if (cover) result[dayDate] = cover
  }
  return result
}

/** Pure helper returning a new array with `fromIndex` moved to `toIndex`. */
export function moveArrayItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  const len = items.length
  if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) {
    return [...items]
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

/** Applies a new ordered list of IDs to a single author group inside `tracks`, updating `sort_order` optimistically. */
export function applyGroupOrder(tracks: Track[], orderedIds: readonly string[]): Track[] {
  if (!orderedIds.length) return tracks
  const orderMap = new Map<string, number>()
  orderedIds.forEach((id, i) => orderMap.set(id, i + 1))
  return tracks.map((t) => (orderMap.has(t.id) ? { ...t, sort_order: orderMap.get(t.id)! } : t))
}

/** Upgrades known music CDN cover thumbnails to high resolution for the fullscreen viewer. */
export function highResCoverUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    if (/(^|\.)yandex\.(net|ru|com)$/i.test(u.hostname) && /\/\d{2,4}x\d{2,4}$/.test(u.pathname)) {
      u.pathname = u.pathname.replace(/\/\d{2,4}x\d{2,4}$/, '/1000x1000')
      return u.href
    }
    if (/sndcdn\.com$/i.test(u.hostname) && /-large\.(jpg|jpeg|png)$/i.test(u.pathname)) {
      u.pathname = u.pathname.replace(/-large\.(jpg|jpeg|png)$/i, '-t500x500.$1')
      return u.href
    }
    return url
  } catch {
    return url
  }
}

export function formatTrackCount(count: number | null | undefined): string | null {
  if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return null
  const mod100 = count % 100
  const mod10 = count % 10
  const word = mod100 >= 11 && mod100 <= 14
    ? 'треков'
    : mod10 === 1
      ? 'трек'
      : mod10 >= 2 && mod10 <= 4
        ? 'трека'
        : 'треков'
  return `${count} ${word}`
}

/** Formats the expand action label for a partially collapsed user publication group (with exact Russian pluralization). */
export function formatShowAllPublications(count: number): string {
  const n = Math.max(0, Math.floor(count))
  const mod100 = n % 100
  const mod10 = n % 10
  if (mod100 >= 11 && mod100 <= 14) return `Показать все ${n} публикаций`
  if (mod10 === 1) return `Показать все публикации (${n})`
  if (mod10 >= 2 && mod10 <= 4) return `Показать все ${n} публикации`
  return `Показать все ${n} публикаций`
}

export function formatReleaseDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (/^\d{4}$/.test(trimmed)) return trimmed
  if (isRealDate(trimmed)) {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${trimmed}T12:00:00Z`))
  }
  return trimmed
}

/** Safe filename slug preserving Cyrillic/Latin letters and digits for downloaded PNGs. */
export function safeFilenameSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^A-Za-zА-Яа-яЁё0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  return cleaned || 'user'
}

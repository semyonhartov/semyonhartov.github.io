import { isRealDate } from './date'
import type { Track } from './types'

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

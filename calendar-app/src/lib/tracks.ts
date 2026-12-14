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

/**
 * Groups a day's chronologically ordered publications by actual author identity:
 * - Normal submissions use stable `user_id` (`user:<uuid>`), never merging distinct accounts even if display names collide.
 * - Deleted accounts (`user_id === null`) stay isolated (`deleted:<track_id>`) so unrelated deleted users are not merged.
 * - Admin-delegated submissions use a separate namespace (`delegated:<normalized_requester>`) so they never merge with registered accounts.
 * Preserves chronological order of both first-seen groups and entries within each group.
 */
export function groupTracksByAuthor(tracks: Track[]): TrackGroup[] {
  const map = new Map<string, TrackGroup>()
  for (const entry of tracks) {
    const delegated = isDelegatedTrack(entry)
    const displayNick = delegated
      ? (entry.requested_by_nickname?.trim() || entry.nickname?.trim() || 'Слушатель')
      : (entry.nickname?.trim() || 'Удалённый пользователь')

    let key: string
    if (delegated) {
      key = `delegated:${displayNick.toLowerCase()}`
    } else if (entry.user_id) {
      key = `user:${entry.user_id}`
    } else {
      key = `deleted:${entry.id}`
    }

    const existing = map.get(key)
    if (existing) {
      existing.entries.push(entry)
    } else {
      map.set(key, {
        key,
        nickname: displayNick,
        userId: entry.user_id,
        isDelegated: delegated,
        submittedByNickname: delegated ? (entry.submitted_by_nickname ?? null) : null,
        entries: [entry],
      })
    }
  }
  return Array.from(map.values())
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

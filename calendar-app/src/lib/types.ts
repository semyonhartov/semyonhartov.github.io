export type ThemeMode = 'light' | 'dark'
export type EntryKind = 'track' | 'album'

export interface CalendarDay {
  day_date: string
  theme_title: string | null
  theme_description: string | null
  special_icon: string | null
  accent_color: string | null
}

export interface AlbumTrackSummary {
  title: string
  artist: string | null
  external_url: string
}

export interface Track {
  id: string
  kind?: EntryKind
  user_id: string | null
  title: string
  artist: string | null
  external_url: string
  cover_url: string | null
  source: string
  album_id?: string | null
  release_date?: string | null
  track_count?: number | null
  album_tracks?: AlbumTrackSummary[] | null
  sort_order?: number
  nickname: string
  is_delegated?: boolean
  requested_by_nickname?: string | null
  submitted_by_nickname?: string | null
  created_at?: string
  like_count: number
  liked: boolean
}

export interface DayDetail extends CalendarDay {
  is_admin: boolean
  tracks: Track[]
}

/** Normalized track metadata returned by the Edge Functions. */
export interface TrackMeta {
  source: 'yandex_music' | 'youtube' | 'soundcloud' | 'spotify'
  external_url: string
  title: string
  artist: string | null
  cover_url: string | null
}

export interface AlbumMeta {
  album_id: string
  title: string
  artist: string | null
  cover_url: string | null
  release_date: string | null
  track_count: number
  external_url: string
  tracks: TrackMeta[]
  album_tracks?: AlbumTrackSummary[]
}

export type ResolvedLink = { kind: 'track'; track: TrackMeta } | { kind: 'album'; album: AlbumMeta }

export interface Theme {
  id: string
  title: string
  description: string | null
  weight: number
  is_active: boolean
  can_repeat_next_month: boolean
}

export interface Profile { nickname: string | null }

export type ThemeMode = 'light' | 'dark'
export type EntryKind = 'track' | 'album'
export type ReleaseType = 'single' | 'album' | 'ep' | 'compilation' | 'unknown'
export type ReleaseInconsistency = 'single_with_multiple_tracks' | 'track_count_mismatch' | null

export type MusicProviderId =
  | 'yandex_music'
  | 'youtube'
  | 'apple_music'
  | 'spotify'
  | 'soundcloud'
  | 'tidal'

export type LinkType = 'track' | 'album' | 'video' | 'search'
export type VerificationStatus = 'verified' | 'matched' | 'unverified' | 'search_shortcut'
export type VideoClassification = 'topic_release' | 'official_audio' | 'official_music_video' | 'video'

export interface ExternalMusicLink {
  provider: MusicProviderId
  external_id: string | null
  url: string
  link_type: LinkType
  verification_status: VerificationStatus
  title?: string | null
  artist?: string | null
  cover_url?: string | null
  video_classification?: VideoClassification | null
}

export interface UnifiedMusicResult {
  id: string
  entity_type: EntryKind
  release_type?: ReleaseType | null
  title: string
  artist_name: string | null
  album_title: string | null
  cover_url: string | null
  duration_ms: number | null
  release_date: string | null
  track_count: number | null
  isrc: string | null
  musicbrainz_recording_id: string | null
  musicbrainz_release_id: string | null
  primary_provider: MusicProviderId
  primary_external_id: string | null
  primary_url: string
  link_type: LinkType
  video_classification?: VideoClassification | null
  additional_links: ExternalMusicLink[]
  available_links: ExternalMusicLink[]
  metadata_source: MusicProviderId | 'musicbrainz'
  metadata_confidence: 'high' | 'medium' | 'low'
}

export type ProviderStatusCode =
  | 'ok'
  | 'disabled'
  | 'timeout'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'error'

export interface ProviderSearchStatus {
  provider: MusicProviderId | 'musicbrainz'
  status: ProviderStatusCode
  result_count: number
  duration_ms: number
  http_status?: number
  message?: string
  raw_count?: number
  parsed_count?: number
  rejected_count?: number
  has_more?: boolean
  next_cursor?: string | null
  cached?: boolean
}

export interface UnifiedSearchDiagnostics {
  request_id: string
  raw_total: number
  parsed_total: number
  rejected_total: number
  deduped_total: number
}

export interface UnifiedSearchResponse {
  query: string
  results: UnifiedMusicResult[]
  providers: ProviderSearchStatus[]
  partial: boolean
  has_more?: boolean
  next_cursors?: Partial<Record<MusicProviderId, string>>
  diagnostics?: UnifiedSearchDiagnostics
}

export interface CalendarDay {
  day_date: string
  /** True when the calendar day is open (`day_date <= today` in Europe/Moscow); false while the day is still closed. */
  is_open?: boolean
  theme_title: string | null
  theme_description: string | null
  special_icon: string | null
  accent_color: string | null
  /** Cover URL of the currently authenticated user's first eligible publication on this day (never another user's). */
  user_cover_url?: string | null
}

/** Minimal track/album metadata projected for batched calendar background loading. */
export interface CalendarCoverRow {
  id: string
  day_date: string
  user_id: string | null
  kind?: EntryKind
  cover_url: string | null
  sort_order?: number | null
  created_at?: string | null
  requested_by_nickname?: string | null
}

export interface AlbumTrackSummary {
  title: string
  artist: string | null
  external_url: string
}

export interface Track {
  id: string
  kind?: EntryKind
  release_type?: ReleaseType | null
  user_id: string | null
  title: string
  artist: string | null
  album_title?: string | null
  external_url: string
  primary_external_id?: string | null
  link_type?: LinkType
  cover_url: string | null
  duration_ms?: number | null
  source: MusicProviderId | string
  album_id?: string | null
  release_date?: string | null
  track_count?: number | null
  album_tracks?: AlbumTrackSummary[] | null
  isrc?: string | null
  musicbrainz_recording_id?: string | null
  musicbrainz_release_id?: string | null
  additional_links?: ExternalMusicLink[] | null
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

/** Normalized track metadata returned by `track-metadata` / legacy `yandex-search`. */
export interface TrackMeta {
  source: MusicProviderId
  release_type?: ReleaseType | null
  external_url: string
  primary_external_id?: string | null
  link_type?: LinkType
  video_classification?: VideoClassification | null
  title: string
  artist: string | null
  album_id?: string | null
  album_title?: string | null
  cover_url: string | null
  duration_ms?: number | null
  release_date?: string | null
  track_count?: number | null
}

export interface AlbumMeta {
  source?: MusicProviderId
  release_type?: ReleaseType | null
  provider_release_type?: string | null
  inconsistency?: ReleaseInconsistency
  album_id: string
  title: string
  artist: string | null
  cover_url: string | null
  release_date: string | null
  track_count: number | null
  external_url: string
  tracks: TrackMeta[]
  album_tracks?: AlbumTrackSummary[]
}

export type ResolvedLink =
  | { kind: 'track'; release_type?: ReleaseType | null; track: TrackMeta }
  | { kind: 'album'; release_type?: ReleaseType | null; inconsistency?: ReleaseInconsistency; album: AlbumMeta }

export interface Theme {
  id: string
  title: string
  description: string | null
  weight: number
  is_active: boolean
  can_repeat_next_month: boolean
}

export interface Profile {
  nickname: string | null
  preferred_provider?: MusicProviderId | null
}

export interface PublicProfileStats {
  days_count: number
  total_publications: number
  tracks_count: number
  albums_count: number
  likes_received: number
}

export interface PublicProfileEntry extends Track {
  day_date: string
  day_theme_title?: string | null
  day_accent_color?: string | null
  day_special_icon?: string | null
}

export interface PublicProfileData {
  user_id: string | null
  nickname: string | null
  is_delegated: boolean
  stats: PublicProfileStats
  entries: PublicProfileEntry[]
  has_more: boolean
  next_offset: number
}

export type ProfileTarget =
  | { userId: string; initialOpenSettings?: boolean }
  | { delegatedNickname: string }

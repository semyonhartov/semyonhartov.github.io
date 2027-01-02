import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ApiError, errorMessage, invokeFn, rpc } from '../lib/api'
import {
  areSameDestinationUrl,
  checkMusicUrl,
  collectEntryLinks,
  deduplicateAdditionalLinks,
  filterUnifiedResults,
  formatDuration,
  getProviderMeta,
  isUrlLike,
  normalizeInputUrl,
  parseClientAdditionalLink,
  pickPreferredResultLinks,
  summarizeProviderStatuses,
  switchPrimaryLink,
  videoBadgeLabel,
  type EntityFilter,
  type SourceFilter,
} from '../lib/providers'
import { validateNicknameClient } from '../lib/nickname'
import { formatReleaseDate, formatTrackCount, releaseBadgeLabel } from '../lib/tracks'
import type {
  AlbumMeta,
  EntryKind,
  ExternalMusicLink,
  MusicProviderId,
  Profile,
  ProviderSearchStatus,
  ReleaseType,
  ResolvedLink,
  Track,
  TrackMeta,
  UnifiedMusicResult,
  UnifiedSearchResponse,
} from '../lib/types'
import { Expandable } from './Expandable'
import { IconArrowRight, IconCheck, IconChevronDown, IconClose, IconDisc, IconLink, IconMusic, IconPlay, IconPlus, IconSearch } from './Icons'
import { ScrollArea } from './ScrollArea'

interface Props {
  day: string
  signedIn: boolean
  isAdmin?: boolean
  profile: Profile | null
  preferredProvider?: MusicProviderId | null
  onNeedAuth: () => void
  onProfile: (nickname: string) => void
  onPublished: (info: { id?: string; kind: EntryKind; linksOnly?: boolean }) => void
  /** When set, edits/replaces this existing entry instead of creating a new one. */
  replaceId?: string
  /** Optional full existing entry passed in edit mode so users can edit primary/additional links directly. */
  replaceEntry?: Track
  onCancel?: () => void
  /** When embedded inside a Collapsible, omit the duplicate outer card frame and heading. */
  embedded?: boolean
}

interface DraftSelection {
  kind: EntryKind
  releaseType: ReleaseType | null
  /** Original input URL when resolved from an external release URL (e.g. `/album/{single_id}`); cleared if user switches primary platform. */
  resolveUrl: string | null
  title: string
  artist: string | null
  albumTitle: string | null
  coverUrl: string | null
  durationMs: number | null
  releaseDate: string | null
  isrc: string | null
  mbRecordingId: string | null
  mbReleaseId: string | null
  primaryLink: ExternalMusicLink
  additionalLinks: ExternalMusicLink[]
  albumMeta: AlbumMeta | null
}

function Cover({ url, album = false }: { url: string | null; album?: boolean }) {
  const dim = album ? 46 : 44
  return url ? (
    <img
      className={['cover', album && 'is-album'].filter(Boolean).join(' ')}
      src={url}
      alt=""
      width={dim}
      height={dim}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className={['cover', 'cover-empty', album && 'is-album'].filter(Boolean).join(' ')} aria-hidden="true">
      {album ? <IconDisc size={18} /> : <IconMusic size={17} />}
    </span>
  )
}

function ProviderBadge({ provider, primary = false }: { provider: MusicProviderId; primary?: boolean }) {
  const meta = getProviderMeta(provider)
  return (
    <span className={`provider-pill ${meta.badgeClass} ${primary ? 'is-primary' : ''}`.trim()}>
      {meta.shortLabel}
    </span>
  )
}

function UnifiedResultRow({ r, onSelect }: { r: UnifiedMusicResult; onSelect: () => void }) {
  const dur = formatDuration(r.duration_ms)
  const isAlbum = r.entity_type === 'album' && r.release_type !== 'single'
  const isVideo = r.link_type === 'video'
  const badgeLabel = releaseBadgeLabel(r.release_type, r.entity_type)
  const metaParts = [
    r.artist_name || 'Исполнитель не указан',
    !isAlbum ? (r.release_type === 'single' ? formatReleaseDate(r.release_date) : r.album_title) : formatReleaseDate(r.release_date),
    isAlbum ? formatTrackCount(r.track_count) : dur,
  ].filter(Boolean)

  const distinctProviders: MusicProviderId[] = []
  for (const link of r.available_links) {
    if (!distinctProviders.includes(link.provider)) distinctProviders.push(link.provider)
  }

  return (
    <button type="button" className="pick-row unified-row" onClick={onSelect}>
      <Cover url={r.cover_url} album={isAlbum} />
      <span className="pick-text">
        <span className="result-title-line">
          {badgeLabel && (
            <span className={`entry-kind-badge ${r.release_type === 'single' ? 'is-single' : ''}`.trim()}>
              {badgeLabel}
            </span>
          )}
          {isVideo && (
            <span className="entry-video-badge">
              <IconPlay size={9} />
              <span>{videoBadgeLabel(r.video_classification)}</span>
            </span>
          )}
          <strong>{r.title}</strong>
        </span>
        <small>{metaParts.join(' · ')}</small>
        <span className="result-providers">
          {distinctProviders.map((p) => (
            <ProviderBadge key={p} provider={p} primary={p === r.primary_provider} />
          ))}
        </span>
      </span>
      <span className="pick-action-icon" aria-hidden="true">
        <IconPlus size={16} />
      </span>
    </button>
  )
}

function AlbumSubtrackRow({ t, onClick }: { t: TrackMeta; onClick: () => void }) {
  return (
    <button type="button" className="pick-row" onClick={onClick}>
      <Cover url={t.cover_url} />
      <span className="pick-text">
        <strong>{t.title}</strong>
        <small>{t.artist || 'Исполнитель не указан'}</small>
      </span>
      <span className="pick-action-icon" aria-hidden="true">
        <IconPlus size={16} />
      </span>
    </button>
  )
}

function LinksManager({
  primary,
  additional,
  disabled,
  onChange,
}: {
  primary: ExternalMusicLink
  additional: ExternalMusicLink[]
  disabled?: boolean
  onChange: (nextPrimary: ExternalMusicLink, nextAdditional: ExternalMusicLink[]) => void
}) {
  const [adding, setAdding] = useState(false)
  const [extraUrl, setExtraUrl] = useState('')
  const [extraError, setExtraError] = useState('')

  const allLinks = [primary, ...additional]
  const hasApple = allLinks.some((l) => l.provider === 'apple_music')

  function addExtraLink() {
    setExtraError('')
    const parsed = parseClientAdditionalLink(extraUrl)
    if ('error' in parsed) {
      setExtraError(parsed.error)
      return
    }
    if (allLinks.some((l) => areSameDestinationUrl(l, parsed))) {
      setExtraError('Эта ссылка уже добавлена')
      return
    }
    if (additional.length >= 10) {
      setExtraError('Можно добавить не более 10 дополнительных ссылок')
      return
    }
    onChange(primary, deduplicateAdditionalLinks(primary, [...additional, parsed]))
    setExtraUrl('')
    setAdding(false)
  }

  return (
    <div className="links-manager">
      <div className="links-manager-head">
        <span className="links-manager-label">
          <IconLink size={12} />
          <span>Ссылки на платформы ({allLinks.length})</span>
        </span>
        <button
          type="button"
          className={`action-icon-btn link-add-toggle-btn ${adding ? 'on' : ''}`.trim()}
          disabled={disabled}
          title={adding ? 'Скрыть поле ссылки' : 'Добавить ссылку'}
          aria-label={adding ? 'Скрыть поле ссылки' : 'Добавить ссылку на платформу'}
          onClick={() => { setAdding((v) => !v); setExtraError('') }}
        >
          {adding ? <IconClose size={14} /> : <IconPlus size={15} />}
        </button>
      </div>

      <div className="link-pill-row">
        {allLinks.map((link, idx) => {
          const isPrimary = idx === 0
          const meta = getProviderMeta(link.provider)
          return (
            <span key={link.url} className={`link-edit-chip ${meta.badgeClass} ${isPrimary ? 'is-primary' : ''}`}>
              <button
                type="button"
                className="link-edit-main"
                disabled={disabled || isPrimary}
                title={isPrimary ? `Основная ссылка: ${meta.label}` : `Сделать ${meta.label} основной ссылкой`}
                onClick={() => {
                  const swapped = switchPrimaryLink(primary, additional, link.url)
                  onChange(swapped.primary, swapped.additional)
                }}
              >
                <span>{meta.label}</span>
                {isPrimary && <em className="primary-tag">осн.</em>}
              </button>
              {!isPrimary && (
                <button
                  type="button"
                  className="link-edit-remove"
                  disabled={disabled}
                  title={`Удалить ссылку ${meta.label}`}
                  aria-label={`Удалить ссылку ${meta.label}`}
                  onClick={() => onChange(primary, additional.filter((x) => x.url !== link.url))}
                >
                  <IconClose size={11} />
                </button>
              )}
            </span>
          )
        })}
      </div>

      {additional.length > 0 && (
        <p className="links-hint muted">Нажмите на платформу, чтобы сделать её основной ссылкой при клике по названию.</p>
      )}

      <Expandable open={adding}>
        {adding ? (
          <div className="extra-link-form">
            <div className="inline-form">
              <input
                type="url"
                className="grow"
                value={extraUrl}
                onChange={(e) => { setExtraUrl(e.target.value); setExtraError('') }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtraLink() } }}
                placeholder="https://music.apple.com/… или youtube.com / open.spotify.com"
                aria-label="Дополнительная ссылка на трек или альбом"
              />
              <button
                type="button"
                className="icon-btn primary"
                disabled={disabled || !extraUrl.trim()}
                title="Добавить ссылку"
                aria-label="Добавить ссылку"
                onClick={addExtraLink}
              >
                <IconCheck size={17} />
              </button>
            </div>
            {extraError && <p className="alert" role="alert">{extraError}</p>}
          </div>
        ) : null}
      </Expandable>

      {hasApple && (
        <p className="attribution-note muted">Ссылки и метаданные Apple предоставлены Apple iTunes Search API.</p>
      )}
    </div>
  )
}

function fromLegacyTrackMeta(t: TrackMeta, idx: number): UnifiedMusicResult {
  const link: ExternalMusicLink = {
    provider: t.source,
    external_id: t.primary_external_id ?? null,
    url: t.external_url,
    link_type: t.link_type ?? 'track',
    verification_status: 'verified',
  }
  return {
    id: `${t.source}:${t.external_url}:${idx}`,
    entity_type: 'track',
    title: t.title,
    artist_name: t.artist,
    album_title: t.album_title ?? null,
    cover_url: t.cover_url,
    duration_ms: t.duration_ms ?? null,
    release_date: t.release_date ?? null,
    track_count: null,
    isrc: null,
    musicbrainz_recording_id: null,
    musicbrainz_release_id: null,
    primary_provider: t.source,
    primary_external_id: t.primary_external_id ?? null,
    primary_url: t.external_url,
    link_type: t.link_type ?? 'track',
    additional_links: [],
    available_links: [link],
    metadata_source: t.source,
    metadata_confidence: 'medium',
  }
}

export function TrackAdder({
  day,
  signedIn,
  isAdmin = false,
  profile,
  preferredProvider = null,
  onNeedAuth,
  onProfile,
  onPublished,
  replaceId,
  replaceEntry,
  onCancel,
  embedded = false,
}: Props) {
  const effectivePreferred = preferredProvider ?? profile?.preferred_provider ?? null
  const [input, setInput] = useState('')
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  // Unified search state
  const [results, setResults] = useState<UnifiedMusicResult[]>([])
  const [providerStatuses, setProviderStatuses] = useState<ProviderSearchStatus[]>([])
  const [nextCursors, setNextCursors] = useState<Partial<Record<MusicProviderId, string>>>({})
  const [visibleCount, setVisibleCount] = useState(20)
  const [searchedQuery, setSearchedQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [entityFilter, setEntityFilter] = useState<EntityFilter>('all')

  // Selected preview state (track or album, with customizable primary + additional links)
  const [draft, setDraft] = useState<DraftSelection | null>(null)
  const [showAlbumTracks, setShowAlbumTracks] = useState(false)

  // Existing-entry link editor state (when editing an existing track/album)
  const initialLinks = useMemo(
    () => (replaceEntry ? collectEntryLinks(replaceEntry) : null),
    [replaceEntry],
  )
  const [editPrimaryLink, setEditPrimaryLink] = useState<ExternalMusicLink | null>(initialLinks?.primary ?? null)
  const [editAdditionalLinks, setEditAdditionalLinks] = useState<ExternalMusicLink[]>(initialLinks?.additional ?? [])

  useEffect(() => {
    if (initialLinks) {
      setEditPrimaryLink(initialLinks.primary)
      setEditAdditionalLinks(initialLinks.additional)
    } else {
      setEditPrimaryLink(null)
      setEditAdditionalLinks([])
    }
  }, [initialLinks])

  // Administrator delegated publishing state
  const [onBehalf, setOnBehalf] = useState(false)
  const [requesterNick, setRequesterNick] = useState('')

  const searchReqRef = useRef(0)

  const wrapperClass = embedded
    ? 'adder compact-stack'
    : replaceId
      ? 'adder adder-inline compact-stack'
      : 'card inset adder compact-stack'

  const resetPreview = () => {
    setDraft(null)
    setShowAlbumTracks(false)
    setError('')
  }

  const resetAll = () => {
    setResults([])
    setProviderStatuses([])
    setNextCursors({})
    setVisibleCount(20)
    setSearchedQuery('')
    setSourceFilter('all')
    setEntityFilter('all')
    resetPreview()
  }

  const runSearch = useCallback(async (rawQuery: string) => {
    const q = rawQuery.trim()
    if (q.length < 2 || isUrlLike(q)) return
    const reqId = ++searchReqRef.current
    setSearching(true)
    setError('')
    try {
      let resp: UnifiedSearchResponse
      try {
        resp = await invokeFn<UnifiedSearchResponse>('music-search', { query: q })
      } catch (e) {
        // Graceful fallback if the new `music-search` Edge Function has not been deployed yet
        if (e instanceof ApiError && e.code === 'http_404') {
          const legacy = await invokeFn<{ results: TrackMeta[] }>('yandex-search', { query: q })
          resp = {
            query: q,
            results: (legacy.results ?? []).map(fromLegacyTrackMeta),
            providers: [{ provider: 'yandex_music', status: 'ok', result_count: legacy.results?.length ?? 0, duration_ms: 0 }],
            partial: false,
          }
        } else {
          throw e
        }
      }
      if (reqId !== searchReqRef.current) return
      setResults(resp.results ?? [])
      setProviderStatuses(resp.providers ?? [])
      setNextCursors(resp.next_cursors ?? {})
      setVisibleCount(20)
      setSearchedQuery(q)
      setSourceFilter('all')
      setEntityFilter('all')
      const summary = summarizeProviderStatuses(resp.providers ?? [], resp.results?.length ?? 0)
      if (summary.level === 'all_failed') {
        setError(summary.text)
      } else if (!(resp.results?.length)) {
        setError('Ничего не найдено. Попробуйте уточнить запрос или вставьте прямую ссылку.')
      }
    } catch (e) {
      if (reqId !== searchReqRef.current) return
      setError(errorMessage(e))
    } finally {
      if (reqId === searchReqRef.current) setSearching(false)
    }
  }, [])

  const loadMoreResults = useCallback(async () => {
    if (!searchedQuery || loadingMore) return
    const activeCursors: Partial<Record<MusicProviderId, string>> = {}
    const targetProviders: MusicProviderId[] = []
    for (const [prov, cursor] of Object.entries(nextCursors) as [MusicProviderId, string | undefined][]) {
      if (!cursor) continue
      if (sourceFilter !== 'all' && prov !== sourceFilter) continue
      activeCursors[prov] = cursor
      targetProviders.push(prov)
    }
    if (!targetProviders.length) return

    const reqId = searchReqRef.current
    setLoadingMore(true)
    setError('')
    try {
      const resp = await invokeFn<UnifiedSearchResponse>('music-search', {
        query: searchedQuery,
        providers: targetProviders,
        cursors: activeCursors,
      })
      if (reqId !== searchReqRef.current) return
      setResults((prev) => {
        const seenKeys = new Set(prev.map((x) => `${x.entity_type}:${x.primary_url.toLowerCase()}`))
        const added = (resp.results ?? []).filter((x) => {
          const k = `${x.entity_type}:${x.primary_url.toLowerCase()}`
          if (seenKeys.has(k)) return false
          seenKeys.add(k)
          return true
        })
        return [...prev, ...added]
      })
      setNextCursors((prev) => {
        const updated = { ...prev }
        for (const p of targetProviders) {
          const next = resp.next_cursors?.[p]
          if (next) updated[p] = next
          else delete updated[p]
        }
        return updated
      })
      setVisibleCount((v) => v + 25)
    } catch (e) {
      if (reqId === searchReqRef.current) setError(errorMessage(e))
    } finally {
      if (reqId === searchReqRef.current) setLoadingMore(false)
    }
  }, [searchedQuery, loadingMore, nextCursors, sourceFilter])

  // Debounced automatic multi-platform search when typing a track/artist/album query (protects quotas!)
  useEffect(() => {
    const trimmed = input.trim()
    if (!signedIn || draft || trimmed.length < 2 || isUrlLike(trimmed) || trimmed === searchedQuery) return
    const timer = window.setTimeout(() => {
      void runSearch(trimmed)
    }, 550)
    return () => window.clearTimeout(timer)
  }, [input, signedIn, draft, searchedQuery, runSearch])

  async function runBusy<T>(job: () => Promise<T>): Promise<T | undefined> {
    setBusy(true)
    setError('')
    try {
      return await job()
    } catch (e) {
      setError(errorMessage(e))
      return undefined
    } finally {
      setBusy(false)
    }
  }

  async function saveNick(e: FormEvent) {
    e.preventDefault()
    const check = validateNicknameClient(nick)
    if (!check.ok) {
      setError(check.error)
      return
    }
    await runBusy(async () => {
      await rpc('set_nickname', { p_nickname: check.value })
      onProfile(check.value)
    })
  }

  async function resolveDirectUrl(
    rawUrl: string,
    carryLinks: ExternalMusicLink[] = [],
    extraIds?: { mbReleaseId?: string | null; mbRecordingId?: string | null; isrc?: string | null; keepResults?: boolean },
  ) {
    const normalized = normalizeInputUrl(rawUrl)
    const bad = checkMusicUrl(normalized)
    if (bad) {
      setError(bad)
      return
    }
    const data = await runBusy(() => invokeFn<ResolvedLink>('track-metadata', { url: normalized }))
    if (!data) return

    if (data.kind === 'album') {
      const a = data.album
      const primaryLink: ExternalMusicLink = {
        provider: a.source ?? 'yandex_music',
        external_id: a.album_id,
        url: a.external_url,
        link_type: 'album',
        verification_status: 'verified',
      }
      const additional = deduplicateAdditionalLinks(primaryLink, carryLinks)
      setDraft({
        kind: 'album',
        releaseType: data.release_type ?? a.release_type ?? 'album',
        resolveUrl: normalized,
        title: a.title,
        artist: a.artist,
        albumTitle: a.title,
        coverUrl: a.cover_url,
        durationMs: null,
        releaseDate: a.release_date,
        isrc: null,
        mbRecordingId: null,
        mbReleaseId: extraIds?.mbReleaseId ?? null,
        primaryLink,
        additionalLinks: additional,
        albumMeta: a,
      })
      setShowAlbumTracks(false)
      if (!extraIds?.keepResults) setResults([])
      return
    }

    const t = data.track
    const primaryLink: ExternalMusicLink = {
      provider: t.source,
      external_id: t.primary_external_id ?? null,
      url: t.external_url,
      link_type: t.link_type ?? (t.source === 'youtube' ? 'video' : 'track'),
      verification_status: 'verified',
      video_classification: t.video_classification ?? null,
    }
    const additional = deduplicateAdditionalLinks(primaryLink, carryLinks)
    setDraft({
      kind: 'track',
      releaseType: data.release_type ?? t.release_type ?? null,
      resolveUrl: normalized,
      title: t.title,
      artist: t.artist,
      albumTitle: t.album_title ?? null,
      coverUrl: t.cover_url,
      durationMs: t.duration_ms ?? null,
      releaseDate: t.release_date ?? null,
      isrc: extraIds?.isrc ?? null,
      mbRecordingId: extraIds?.mbRecordingId ?? null,
      mbReleaseId: extraIds?.mbReleaseId ?? null,
      primaryLink,
      additionalLinks: additional,
      albumMeta: null,
    })
    if (!extraIds?.keepResults) setResults([])
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) return
    resetPreview()
    if (isUrlLike(trimmed)) {
      setResults([])
      setProviderStatuses([])
      await resolveDirectUrl(trimmed)
    } else {
      await runSearch(trimmed)
    }
  }

  async function selectUnifiedResult(r: UnifiedMusicResult) {
    setError('')
    const preferredLinks = pickPreferredResultLinks(r, effectivePreferred)
    if (r.entity_type === 'album' || r.link_type === 'album') {
      // Load authoritative release metadata (distinguishes singles vs full albums and loads tracklists) while keeping search results open
      await resolveDirectUrl(preferredLinks.primary.url, preferredLinks.additional, {
        mbReleaseId: r.musicbrainz_release_id,
        keepResults: true,
      })
      return
    }
    setDraft({
      kind: 'track',
      releaseType: r.release_type ?? null,
      resolveUrl: null,
      title: r.title,
      artist: r.artist_name,
      albumTitle: r.album_title,
      coverUrl: r.cover_url,
      durationMs: r.duration_ms,
      releaseDate: r.release_date,
      isrc: r.isrc,
      mbRecordingId: r.musicbrainz_recording_id,
      mbReleaseId: r.musicbrainz_release_id,
      primaryLink: preferredLinks.primary,
      additionalLinks: preferredLinks.additional,
      albumMeta: null,
    })
  }

  async function publishDraft() {
    if (!draft) return
    const delegated = isAdmin && !replaceId && onBehalf
    if (delegated && !requesterNick.trim()) {
      setError('Укажите никнейм автора заявки')
      return
    }
    const targetUrl = draft.resolveUrl ?? draft.primaryLink.url
    const extraPayload = {
      additional_links: deduplicateAdditionalLinks(draft.primaryLink, draft.additionalLinks),
      ...(draft.releaseType ? { release_type: draft.releaseType } : {}),
      ...(draft.isrc ? { isrc: draft.isrc } : {}),
      ...(draft.mbRecordingId ? { musicbrainz_recording_id: draft.mbRecordingId } : {}),
      ...(draft.mbReleaseId ? { musicbrainz_release_id: draft.mbReleaseId } : {}),
      ...(draft.albumTitle ? { album_title: draft.albumTitle } : {}),
      ...(draft.durationMs ? { duration_ms: draft.durationMs } : {}),
    }

    const res = await runBusy(() =>
      replaceId
        ? invokeFn<{ id: string }>('update-track', {
            track_id: replaceId,
            url: targetUrl,
            ...extraPayload,
          })
        : invokeFn<{ id: string }>('create-track', {
            day_date: day,
            url: targetUrl,
            ...extraPayload,
            ...(delegated ? { on_behalf_of: requesterNick.trim() } : {}),
          }),
    )
    if (res) {
      if (replaceId) {
        resetAll()
        setInput('')
      } else if (isUrlLike(input)) {
        // Direct URL import: clear only the pasted URL & draft preview while keeping the dropdown open.
        resetPreview()
        setInput('')
      } else {
        // Text search: clear only the published draft preview so the user can pick another result or edit the query immediately.
        resetPreview()
      }
      onPublished({ id: res.id, kind: draft.kind })
    }
  }

  async function saveExistingLinksOnly() {
    if (!replaceId || !editPrimaryLink) return
    const res = await runBusy(() =>
      invokeFn<{ id: string }>('update-track', {
        track_id: replaceId,
        url: editPrimaryLink.url,
        additional_links: editAdditionalLinks,
        preserve_metadata: true,
      }),
    )
    if (res) {
      onPublished({ id: res.id, kind: replaceEntry?.kind ?? 'track', linksOnly: true })
    }
  }

  const filteredResults = useMemo(
    () => filterUnifiedResults(results, sourceFilter, entityFilter),
    [results, sourceFilter, entityFilter],
  )

  const availableSources = useMemo(() => {
    const counts = new Map<MusicProviderId, number>()
    for (const r of results) {
      const seen = new Set<MusicProviderId>([r.primary_provider, ...r.available_links.map((l) => l.provider)])
      for (const p of seen) counts.set(p, (counts.get(p) ?? 0) + 1)
    }
    return Array.from(counts.entries())
  }, [results])

  const hasBothEntities = useMemo(() => {
    let hasTrack = false
    let hasAlbum = false
    for (const r of results) {
      if (r.entity_type === 'album') hasAlbum = true
      else hasTrack = true
    }
    return hasTrack && hasAlbum
  }, [results])

  const statusNotice = useMemo(
    () => summarizeProviderStatuses(providerStatuses, results.length),
    [providerStatuses, results.length],
  )

  const linksDirty = useMemo(() => {
    if (!initialLinks || !editPrimaryLink) return false
    if (initialLinks.primary.url !== editPrimaryLink.url) return true
    if (initialLinks.additional.length !== editAdditionalLinks.length) return true
    return initialLinks.additional.some((l, i) => l.url !== editAdditionalLinks[i]?.url)
  }, [initialLinks, editPrimaryLink, editAdditionalLinks])

  if (!signedIn) {
    return (
      <div className={wrapperClass}>
        {!embedded && <Heading onCancel={onCancel} />}
        <p className="muted small">Войдите в аккаунт, чтобы публиковать треки и альбомы в календаре.</p>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={onNeedAuth}>Войти в аккаунт</button>
        </div>
      </div>
    )
  }

  if (!profile?.nickname && !(isAdmin && onBehalf)) {
    return (
      <form className={wrapperClass} onSubmit={saveNick} noValidate>
        {!embedded && <Heading onCancel={onCancel} />}
        <label className="field">
          <span>Выберите никнейм (3–24 буквы, цифры или одиночные _)</span>
          <input value={nick} onChange={(e) => { setNick(e.target.value); setError('') }} minLength={3} maxLength={24} required />
        </label>
        <Expandable open={Boolean(error)}>
          {error ? <p className="alert" role="alert">{error}</p> : null}
        </Expandable>
        <div className="btn-row">
          <button className="btn primary" disabled={busy}>Сохранить никнейм</button>
        </div>
      </form>
    )
  }

  const isLoading = busy || searching
  const looksUrl = isUrlLike(input)
  const hasAppleInResults = results.some((r) => r.primary_provider === 'apple_music' || r.available_links.some((l) => l.provider === 'apple_music'))
  const visibleResults = filteredResults.slice(0, visibleCount)
  const remainingLocal = Math.max(0, filteredResults.length - visibleResults.length)
  const canLoadMoreRemote = Object.entries(nextCursors).some(
    ([prov, cur]) => Boolean(cur) && (sourceFilter === 'all' || prov === sourceFilter),
  )

  return (
    <div className={wrapperClass}>
      {!embedded && <Heading replacing={!!replaceId} onCancel={onCancel} />}

      {replaceEntry && editPrimaryLink && !draft && (
        <div className="existing-links-card">
          <LinksManager
            primary={editPrimaryLink}
            additional={editAdditionalLinks}
            disabled={busy}
            onChange={(p, add) => { setEditPrimaryLink(p); setEditAdditionalLinks(add) }}
          />
          {linksDirty && (
            <div className="btn-row">
              <button type="button" className="btn primary" disabled={busy} onClick={() => void saveExistingLinksOnly()}>
                {busy ? 'Сохраняем…' : 'Сохранить ссылки'}
              </button>
            </div>
          )}
        </div>
      )}

      {isAdmin && !replaceId && (
        <div className={`delegated-box ${onBehalf ? 'is-active' : ''}`}>
          <label className="check">
            <input
              type="checkbox"
              checked={onBehalf}
              onChange={(e) => { setOnBehalf(e.target.checked); setError('') }}
            />
            <span>Опубликовать от имени другого пользователя</span>
            <span className="chip">admin</span>
          </label>
          <Expandable open={onBehalf}>
            {onBehalf ? (
              <div className="delegated-fields">
                <label className="field">
                  <span>Никнейм автора заявки (например, из TikTok)</span>
                  <input
                    value={requesterNick}
                    onChange={(e) => setRequesterNick(e.target.value)}
                    placeholder="Например, @maria_music"
                    maxLength={40}
                    required
                  />
                </label>
                <p className="muted small">Публикация получит отметку «по заявке», а в базе сохранится ваш ID администратора.</p>
              </div>
            ) : null}
          </Expandable>
        </div>
      )}

      <form className="inline-form unified-search-form" onSubmit={handleSubmit}>
        <label className="field grow">
          <span>
            {replaceId
              ? 'Заменить по названию или ссылке (Яндекс, Apple, YouTube…)'
              : 'Поиск по всем платформам или прямая ссылка'}
          </span>
          <div className="search-input-wrap">
            <span className="search-input-icon" aria-hidden="true">
              {looksUrl ? <IconLink size={15} /> : <IconSearch size={15} />}
            </span>
            <input
              type="search"
              placeholder="Название, артист, альбом или https://…"
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                if (!e.target.value.trim()) resetAll()
              }}
              minLength={2}
              maxLength={2048}
              required
            />
          </div>
        </label>
        <button
          className={`icon-btn primary search-submit-btn ${isLoading ? 'is-busy' : ''}`.trim()}
          disabled={isLoading}
          title={looksUrl ? 'Загрузить по ссылке' : 'Найти'}
          aria-label={looksUrl ? 'Загрузить по ссылке' : 'Найти'}
        >
          {looksUrl ? <IconArrowRight size={18} /> : <IconSearch size={18} />}
        </button>
      </form>

      <Expandable open={statusNotice.level === 'partial'}>
        {statusNotice.level === 'partial' ? (
          <p className="provider-status-note" role="status">{statusNotice.text}</p>
        ) : null}
      </Expandable>

      <Expandable open={Boolean(error)}>
        {error ? <p className="alert" role="alert">{error}</p> : null}
      </Expandable>

      <Expandable open={isLoading && !results.length && !draft}>
        {isLoading && !results.length && !draft ? (
          <div className="adder-loading-row" aria-live="polite" aria-busy="true">
            <span className="skel skel-cover" />
            <div className="adder-loading-lines">
              <span className="skel skel-title" />
              <span className="skel skel-line" />
            </div>
          </div>
        ) : null}
      </Expandable>

      <Expandable open={results.length > 0 && !draft} className="dropdown-panel">
        {results.length > 0 && !draft ? (
          <div className="unified-results-wrap">
            {(availableSources.length > 1 || hasBothEntities) && (
              <div className="search-filters" role="group" aria-label="Фильтры результатов поиска">
                {availableSources.length > 1 && (
                  <div className="filter-group">
                    <button
                      type="button"
                      className={`filter-chip ${sourceFilter === 'all' ? 'on' : ''}`}
                      onClick={() => setSourceFilter('all')}
                    >
                      Все ({results.length})
                    </button>
                    {availableSources.map(([prov, count]) => (
                      <button
                        type="button"
                        key={prov}
                        className={`filter-chip ${sourceFilter === prov ? 'on' : ''}`}
                        onClick={() => setSourceFilter(prov)}
                      >
                        {getProviderMeta(prov).shortLabel} ({count})
                      </button>
                    ))}
                  </div>
                )}
                {hasBothEntities && (
                  <div className="filter-group">
                    <button
                      type="button"
                      className={`filter-chip ${entityFilter === 'all' ? 'on' : ''}`}
                      onClick={() => setEntityFilter('all')}
                    >
                      Всё
                    </button>
                    <button
                      type="button"
                      className={`filter-chip ${entityFilter === 'track' ? 'on' : ''}`}
                      onClick={() => setEntityFilter('track')}
                    >
                      Треки
                    </button>
                    <button
                      type="button"
                      className={`filter-chip ${entityFilter === 'album' ? 'on' : ''}`}
                      onClick={() => setEntityFilter('album')}
                    >
                      Альбомы
                    </button>
                  </div>
                )}
              </div>
            )}

            <ScrollArea className="pick-scroll" viewportClassName="pick-list">
              {visibleResults.length > 0 ? (
                visibleResults.map((r) => (
                  <UnifiedResultRow key={r.id} r={r} onSelect={() => void selectUnifiedResult(r)} />
                ))
              ) : (
                <p className="muted small empty-filter-msg">Нет результатов для выбранного фильтра.</p>
              )}
            </ScrollArea>

            {(remainingLocal > 0 || canLoadMoreRemote) && (
              <div className="search-load-more-row">
                {remainingLocal > 0 ? (
                  <button
                    type="button"
                    className="group-toggle-btn is-collapsed"
                    onClick={() => setVisibleCount((v) => v + 25)}
                  >
                    Показать ещё (осталось {remainingLocal})
                  </button>
                ) : (
                  <button
                    type="button"
                    className="group-toggle-btn is-collapsed"
                    disabled={loadingMore}
                    onClick={() => void loadMoreResults()}
                  >
                    {loadingMore ? 'Загружаем ещё…' : 'Загрузить ещё результаты'}
                  </button>
                )}
              </div>
            )}

            {hasAppleInResults && (
              <p className="attribution-note muted">Результаты Apple предоставлены Apple iTunes Search API.</p>
            )}
          </div>
        ) : null}
      </Expandable>

      <Expandable open={Boolean(draft)} className="dropdown-panel">
        {draft ? (
          <div className="album-preview-block">
            <article className={`preview ${draft.kind === 'album' ? 'is-album-preview' : ''}`}>
              <Cover url={draft.coverUrl} album={draft.kind === 'album'} />
              <div className="pick-text">
                <span className="preview-badges">
                  {releaseBadgeLabel(draft.releaseType, draft.kind) && (
                    <span className={`entry-kind-badge ${draft.releaseType === 'single' ? 'is-single' : ''}`.trim()}>
                      {releaseBadgeLabel(draft.releaseType, draft.kind)}
                    </span>
                  )}
                  {draft.primaryLink.link_type === 'video' && (
                    <span className="entry-video-badge">
                      <IconPlay size={9} />
                      <span>{videoBadgeLabel(draft.primaryLink.video_classification)}</span>
                    </span>
                  )}
                  <ProviderBadge provider={draft.primaryLink.provider} primary />
                  {draft.albumMeta && formatTrackCount(draft.albumMeta.track_count) && (
                    <span className="chip">{formatTrackCount(draft.albumMeta.track_count)}</span>
                  )}
                  {formatReleaseDate(draft.releaseDate) && (
                    <span className="chip">{formatReleaseDate(draft.releaseDate)}</span>
                  )}
                  {draft.kind === 'track' && formatDuration(draft.durationMs) && (
                    <span className="chip">{formatDuration(draft.durationMs)}</span>
                  )}
                </span>
                <strong>{draft.title}</strong>
                <small>
                  {[draft.artist || 'Исполнитель не указан', draft.kind === 'track' && draft.releaseType !== 'single' ? draft.albumTitle : null]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
              <div className="preview-actions">
                <button
                  type="button"
                  className="icon-btn preview-cancel-btn"
                  onClick={resetPreview}
                  disabled={busy}
                  title="Отменить выбор"
                  aria-label="Отменить выбор"
                >
                  <IconClose size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn primary preview-confirm-btn"
                  onClick={() => void publishDraft()}
                  disabled={busy}
                  title={
                    replaceId
                      ? (draft.kind === 'album' ? 'Заменить на альбом' : 'Сохранить замену')
                      : (draft.kind === 'album' ? 'Опубликовать альбом' : 'Опубликовать')
                  }
                  aria-label={
                    replaceId
                      ? (draft.kind === 'album' ? 'Заменить на альбом' : 'Сохранить замену')
                      : (draft.kind === 'album' ? 'Опубликовать альбом' : 'Опубликовать')
                  }
                >
                  <IconCheck size={18} />
                </button>
              </div>
            </article>

            <LinksManager
              primary={draft.primaryLink}
              additional={draft.additionalLinks}
              disabled={busy}
              onChange={(nextPrimary, nextAdditional) => {
                setDraft((prev) =>
                  prev
                    ? {
                        ...prev,
                        primaryLink: nextPrimary,
                        additionalLinks: nextAdditional,
                        resolveUrl: nextPrimary.url === prev.primaryLink.url ? prev.resolveUrl : null,
                      }
                    : prev,
                )
              }}
            />

            {draft.albumMeta && draft.albumMeta.tracks.length > 0 && (
              <div className="album-track-picker">
                <button
                  type="button"
                  className={`album-tracks-toggle ${showAlbumTracks ? 'is-open' : ''}`}
                  aria-expanded={showAlbumTracks}
                  onClick={() => setShowAlbumTracks((v) => !v)}
                >
                  <span>
                    {showAlbumTracks
                      ? 'Скрыть список треков'
                      : `Треки альбома (${draft.albumMeta.tracks.length}) — или выбрать один трек`}
                  </span>
                  <IconChevronDown size={15} className="toggle-chevron" />
                </button>
                <Expandable open={showAlbumTracks} className="dropdown-panel">
                  {showAlbumTracks ? (
                    <ScrollArea className="pick-scroll" viewportClassName="pick-list">
                      {draft.albumMeta.tracks.map((t) => (
                        <AlbumSubtrackRow
                          key={t.external_url}
                          t={t}
                          onClick={() => {
                            const primaryLink: ExternalMusicLink = {
                              provider: t.source,
                              external_id: t.primary_external_id ?? null,
                              url: t.external_url,
                              link_type: 'track',
                              verification_status: 'verified',
                            }
                            setDraft({
                              kind: 'track',
                              releaseType: null,
                              resolveUrl: null,
                              title: t.title,
                              artist: t.artist,
                              albumTitle: draft.albumMeta?.title ?? null,
                              coverUrl: t.cover_url ?? draft.coverUrl,
                              durationMs: t.duration_ms ?? null,
                              releaseDate: draft.releaseDate,
                              isrc: null,
                              mbRecordingId: null,
                              mbReleaseId: draft.mbReleaseId,
                              primaryLink,
                              additionalLinks: [],
                              albumMeta: null,
                            })
                            setShowAlbumTracks(false)
                          }}
                        />
                      ))}
                    </ScrollArea>
                  ) : null}
                </Expandable>
              </div>
            )}
          </div>
        ) : null}
      </Expandable>
    </div>
  )
}

function Heading({ replacing = false, onCancel }: { replacing?: boolean; onCancel?: () => void }) {
  return (
    <div className="section-heading">
      <span className="section-icon" aria-hidden="true"><IconMusic size={16} /></span>
      <div className="grow">
        <h3>{replacing ? 'Изменить публикацию и ссылки' : 'Добавить трек или альбом'}</h3>
        {!replacing && <p className="muted small">Поиск в Яндекс Музыке, Apple Music, YouTube или прямая ссылка</p>}
      </div>
      {onCancel && (
        <button
          type="button"
          className="action-icon-btn"
          onClick={onCancel}
          title="Закрыть редактирование"
          aria-label="Закрыть редактирование"
        >
          <IconClose size={15} />
        </button>
      )}
    </div>
  )
}

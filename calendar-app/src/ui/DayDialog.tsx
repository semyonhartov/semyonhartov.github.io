import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { dayTonalSpotStyle, isHex, seasonAccent } from '../lib/color'
import { errorMessage, rpc } from '../lib/api'
import { configured } from '../lib/supabase'
import { applyGroupOrder, firstAvailableUserCover } from '../lib/tracks'
import type { CalendarDay, DayDetail, Profile, ProfileTarget, ThemeMode, Track } from '../lib/types'
import { Collapsible } from './Collapsible'
import { CoverLightbox } from './CoverLightbox'
import { DayEditor, type DayDraft } from './DayEditor'
import { DayShareCard } from './DayShareCard'
import { Expandable } from './Expandable'
import { IconMusic } from './Icons'
import { Modal } from './Modal'
import { TrackAdder } from './TrackAdder'
import { TrackFeed } from './TrackFeed'

interface Props {
  date: string
  today: string
  mode: ThemeMode
  isAdmin: boolean
  userId: string | null
  profile: Profile | null
  profileVersion?: number
  onClose: () => void
  onNeedAuth: () => void
  onProfile: (nickname: string) => void
  onOpenProfile?: (target: ProfileTarget) => void
  onDayChanged: (day: CalendarDay) => void
  notify: (message: string) => void
}

const toDraft = (d: DayDetail | null): DayDraft => ({
  title: d?.theme_title ?? '',
  description: d?.theme_description ?? '',
  icon: d?.special_icon ?? '',
  color: d?.accent_color ?? '',
})

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function DayDialog({
  date,
  today,
  mode,
  isAdmin,
  userId,
  profile,
  profileVersion = 0,
  onClose,
  onNeedAuth,
  onProfile,
  onOpenProfile,
  onDayChanged,
  notify,
}: Props) {
  const [day, setDay] = useState<DayDetail | null>(null)
  const [loading, setLoading] = useState(() => configured)
  const [loadError, setLoadError] = useState('')
  const [draft, setDraft] = useState<DayDraft>(toDraft(null))
  const [editorBusy, setEditorBusy] = useState(false)
  const [editorError, setEditorError] = useState('')
  const [actionError, setActionError] = useState('')
  const [adderOpen, setAdderOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [freshIds, setFreshIds] = useState<Set<string>>(() => new Set())
  const [lightbox, setLightbox] = useState<{ url: string; title: string; artist: string | null } | null>(null)

  const onDayChangedRef = useRef(onDayChanged)
  onDayChangedRef.current = onDayChanged
  const userIdRef = useRef(userId)
  userIdRef.current = userId

  const syncDayMeta = useCallback((d: DayDetail) => {
    onDayChangedRef.current({
      day_date: d.day_date,
      theme_title: d.theme_title,
      theme_description: d.theme_description,
      special_icon: d.special_icon,
      accent_color: d.accent_color,
      user_cover_url: firstAvailableUserCover(d.tracks, userIdRef.current),
    })
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(data)
      setDraft(toDraft(data))
      setLoadError('')
    } catch (e) {
      setDay(null)
      setLoadError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [date])

  const reloadTracks = useCallback(async () => {
    try {
      const data = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay((prev) => (prev ? { ...prev, tracks: data.tracks } : data))
      syncDayMeta(data)
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }, [date, syncDayMeta])

  useEffect(() => {
    setDay(null)
    setLoadError('')
    setActionError('')
    setAdderOpen(false)
    setEditingId(null)
    setFreshIds(new Set())
    if (configured) void load()
    else setLoading(false)
  }, [load, userId])

  // Refresh open day tracks when the user changes their nickname or deletes their account in ProfileDialog
  useEffect(() => {
    if (profileVersion > 0 && configured) void reloadTracks()
  }, [profileVersion, reloadTracks])

  async function saveDay() {
    setEditorBusy(true); setEditorError('')
    try {
      await rpc('admin_save_day', {
        p_day_date: date,
        p_title: draft.title.trim() || 'Особый день',
        p_description: draft.description.trim() || null,
        p_icon: draft.icon.trim() || null,
        p_color: draft.color || null,
      })
      const fresh = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(fresh)
      setDraft(toDraft(fresh))
      syncDayMeta(fresh)
      notify('День сохранён')
    } catch (e) {
      setEditorError(errorMessage(e))
    } finally {
      setEditorBusy(false)
    }
  }

  async function randomTheme() {
    setEditorBusy(true); setEditorError('')
    try {
      await rpc('admin_fill_dates', { p_dates: [date] })
      const fresh = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(fresh)
      setDraft(toDraft(fresh))
      syncDayMeta(fresh)
    } catch (e) {
      setEditorError(errorMessage(e))
    } finally {
      setEditorBusy(false)
    }
  }

  async function like(id: string) {
    if (!userId) { onNeedAuth(); return }
    setActionError('')
    try {
      await rpc('toggle_track_like', { p_track_id: id })
      await reloadTracks()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function remove(entry: Track) {
    const label = entry.kind === 'album' ? 'Удалить этот альбом?' : 'Удалить этот трек?'
    if (!window.confirm(label)) return
    setActionError('')
    try {
      await rpc('delete_track', { p_track_id: entry.id })
      if (!prefersReducedMotion()) {
        setRemovingId(entry.id)
        await new Promise((r) => window.setTimeout(r, 170))
      }
      setRemovingId(null)
      setDay((prev) => (prev ? { ...prev, tracks: prev.tracks.filter((x) => x.id !== entry.id) } : prev))
      await reloadTracks()
      notify(entry.kind === 'album' ? 'Альбом удалён' : 'Трек удалён')
    } catch (e) {
      setRemovingId(null)
      setActionError(errorMessage(e))
    }
  }

  async function saveOrder(_groupKey: string, orderedIds: string[]) {
    setActionError('')
    // Reflect the updated order optimistically right away (including single-day cover), then persist in PostgreSQL.
    setDay((prev) => {
      if (!prev) return prev
      const nextTracks = applyGroupOrder(prev.tracks, orderedIds)
      syncDayMeta({ ...prev, tracks: nextTracks })
      return { ...prev, tracks: nextTracks }
    })
    try {
      await rpc('reorder_user_tracks', { p_day_date: date, p_track_ids: orderedIds })
      await reloadTracks()
      notify('Порядок треков сохранён')
    } catch (e) {
      setActionError(errorMessage(e))
      await reloadTracks()
      throw e
    }
  }

  const accent = isAdmin && day ? draft.color : day?.accent_color
  const fallback = seasonAccent(date)
  const resolvedSeed = isHex(accent) ? accent.toLowerCase() : fallback.toLowerCase()
  const dayTonalStyle = dayTonalSpotStyle(accent, mode, fallback) as CSSProperties

  const displayTitle = day
    ? (isAdmin ? (draft.title || day.theme_title) : day.theme_title)
    : null
  const displayDesc = day
    ? (isAdmin ? (draft.description || null) : day.theme_description)
    : null
  const displayIcon = day
    ? (isAdmin ? (draft.icon || null) : day.special_icon)
    : null

  return (
    <>
      <Modal
        label="Карточка дня"
        onClose={onClose}
        className="day-panel"
        style={dayTonalStyle}
        dataAccentSeed={resolvedSeed}
      >
        <div className="day-content-stage" key={date}>
          <DayShareCard
            date={date}
            title={displayTitle}
            description={displayDesc}
            icon={displayIcon}
            accentColor={accent}
            mode={mode}
            loading={loading && !day && !loadError}
            error={loadError || (configured ? '' : 'Подключите Supabase для просмотра публикаций.')}
            closedFuture={date > today && !isAdmin}
            onNotify={notify}
          />

          {loading && !day && !loadError && (
            <div className="day-sections day-sections-skeleton" aria-hidden="true">
              <div className="skel-collapsible" />
              <div className="skel-feed">
                <span className="skel skel-line" />
                <div className="skel-track-row" />
              </div>
            </div>
          )}

          {day && (
            <div className="day-sections">
              <Collapsible
                title="Добавить трек или альбом"
                subtitle="Поиск в Яндекс Музыке, Apple Music, YouTube или ссылка"
                icon={<IconMusic size={16} />}
                open={adderOpen}
                onToggle={setAdderOpen}
              >
                <TrackAdder
                  day={date}
                  signedIn={!!userId}
                  isAdmin={isAdmin}
                  profile={profile}
                  preferredProvider={profile?.preferred_provider ?? null}
                  onNeedAuth={onNeedAuth}
                  onProfile={onProfile}
                  embedded
                  onPublished={({ id, kind }) => {
                    if (id) setFreshIds((prev) => new Set(prev).add(id))
                    notify(kind === 'album' ? 'Альбом опубликован' : 'Трек опубликован')
                    void reloadTracks()
                  }}
                />
              </Collapsible>

              {isAdmin && (
                <DayEditor
                  draft={draft}
                  fallbackColor={fallback}
                  busy={editorBusy}
                  error={editorError}
                  onChange={setDraft}
                  onSave={saveDay}
                  onRandomTheme={randomTheme}
                />
              )}

              <div className="feed-section">
                <h3 className="list-title">Публикации <span className="count">{day.tracks.length}</span></h3>
                <Expandable open={Boolean(actionError)}>
                  {actionError ? <p className="alert" role="alert">{actionError}</p> : null}
                </Expandable>
                <TrackFeed
                  date={date}
                  dayTitle={displayTitle}
                  accentColor={accent}
                  mode={mode}
                  tracks={day.tracks}
                  userId={userId}
                  isAdmin={isAdmin}
                  preferredProvider={profile?.preferred_provider ?? null}
                  editingId={editingId}
                  removingId={removingId}
                  freshIds={freshIds}
                  onLike={(id) => void like(id)}
                  onToggleEdit={setEditingId}
                  onRemove={(entry) => void remove(entry)}
                  onSaveOrder={saveOrder}
                  onNotify={notify}
                  onOpenProfile={onOpenProfile}
                  onOpenCover={(entry) => {
                    if (entry.cover_url) {
                      setLightbox({ url: entry.cover_url, title: entry.title, artist: entry.artist })
                    }
                  }}
                  renderEditor={(entry) => (
                    <TrackAdder
                      day={date}
                      signedIn={!!userId}
                      isAdmin={isAdmin}
                      profile={profile}
                      preferredProvider={profile?.preferred_provider ?? null}
                      onNeedAuth={onNeedAuth}
                      onProfile={onProfile}
                      replaceId={entry.id}
                      replaceEntry={entry}
                      onCancel={() => setEditingId(null)}
                      onPublished={({ kind, linksOnly }) => {
                        setEditingId(null)
                        notify(linksOnly ? 'Ссылки обновлены' : kind === 'album' ? 'Альбом обновлён' : 'Трек изменён')
                        void reloadTracks()
                      }}
                    />
                  )}
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      {lightbox && (
        <CoverLightbox
          url={lightbox.url}
          title={lightbox.title}
          artist={lightbox.artist}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  )
}

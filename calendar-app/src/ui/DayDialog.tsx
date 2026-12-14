import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { accentStyle, seasonAccent } from '../lib/color'
import { errorMessage, rpc } from '../lib/api'
import { formatLongDate } from '../lib/date'
import { configured } from '../lib/supabase'
import type { CalendarDay, DayDetail, Profile, ThemeMode } from '../lib/types'
import { DayEditor, type DayDraft } from './DayEditor'
import { Modal } from './Modal'
import { TrackAdder } from './TrackAdder'

interface Props {
  date: string
  today: string
  mode: ThemeMode
  isAdmin: boolean
  userId: string | null
  profile: Profile | null
  onClose: () => void
  onNeedAuth: () => void
  onProfile: (nickname: string) => void
  onDayChanged: (day: CalendarDay) => void
  notify: (message: string) => void
}

const toDraft = (d: DayDetail | null): DayDraft => ({ title: d?.theme_title ?? '', description: d?.theme_description ?? '', icon: d?.special_icon ?? '', color: d?.accent_color ?? '' })

export function DayDialog({ date, today, mode, isAdmin, userId, profile, onClose, onNeedAuth, onProfile, onDayChanged, notify }: Props) {
  const [day, setDay] = useState<DayDetail | null>(null)
  const [loadError, setLoadError] = useState('')
  const [draft, setDraft] = useState<DayDraft>(toDraft(null))
  const [editorBusy, setEditorBusy] = useState(false)
  const [editorError, setEditorError] = useState('')
  const [actionError, setActionError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const data = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(data); setDraft(toDraft(data)); setLoadError('')
    } catch (e) { setDay(null); setLoadError(errorMessage(e)) }
  }, [date])
  const reloadTracks = useCallback(async () => {
    try { const data = await rpc<DayDetail>('get_day', { p_day_date: date }); setDay((prev) => prev ? { ...prev, tracks: data.tracks } : data) } catch (e) { setActionError(errorMessage(e)) }
  }, [date])

  useEffect(() => { setDay(null); setLoadError(''); if (configured) void load() }, [load, userId])

  async function saveDay() {
    setEditorBusy(true); setEditorError('')
    try {
      await rpc('admin_save_day', { p_day_date: date, p_title: draft.title.trim() || 'Особый день', p_description: draft.description.trim() || null, p_icon: draft.icon.trim() || null, p_color: draft.color || null })
      const fresh = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(fresh); setDraft(toDraft(fresh))
      onDayChanged(fresh) // updates the calendar cell immediately (icon + accent)
      notify('День сохранён')
    } catch (e) { setEditorError(errorMessage(e)) } finally { setEditorBusy(false) }
  }
  async function randomTheme() {
    setEditorBusy(true); setEditorError('')
    try {
      await rpc('admin_fill_dates', { p_dates: [date] })
      const fresh = await rpc<DayDetail>('get_day', { p_day_date: date })
      setDay(fresh); setDraft(toDraft(fresh)); onDayChanged(fresh)
    } catch (e) { setEditorError(errorMessage(e)) } finally { setEditorBusy(false) }
  }
  async function like(id: string) {
    if (!userId) { onNeedAuth(); return }
    try { await rpc('toggle_track_like', { p_track_id: id }); await reloadTracks() } catch (e) { setActionError(errorMessage(e)) }
  }
  async function remove(id: string) {
    if (!window.confirm('Удалить этот трек?')) return
    try { await rpc('delete_track', { p_track_id: id }); await reloadTracks() } catch (e) { setActionError(errorMessage(e)) }
  }

  // Live preview: while an admin edits, the popup uses the draft colour; otherwise the saved one.
  const accent = isAdmin && day ? draft.color : day?.accent_color
  const fallback = seasonAccent(date)
  const style = accentStyle(accent, mode, fallback) as CSSProperties

  return (
    <Modal label="Тема дня" onClose={onClose} className="day-panel" style={style}>
      <p className="eyebrow">{formatLongDate(date)}</p>
      {day?.theme_title ? (
        <>
          <h2 className="modal-title">{day.special_icon && <span className="title-icon">{day.special_icon}</span>}{isAdmin ? draft.title || day.theme_title : day.theme_title}</h2>
          {(isAdmin ? draft.description : day.theme_description) && <p className="lead">{isAdmin ? draft.description : day.theme_description}</p>}
        </>
      ) : (
        <>
          <h2 className="modal-title">{loadError ? 'День недоступен' : date > today && !isAdmin ? 'Этот день ещё закрыт' : 'Загрузка…'}</h2>
          <p className="lead">{loadError || (configured ? '' : 'Подключите Supabase для просмотра публикаций.')}</p>
        </>
      )}

      {day && (
        <>
          <TrackAdder day={date} signedIn={!!userId} profile={profile} onNeedAuth={onNeedAuth} onProfile={onProfile}
            onPublished={() => { notify('Трек опубликован'); void reloadTracks() }} />
          {isAdmin && <DayEditor draft={draft} fallbackColor={fallback} busy={editorBusy} error={editorError} onChange={setDraft} onSave={saveDay} onRandomTheme={randomTheme} />}
          <h3 className="list-title">Публикации <span className="count">{day.tracks.length}</span></h3>
          {actionError && <p className="alert" role="alert">{actionError}</p>}
          {day.tracks.length ? (
            <ul className="tracks">
              {day.tracks.map((t) => (
                <li className="track" key={t.id}>
                  {t.cover_url ? <img className="cover" src={t.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="cover cover-empty" aria-hidden="true">♫</span>}
                  <span className="pick-text"><strong>{t.title}</strong><small>{t.artist || '—'} · {t.nickname}</small></span>
                  <span className="track-actions">
                    <button className={`chip-btn ${t.liked ? 'on' : ''}`} onClick={() => like(t.id)} aria-pressed={t.liked} aria-label="Лайк">{t.liked ? '♥' : '♡'} {t.like_count}</button>
                    {(userId === t.user_id || isAdmin) && <button className="chip-btn" onClick={() => setEditingId(editingId === t.id ? null : t.id)} aria-label="Изменить трек">Изменить</button>}
                    {(userId === t.user_id || isAdmin) && <button className="chip-btn danger" onClick={() => remove(t.id)} aria-label="Удалить трек">Удалить</button>}
                    <a className="chip-btn" href={t.external_url} target="_blank" rel="noopener noreferrer">Открыть ↗</a>
                  </span>
                  {editingId === t.id && (
                    <div className="track-edit">
                      <TrackAdder day={date} signedIn={!!userId} profile={profile} onNeedAuth={onNeedAuth} onProfile={onProfile} replaceId={t.id}
                        onCancel={() => setEditingId(null)} onPublished={() => { setEditingId(null); notify('Трек изменён'); void reloadTracks() }} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="muted">Пока никто не добавил трек.</p>}
        </>
      )}
    </Modal>
  )
}

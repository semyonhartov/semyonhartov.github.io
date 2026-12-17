import { useCallback, useEffect, useMemo, useState } from 'react'
import { errorMessage, rpc } from '../lib/api'
import { supabase } from '../lib/supabase'
import type { Theme } from '../lib/types'
import { Expandable } from './Expandable'
import { Modal } from './Modal'
import { ScrollArea } from './ScrollArea'

type Draft = { id: string | null; title: string; description: string; weight: number; is_active: boolean; can_repeat_next_month: boolean }
const EMPTY: Draft = { id: null, title: '', description: '', weight: 1, is_active: true, can_repeat_next_month: false }
const fromTheme = (t: Theme): Draft => ({ id: t.id, title: t.title, description: t.description ?? '', weight: t.weight, is_active: t.is_active, can_repeat_next_month: t.can_repeat_next_month })

/** How a theme looks in the day popup — shared by list cards and the editor preview. */
function ThemePreview({ title, description, active }: { title: string; description: string; active: boolean }) {
  return (
    <div className={`theme-preview ${active ? '' : 'off'}`}>
      <span className="eyebrow">Тема дня</span>
      <strong>{title || 'Без названия'}</strong>
      {description && <small>{description}</small>}
    </div>
  )
}

interface Props { onClose: () => void; onChanged: () => void; notify: (m: string) => void }

export function AdminThemes({ onClose, onChanged, notify }: Props) {
  const [themes, setThemes] = useState<Theme[]>([])
  const [usage, setUsage] = useState<Record<string, number>>({})
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!supabase) return
    const [t, d] = await Promise.all([
      supabase.from('themes').select('*').order('title'),
      supabase.from('daily_days').select('theme_id'),
    ])
    if (t.error) { setError(`Не удалось загрузить темы: ${t.error.message}`); setLoading(false); return }
    setThemes((t.data ?? []) as Theme[])
    const counts: Record<string, number> = {}
    for (const row of d.data ?? []) if (row.theme_id) counts[row.theme_id] = (counts[row.theme_id] ?? 0) + 1
    setUsage(counts)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const activeCount = themes.filter((t) => t.is_active).length
  const current = themes.find((t) => t.id === draft.id) ?? null
  const isLastActive = !!current?.is_active && activeCount <= 1
  const visible = useMemo(() => themes.filter((t) => t.title.toLowerCase().includes(filter.toLowerCase())), [themes, filter])
  const dirty = draft.id ? JSON.stringify(draft) !== JSON.stringify(fromTheme(current ?? ({} as Theme))) : draft.title.trim() !== ''

  function select(t: Theme | null) { setDraft(t ? fromTheme(t) : EMPTY); setError(''); setConfirmDelete(false) }

  async function save() {
    setBusy(true); setError('')
    try {
      const id = await rpc<string>('admin_save_theme', { p_id: draft.id, p_title: draft.title.trim(), p_description: draft.description.trim() || null, p_weight: draft.weight, p_active: draft.is_active, p_repeat: draft.can_repeat_next_month })
      await load(); onChanged()
      setDraft((d) => ({ ...d, id }))
      notify(draft.id ? 'Тема сохранена' : 'Тема добавлена')
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  async function remove() {
    if (!draft.id) return
    setBusy(true); setError('')
    try {
      await rpc('admin_delete_theme', { p_id: draft.id })
      setDraft(EMPTY); setConfirmDelete(false); await load(); onChanged(); notify('Тема удалена')
    } catch (e) { setError(errorMessage(e)); setConfirmDelete(false) } finally { setBusy(false) }
  }

  return (
    <Modal label="Пул тем" onClose={onClose} className="admin-panel">
      <p className="eyebrow">Admin · пул тем</p>
      <h2 className="modal-title">Темы дня <span className="count">{themes.length}</span></h2>
      <div className="admin-layout">
        <div className="admin-list">
          <div className="admin-search-bar">
            <input className="grow" type="search" placeholder="Поиск по темам" aria-label="Поиск по темам" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <button type="button" className="btn" onClick={() => select(null)}>Новая тема</button>
          </div>
          {loading ? (
            <ul className="theme-grid" aria-busy="true" aria-label="Загрузка тем">
              {[0, 1, 2, 3].map((n) => (
                <li key={n} className="theme-card theme-card-skel" aria-hidden="true">
                  <span className="skel skel-title" />
                  <span className="skel skel-line" />
                </li>
              ))}
            </ul>
          ) : (
            <ScrollArea className="theme-scroll">
              <ul className="theme-grid">
                {visible.map((t) => (
                  <li key={t.id}>
                    <button type="button" className={`theme-card ${draft.id === t.id ? 'on' : ''} ${t.is_active ? '' : 'off'}`} onClick={() => select(t)}>
                      <strong>{t.title}</strong>
                      {t.description && <small>{t.description}</small>}
                      <span className="meta">
                        <span className="chip">вес {t.weight}</span>
                        <span className={`chip ${t.is_active ? 'ok' : ''}`}>{t.is_active ? 'активна' : 'выключена'}</span>
                        {!!usage[t.id] && <span className="chip">дней: {usage[t.id]}</span>}
                      </span>
                    </button>
                  </li>
                ))}
                {!visible.length && <li className="muted">Ничего не найдено</li>}
              </ul>
            </ScrollArea>
          )}
        </div>

        <form className="compact-stack admin-editor" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <h3>{draft.id ? 'Редактирование темы' : 'Новая тема'}</h3>
          <ThemePreview title={draft.title} description={draft.description} active={draft.is_active} />
          <label className="field"><span>Название</span>
            <input value={draft.title} maxLength={120} required onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
          <label className="field"><span>Уточнение</span>
            <input value={draft.description} maxLength={500} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
          <label className="field"><span>Вес (шанс выпадения): {draft.weight}</span>
            <input type="range" min={1} max={20} value={Math.min(draft.weight, 20)} onChange={(e) => setDraft({ ...draft, weight: Number(e.target.value) })} /></label>
          <label className="check"><input type="checkbox" checked={draft.is_active} disabled={isLastActive} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} />Активна (участвует в расписании){isLastActive && ' — последняя активная'}</label>
          <label className="check"><input type="checkbox" checked={draft.can_repeat_next_month} onChange={(e) => setDraft({ ...draft, can_repeat_next_month: e.target.checked })} />Можно повторять в следующем месяце</label>
          {draft.id && <p className="muted small">Изменения применятся к уже назначенным дням с этой темой.</p>}
          <Expandable open={Boolean(error)}>
            {error ? <p className="alert" role="alert">{error}</p> : null}
          </Expandable>
          <div className="btn-row">
            <button className="btn primary" disabled={busy || !draft.title.trim() || (!!draft.id && !dirty)}>{busy ? 'Сохраняем…' : draft.id ? 'Сохранить' : 'Добавить'}</button>
            {draft.id && !confirmDelete && <button type="button" className="btn danger" disabled={busy || isLastActive} title={isLastActive ? 'Нельзя удалить последнюю активную тему' : ''} onClick={() => setConfirmDelete(true)}>Удалить</button>}
          </div>
          <Expandable open={confirmDelete} className="dropdown-panel">
            {confirmDelete ? (
              <div className="confirm" role="alertdialog" aria-label="Подтверждение удаления">
                <p>Удалить тему «{current?.title}»?{usage[draft.id ?? ''] ? ` Она назначена на ${usage[draft.id ?? '']} дн.; их названия сохранятся.` : ''}</p>
                <div className="btn-row">
                  <button type="button" className="btn danger solid" onClick={remove} disabled={busy}>Да, удалить</button>
                  <button type="button" className="btn ghost" onClick={() => setConfirmDelete(false)}>Отмена</button>
                </div>
              </div>
            ) : null}
          </Expandable>
        </form>
      </div>
    </Modal>
  )
}

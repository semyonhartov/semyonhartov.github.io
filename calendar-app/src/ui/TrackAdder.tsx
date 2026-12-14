import { useState, type FormEvent } from 'react'
import { errorMessage, invokeFn, rpc } from '../lib/api'
import { checkYandexUrl } from '../lib/yandexUrl'
import type { AlbumMeta, Profile, ResolvedLink, TrackMeta } from '../lib/types'

interface Props {
  day: string
  signedIn: boolean
  profile: Profile | null
  onNeedAuth: () => void
  onProfile: (nickname: string) => void
  onPublished: () => void
  /** When set, the picked track replaces this existing track instead of creating a new one. */
  replaceId?: string
  onCancel?: () => void
}

function Cover({ url }: { url: string | null }) {
  return url ? <img className="cover" src={url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="cover cover-empty" aria-hidden="true">♫</span>
}

function TrackRow({ t, action, onClick }: { t: TrackMeta; action: string; onClick: () => void }) {
  return (
    <button type="button" className="pick-row" onClick={onClick}>
      <Cover url={t.cover_url} />
      <span className="pick-text"><strong>{t.title}</strong><small>{t.artist || 'Исполнитель не указан'}</small></span>
      <span className="pick-action">{action}</span>
    </button>
  )
}

export function TrackAdder({ day, signedIn, profile, onNeedAuth, onProfile, onPublished, replaceId, onCancel }: Props) {
  const [mode, setMode] = useState<'search' | 'link'>('link')
  const [query, setQuery] = useState('')
  const [url, setUrl] = useState('')
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState<TrackMeta[]>([])
  const [album, setAlbum] = useState<AlbumMeta | null>(null)
  const [selected, setSelected] = useState<TrackMeta | null>(null)

  const reset = () => { setResults([]); setAlbum(null); setSelected(null); setError('') }

  async function run<T>(job: () => Promise<T>): Promise<T | undefined> {
    setBusy(true); setError('')
    try { return await job() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  async function saveNick(e: FormEvent) {
    e.preventDefault()
    await run(async () => { await rpc('set_nickname', { p_nickname: nick }); onProfile(nick) })
  }
  async function search(e: FormEvent) {
    e.preventDefault(); reset()
    const data = await run(() => invokeFn<{ results: TrackMeta[] }>('yandex-search', { query }))
    if (data) { setResults(data.results); if (!data.results.length) setError('Ничего не найдено') }
  }
  async function resolve(e: FormEvent) {
    e.preventDefault(); reset()
    const bad = checkYandexUrl(url)
    if (bad) { setError(bad); return }
    const data = await run(() => invokeFn<ResolvedLink>('track-metadata', { url: url.trim() }))
    if (!data) return
    if (data.kind === 'album') setAlbum(data.album); else setSelected(data.track)
  }
  async function publish() {
    if (!selected) return
    const ok = await run(() => replaceId
      ? invokeFn('update-track', { track_id: replaceId, url: selected.external_url })
      : invokeFn('create-track', { day_date: day, url: selected.external_url }))
    if (ok) { reset(); setUrl(''); setQuery(''); onPublished() }
  }

  if (!signedIn) {
    return (
      <div className="card inset adder">
        <Heading />
        <button className="btn primary" onClick={onNeedAuth}>Войти, чтобы добавить трек</button>
      </div>
    )
  }
  if (!profile?.nickname) {
    return (
      <form className="card inset adder stack" onSubmit={saveNick}>
        <Heading />
        <label className="field"><span>Выберите никнейм (3–20 символов)</span>
          <input value={nick} onChange={(e) => setNick(e.target.value)} minLength={3} maxLength={20} required /></label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>Сохранить никнейм</button>
      </form>
    )
  }
  return (
    <div className="card inset adder stack">
      <Heading replacing={!!replaceId} />
      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? 'on' : ''} onClick={() => { setMode('link'); reset() }}>Ссылка</button>
        <button role="tab" aria-selected={mode === 'search'} className={mode === 'search' ? 'on' : ''} onClick={() => { setMode('search'); reset() }}>Поиск в Яндекс Музыке</button>
      </div>
      {mode === 'link' ? (
        <form className="inline-form" onSubmit={resolve}>
          <label className="field grow"><span>Ссылка на трек или альбом</span>
            <input type="url" placeholder="https://music.yandex.ru/album/…/track/…" value={url} onChange={(e) => setUrl(e.target.value)} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Проверяем…' : 'Найти'}</button>
        </form>
      ) : (
        <form className="inline-form" onSubmit={search}>
          <label className="field grow"><span>Название или исполнитель</span>
            <input placeholder="Например, Молчат Дома — Судно" value={query} onChange={(e) => setQuery(e.target.value)} minLength={2} maxLength={120} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Ищем…' : 'Найти'}</button>
        </form>
      )}
      {error && <p className="alert" role="alert">{error}</p>}
      {results.length > 0 && <div className="pick-list">{results.map((t) => <TrackRow key={t.external_url} t={t} action="Выбрать" onClick={() => { setSelected(t); setResults([]) }} />)}</div>}
      {album && (
        <div className="pick-list">
          <p className="muted small">Альбом «{album.title}»{album.artist ? ` — ${album.artist}` : ''}. Выберите трек:</p>
          {album.tracks.map((t) => <TrackRow key={t.external_url} t={t} action="Выбрать" onClick={() => { setSelected(t); setAlbum(null) }} />)}
        </div>
      )}
      {selected && (
        <article className="preview">
          <Cover url={selected.cover_url} />
          <span className="pick-text"><strong>{selected.title}</strong><small>{selected.artist || 'Исполнитель не указан'}</small></span>
          <div className="btn-row">
            <button className="btn ghost" onClick={reset} disabled={busy}>Отмена</button>
            <button className="btn primary" onClick={publish} disabled={busy}>{busy ? 'Публикуем…' : 'Опубликовать'}</button>
          </div>
        </article>
      )}
      <div className="btn-row">
        <p className="muted small grow">Вы вошли как <strong>{profile.nickname}</strong></p>
        {onCancel && <button className="btn ghost" onClick={onCancel}>Закрыть редактирование</button>}
      </div>
    </div>
  )
}

function Heading({ replacing = false }: { replacing?: boolean }) {
  return (
    <div className="section-heading">
      <span className="section-icon" aria-hidden="true">♫</span>
      <div><h3>{replacing ? 'Заменить трек' : 'Добавить трек'}</h3><p className="muted small">Вставьте ссылку или найдите композицию</p></div>
    </div>
  )
}

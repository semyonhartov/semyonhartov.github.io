import { useState, type FormEvent } from 'react'
import { errorMessage, invokeFn, rpc } from '../lib/api'
import { formatReleaseDate, formatTrackCount } from '../lib/tracks'
import { checkYandexUrl } from '../lib/yandexUrl'
import type { AlbumMeta, EntryKind, Profile, ResolvedLink, TrackMeta } from '../lib/types'
import { Expandable } from './Expandable'
import { IconChevronDown, IconClose, IconDisc, IconMusic } from './Icons'
import { ScrollArea } from './ScrollArea'

interface Props {
  day: string
  signedIn: boolean
  isAdmin?: boolean
  profile: Profile | null
  onNeedAuth: () => void
  onProfile: (nickname: string) => void
  onPublished: (info: { id?: string; kind: EntryKind }) => void
  /** When set, the picked track/album replaces this existing entry instead of creating a new one. */
  replaceId?: string
  onCancel?: () => void
  /** When embedded inside a Collapsible, omit the duplicate outer card frame and heading. */
  embedded?: boolean
}

function Cover({ url, album = false }: { url: string | null; album?: boolean }) {
  const dim = album ? 46 : 44
  return url
    ? (
        <img
          className={['cover', album && 'is-album'].filter(Boolean).join(' ')}
          src={url}
          alt=""
          width={dim}
          height={dim}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )
    : (
        <span className={['cover', 'cover-empty', album && 'is-album'].filter(Boolean).join(' ')} aria-hidden="true">
          {album ? <IconDisc size={18} /> : <IconMusic size={17} />}
        </span>
      )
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

export function TrackAdder({
  day,
  signedIn,
  isAdmin = false,
  profile,
  onNeedAuth,
  onProfile,
  onPublished,
  replaceId,
  onCancel,
  embedded = false,
}: Props) {
  const [mode, setMode] = useState<'search' | 'link'>('link')
  const [query, setQuery] = useState('')
  const [url, setUrl] = useState('')
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [results, setResults] = useState<TrackMeta[]>([])
  const [album, setAlbum] = useState<AlbumMeta | null>(null)
  const [showAlbumTracks, setShowAlbumTracks] = useState(false)
  const [selected, setSelected] = useState<TrackMeta | null>(null)

  // Administrator delegated publishing state
  const [onBehalf, setOnBehalf] = useState(false)
  const [requesterNick, setRequesterNick] = useState('')

  const wrapperClass = embedded
    ? 'adder compact-stack'
    : replaceId
      ? 'adder adder-inline compact-stack'
      : 'card inset adder compact-stack'

  const reset = () => {
    setResults([])
    setAlbum(null)
    setShowAlbumTracks(false)
    setSelected(null)
    setError('')
  }

  async function run<T>(job: () => Promise<T>): Promise<T | undefined> {
    setBusy(true); setError('')
    try { return await job() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  async function saveNick(e: FormEvent) {
    e.preventDefault()
    const trimmed = nick.trim()
    await run(async () => { await rpc('set_nickname', { p_nickname: trimmed }); onProfile(trimmed) })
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
    if (data.kind === 'album') {
      setAlbum(data.album)
      setShowAlbumTracks(false)
    } else {
      setSelected(data.track)
    }
  }

  async function publishUrl(targetUrl: string, kind: EntryKind) {
    const delegated = isAdmin && !replaceId && onBehalf
    if (delegated && !requesterNick.trim()) {
      setError('Укажите никнейм автора заявки')
      return
    }
    const res = await run(() => replaceId
      ? invokeFn<{ id: string }>('update-track', { track_id: replaceId, url: targetUrl })
      : invokeFn<{ id: string }>('create-track', {
          day_date: day,
          url: targetUrl,
          ...(delegated ? { on_behalf_of: requesterNick.trim() } : {}),
        }))
    if (res) {
      reset()
      setUrl('')
      setQuery('')
      if (delegated) setRequesterNick('')
      onPublished({ id: res.id, kind })
    }
  }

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
      <form className={wrapperClass} onSubmit={saveNick}>
        {!embedded && <Heading onCancel={onCancel} />}
        <label className="field"><span>Выберите никнейм (3–20 букв, цифр или _)</span>
          <input value={nick} onChange={(e) => setNick(e.target.value)} minLength={3} maxLength={20} required /></label>
        <Expandable open={Boolean(error)}>
          {error ? <p className="alert" role="alert">{error}</p> : null}
        </Expandable>
        <div className="btn-row">
          <button className="btn primary" disabled={busy}>Сохранить никнейм</button>
        </div>
      </form>
    )
  }

  const albumRelease = album ? formatReleaseDate(album.release_date) : null
  const albumCount = album ? formatTrackCount(album.track_count) : null

  return (
    <div className={wrapperClass}>
      {!embedded && <Heading replacing={!!replaceId} onCancel={onCancel} />}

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

      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? 'on' : ''} onClick={() => { setMode('link'); reset() }}>Ссылка</button>
        <button type="button" role="tab" aria-selected={mode === 'search'} className={mode === 'search' ? 'on' : ''} onClick={() => { setMode('search'); reset() }}>Поиск в Яндекс Музыке</button>
      </div>

      {mode === 'link' ? (
        <form className="inline-form" onSubmit={resolve}>
          <label className="field grow"><span>Ссылка на трек или альбом</span>
            <input type="url" placeholder="https://music.yandex.ru/album/… или …/track/…" value={url} onChange={(e) => setUrl(e.target.value)} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Проверяем…' : 'Найти'}</button>
        </form>
      ) : (
        <form className="inline-form" onSubmit={search}>
          <label className="field grow"><span>Название или исполнитель</span>
            <input placeholder="Например, Молчат Дома — Судно" value={query} onChange={(e) => setQuery(e.target.value)} minLength={2} maxLength={120} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Ищем…' : 'Найти'}</button>
        </form>
      )}

      <Expandable open={Boolean(error)}>
        {error ? <p className="alert" role="alert">{error}</p> : null}
      </Expandable>

      <Expandable open={busy && !results.length && !album && !selected}>
        {busy && !results.length && !album && !selected ? (
          <div className="adder-loading-row" aria-live="polite" aria-busy="true">
            <span className="skel skel-cover" />
            <div className="adder-loading-lines">
              <span className="skel skel-title" />
              <span className="skel skel-line" />
            </div>
          </div>
        ) : null}
      </Expandable>

      <Expandable open={results.length > 0} className="dropdown-panel">
        {results.length > 0 ? (
          <ScrollArea className="pick-scroll" viewportClassName="pick-list">
            {results.map((t) => (
              <TrackRow key={t.external_url} t={t} action="Выбрать" onClick={() => { setSelected(t); setResults([]) }} />
            ))}
          </ScrollArea>
        ) : null}
      </Expandable>

      <Expandable open={Boolean(album)} className="dropdown-panel">
        {album ? (
          <div className="album-preview-block">
            <article className="preview is-album-preview">
              <Cover url={album.cover_url} album />
              <div className="pick-text">
                <span className="preview-badges">
                  <span className="entry-kind-badge">Альбом</span>
                  {albumCount && <span className="chip">{albumCount}</span>}
                  {albumRelease && <span className="chip">{albumRelease}</span>}
                </span>
                <strong>{album.title}</strong>
                <small>{album.artist || 'Исполнитель не указан'}</small>
              </div>
              <div className="btn-row">
                <button type="button" className="btn ghost" onClick={reset} disabled={busy}>Отмена</button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => void publishUrl(album.external_url, 'album')}
                  disabled={busy}
                >
                  {busy ? 'Публикуем…' : replaceId ? 'Заменить на альбом' : 'Опубликовать альбом'}
                </button>
              </div>
            </article>

            {album.tracks.length > 0 && (
              <div className="album-track-picker">
                <button
                  type="button"
                  className={`album-tracks-toggle ${showAlbumTracks ? 'is-open' : ''}`}
                  aria-expanded={showAlbumTracks}
                  onClick={() => setShowAlbumTracks((v) => !v)}
                >
                  <span>{showAlbumTracks ? 'Скрыть список треков' : `Треки альбома (${album.tracks.length}) — или выбрать один трек`}</span>
                  <IconChevronDown size={15} className="toggle-chevron" />
                </button>
                <Expandable open={showAlbumTracks} className="dropdown-panel">
                  {showAlbumTracks ? (
                    <ScrollArea className="pick-scroll" viewportClassName="pick-list">
                      {album.tracks.map((t) => (
                        <TrackRow
                          key={t.external_url}
                          t={t}
                          action="Выбрать"
                          onClick={() => { setSelected(t); setAlbum(null); setShowAlbumTracks(false) }}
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

      <Expandable open={Boolean(selected)} className="dropdown-panel">
        {selected ? (
          <article className="preview">
            <Cover url={selected.cover_url} />
            <span className="pick-text"><strong>{selected.title}</strong><small>{selected.artist || 'Исполнитель не указан'}</small></span>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={reset} disabled={busy}>Отмена</button>
              <button type="button" className="btn primary" onClick={() => void publishUrl(selected.external_url, 'track')} disabled={busy}>
                {busy ? 'Публикуем…' : replaceId ? 'Сохранить замену' : 'Опубликовать'}
              </button>
            </div>
          </article>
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
        <h3>{replacing ? 'Заменить публикацию' : 'Добавить трек или альбом'}</h3>
        {!replacing && <p className="muted small">Вставьте ссылку или найдите композицию в Яндекс Музыке</p>}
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

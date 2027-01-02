import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { errorMessage, invokeFn, rpc } from '../lib/api'
import { formatAuthErrorRu, getAuthRedirectUrl, getEmailVerificationState } from '../lib/auth'
import { formatLongDate } from '../lib/date'
import { validateNicknameClient } from '../lib/nickname'
import {
  getProviderMeta,
  INTEGRATED_PREFERRED_PROVIDERS,
  resolveOutboundEntryLinks,
} from '../lib/providers'
import { supabase } from '../lib/supabase'
import { formatReleaseDate, formatShowAllPublications, formatTrackCount, isAlbumEntry, releaseBadgeLabel } from '../lib/tracks'
import type {
  MusicProviderId,
  Profile,
  ProfileTarget,
  PublicProfileData,
  PublicProfileEntry,
} from '../lib/types'
import { Collapsible } from './Collapsible'
import { CoverLightbox } from './CoverLightbox'
import { Expandable } from './Expandable'
import {
  IconChevronDown,
  IconDisc,
  IconExternal,
  IconHeart,
  IconListMusic,
  IconLogOut,
  IconMusic,
  IconPlay,
  IconSliders,
  IconSparkle,
  IconTrash,
  IconZoom,
} from './Icons'
import { Modal } from './Modal'
import { ScrollArea } from './ScrollArea'

interface Props {
  target: ProfileTarget
  viewerUserId: string | null
  viewerAuthUser: User | null
  viewerProfile: Profile | null
  stacked?: boolean
  /** Optional preloaded snapshot for deterministic SSR tests. */
  initialData?: PublicProfileData | null
  onClose: () => void
  onNeedAuth: () => void
  onOpenDay?: (dayDate: string) => void
  onProfileUpdated: (next: Profile) => void
  onAuthUserRefreshed: () => Promise<void>
  onSignedOut: () => void
  onAccountDeleted: () => void
  notify: (message: string) => void
}

interface ProfileDayGroup {
  dayDate: string
  themeTitle: string | null
  entries: PublicProfileEntry[]
}

export function groupProfileEntriesByDay(entries: readonly PublicProfileEntry[]): ProfileDayGroup[] {
  const map = new Map<string, ProfileDayGroup>()
  for (const entry of entries) {
    const existing = map.get(entry.day_date)
    if (existing) {
      existing.entries.push(entry)
    } else {
      map.set(entry.day_date, {
        dayDate: entry.day_date,
        themeTitle: entry.day_theme_title ?? null,
        entries: [entry],
      })
    }
  }
  return Array.from(map.values())
}

const PAGE_SIZE = 25

export function ProfileDialog({
  target,
  viewerUserId,
  viewerAuthUser,
  viewerProfile,
  stacked = false,
  initialData = null,
  onClose,
  onNeedAuth,
  onOpenDay,
  onProfileUpdated,
  onAuthUserRefreshed,
  onSignedOut,
  onAccountDeleted,
  notify,
}: Props) {
  const targetUserId = 'userId' in target ? target.userId : null
  const targetDelegated = 'delegatedNickname' in target ? target.delegatedNickname : null
  const isOwner = Boolean(viewerUserId && targetUserId && viewerUserId === targetUserId && !targetDelegated)
  const emailState = getEmailVerificationState(isOwner ? viewerAuthUser : null)

  const [data, setData] = useState<PublicProfileData | null>(initialData)
  const [loading, setLoading] = useState(!initialData)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({})
  const [expandedAlbums, setExpandedAlbums] = useState<Record<string, boolean>>({})
  const [lightbox, setLightbox] = useState<{ url: string; title: string; artist: string | null } | null>(null)

  const defaultSettingsOpen = Boolean(
    isOwner && (
      ('initialOpenSettings' in target && target.initialOpenSettings) ||
      !viewerProfile?.nickname ||
      (emailState.email && !emailState.verified) ||
      Boolean(emailState.pendingNewEmail)
    ),
  )
  const [settingsOpen, setSettingsOpen] = useState(defaultSettingsOpen)

  // Owner account-management form states
  const [nickInput, setNickInput] = useState(viewerProfile?.nickname ?? '')
  const [nickError, setNickError] = useState('')
  const [nickBusy, setNickBusy] = useState(false)

  const [prefBusy, setPrefBusy] = useState(false)
  const [prefError, setPrefError] = useState('')

  const [newEmail, setNewEmail] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [emailStatus, setEmailStatus] = useState('')

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    setNickInput(viewerProfile?.nickname ?? '')
  }, [viewerProfile?.nickname])

  const loadPage = useCallback(async (offset: number, append: boolean) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    try {
      const res = await rpc<PublicProfileData>('get_public_profile', {
        p_user_id: targetUserId,
        p_delegated_nickname: targetDelegated,
        p_limit: PAGE_SIZE,
        p_offset: offset,
      })
      setData((prev) => {
        if (!append || !prev) return res
        const seen = new Set(prev.entries.map((e) => e.id))
        const merged = [...prev.entries, ...res.entries.filter((e) => !seen.has(e.id))]
        return { ...res, entries: merged }
      })
      setLoadError('')
    } catch (e) {
      if (!append) setData(null)
      setLoadError(errorMessage(e))
    } finally {
      if (append) setLoadingMore(false)
      else setLoading(false)
    }
  }, [targetUserId, targetDelegated])

  useEffect(() => {
    setExpandedDays({})
    setExpandedAlbums({})
  }, [targetUserId, targetDelegated])

  useEffect(() => {
    if (initialData) return
    setData(null)
    setLoadError('')
    setActionError('')
    void loadPage(0, false)
  }, [initialData, loadPage])

  useEffect(() => {
    if (isOwner) void onAuthUserRefreshed()
  }, [isOwner, onAuthUserRefreshed])

  const dayGroups = useMemo(() => groupProfileEntriesByDay(data?.entries ?? []), [data?.entries])
  const viewerPreferred = viewerProfile?.preferred_provider ?? null

  const renderProfileEntryRow = (t: PublicProfileEntry) => {
    const isAlbum = isAlbumEntry(t)
    const kindBadge = releaseBadgeLabel(t.release_type, t.kind)
    const isVideo = !isAlbum && t.link_type === 'video'
    const albumCount = isAlbum ? formatTrackCount(t.track_count ?? t.album_tracks?.length) : null
    const releaseLabel = isAlbum ? formatReleaseDate(t.release_date) : null
    const metaParts = [t.artist || 'Исполнитель не указан', releaseLabel, albumCount].filter(Boolean)
    const entryLinks = resolveOutboundEntryLinks(t, viewerPreferred)
    const primaryProviderMeta = getProviderMeta(entryLinks.primary.provider)
    const hasAdditionalLinks = entryLinks.additional.length > 0
    const showEntryLinks = hasAdditionalLinks || entryLinks.primary.provider !== 'yandex_music'
    const hasTracklist = isAlbum && Array.isArray(t.album_tracks) && t.album_tracks.length > 0
    const tracklistOpen = Boolean(expandedAlbums[t.id])

    return (
      <li key={t.id} className={['track', isAlbum && 'is-album', showEntryLinks && 'has-links'].filter(Boolean).join(' ')}>
        {t.cover_url ? (
          <button
            type="button"
            className={['cover-btn', isAlbum && 'is-album'].filter(Boolean).join(' ')}
            onClick={() => setLightbox({ url: t.cover_url!, title: t.title, artist: t.artist })}
            title="Открыть обложку на весь экран"
            aria-label={`Показать обложку «${t.title}» на весь экран`}
          >
            <img
              className="cover"
              src={t.cover_url}
              alt=""
              width={isAlbum ? 46 : 44}
              height={isAlbum ? 46 : 44}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
            <span className="cover-zoom" aria-hidden="true">
              <IconZoom size={14} />
            </span>
          </button>
        ) : (
          <span className={['cover', 'cover-empty', isAlbum && 'is-album'].filter(Boolean).join(' ')} aria-hidden="true">
            {isAlbum ? <IconDisc size={18} /> : <IconMusic size={17} />}
          </span>
        )}

        <div className="pick-text">
          {(kindBadge || isVideo) && (
            <span className="entry-badges">
              {kindBadge && (
                <span className={`entry-kind-badge ${t.release_type === 'single' ? 'is-single' : ''}`.trim()}>
                  {kindBadge}
                </span>
              )}
              {isVideo && (
                <span className="entry-video-badge">
                  <IconPlay size={9} />
                  <span>Видео</span>
                </span>
              )}
            </span>
          )}
          <a
            className="entry-title-link"
            href={entryLinks.primary.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`Открыть в ${primaryProviderMeta.label}`}
          >
            <span className="entry-title-text">{t.title}</span>
            <span className="entry-ext-icon" aria-hidden="true">
              <IconExternal size={13} />
            </span>
          </a>
          <small className="entry-meta">{metaParts.join(' · ')}</small>
        </div>

        <span className="track-actions">
          <button
            type="button"
            className={`chip-btn like-btn ${t.liked ? 'on' : ''}`}
            onClick={() => void toggleLike(t.id)}
            aria-pressed={t.liked}
            title={t.liked ? 'Убрать лайк' : 'Поставить лайк'}
            aria-label={`Лайк (${t.like_count})`}
          >
            <span className="like-heart" aria-hidden="true">
              <IconHeart size={13} filled={t.liked} />
            </span>
            <span>{t.like_count}</span>
          </button>
          {hasTracklist && (
            <button
              type="button"
              className={`action-icon-btn ${tracklistOpen ? 'on' : ''}`}
              aria-expanded={tracklistOpen}
              title={tracklistOpen ? 'Скрыть треклист альбома' : 'Показать треклист альбома'}
              aria-label={tracklistOpen ? 'Скрыть треклист альбома' : 'Показать треклист альбома'}
              onClick={() => setExpandedAlbums((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
            >
              <IconListMusic size={15} />
            </button>
          )}
        </span>

        {showEntryLinks && (
          <div className="entry-links-row" aria-label="Ссылки на музыкальные платформы">
            <span className={`platform-origin-label ${primaryProviderMeta.badgeClass}`}>
              {primaryProviderMeta.shortLabel}
            </span>
            {entryLinks.additional.map((link) => {
              const pm = getProviderMeta(link.provider)
              return (
                <a
                  key={link.url}
                  className={`platform-link-pill ${pm.badgeClass}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Открыть в ${pm.label}`}
                >
                  <span>{pm.shortLabel}</span>
                  <IconExternal size={10} />
                </a>
              )
            })}
          </div>
        )}

        {hasTracklist && (
          <Expandable open={tracklistOpen} className="track-expand-row" innerClassName="track-expand-inner">
            {tracklistOpen ? (
              <ScrollArea className="subtracks-scroll">
                <ol className="album-subtracks">
                  {t.album_tracks!.map((st, idx) => (
                    <li key={`${st.external_url}-${idx}`}>
                      <span className="subtrack-num">{idx + 1}.</span>
                      <a href={st.external_url} target="_blank" rel="noopener noreferrer" className="subtrack-link">
                        <span className="subtrack-title">{st.title}</span>
                        {st.artist && st.artist !== t.artist && <small> — {st.artist}</small>}
                        <span className="entry-ext-icon" aria-hidden="true">
                          <IconExternal size={11} />
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </ScrollArea>
            ) : null}
          </Expandable>
        )}
      </li>
    )
  }

  async function toggleLike(entryId: string) {
    if (!viewerUserId) {
      onNeedAuth()
      return
    }
    setActionError('')
    try {
      const liked = await rpc<boolean>('toggle_track_like', { p_track_id: entryId })
      setData((prev) => {
        if (!prev) return prev
        let likesDelta = 0
        const nextEntries = prev.entries.map((e) => {
          if (e.id !== entryId) return e
          if (e.liked === liked) return e
          likesDelta = liked ? 1 : -1
          return { ...e, liked, like_count: Math.max(0, e.like_count + likesDelta) }
        })
        return {
          ...prev,
          stats: {
            ...prev.stats,
            likes_received: Math.max(0, prev.stats.likes_received + likesDelta),
          },
          entries: nextEntries,
        }
      })
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function saveNickname(e: FormEvent) {
    e.preventDefault()
    setNickError('')
    const check = validateNicknameClient(nickInput)
    if (!check.ok) {
      setNickError(check.error)
      return
    }
    setNickBusy(true)
    try {
      await rpc('set_nickname', { p_nickname: check.value })
      onProfileUpdated({
        nickname: check.value,
        preferred_provider: viewerProfile?.preferred_provider ?? null,
      })
      setData((prev) => (prev ? { ...prev, nickname: check.value } : prev))
      notify('Никнейм обновлён')
    } catch (err) {
      setNickError(errorMessage(err))
    } finally {
      setNickBusy(false)
    }
  }

  async function savePreferredProvider(next: MusicProviderId | null) {
    setPrefBusy(true)
    setPrefError('')
    try {
      await rpc('set_preferred_provider', { p_provider: next })
      onProfileUpdated({
        nickname: viewerProfile?.nickname ?? null,
        preferred_provider: next,
      })
      notify(next ? `Платформа по умолчанию: ${getProviderMeta(next).label}` : 'Выбор платформы сброшен на автоматический')
    } catch (err) {
      setPrefError(errorMessage(err))
    } finally {
      setPrefBusy(false)
    }
  }

  async function resendEmailVerification(type: 'signup' | 'email_change', targetEmail: string) {
    if (!supabase) return
    setEmailBusy(true)
    setEmailError('')
    setEmailStatus('')
    try {
      const { error } = await supabase.auth.resend({
        type,
        email: targetEmail,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      })
      if (error) {
        setEmailError(formatAuthErrorRu(error.message))
        return
      }
      setEmailStatus(`Письмо подтверждения отправлено на ${targetEmail}.`)
    } finally {
      setEmailBusy(false)
    }
  }

  async function submitEmailChange(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const trimmed = newEmail.trim()
    if (!trimmed) return
    setEmailError('')
    setEmailStatus('')
    if (emailState.email && trimmed.toLowerCase() === emailState.email.toLowerCase()) {
      setEmailError('Новый email совпадает с текущим')
      return
    }
    setEmailBusy(true)
    try {
      const { error } = await supabase.auth.updateUser(
        { email: trimmed },
        { emailRedirectTo: getAuthRedirectUrl() },
      )
      if (error) {
        setEmailError(formatAuthErrorRu(error.message))
        return
      }
      setNewEmail('')
      await onAuthUserRefreshed()
      setEmailStatus(`Ссылка подтверждения отправлена на ${trimmed}. Текущий адрес сохранится до подтверждения.`)
    } finally {
      setEmailBusy(false)
    }
  }

  async function handleLogout() {
    if (!supabase) return
    await supabase.auth.signOut()
    onSignedOut()
    onClose()
  }

  async function handleDeleteAccount(e: FormEvent) {
    e.preventDefault()
    setDeleteError('')
    if (deleteConfirm.trim() !== 'УДАЛИТЬ') {
      setDeleteError('Введите слово УДАЛИТЬ заглавными буквами для подтверждения')
      return
    }
    if (!deletePassword) {
      setDeleteError('Введите текущий пароль')
      return
    }
    setDeleteBusy(true)
    try {
      await invokeFn<{ deleted: boolean }>('delete-account', {
        password: deletePassword,
        confirmation: deleteConfirm.trim(),
      })
      await supabase?.auth.signOut({ scope: 'local' })
      onAccountDeleted()
      onClose()
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  const displayNickname = data?.nickname || (isOwner ? (viewerProfile?.nickname || 'Никнейм не выбран') : 'Участник')

  return (
    <>
      <Modal
        label={isOwner ? 'Ваш профиль' : 'Профиль участника'}
        onClose={onClose}
        className="profile-panel"
        size="wide"
        stacked={stacked}
      >
        <div className="day-content-stage">
          <article className="day-share-card profile-summary-card" aria-label="Сводка профиля">
            <div className="day-share-meta">
              <div className="profile-meta-badges">
                <span className="day-share-date">
                  {data?.is_delegated ? 'По заявке' : isOwner ? 'Ваш профиль' : 'Профиль участника'}
                </span>
                {data?.is_delegated && (
                  <span className="delegated-badge">
                    <IconSparkle size={11} />
                    <span>по заявке</span>
                  </span>
                )}
              </div>
              <span className="day-share-brand" aria-hidden="true">
                <span className="day-share-mark">t.</span>
                <span>trackadvent</span>
              </span>
            </div>

            {loading ? (
              <div className="day-share-skeleton" aria-live="polite" aria-busy="true">
                <span className="skel skel-title" />
                <span className="skel skel-line" />
              </div>
            ) : loadError ? (
              <div className="day-share-body">
                <h2 className="day-share-title">Профиль недоступен</h2>
                <p className="day-share-desc">{loadError}</p>
              </div>
            ) : (
              <div className="day-share-body">
                <h2 className="day-share-title profile-nickname-heading">{displayNickname}</h2>
                {data && (
                  <dl className="profile-stats-grid" aria-label="Статистика публикаций">
                    <div className="profile-stat">
                      <dt>Дней</dt>
                      <dd>{data.stats.days_count}</dd>
                    </div>
                    <div className="profile-stat">
                      <dt>Треков</dt>
                      <dd>{data.stats.tracks_count}</dd>
                    </div>
                    <div className="profile-stat">
                      <dt>Альбомов и EP</dt>
                      <dd>{data.stats.albums_count}</dd>
                    </div>
                    <div className="profile-stat">
                      <dt>Лайков</dt>
                      <dd>{data.stats.likes_received}</dd>
                    </div>
                  </dl>
                )}
              </div>
            )}
          </article>

          {isOwner && (
            <Collapsible
              title="Управление аккаунтом"
              subtitle="Никнейм, email, платформа по умолчанию и выход"
              icon={<IconSliders size={16} />}
              open={settingsOpen}
              onToggle={setSettingsOpen}
            >
              <div className="account-settings-stack">
                <form className="account-section" onSubmit={(e) => void saveNickname(e)} noValidate>
                  <div className="account-section-head">
                    <h4>Никнейм</h4>
                    <span className="muted small">3–24 символа: буквы, цифры, одиночные _</span>
                  </div>
                  <div className="inline-form">
                    <label className="field grow">
                      <span className="sr-only">Никнейм</span>
                      <input
                        id="profile-nickname-input"
                        value={nickInput}
                        onChange={(e) => { setNickInput(e.target.value); setNickError('') }}
                        placeholder="например, stepa_ch"
                        maxLength={24}
                        aria-invalid={Boolean(nickError) || undefined}
                        aria-describedby={nickError ? 'profile-nickname-error' : undefined}
                      />
                    </label>
                    <button type="submit" className="btn primary" disabled={nickBusy}>
                      {nickBusy ? 'Сохраняем…' : 'Сохранить'}
                    </button>
                  </div>
                  <Expandable open={Boolean(nickError)}>
                    {nickError ? <p id="profile-nickname-error" className="alert" role="alert">{nickError}</p> : null}
                  </Expandable>
                </form>

                <div className="account-section">
                  <div className="account-section-head">
                    <h4>Предпочитаемая платформа</h4>
                    <span className="muted small">Подставляется автоматически, если у релиза есть ссылка</span>
                  </div>
                  <div className="provider-pref-row" role="radiogroup" aria-label="Предпочитаемая музыкальная платформа">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!viewerPreferred}
                      className={`filter-chip ${!viewerPreferred ? 'on' : ''}`}
                      disabled={prefBusy}
                      onClick={() => void savePreferredProvider(null)}
                    >
                      Автоматически
                    </button>
                    {INTEGRATED_PREFERRED_PROVIDERS.map((pid) => (
                      <button
                        type="button"
                        key={pid}
                        role="radio"
                        aria-checked={viewerPreferred === pid}
                        className={`filter-chip ${viewerPreferred === pid ? 'on' : ''}`}
                        disabled={prefBusy}
                        onClick={() => void savePreferredProvider(pid)}
                      >
                        {getProviderMeta(pid).label}
                      </button>
                    ))}
                  </div>
                  <Expandable open={Boolean(prefError)}>
                    {prefError ? <p className="alert" role="alert">{prefError}</p> : null}
                  </Expandable>
                </div>

                <div className="account-section">
                  <div className="account-section-head">
                    <h4>Электронная почта</h4>
                    <span className={`chip ${emailState.verified ? 'ok' : 'warn'}`}>
                      {emailState.verified ? 'Подтверждён' : 'Ожидает подтверждения'}
                    </span>
                  </div>
                  <div className="account-email-row">
                    <span className="account-email-value">{emailState.email ?? 'Не указан'}</span>
                    {emailState.email && !emailState.verified && (
                      <button
                        type="button"
                        className="btn"
                        disabled={emailBusy}
                        onClick={() => void resendEmailVerification('signup', emailState.email!)}
                      >
                        Подтвердить email
                      </button>
                    )}
                  </div>

                  {emailState.pendingNewEmail && (
                    <div className="status-banner is-info" role="status">
                      <span>
                        Ожидается подтверждение нового адреса: <strong>{emailState.pendingNewEmail}</strong>.
                        Текущий адрес активен до перехода по ссылке.
                      </span>
                      <button
                        type="button"
                        className="link-add-toggle"
                        disabled={emailBusy}
                        onClick={() => void resendEmailVerification('email_change', emailState.pendingNewEmail!)}
                      >
                        Отправить повторно
                      </button>
                    </div>
                  )}

                  <form className="inline-form" onSubmit={(e) => void submitEmailChange(e)}>
                    <label className="field grow">
                      <span>Изменить email</span>
                      <input
                        type="email"
                        value={newEmail}
                        onChange={(e) => { setNewEmail(e.target.value); setEmailError(''); setEmailStatus('') }}
                        placeholder="new-email@example.com"
                        autoComplete="email"
                        required
                      />
                    </label>
                    <button type="submit" className="btn" disabled={emailBusy || !newEmail.trim()}>
                      {emailBusy ? 'Отправляем…' : 'Сменить'}
                    </button>
                  </form>

                  <Expandable open={Boolean(emailStatus)}>
                    {emailStatus ? <p className="status-banner is-info" role="status">{emailStatus}</p> : null}
                  </Expandable>
                  <Expandable open={Boolean(emailError)}>
                    {emailError ? <p className="alert" role="alert">{emailError}</p> : null}
                  </Expandable>
                </div>

                <div className="account-section account-danger-section">
                  <div className="btn-row account-session-actions">
                    <button type="button" className="btn" onClick={() => void handleLogout()}>
                      <IconLogOut size={15} />
                      <span>Выйти из аккаунта</span>
                    </button>
                    <button
                      type="button"
                      className="btn danger"
                      aria-expanded={deleteOpen}
                      onClick={() => { setDeleteOpen((v) => !v); setDeleteError('') }}
                    >
                      <IconTrash size={15} />
                      <span>Удалить аккаунт</span>
                    </button>
                  </div>

                  <Expandable open={deleteOpen} className="dropdown-panel">
                    {deleteOpen ? (
                      <form
                        className="confirm account-delete-box"
                        role="alertdialog"
                        aria-label="Подтверждение удаления аккаунта"
                        onSubmit={(e) => void handleDeleteAccount(e)}
                      >
                        <p>
                          <strong>Это действие необратимо.</strong> Ваш аккаунт, email, никнейм, настройки и
                          поставленные вами лайки будут удалены. Опубликованные треки и альбомы останутся
                          в открытых днях календаря как «Удалённый пользователь» без привязки к вам.
                        </p>
                        <label className="field">
                          <span>Текущий пароль</span>
                          <input
                            type="password"
                            value={deletePassword}
                            onChange={(e) => { setDeletePassword(e.target.value); setDeleteError('') }}
                            autoComplete="current-password"
                            required
                          />
                        </label>
                        <label className="field">
                          <span>Введите УДАЛИТЬ для подтверждения</span>
                          <input
                            value={deleteConfirm}
                            onChange={(e) => { setDeleteConfirm(e.target.value); setDeleteError('') }}
                            placeholder="УДАЛИТЬ"
                            required
                          />
                        </label>
                        {deleteError && <p className="alert" role="alert">{deleteError}</p>}
                        <div className="btn-row">
                          <button type="submit" className="btn danger solid" disabled={deleteBusy}>
                            {deleteBusy ? 'Удаляем…' : 'Удалить аккаунт навсегда'}
                          </button>
                          <button type="button" className="btn ghost" disabled={deleteBusy} onClick={() => setDeleteOpen(false)}>
                            Отмена
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </Expandable>
                </div>
              </div>
            </Collapsible>
          )}

          {!loading && !loadError && data && (
            <div className="feed-section">
              <h3 className="list-title">
                Публикации по дням <span className="count">{data.stats.total_publications}</span>
              </h3>
              <Expandable open={Boolean(actionError)}>
                {actionError ? <p className="alert" role="alert">{actionError}</p> : null}
              </Expandable>

              {dayGroups.length === 0 ? (
                <p className="muted empty-feed">
                  {isOwner
                    ? 'Вы ещё не добавили ни одной публикации. Откройте любой доступный день календаря, чтобы поделиться треком или альбомом.'
                    : 'У этого участника пока нет публикаций в открытых днях календаря.'}
                </p>
              ) : (
                <div className="author-groups">
                  {dayGroups.map((group) => {
                    const isCollapsibleDay = group.entries.length >= 2
                    const isDayOpen = !isCollapsibleDay || Boolean(expandedDays[group.dayDate])

                    return (
                      <section key={group.dayDate} className="author-group profile-day-group" data-day-date={group.dayDate} aria-label={formatLongDate(group.dayDate)}>
                        <header className="author-header profile-day-header">
                          {onOpenDay ? (
                            <button
                              type="button"
                              className="profile-day-link"
                              onClick={() => onOpenDay(group.dayDate)}
                            >
                              <time className="profile-day-date" dateTime={group.dayDate}>{formatLongDate(group.dayDate)}</time>
                              {group.themeTitle && <span className="profile-day-theme">{group.themeTitle}</span>}
                            </button>
                          ) : (
                            <div className="profile-day-link">
                              <time className="profile-day-date" dateTime={group.dayDate}>{formatLongDate(group.dayDate)}</time>
                              {group.themeTitle && <span className="profile-day-theme">{group.themeTitle}</span>}
                            </div>
                          )}
                        </header>

                        {isCollapsibleDay ? (
                          <div className="group-tracks-wrap" data-collapsed={isDayOpen ? 'false' : 'true'}>
                            <ul className="tracks group-tracks-head">
                              {renderProfileEntryRow(group.entries[0])}
                            </ul>

                            <Expandable
                              open={isDayOpen}
                              className="group-tracks-extra"
                              innerClassName="group-tracks-extra-inner"
                            >
                              {isDayOpen ? (
                                <ul className="tracks group-tracks-tail">
                                  {group.entries.slice(1).map((entry) => renderProfileEntryRow(entry))}
                                </ul>
                              ) : null}
                            </Expandable>

                            <button
                              type="button"
                              className={`group-toggle-btn ${isDayOpen ? 'is-expanded' : 'is-collapsed'}`}
                              onClick={() => setExpandedDays((prev) => ({ ...prev, [group.dayDate]: !prev[group.dayDate] }))}
                              aria-expanded={isDayOpen}
                            >
                              <span>{isDayOpen ? 'Свернуть' : formatShowAllPublications(group.entries.length)}</span>
                              <IconChevronDown size={14} className={`group-toggle-chevron ${isDayOpen ? 'is-up' : ''}`.trim()} />
                            </button>
                          </div>
                        ) : (
                          <ul className="tracks">
                            {group.entries.map((entry) => renderProfileEntryRow(entry))}
                          </ul>
                        )}
                      </section>
                    )
                  })}

                  {data.has_more && (
                    <button
                      type="button"
                      className="btn profile-load-more-btn"
                      disabled={loadingMore}
                      onClick={() => void loadPage(data.next_offset, true)}
                    >
                      {loadingMore ? 'Загружаем…' : 'Показать ещё публикации'}
                    </button>
                  )}
                </div>
              )}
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

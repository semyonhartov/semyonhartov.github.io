import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { errorMessage, rpc } from '../lib/api'
import { consumeAuthRedirectFeedback, getEmailVerificationState } from '../lib/auth'
import { globalAccentStyle, seasonAccent } from '../lib/color'
import { fromHash, moscowToday, monthEnd, monthStart } from '../lib/date'
import { FOOTER_SOCIAL_LINKS } from '../lib/siteLinks'
import { configured, supabase } from '../lib/supabase'
import { buildUserCoversByDay } from '../lib/tracks'
import type { CalendarCoverRow, CalendarDay, MusicProviderId, Profile, ProfileTarget, ThemeMode } from '../lib/types'
import { AdminThemes } from './AdminThemes'
import { AuthDialog } from './AuthDialog'
import { Calendar } from './Calendar'
import { DayDialog } from './DayDialog'
import { IconMail, IconMoon, IconSun, IconTelegram, IconTikTok, IconUser } from './Icons'
import { ProfileDialog } from './ProfileDialog'
import { ViewportScrollbar } from './ScrollArea'

function initialMode(): ThemeMode {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem('trackadvent-theme')
      if (saved === 'light' || saved === 'dark') return saved
    } catch { /* unavailable storage */ }
    try {
      const parent = window.parent.document.documentElement.dataset.theme
      if (parent === 'light' || parent === 'dark') return parent
    } catch { /* cross-origin parent */ }
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export interface TrackAdventAppProps {
  externalMode?: ThemeMode
  externalSession?: Session | null
  externalAuthLoading?: boolean
  externalIsAdmin?: boolean
  externalNickname?: string | null
  externalProfileKey?: string
  onExternalNeedAuth?: () => void
  onExternalProfileUpdated?: () => void
  renderShell?: (slot: { actions: ReactNode; children: ReactNode }) => ReactNode
}

export default function App({
  externalMode,
  externalSession,
  externalAuthLoading,
  externalIsAdmin,
  externalNickname,
  externalProfileKey,
  onExternalNeedAuth,
  onExternalProfileUpdated,
  renderShell,
}: TrackAdventAppProps = {}) {
  const shellIntegrated = Boolean(renderShell)
  const today = moscowToday()
  const [month, setMonth] = useState(() => { const [y, m] = today.split('-').map(Number); return new Date(y, m - 1, 1) })
  const [startDate, setStartDate] = useState('2026-12-01')
  const [days, setDays] = useState<Record<string, CalendarDay>>({})
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState<string | null>(() => fromHash())
  const [activeDate, setActiveDate] = useState<string | null>(() => fromHash())
  const [mode, setMode] = useState<ThemeMode>(initialMode)
  const [session, setSession] = useState<Session | null>(null)
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(() => Boolean(supabase))
  const [isAdmin, setIsAdmin] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileVersion, setProfileVersion] = useState(0)
  const [externalRefreshTick, setExternalRefreshTick] = useState(0)
  const prevExternalProfileKeyRef = useRef<string | undefined>(externalProfileKey)
  const [profileTarget, setProfileTarget] = useState<ProfileTarget | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [authAlert, setAuthAlert] = useState<{ kind: 'error' | 'info' | 'success'; message: string } | null>(null)
  const [notice, setNotice] = useState('')
  const [noticeClosing, setNoticeClosing] = useState(false)
  const noticeTimers = useRef<{ fade?: number; clear?: number }>({})
  const monthReqRef = useRef(0)
  const prevUserIdRef = useRef<string | null>(null)
  const userId = session?.user.id ?? null

  const notify = useCallback((m: string) => {
    if (noticeTimers.current.fade) window.clearTimeout(noticeTimers.current.fade)
    if (noticeTimers.current.clear) window.clearTimeout(noticeTimers.current.clear)
    setNoticeClosing(false)
    setNotice(m)
    noticeTimers.current.fade = window.setTimeout(() => setNoticeClosing(true), 2820)
    noticeTimers.current.clear = window.setTimeout(() => {
      setNotice((cur) => (cur === m ? '' : cur))
      setNoticeClosing(false)
    }, 3000)
  }, [])

  const refreshAuthUser = useCallback(async () => {
    if (!supabase) return
    try {
      const { data } = await supabase.auth.getUser()
      if (data.user) setAuthUser(data.user)
    } catch { /* keep session user fallback */ }
  }, [])

  const loadMonth = useCallback(async () => {
    if (!supabase) return
    const reqId = ++monthReqRef.current
    const firstDay = monthStart(month)
    const lastDay = monthEnd(month)
    try {
      const data = await rpc<CalendarDay[] | { days: CalendarDay[] }>('get_calendar_month_date', { p_month_date: firstDay })
      if (reqId !== monthReqRef.current) return
      const rows = Array.isArray(data) ? data : data?.days ?? []
      const hasServerUserCovers = rows.some((d) => Object.prototype.hasOwnProperty.call(d, 'user_cover_url'))

      let coversByDay: Record<string, string> | null = null
      if (!hasServerUserCovers && userId) {
        // Fallback when live SQL migration #6 is not yet applied: one single batched, RLS-respecting
        // projection of ONLY the minimal fields required for the currently authenticated user's covers.
        const { data: coverRows, error: coverErr } = await supabase
          .from('tracks')
          .select('id, day_date, user_id, kind, cover_url, sort_order, created_at, requested_by_nickname')
          .eq('user_id', userId)
          .is('requested_by_nickname', null)
          .gte('day_date', firstDay)
          .lte('day_date', lastDay)
          .order('day_date', { ascending: true })
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        if (reqId !== monthReqRef.current) return
        if (!coverErr && Array.isArray(coverRows)) {
          coversByDay = buildUserCoversByDay(coverRows as CalendarCoverRow[], userId)
        }
      }

      const normalized = rows.map((d): CalendarDay => ({
        day_date: d.day_date,
        is_open: typeof d.is_open === 'boolean' ? d.is_open : d.day_date <= today,
        theme_title: d.theme_title,
        theme_description: d.theme_description,
        special_icon: d.special_icon,
        accent_color: d.accent_color,
        user_cover_url: !userId
          ? null
          : hasServerUserCovers
            ? (d.user_cover_url ?? null)
            : (coversByDay?.[d.day_date] ?? null),
      }))
      setDays(Object.fromEntries(normalized.map((d) => [d.day_date, d])))
      setLoadError('')
    } catch (e) {
      if (reqId === monthReqRef.current) setLoadError(errorMessage(e))
    }
  }, [month, today, userId])

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return }
    let active = true
    supabase.from('app_settings').select('value').eq('key', 'calendar_start_date').maybeSingle().then(({ data }) => {
      if (active && data?.value) setStartDate(data.value)
    })

    void consumeAuthRedirectFeedback(supabase).then((fb) => {
      if (!active || !fb) return
      if (fb.kind === 'success') {
        notify(fb.message)
      } else {
        setAuthAlert({ kind: fb.kind, message: fb.message })
      }
      void refreshAuthUser()
    })

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setAuthUser(data.session?.user ?? null)
      setAuthLoading(false)
      if (data.session) void refreshAuthUser()
    }).catch(() => {
      if (active) setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      setAuthUser(next?.user ?? null)
      setAuthLoading(false)
      if (event === 'USER_UPDATED') {
        void refreshAuthUser()
      }
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [notify, refreshAuthUser])

  // Load calendar + authenticated user covers automatically as soon as auth state resolves,
  // and refresh automatically whenever the month or authenticated user ID changes.
  useEffect(() => {
    if (authLoading) return
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId
      setDays((prev) => {
        const entries = Object.entries(prev)
        if (!entries.length) return prev
        return Object.fromEntries(entries.map(([k, d]) => [k, { ...d, user_cover_url: null }]))
      })
    }
    void loadMonth()
  }, [authLoading, loadMonth, userId])

  useEffect(() => {
    if (externalProfileKey === undefined) return
    if (prevExternalProfileKeyRef.current !== externalProfileKey) {
      prevExternalProfileKeyRef.current = externalProfileKey
      setExternalRefreshTick((v) => v + 1)
      setProfileVersion((v) => v + 1)
    }
  }, [externalProfileKey])

  useEffect(() => {
    if (!supabase || !userId) {
      setIsAdmin(false)
      setProfile(null)
      setProfileLoading(false)
      return
    }
    let active = true
    setProfileLoading(true)
    rpc<boolean>('is_admin')
      .then((v) => { if (active) setIsAdmin(v === true) })
      .catch(() => { if (active) setIsAdmin(false) })

    const sb = supabase
    const loadOwnProfile = async () => {
      const full = await sb
        .from('profiles')
        .select('nickname, preferred_provider')
        .eq('id', userId)
        .maybeSingle()
      if (!active) return
      if (!full.error) {
        setProfile({
          nickname: full.data?.nickname ?? null,
          preferred_provider: (full.data?.preferred_provider as MusicProviderId | null) ?? null,
        })
        setProfileLoading(false)
        return
      }
      // Graceful fallback when migration #10 has not yet been applied remotely
      const legacy = await sb
        .from('profiles')
        .select('nickname')
        .eq('id', userId)
        .maybeSingle()
      if (!active) return
      setProfile({ nickname: legacy.data?.nickname ?? null, preferred_provider: null })
      setProfileLoading(false)
    }
    void loadOwnProfile().catch(() => {
      if (!active) return
      setProfile({ nickname: null, preferred_provider: null })
      setProfileLoading(false)
    })
    return () => { active = false }
  }, [userId, externalRefreshTick])

  useEffect(() => {
    const onHash = () => {
      const next = fromHash()
      setSelected(next)
      if (next) setActiveDate(next)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const toggleMode = () => {
    const next: ThemeMode = mode === 'dark' ? 'light' : 'dark'
    setMode(next)
    localStorage.setItem('trackadvent-theme', next)
    try {
      window.parent.document.documentElement.dataset.theme = next
      window.parent.document.documentElement.style.colorScheme = next
    } catch { /* ignore */ }
  }
  const effectiveMode: ThemeMode = externalMode ?? mode
  const effectiveSession = session ?? externalSession ?? null
  const effectiveAuthLoading = externalAuthLoading !== undefined ? (externalAuthLoading && authLoading) : authLoading
  const effectiveNickname = profile ? profile.nickname : (externalNickname !== undefined ? externalNickname : null)
  const effectiveIsAdmin = isAdmin || Boolean(externalIsAdmin)
  const handleNeedAuth = useCallback(() => {
    if (onExternalNeedAuth) {
      onExternalNeedAuth()
    } else {
      setAuthOpen(true)
    }
  }, [onExternalNeedAuth])

  const openDay = (date: string) => {
    if (date > today && !effectiveIsAdmin) { notify('Этот день ещё закрыт'); return }
    history.replaceState(null, '', `#/day/${date}`)
    setActiveDate(date)
    setSelected(date)
  }
  const closeDay = useCallback(() => {
    history.replaceState(null, '', '#/')
    setSelected(null)
  }, [])

  const handleDayChanged = useCallback((d: CalendarDay) => {
    setDays((prev) => ({
      ...prev,
      [d.day_date]: {
        day_date: d.day_date,
        is_open: typeof d.is_open === 'boolean' ? d.is_open : (prev[d.day_date]?.is_open ?? d.day_date <= today),
        theme_title: d.theme_title,
        theme_description: d.theme_description,
        special_icon: d.special_icon,
        accent_color: d.accent_color,
        user_cover_url: d.user_cover_url !== undefined ? d.user_cover_url : (prev[d.day_date]?.user_cover_url ?? null),
      },
    }))
  }, [today])

  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  const canPrev = key(month) > startDate.slice(0, 7)
  const canNext = effectiveIsAdmin || key(month) < today.slice(0, 7)
  // Global theme stays permanently bound to the global seasonal accent — never modified by selected day cards.
  const globalStyle = shellIntegrated ? undefined : (globalAccentStyle(seasonAccent(today), effectiveMode) as CSSProperties)
  const todayLabel = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long' }).format(new Date())
  const modalOpen = Boolean(selected || authOpen || adminOpen || profileTarget)
  const emailState = getEmailVerificationState(authUser ?? effectiveSession?.user ?? null)
  const profileReady = profile !== null || (!profileLoading && externalNickname !== undefined)
  const needsAccountAttention = Boolean(
    effectiveSession &&
    profileReady &&
    (!effectiveNickname || (emailState.email && !emailState.verified) || emailState.pendingNewEmail),
  )

  const mainContent = (
    <main
      className={shellIntegrated ? 'app is-shell-integrated' : 'app'}
      data-theme={effectiveMode}
      style={globalStyle}
    >
      <ViewportScrollbar suppressed={modalOpen} />

      {!shellIntegrated && (
        <header className="topbar">
          <a className="wordmark" href="/" aria-label="На главный сайт">
            <span className="mark">t.</span>
            <span className="wordmark-text">trackadvent</span>
          </a>
          <div className="top-actions">
            <a className="btn ghost hide-sm" href="/">На основной сайт</a>
            {effectiveIsAdmin && <button type="button" className="btn" onClick={() => setAdminOpen(true)}>Темы</button>}
            <button
              type="button"
              className="icon-btn"
              onClick={toggleMode}
              title={effectiveMode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
              aria-label={effectiveMode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            >
              {effectiveMode === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
            </button>

            {!authLoading && (
              session ? (
                <button
                  type="button"
                  className={`user-pill user-pill-btn ${profileLoading ? 'is-loading' : ''} ${!profile?.nickname && !profileLoading ? 'is-unset' : ''}`.trim()}
                  onClick={() => setProfileTarget({ userId: session.user.id })}
                  title={
                    profile?.nickname
                      ? `Открыть профиль ${profile.nickname}`
                      : 'Открыть профиль и настройки аккаунта'
                  }
                  aria-label={
                    profile?.nickname
                      ? `Профиль ${profile.nickname}`
                      : 'Открыть профиль и настройки аккаунта'
                  }
                >
                  <span className={`user-dot ${needsAccountAttention ? 'is-warn' : ''}`.trim()} aria-hidden="true" />
                  <IconUser size={14} className="user-pill-icon" />
                  <span className="user-nick">
                    {profileLoading ? '…' : (profile?.nickname || 'Профиль')}
                  </span>
                </button>
              ) : (
                <button type="button" className="btn" onClick={handleNeedAuth}>Войти</button>
              )
            )}
          </div>
        </header>
      )}

      <div className="app-content">
        <section className="intro">
          <div className="intro-copy">
            <p className="eyebrow">Одна тема. Один новый трек.</p>
            <h1>Музыка каждого<br /><em>декабрьского дня.</em></h1>
            <p className="lead">Случайная тема для вашего плейлиста каждый день</p>
          </div>
          <div className="intro-side"><span className="today-dot" />Сегодня · {todayLabel}</div>
        </section>

        {authAlert && (
          <div className={`notice-banner ${authAlert.kind === 'error' ? '' : 'is-info'}`.trim()} role={authAlert.kind === 'error' ? 'alert' : 'status'}>
            <div className="notice-banner-row">
              <strong>{authAlert.message}</strong>
              <button type="button" className="btn ghost" onClick={() => setAuthAlert(null)}>Скрыть</button>
            </div>
          </div>
        )}

        {(!configured || loadError) && (
          <div className="notice-banner" role="alert">
            <strong>{configured ? 'Не удалось загрузить календарь' : 'Подключите Supabase, чтобы открыть календарь'}</strong>
            <small>{configured ? loadError : 'Задайте переменные VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY и пересоберите сайт.'}</small>
          </div>
        )}

        <Calendar
          month={month}
          days={days}
          today={today}
          selectedDate={selected ?? activeDate}
          mode={effectiveMode}
          isAdmin={effectiveIsAdmin}
          canPrev={canPrev}
          canNext={canNext}
          onMonth={(delta) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))}
          onOpen={openDay}
        />
      </div>

      <footer className="app-footer">
        <nav className="footer-social" aria-label="Контакты и социальные сети">
          {FOOTER_SOCIAL_LINKS.map((item) => (
            <a
              key={item.id}
              className="footer-social-link"
              href={item.href}
              aria-label={item.ariaLabel}
              title={item.label}
              {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {item.id === 'tiktok' ? (
                <IconTikTok size={16} />
              ) : item.id === 'telegram' ? (
                <IconTelegram size={16} />
              ) : (
                <IconMail size={16} />
              )}
            </a>
          ))}
        </nav>
      </footer>

      {selected && (
        <DayDialog
          date={selected}
          today={today}
          mode={effectiveMode}
          isAdmin={effectiveIsAdmin}
          userId={userId}
          profile={profile}
          profileVersion={profileVersion}
          onClose={closeDay}
          onNeedAuth={handleNeedAuth}
          onProfile={(nickname) => {
            setProfile((prev) => ({ nickname, preferred_provider: prev?.preferred_provider ?? null }))
            setProfileVersion((v) => v + 1)
            onExternalProfileUpdated?.()
          }}
          onOpenProfile={(target) => setProfileTarget(target)}
          onDayChanged={handleDayChanged}
          notify={notify}
        />
      )}
      {profileTarget && (
        <ProfileDialog
          key={'userId' in profileTarget ? `user:${profileTarget.userId}` : `delegated:${profileTarget.delegatedNickname.toLowerCase()}`}
          target={profileTarget}
          viewerUserId={userId}
          viewerAuthUser={authUser ?? session?.user ?? null}
          viewerProfile={profile}
          stacked={Boolean(selected)}
          onClose={() => setProfileTarget(null)}
          onNeedAuth={handleNeedAuth}
          onOpenDay={(dayDate) => {
            setProfileTarget(null)
            openDay(dayDate)
          }}
          onProfileUpdated={(next) => {
            setProfile(next)
            setProfileVersion((v) => v + 1)
            onExternalProfileUpdated?.()
          }}
          onAuthUserRefreshed={refreshAuthUser}
          onSignedOut={() => {
            setSession(null)
            setAuthUser(null)
            setProfile(null)
            setIsAdmin(false)
            notify('Вы вышли из аккаунта')
          }}
          onAccountDeleted={() => {
            setSession(null)
            setAuthUser(null)
            setProfile(null)
            setIsAdmin(false)
            setProfileVersion((v) => v + 1)
            void loadMonth()
            notify('Аккаунт удалён')
          }}
          notify={notify}
        />
      )}
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onDone={(m) => { setAuthOpen(false); if (m) notify(m) }} />}
      {adminOpen && <AdminThemes onClose={() => setAdminOpen(false)} onChanged={() => void loadMonth()} notify={notify} />}
      {notice && <div className={`toast ${noticeClosing ? 'is-closing' : ''}`} role="status">{notice}</div>}
    </main>
  )

  if (!renderShell) {
    return mainContent
  }

  const shellActions = (
    <>
      {effectiveIsAdmin && (
        <button
          type="button"
          onClick={() => setAdminOpen(true)}
          aria-label="Управление темами календаря"
          title="Управление темами календаря"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-m3-full border border-outline-variant bg-surface-container-high px-3 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-md sm:min-h-[40px] sm:px-3.5"
        >
          <span aria-hidden="true" className="material-symbols-rounded" style={{ fontSize: '18px' }}>
            palette
          </span>
          <span className="hidden sm:inline">Темы</span>
        </button>
      )}
      {!effectiveAuthLoading && effectiveSession && (
        <button
          type="button"
          onClick={() => setProfileTarget({ userId: effectiveSession.user.id })}
          aria-label="Музыкальный профиль TrackAdvent"
          title={
            effectiveNickname
              ? `Музыкальный профиль ${effectiveNickname}`
              : 'Открыть музыкальный профиль TrackAdvent'
          }
          className="relative inline-flex min-h-[44px] items-center gap-1.5 rounded-m3-full border border-outline-subtle bg-secondary-container px-3 text-sm font-medium text-on-secondary-container transition-[background-color,color,border-radius] duration-150 hover:bg-primary-container hover:text-on-primary-container active:rounded-m3-md sm:min-h-[40px] sm:px-3.5"
        >
          <span aria-hidden="true" className="material-symbols-rounded" style={{ fontSize: '18px' }}>
            queue_music
          </span>
          <span className="hidden sm:inline">Мой вклад</span>
          {needsAccountAttention && (
            <span aria-hidden="true" className="h-2 w-2 rounded-m3-full bg-tertiary" />
          )}
        </button>
      )}
    </>
  )

  return renderShell({ actions: shellActions, children: mainContent })
}

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Session } from '@supabase/supabase-js'
import { globalAccentStyle, seasonAccent } from '../lib/color'
import { errorMessage, rpc } from '../lib/api'
import { fromHash, moscowToday, monthEnd, monthStart } from '../lib/date'
import { configured, supabase } from '../lib/supabase'
import { FOOTER_SOCIAL_LINKS } from '../lib/siteLinks'
import { buildUserCoversByDay } from '../lib/tracks'
import type { CalendarCoverRow, CalendarDay, Profile, ThemeMode } from '../lib/types'
import { AdminThemes } from './AdminThemes'
import { AuthDialog } from './AuthDialog'
import { Calendar } from './Calendar'
import { DayDialog } from './DayDialog'
import { IconMail, IconMoon, IconSun, IconTelegram, IconTikTok } from './Icons'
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

export default function App() {
  const today = moscowToday()
  const [month, setMonth] = useState(() => { const [y, m] = today.split('-').map(Number); return new Date(y, m - 1, 1) })
  const [startDate, setStartDate] = useState('2026-12-01')
  const [days, setDays] = useState<Record<string, CalendarDay>>({})
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState<string | null>(() => fromHash())
  const [activeDate, setActiveDate] = useState<string | null>(() => fromHash())
  const [mode, setMode] = useState<ThemeMode>(initialMode)
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(() => Boolean(supabase))
  const [isAdmin, setIsAdmin] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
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
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setAuthLoading(false)
    }).catch(() => {
      if (active) setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, next) => {
      setSession(next)
      setAuthLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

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
    supabase.from('profiles').select('nickname').eq('id', userId).maybeSingle()
      .then(
        ({ data }) => {
          if (!active) return
          setProfile(data ?? { nickname: null })
          setProfileLoading(false)
        },
        () => {
          if (!active) return
          setProfile({ nickname: null })
          setProfileLoading(false)
        },
      )
    return () => { active = false }
  }, [userId])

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
  const openDay = (date: string) => {
    if (date > today && !isAdmin) { notify('Этот день ещё закрыт'); return }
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
  const canNext = isAdmin || key(month) < today.slice(0, 7)
  // Global theme stays permanently bound to the global seasonal accent — never modified by selected day cards.
  const globalStyle = globalAccentStyle(seasonAccent(today), mode) as CSSProperties
  const todayLabel = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long' }).format(new Date())
  const modalOpen = Boolean(selected || authOpen || adminOpen)

  return (
    <main className="app" data-theme={mode} style={globalStyle}>
      <ViewportScrollbar suppressed={modalOpen} />

      <header className="topbar">
        <a className="wordmark" href="/" aria-label="На главный сайт">
          <span className="mark">t.</span>
          <span className="wordmark-text">trackadvent</span>
        </a>
        <div className="top-actions">
          <a className="btn ghost hide-sm" href="/">На основной сайт</a>
          {isAdmin && <button type="button" className="btn" onClick={() => setAdminOpen(true)}>Темы</button>}
          <button
            type="button"
            className="icon-btn"
            onClick={toggleMode}
            title={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            aria-label={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          >
            {mode === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
          </button>

          {session && (
            profileLoading ? (
              <span className="user-pill is-loading" aria-live="polite" aria-label="Загрузка профиля">
                <span className="user-dot" aria-hidden="true" />
                <span className="user-nick">…</span>
              </span>
            ) : profile?.nickname ? (
              <span className="user-pill" aria-live="polite" title={`Никнейм: ${profile.nickname}`}>
                <span className="user-dot" aria-hidden="true" />
                <span className="user-nick">{profile.nickname}</span>
              </span>
            ) : (
              <span className="user-pill is-unset" aria-live="polite" title="Выберите никнейм при добавлении трека">
                <span className="user-nick">Без ника</span>
              </span>
            )
          )}

          {!authLoading && (
            session
              ? <button type="button" className="btn" onClick={() => supabase?.auth.signOut()}>Выйти</button>
              : <button type="button" className="btn" onClick={() => setAuthOpen(true)}>Войти</button>
          )}
        </div>
      </header>

      <section className="intro">
        <div className="intro-copy">
          <p className="eyebrow">Одна тема. Один новый трек.</p>
          <h1>Музыка каждого<br /><em>декабрьского дня.</em></h1>
          <p className="lead">Случайная тема для вашего плейлиста каждый день</p>
        </div>
        <div className="intro-side"><span className="today-dot" />Сегодня · {todayLabel}</div>
      </section>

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
        mode={mode}
        isAdmin={isAdmin}
        canPrev={canPrev}
        canNext={canNext}
        onMonth={(delta) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))}
        onOpen={openDay}
      />

      <footer className="app-footer">
        <div className="footer-copy">
          <span className="footer-brand">TrackAdvent © 2026</span>
          <span className="footer-sep" aria-hidden="true">·</span>
          <span className="footer-tagline">Собери свой декабрь по одному треку за раз.</span>
        </div>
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
          mode={mode}
          isAdmin={isAdmin}
          userId={userId}
          profile={profile}
          onClose={closeDay}
          onNeedAuth={() => setAuthOpen(true)}
          onProfile={(nickname) => setProfile({ nickname })}
          onDayChanged={handleDayChanged}
          notify={notify}
        />
      )}
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onDone={(m) => { setAuthOpen(false); if (m) notify(m) }} />}
      {adminOpen && <AdminThemes onClose={() => setAdminOpen(false)} onChanged={() => void loadMonth()} notify={notify} />}
      {notice && <div className={`toast ${noticeClosing ? 'is-closing' : ''}`} role="status">{notice}</div>}
    </main>
  )
}

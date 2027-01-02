import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { errorMessage } from '../lib/api'
import { cellAccentStyle, seasonAccent } from '../lib/color'
import { isCompletedMonth, ymd } from '../lib/date'
import { downloadMonthCalendarPng } from '../lib/sharePng'
import type { CalendarDay, ThemeMode } from '../lib/types'
import { IconArrowLeft, IconArrowRight, IconDownload, IconLock } from './Icons'

const WEEKDAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']

interface Props {
  month: Date
  days: Record<string, CalendarDay>
  today: string
  selectedDate?: string | null
  mode: ThemeMode
  isAdmin: boolean
  nickname?: string | null
  canPrev: boolean
  canNext: boolean
  onMonth: (delta: number) => void
  onOpen: (date: string) => void
  onNotify?: (message: string) => void
}

/** Returns 0..6 (Mon..Sun) weekday column index for a YYYY-MM-DD date string. */
function weekdayColumnOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

export function Calendar({
  month,
  days,
  today,
  selectedDate = null,
  mode,
  isAdmin,
  nickname = null,
  canPrev,
  canNext,
  onMonth,
  onOpen,
  onNotify,
}: Props) {
  const y = month.getFullYear(), m = month.getMonth()
  const monthPrefix = `${y}-${String(m + 1).padStart(2, '0')}-`
  const offset = (new Date(y, m, 1).getDay() + 6) % 7
  const length = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length }, (_, i) => i + 1)]
  const completedMonth = isCompletedMonth(month, today)
  const [exportingMonth, setExportingMonth] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const panGuardRef = useRef<{ active: boolean; startLeft: number; moved: boolean }>({
    active: false,
    startLeft: 0,
    moved: false,
  })
  const [scrollHint, setScrollHint] = useState({ canLeft: false, canRight: false, ratio: 0, thumbRatio: 1 })
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({})

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    if (max <= 4) {
      setScrollHint({ canLeft: false, canRight: false, ratio: 0, thumbRatio: 1 })
      return
    }
    const left = el.scrollLeft
    setScrollHint({
      canLeft: left > 4,
      canRight: left < max - 4,
      ratio: Math.min(1, Math.max(0, left / max)),
      thumbRatio: Math.min(1, Math.max(0.25, el.clientWidth / el.scrollWidth)),
    })
  }, [])

  // Keep horizontal scroll indicator in sync on mobile resize and touch scrolling
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateScrollState()
    const onScroll = () => {
      if (panGuardRef.current.active && Math.abs(el.scrollLeft - panGuardRef.current.startLeft) > 6) {
        panGuardRef.current.moved = true
      }
      updateScrollState()
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      ro?.disconnect()
    }
  }, [updateScrollState, y, m])

  // On mobile (4-column horizontal viewport), center the selected day (or today) column when month/selection changes
  const focusDate = selectedDate?.startsWith(monthPrefix)
    ? selectedDate
    : today.startsWith(monthPrefix)
      ? today
      : null

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !focusDate) return
    const max = el.scrollWidth - el.clientWidth
    if (max <= 4) return
    const col = weekdayColumnOf(focusDate)
    const headerCells = el.querySelectorAll<HTMLElement>('.weekday')
    const targetHeader = headerCells[col]
    if (!targetHeader) return
    const colLeft = targetHeader.offsetLeft
    const colRight = colLeft + targetHeader.offsetWidth
    if (colLeft < el.scrollLeft - 1 || colRight > el.scrollLeft + el.clientWidth + 1) {
      const startCol = Math.min(3, Math.max(0, col - 2))
      const desired = Math.min(max, Math.max(0, headerCells[startCol]?.offsetLeft ?? 0))
      panGuardRef.current = { active: false, startLeft: desired, moved: false }
      el.scrollTo({ left: desired, behavior: 'smooth' })
    }
  }, [focusDate, y, m])

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    const el = scrollRef.current
    if (!el) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    panGuardRef.current = { active: true, startLeft: el.scrollLeft, moved: false }
  }

  function handleDayClick(date: string) {
    if (panGuardRef.current.moved) {
      panGuardRef.current = { active: false, startLeft: scrollRef.current?.scrollLeft ?? 0, moved: false }
      return
    }
    panGuardRef.current.active = false
    onOpen(date)
  }

  function scrollColumns(direction: -1 | 1) {
    const el = scrollRef.current
    if (!el) return
    const max = Math.max(0, el.scrollWidth - el.clientWidth)
    const headerCells = el.querySelectorAll<HTMLElement>('.weekday')
    const colStep = headerCells.length >= 2
      ? headerCells[1].offsetLeft - headerCells[0].offsetLeft
      : el.clientWidth / 4
    const target = Math.min(
      max,
      Math.max(0, Math.round((el.scrollLeft + colStep * 3 * direction) / colStep) * colStep),
    )
    panGuardRef.current = { active: false, startLeft: target, moved: false }
    el.scrollTo({ left: target, behavior: 'smooth' })
  }

  async function handleExportMonth() {
    if (!completedMonth || exportingMonth) return
    setExportingMonth(true)
    try {
      await downloadMonthCalendarPng({ month, days, mode, nickname })
      onNotify?.(`Календарь за ${MONTHS[m]} ${y} сохранён в PNG`)
    } catch (e) {
      onNotify?.(errorMessage(e, 'Не удалось сохранить календарь в PNG'))
    } finally {
      setExportingMonth(false)
    }
  }

  const isScrollableMobile = scrollHint.thumbRatio < 0.98
  const thumbWidthPct = Math.round(scrollHint.thumbRatio * 100)
  const thumbLeftPct = Math.round(scrollHint.ratio * (100 - thumbWidthPct))

  return (
    <section className="calendar card" aria-label="Календарь месяца">
      <div className="calendar-head">
        <div className="calendar-title-wrap">
          <h2>{MONTHS[m]} <span>{y}</span></h2>
        </div>
        <div className="month-nav">
          {completedMonth && (
            <button
              type="button"
              className="btn calendar-download-btn"
              disabled={exportingMonth}
              onClick={() => void handleExportMonth()}
              title={`Скачать календарь за ${MONTHS[m]} ${y} в PNG`}
              aria-label={`Скачать календарь за ${MONTHS[m]} ${y}`}
            >
              <IconDownload size={16} />
              <span>{exportingMonth ? 'Готовим…' : 'Скачать'}</span>
            </button>
          )}
          <button type="button" className="icon-btn" title="Предыдущий месяц" aria-label="Предыдущий месяц" disabled={!canPrev} onClick={() => onMonth(-1)}>
            <IconArrowLeft size={17} />
          </button>
          <button type="button" className="icon-btn" title="Следующий месяц" aria-label="Следующий месяц" disabled={!canNext} onClick={() => onMonth(1)}>
            <IconArrowRight size={17} />
          </button>
        </div>
      </div>

      <div
        className={[
          'calendar-viewport',
          scrollHint.canLeft && 'can-scroll-left',
          scrollHint.canRight && 'can-scroll-right',
        ].filter(Boolean).join(' ')}
      >
        <div
          ref={scrollRef}
          className="calendar-scroll"
          onPointerDown={onPointerDown}
        >
          <div className="calendar-grid" role="grid">
            {WEEKDAYS.map((d, idx) => (
              <div className="weekday" key={d} role="columnheader" data-col={idx}>
                {d}
              </div>
            ))}
            {cells.map((day, i) => {
              const colIdx = i % 7
              if (!day) return <div key={i} className="day empty" data-col={colIdx} aria-hidden="true" />
              const date = ymd(y, m, day)
              const info = days[date]
              const isOpen = typeof info?.is_open === 'boolean' ? info.is_open : date <= today
              const locked = !isOpen && !isAdmin
              const future = !isOpen
              const isSelected = selectedDate === date
              const custom = !!info?.accent_color
              const icon = info?.special_icon?.trim() || null
              // Custom day icons appear strictly on OPEN calendar days (independent of whether the day modal is open),
              // and are hidden on CLOSED days so numerical dates remain visible until the day opens.
              const showIcon = Boolean(isOpen && icon)
              const coverUrl = !locked && info?.user_cover_url?.trim() ? info.user_cover_url.trim() : null
              const showCover = Boolean(coverUrl && !failedCovers[coverUrl])
              const style = custom ? (cellAccentStyle(info.accent_color, mode, seasonAccent(date)) as CSSProperties) : undefined
              const cls = [
                'day',
                date === today && 'is-today',
                isSelected && 'is-selected',
                future && 'is-future',
                custom && 'has-accent',
                showIcon && 'has-icon',
                showCover && 'has-cover',
              ].filter(Boolean).join(' ')
              return (
                <button
                  type="button"
                  key={i}
                  data-col={colIdx}
                  data-date={date}
                  style={style}
                  className={cls}
                  aria-current={date === today ? 'date' : undefined}
                  aria-pressed={isSelected || undefined}
                  onClick={() => handleDayClick(date)}
                  aria-label={`${day} ${MONTHS[m]}${info?.theme_title && !locked ? ': ' + info.theme_title : ''}${locked ? ', закрыто' : ''}`}
                >
                  {showCover && coverUrl && (
                    <span className="day-bg" aria-hidden="true">
                      <img
                        className="day-bg-img"
                        src={coverUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedCovers((prev) => (prev[coverUrl] ? prev : { ...prev, [coverUrl]: true }))}
                      />
                    </span>
                  )}
                  <span className="day-mark">{showIcon ? icon : day}</span>
                  {locked && (
                    <span className="lock" aria-hidden="true">
                      <IconLock size={12} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="calendar-mobile-bar" aria-hidden={!isScrollableMobile}>
        <button
          type="button"
          className="cal-pan-chip"
          disabled={!scrollHint.canLeft}
          onClick={() => scrollColumns(-1)}
          aria-label="Прокрутить дни недели влево"
        >
          ← ПН–СР
        </button>
        <div className="cal-scroll-pill" aria-hidden="true">
          <span
            className="cal-scroll-thumb"
            style={{ width: `${thumbWidthPct}%`, left: `${thumbLeftPct}%` }}
          />
        </div>
        <button
          type="button"
          className="cal-pan-chip"
          disabled={!scrollHint.canRight}
          onClick={() => scrollColumns(1)}
          aria-label="Прокрутить дни недели вправо"
        >
          ЧТ–ВС →
        </button>
      </div>

      <div className="calendar-foot">
        <span><i className="legend-today" />Сегодня</span>
        <span><IconLock size={12} />Скоро</span>
        <span className="timezone">Все даты по Москве (UTC+3)</span>
      </div>
    </section>
  )
}

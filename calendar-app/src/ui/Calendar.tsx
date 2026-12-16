import type { CSSProperties } from 'react'
import { accentStyle, seasonAccent } from '../lib/color'
import { ymd } from '../lib/date'
import type { CalendarDay, ThemeMode } from '../lib/types'
import { IconArrowLeft, IconArrowRight, IconLock } from './Icons'

const WEEKDAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']

interface Props {
  month: Date
  days: Record<string, CalendarDay>
  today: string
  mode: ThemeMode
  isAdmin: boolean
  canPrev: boolean
  canNext: boolean
  onMonth: (delta: number) => void
  onOpen: (date: string) => void
}

export function Calendar({ month, days, today, mode, isAdmin, canPrev, canNext, onMonth, onOpen }: Props) {
  const y = month.getFullYear(), m = month.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7
  const length = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length }, (_, i) => i + 1)]

  return (
    <section className="calendar card" aria-label="Календарь месяца">
      <div className="calendar-head">
        <div className="calendar-title-wrap">
          <p className="eyebrow">Календарь тем</p>
          <h2>{MONTHS[m]} <span>{y}</span></h2>
        </div>
        <div className="month-nav">
          <button type="button" className="icon-btn" title="Предыдущий месяц" aria-label="Предыдущий месяц" disabled={!canPrev} onClick={() => onMonth(-1)}>
            <IconArrowLeft size={17} />
          </button>
          <button type="button" className="icon-btn" title="Следующий месяц" aria-label="Следующий месяц" disabled={!canNext} onClick={() => onMonth(1)}>
            <IconArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="calendar-grid" role="grid">
        {WEEKDAYS.map((d) => <div className="weekday" key={d} role="columnheader">{d}</div>)}
        {cells.map((day, i) => {
          if (!day) return <div key={i} className="day empty" aria-hidden="true" />
          const date = ymd(y, m, day)
          const info = days[date]
          const locked = date > today && !isAdmin
          const future = date > today
          const custom = !!info?.accent_color
          const icon = info?.special_icon
          const style = custom ? (accentStyle(info.accent_color, mode, seasonAccent(date)) as CSSProperties) : undefined
          const cls = ['day', 'themed', date === today && 'is-today', future && 'is-future', custom && 'has-accent', icon && 'has-icon'].filter(Boolean).join(' ')
          return (
            <button
              type="button"
              key={i}
              style={style}
              className={cls}
              onClick={() => onOpen(date)}
              aria-label={`${day} ${MONTHS[m]}${info?.theme_title && !locked ? ': ' + info.theme_title : ''}${locked ? ', закрыто' : ''}`}
            >
              <span className="day-mark">{icon || day}</span>
              {locked && (
                <span className="lock" aria-hidden="true">
                  <IconLock size={12} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="calendar-foot">
        <span><i className="legend-today" />Сегодня</span>
        <span><IconLock size={12} />Скоро</span>
        <span className="timezone">Все даты по Москве (UTC+3)</span>
      </div>
    </section>
  )
}

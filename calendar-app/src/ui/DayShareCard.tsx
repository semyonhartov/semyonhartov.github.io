import { useRef, useState } from 'react'
import { errorMessage } from '../lib/api'
import { isHex, seasonAccent } from '../lib/color'
import { formatLongDate } from '../lib/date'
import { downloadShareElementPng } from '../lib/sharePng'
import type { ThemeMode } from '../lib/types'

interface Props {
  date: string
  title: string | null
  description: string | null
  icon: string | null
  accentColor: string | null | undefined
  mode: ThemeMode
  loading?: boolean
  error?: string
  closedFuture?: boolean
  onNotify: (message: string) => void
}

/**
 * Independent shareable day header positioned above the track feed.
 * Contains ONLY calendar date, day title, day description (and optional day icon + subtle brand signature).
 * All action controls live OUTSIDE `shareRef`, so PNG export captures solely this visual block.
 */
export function DayShareCard({
  date,
  title,
  description,
  icon,
  accentColor,
  mode,
  loading = false,
  error = '',
  closedFuture = false,
  onNotify,
}: Props) {
  const shareRef = useRef<HTMLElement>(null)
  const [exporting, setExporting] = useState(false)
  const resolvedAccent = isHex(accentColor) ? accentColor : seasonAccent(date)

  async function handleExport() {
    if (!shareRef.current || exporting) return
    setExporting(true)
    try {
      await downloadShareElementPng(shareRef.current, `trackadvent-${date}.png`)
      onNotify('Карточка дня сохранена в PNG')
    } catch (e) {
      onNotify(errorMessage(e, 'Не удалось экспортировать PNG'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="day-share-section">
      <article
        ref={shareRef}
        className={`day-share-card themed ${loading ? 'is-loading' : ''}`}
        data-share-card="true"
        data-accent={resolvedAccent}
        data-mode={mode}
        aria-label="Карточка темы дня"
      >
        <div className="day-share-meta">
          <time className="day-share-date" dateTime={date}>{formatLongDate(date)}</time>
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
        ) : title ? (
          <div className="day-share-body">
            <div className="day-share-heading">
              {icon && <span className="day-share-icon" aria-hidden="true">{icon}</span>}
              <h2 className="day-share-title">{title}</h2>
            </div>
            {description && <p className="day-share-desc">{description}</p>}
          </div>
        ) : (
          <div className="day-share-body">
            <h2 className="day-share-title">
              {error ? 'День недоступен' : closedFuture ? 'Этот день ещё закрыт' : 'Тема дня'}
            </h2>
            {error && <p className="day-share-desc">{error}</p>}
          </div>
        )}
      </article>

      {title && !loading && (
        <div className="day-share-toolbar">
          <button
            type="button"
            className="chip-btn share-export-btn"
            onClick={handleExport}
            disabled={exporting}
          >
            <span aria-hidden="true">↓</span>
            <span>{exporting ? 'Сохраняем PNG…' : 'Скачать карточку PNG'}</span>
          </button>
        </div>
      )}
    </div>
  )
}

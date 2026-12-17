import { useState } from 'react'
import { errorMessage } from '../lib/api'
import { isHex, seasonAccent } from '../lib/color'
import { formatLongDate } from '../lib/date'
import { downloadDayCardPng } from '../lib/sharePng'
import type { ThemeMode } from '../lib/types'
import { IconDownload } from './Icons'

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
 * Shareable day header positioned above the track feed.
 * Exporting invokes the independent data-driven PNG renderer (`downloadDayCardPng`),
 * producing a standalone editorial composition without the download button or live-DOM wrapping limits.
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
  const [exporting, setExporting] = useState(false)
  const resolvedAccent = isHex(accentColor) ? accentColor : seasonAccent(date)

  async function handleExport() {
    if (!title || exporting) return
    setExporting(true)
    try {
      await downloadDayCardPng({
        date,
        title,
        description,
        icon,
        accentColor: resolvedAccent,
        mode,
      })
      onNotify('Карточка дня сохранена в PNG')
    } catch (e) {
      onNotify(errorMessage(e, 'Не удалось экспортировать PNG'))
    } finally {
      setExporting(false)
    }
  }

  const downloadControl = title && !loading ? (
    <span className="day-share-corner" data-export-ignore="true">
      <button
        type="button"
        className="action-icon-btn share-corner-btn"
        onClick={handleExport}
        disabled={exporting}
        title="Скачать карточку дня в PNG"
        aria-label="Скачать карточку дня в PNG"
      >
        <IconDownload size={15} />
      </button>
    </span>
  ) : null

  return (
    <article
      className={`day-share-card ${loading ? 'is-loading' : ''}`.trim()}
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
            {!description && downloadControl}
          </div>
          {description && (
            <div className="day-share-bottom">
              <p className="day-share-desc">{description}</p>
              {downloadControl}
            </div>
          )}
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
  )
}

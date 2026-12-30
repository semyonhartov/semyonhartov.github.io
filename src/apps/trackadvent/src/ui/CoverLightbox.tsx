import { useCallback, useEffect, useRef, useState } from 'react'
import { highResCoverUrl } from '../lib/tracks'
import { IconClose } from './Icons'

interface Props {
  url: string
  title: string
  artist: string | null
  onClose: () => void
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Fullscreen cover viewer / lightbox.
 * - Loads highest practical cover resolution with automatic fallback to original thumbnail URL.
 * - Intercepts Escape in capture phase so closing the lightbox does NOT close the underlying day dialog.
 * - Closes on backdrop click or close button with smooth open/close transitions.
 */
export function CoverLightbox({ url, title, artist, onClose }: Props) {
  const upgraded = highResCoverUrl(url) ?? url
  const [src, setSrc] = useState(upgraded)
  const [loaded, setLoaded] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const closedRef = useRef(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    setLoaded(false)
    setSrc(highResCoverUrl(url) ?? url)
  }, [url])

  const requestClose = useCallback(() => {
    if (closedRef.current) return
    closedRef.current = true
    if (prefersReducedMotion()) {
      onClose()
      return
    }
    setClosing(true)
    timerRef.current = window.setTimeout(() => onClose(), 160)
  }, [onClose])

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        requestClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      document.removeEventListener('keydown', onKey, true)
      prevFocus?.focus?.()
    }
  }, [requestClose])

  return (
    <div
      className={`lightbox-scrim ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Обложка: ${title}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose() }}
    >
      <button
        ref={closeBtnRef}
        type="button"
        className="lightbox-close"
        onClick={requestClose}
        title="Закрыть просмотр обложки"
        aria-label="Закрыть просмотр обложки"
      >
        <IconClose size={20} />
      </button>
      <figure
        className={`lightbox-figure ${closing ? 'is-closing' : ''}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="lightbox-frame">
          <img
            className={`lightbox-img ${loaded ? 'is-loaded' : ''}`}
            src={src}
            width={640}
            height={640}
            alt={`Обложка «${title}»${artist ? ` — ${artist}` : ''}`}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => { if (src !== url) setSrc(url); else setLoaded(true) }}
          />
        </div>
        <figcaption className="lightbox-caption">
          <strong>{title}</strong>
          {artist && <span>{artist}</span>}
        </figcaption>
      </figure>
    </div>
  )
}

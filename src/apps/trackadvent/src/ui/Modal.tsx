import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { IconClose } from './Icons'
import { ScrollArea } from './ScrollArea'

interface Props {
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
  style?: CSSProperties
  dataAccentSeed?: string
  /** wide = admin/day/profile panels, narrow = auth/confirm */
  size?: 'narrow' | 'wide'
  /** Set true when layered above another open Modal (e.g. ProfileDialog opened from DayDialog). */
  stacked?: boolean
}

const activeModalStack: symbol[] = []
let savedRootOverflowY: string | null = null

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Accessible dialog with stacking-safe Esc handling, internal zero-shift overlay scrollbar, and focus restoration. */
export function Modal({
  label,
  onClose,
  children,
  className = '',
  style,
  dataAccentSeed,
  size = 'wide',
  stacked = false,
}: Props) {
  const ref = useRef<HTMLElement>(null)
  const [closing, setClosing] = useState(false)
  const closedRef = useRef(false)
  const timerRef = useRef<number | null>(null)

  const requestClose = useCallback(() => {
    if (closedRef.current) return
    closedRef.current = true
    if (prefersReducedMotion()) {
      onClose()
      return
    }
    setClosing(true)
    timerRef.current = window.setTimeout(() => onClose(), 165)
  }, [onClose])

  useEffect(() => {
    const token = Symbol('modal')
    const prevFocus = document.activeElement as HTMLElement | null
    if (activeModalStack.length === 0) {
      savedRootOverflowY = document.documentElement.style.overflowY
      document.documentElement.style.overflowY = 'hidden'
    }
    activeModalStack.push(token)
    ref.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeModalStack[activeModalStack.length - 1] === token) {
        e.preventDefault()
        e.stopImmediatePropagation()
        requestClose()
      }
    }
    document.addEventListener('keydown', onKey, false)
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      document.removeEventListener('keydown', onKey, false)
      const idx = activeModalStack.lastIndexOf(token)
      if (idx !== -1) activeModalStack.splice(idx, 1)
      if (activeModalStack.length === 0 && savedRootOverflowY !== null) {
        document.documentElement.style.overflowY = savedRootOverflowY
        savedRootOverflowY = null
      }
      prevFocus?.focus?.()
    }
  }, [requestClose])

  return (
    <div
      className={`scrim ${stacked ? 'is-stacked' : ''} ${closing ? 'is-closing' : ''}`.trim()}
      onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose() }}
    >
      <section
        ref={ref}
        tabIndex={-1}
        className={`modal modal-${size} ${closing ? 'is-closing' : ''} ${className}`.trim()}
        style={style}
        data-day-theme={dataAccentSeed ? 'tonal-spot' : undefined}
        data-accent-seed={dataAccentSeed}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="modal-topbar">
          <span className="modal-topbar-label">{label}</span>
          <button type="button" className="icon-btn close-btn" onClick={requestClose} title="Закрыть" aria-label="Закрыть">
            <IconClose size={17} />
          </button>
        </div>
        <ScrollArea className="modal-scroll" viewportClassName="modal-body">
          {children}
        </ScrollArea>
      </section>
    </div>
  )
}

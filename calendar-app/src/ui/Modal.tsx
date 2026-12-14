import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

interface Props {
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** wide = admin/day panels, narrow = auth/confirm */
  size?: 'narrow' | 'wide'
}

/** Accessible dialog: Esc to close, backdrop click, focus trap-lite, scroll lock; bottom sheet on mobile. */
export function Modal({ label, onClose, children, className = '', style, size = 'wide' }: Props) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.()
    }
  }, [onClose])
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section ref={ref} tabIndex={-1} className={`modal modal-${size} themed ${className}`} style={style} role="dialog" aria-modal="true" aria-label={label}>
        <button type="button" className="icon-btn close-btn" onClick={onClose} aria-label="Закрыть">×</button>
        {children}
      </section>
    </div>
  )
}

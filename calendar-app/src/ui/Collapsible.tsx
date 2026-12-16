import { useId, useState, type ReactNode } from 'react'
import { IconChevronDown } from './Icons'

interface Props {
  title: string
  subtitle?: string
  icon?: ReactNode
  badge?: string
  defaultOpen?: boolean
  open?: boolean
  onToggle?: (next: boolean) => void
  className?: string
  children: ReactNode
}

/**
 * Compact, smoothly animated collapsible card (CSS Grid 0fr -> 1fr + opacity transition).
 * Collapsed by default unless `defaultOpen` or controlled `open` is provided.
 */
export function Collapsible({
  title,
  subtitle,
  icon,
  badge,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  className = '',
  children,
}: Props) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen
  const panelId = useId()

  const toggle = () => {
    const next = !isOpen
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onToggle?.(next)
  }

  return (
    <div className={`card inset collapsible ${isOpen ? 'is-open' : ''} ${className}`.trim()}>
      <button
        type="button"
        className="collapsible-trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggle}
      >
        {icon && <span className="section-icon" aria-hidden="true">{icon}</span>}
        <span className="collapsible-heading">
          <span className="collapsible-title-row">
            <strong>{title}</strong>
            {badge && <span className="chip">{badge}</span>}
          </span>
          {subtitle && <small className="muted">{subtitle}</small>}
        </span>
        <span className="collapsible-chevron" aria-hidden="true">
          <IconChevronDown size={16} />
        </span>
      </button>
      <div
        id={panelId}
        className="collapsible-panel"
        aria-hidden={!isOpen}
      >
        <div className="collapsible-inner">
          <div className="collapsible-body">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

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
 * Single-layer MD3 Tonal Spot collapsible section (CSS Grid 0fr -> 1fr + opacity transition).
 * Eliminates nested `.card.inset` double padding so trigger and expanded form share one clean frame.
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
    <div className={['collapsible', isOpen && 'is-open', className].filter(Boolean).join(' ')}>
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
          {subtitle && <small className="collapsible-subtitle">{subtitle}</small>}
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

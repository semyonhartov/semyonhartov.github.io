import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

type Phase = 'closed' | 'opening' | 'open' | 'closing'

// Matches `--dur-collapse: 230ms` in styles.css so both expand and collapse settle cleanly
const TRANSITION_MS = 235

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export interface ExpandableProps {
  open: boolean
  id?: string
  className?: string
  innerClassName?: string
  /**
   * When true (default), children unmount once the closing animation finishes,
   * while caching the last non-empty children during the closing transition so
   * state resets (`setSelected(null)`, `setResults([])`) reverse smoothly instead of vanishing.
   * Set to false for persistent collapsible forms that should preserve DOM state while closed.
   */
  unmountOnExit?: boolean
  children: ReactNode
}

/**
 * Measured-height (`ResizeObserver`) + opacity/transform expansion primitive.
 * - Smoothly animates opening (`0 -> measuredHeight`) and closing (`currentHeight -> 0`).
 * - Reverses mid-flight cleanly from the live pixel height on rapid open/close toggles.
 * - Marks non-open content `inert` and `pointer-events: none` so hidden/closing panels
 *   never intercept clicks or keyboard focus.
 * - Honors `prefers-reduced-motion: reduce`.
 */
export function Expandable({
  open,
  id,
  className = '',
  innerClassName = '',
  unmountOnExit = true,
  children,
}: ExpandableProps) {
  const [phase, setPhase] = useState<Phase>(() => (open ? 'open' : 'closed'))
  const [revealed, setRevealed] = useState<boolean>(open)
  const panelRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const prevOpenRef = useRef<boolean>(open)
  const lastHeightRef = useRef<number>(0)
  const resizeTimerRef = useRef<number | null>(null)
  const cachedChildrenRef = useRef<ReactNode>(open ? children : null)

  if (open && children !== null && children !== undefined && children !== false) {
    cachedChildrenRef.current = children
  }

  // Keep DOM `inert` synchronized so hidden or closing panels cannot receive Tab focus or clicks
  useIsoLayoutEffect(() => {
    const el = panelRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (el) el.inert = !open
  }, [open, phase])

  useIsoLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    const wasOpen = prevOpenRef.current
    prevOpenRef.current = open
    if (wasOpen === open) return

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (resizeTimerRef.current !== null) {
      window.clearTimeout(resizeTimerRef.current)
      resizeTimerRef.current = null
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    if (prefersReducedMotion()) {
      panel.style.height = ''
      if (open) {
        setRevealed(true)
        setPhase('open')
      } else {
        setRevealed(false)
        cachedChildrenRef.current = null
        setPhase('closed')
      }
      return
    }

    if (open) {
      // Lock live starting height (0px from closed, or live pixel height if reversing mid-collapse)
      const startHeight = panel.getBoundingClientRect().height
      panel.style.height = `${startHeight}px`
      setPhase('opening')

      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null
        const curPanel = panelRef.current
        const inner = innerRef.current
        if (!curPanel) return
        const target = inner ? inner.offsetHeight : 0
        lastHeightRef.current = target
        void curPanel.offsetHeight
        curPanel.style.height = `${target}px`
        setRevealed(true)

        timerRef.current = window.setTimeout(() => {
          timerRef.current = null
          if (panelRef.current && prevOpenRef.current) {
            panelRef.current.style.height = ''
          }
          setPhase('open')
        }, TRANSITION_MS)
      })
    } else {
      // Lock live pixel height before transitioning to 0px so collapse animates identically to expand
      const currentHeight = panel.getBoundingClientRect().height
      if (currentHeight <= 1) {
        panel.style.height = ''
        setRevealed(false)
        cachedChildrenRef.current = null
        setPhase('closed')
        return
      }

      panel.style.height = `${currentHeight}px`
      void panel.offsetHeight
      setPhase('closing')

      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null
        const curPanel = panelRef.current
        if (!curPanel) return
        void curPanel.offsetHeight
        curPanel.style.height = '0px'
        setRevealed(false)

        timerRef.current = window.setTimeout(() => {
          timerRef.current = null
          if (panelRef.current && !prevOpenRef.current) {
            panelRef.current.style.height = ''
          }
          cachedChildrenRef.current = null
          setPhase('closed')
        }, TRANSITION_MS)
      })
    }
  }, [open])

  // Smoothly track asynchronous / dynamic height changes both while opening and while settled open
  useEffect(() => {
    if ((phase !== 'opening' && phase !== 'open') || typeof ResizeObserver === 'undefined') return
    const inner = innerRef.current
    const panel = panelRef.current
    if (!inner || !panel) return

    lastHeightRef.current = inner.offsetHeight

    const ro = new ResizeObserver(() => {
      const curPanel = panelRef.current
      const curInner = innerRef.current
      if (!curPanel || !curInner || !prevOpenRef.current) return

      const nextHeight = curInner.offsetHeight
      const prevHeight = lastHeightRef.current
      lastHeightRef.current = nextHeight

      if (phase === 'opening') {
        curPanel.style.height = `${nextHeight}px`
        return
      }

      // When settled open, smoothly interpolate sudden internal content height changes
      // unless a child `.expandable` is already driving its own height animation.
      if (
        phase === 'open' &&
        prevHeight > 0 &&
        Math.abs(nextHeight - prevHeight) > 2 &&
        !prefersReducedMotion() &&
        !curInner.querySelector('.expandable.is-opening, .expandable.is-closing')
      ) {
        if (resizeTimerRef.current !== null) window.clearTimeout(resizeTimerRef.current)
        curPanel.style.height = `${prevHeight}px`
        void curPanel.offsetHeight
        curPanel.style.height = `${nextHeight}px`
        resizeTimerRef.current = window.setTimeout(() => {
          resizeTimerRef.current = null
          if (panelRef.current && prevOpenRef.current) {
            panelRef.current.style.height = ''
          }
        }, TRANSITION_MS)
      }
    })
    ro.observe(inner)
    return () => {
      ro.disconnect()
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current)
        resizeTimerRef.current = null
      }
    }
  }, [phase])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      if (resizeTimerRef.current !== null) window.clearTimeout(resizeTimerRef.current)
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const shouldRenderContent = !unmountOnExit || open || phase !== 'closed'
  const activeChildren = open ? children : (unmountOnExit ? cachedChildrenRef.current : children)

  return (
    <div
      ref={panelRef}
      id={id}
      className={[
        'expandable',
        `is-${phase}`,
        revealed && 'is-expanded',
        className,
      ].filter(Boolean).join(' ')}
      aria-hidden={!open}
    >
      <div
        ref={innerRef}
        className={['expandable-inner', innerClassName].filter(Boolean).join(' ')}
      >
        {shouldRenderContent ? activeChildren : null}
      </div>
    </div>
  )
}

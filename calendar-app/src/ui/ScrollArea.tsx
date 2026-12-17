import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

interface ThumbMetrics {
  visible: boolean
  size: number
  offset: number
}

const MIN_THUMB = 28

function computeMetrics(scrollPos: number, scrollSize: number, clientSize: number, trackSize: number): ThumbMetrics {
  if (scrollSize <= clientSize + 2 || clientSize <= 0 || trackSize <= 0) {
    return { visible: false, size: 0, offset: 0 }
  }
  const ratio = clientSize / scrollSize
  const size = Math.max(MIN_THUMB, Math.min(trackSize, Math.round(trackSize * ratio)))
  const maxScroll = Math.max(1, scrollSize - clientSize)
  const maxOffset = Math.max(0, trackSize - size)
  const offset = Math.min(maxOffset, Math.max(0, (scrollPos / maxScroll) * maxOffset))
  return { visible: true, size, offset }
}

interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  viewportClassName?: string
  maxHeight?: string | number
}

/**
 * Scrollable container with a custom MD3-styled overlay scrollbar positioned inside its bounds.
 * Native scrollbars are hidden (0px gutter), preventing any horizontal layout shift when overflow changes,
 * while preserving 100% native wheel, keyboard, trackpad, and mobile touch inertia scrolling.
 */
export function ScrollArea({
  children,
  className = '',
  viewportClassName = '',
  maxHeight,
  style,
  ...rest
}: ScrollAreaProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [metrics, setMetrics] = useState<ThumbMetrics>({ visible: false, size: 0, offset: 0 })
  const [scrolling, setScrolling] = useState(false)
  const [dragging, setDragging] = useState(false)
  const hideTimer = useRef<number | null>(null)
  const dragStart = useRef<{ y: number; scrollTop: number } | null>(null)

  const measure = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const trackH = trackRef.current?.clientHeight || Math.max(0, vp.clientHeight - 8)
    setMetrics(computeMetrics(vp.scrollTop, vp.scrollHeight, vp.clientHeight, trackH))
  }, [])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    let raf = 0
    const schedule = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        measure()
      })
    }

    const onScroll = () => {
      schedule()
      setScrolling(true)
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => setScrolling(false), 750)
    }

    vp.addEventListener('scroll', onScroll, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    ro?.observe(vp)
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null
    mo?.observe(vp, { childList: true, subtree: true, attributes: true })
    schedule()

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
      vp.removeEventListener('scroll', onScroll)
      ro?.disconnect()
      mo?.disconnect()
    }
  }, [measure])

  function onTrackPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    const vp = viewportRef.current
    const tr = trackRef.current
    if (!vp || !tr) return
    e.preventDefault()
    const rect = tr.getBoundingClientRect()
    const clickPos = e.clientY - rect.top - metrics.size / 2
    const maxOffset = Math.max(1, rect.height - metrics.size)
    const ratio = Math.min(1, Math.max(0, clickPos / maxOffset))
    vp.scrollTo({ top: ratio * (vp.scrollHeight - vp.clientHeight), behavior: 'smooth' })
  }

  function onThumbPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    const vp = viewportRef.current
    if (!vp) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStart.current = { y: e.clientY, scrollTop: vp.scrollTop }
    setDragging(true)
  }

  function onThumbPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStart.current) return
    const vp = viewportRef.current
    const tr = trackRef.current
    if (!vp || !tr) return
    const deltaY = e.clientY - dragStart.current.y
    const trackH = tr.clientHeight
    const maxOffset = Math.max(1, trackH - metrics.size)
    const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight)
    vp.scrollTop = dragStart.current.scrollTop + (deltaY / maxOffset) * maxScroll
  }

  function onThumbPointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
    }
    dragStart.current = null
    setDragging(false)
  }

  const vpStyle: CSSProperties | undefined = maxHeight !== undefined ? { maxHeight } : undefined

  return (
    <div className={`scroll-area ${className}`.trim()} style={style} {...rest}>
      <div
        ref={viewportRef}
        className={`scroll-viewport ${viewportClassName}`.trim()}
        style={vpStyle}
      >
        {children}
      </div>
      <div
        ref={trackRef}
        className={[
          'osb-track',
          'osb-vertical',
          metrics.visible && 'is-visible',
          scrolling && 'is-scrolling',
          dragging && 'is-dragging',
        ].filter(Boolean).join(' ')}
        data-export-ignore="true"
        aria-hidden="true"
        onPointerDown={onTrackPointerDown}
      >
        <div
          className="osb-thumb"
          style={{
            height: `${metrics.size}px`,
            transform: `translate3d(0, ${metrics.offset}px, 0)`,
          }}
          onPointerDown={onThumbPointerDown}
          onPointerMove={onThumbPointerMove}
          onPointerUp={onThumbPointerEnd}
          onPointerCancel={onThumbPointerEnd}
        />
      </div>
    </div>
  )
}

/**
 * Custom overlay scrollbar for the root document viewport.
 * Eliminates the 15px page shift when modals lock body scroll or page height changes.
 */
export function ViewportScrollbar({ suppressed = false }: { suppressed?: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [metrics, setMetrics] = useState<ThumbMetrics>({ visible: false, size: 0, offset: 0 })
  const [scrolling, setScrolling] = useState(false)
  const [dragging, setDragging] = useState(false)
  const hideTimer = useRef<number | null>(null)
  const dragStart = useRef<{ y: number; scrollTop: number } | null>(null)

  const measure = useCallback(() => {
    const doc = document.scrollingElement || document.documentElement
    const clientH = window.innerHeight
    const trackH = trackRef.current?.clientHeight || Math.max(0, clientH - 12)
    setMetrics(computeMetrics(doc.scrollTop, doc.scrollHeight, clientH, trackH))
  }, [])

  useEffect(() => {
    let raf = 0
    const schedule = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        measure()
      })
    }
    const onScroll = () => {
      schedule()
      setScrolling(true)
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => setScrolling(false), 800)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    ro?.observe(document.documentElement)
    if (document.body) ro?.observe(document.body)
    schedule()

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', schedule)
      ro?.disconnect()
    }
  }, [measure])

  function onTrackPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    const tr = trackRef.current
    const doc = document.scrollingElement || document.documentElement
    if (!tr) return
    e.preventDefault()
    const rect = tr.getBoundingClientRect()
    const clickPos = e.clientY - rect.top - metrics.size / 2
    const maxOffset = Math.max(1, rect.height - metrics.size)
    const ratio = Math.min(1, Math.max(0, clickPos / maxOffset))
    window.scrollTo({ top: ratio * (doc.scrollHeight - window.innerHeight), behavior: 'smooth' })
  }

  function onThumbPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const doc = document.scrollingElement || document.documentElement
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStart.current = { y: e.clientY, scrollTop: doc.scrollTop }
    setDragging(true)
  }

  function onThumbPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStart.current) return
    const tr = trackRef.current
    const doc = document.scrollingElement || document.documentElement
    if (!tr) return
    const deltaY = e.clientY - dragStart.current.y
    const maxOffset = Math.max(1, tr.clientHeight - metrics.size)
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight)
    doc.scrollTop = dragStart.current.scrollTop + (deltaY / maxOffset) * maxScroll
  }

  function onThumbPointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
    }
    dragStart.current = null
    setDragging(false)
  }

  return (
    <div
      ref={trackRef}
      className={[
        'osb-track',
        'osb-viewport',
        !suppressed && metrics.visible && 'is-visible',
        scrolling && 'is-scrolling',
        dragging && 'is-dragging',
      ].filter(Boolean).join(' ')}
      data-export-ignore="true"
      aria-hidden="true"
      onPointerDown={onTrackPointerDown}
    >
      <div
        className="osb-thumb"
        style={{
          height: `${metrics.size}px`,
          transform: `translate3d(0, ${metrics.offset}px, 0)`,
        }}
        onPointerDown={onThumbPointerDown}
        onPointerMove={onThumbPointerMove}
        onPointerUp={onThumbPointerEnd}
        onPointerCancel={onThumbPointerEnd}
      />
    </div>
  )
}

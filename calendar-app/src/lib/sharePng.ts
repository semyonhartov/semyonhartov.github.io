/**
 * Exports ONLY the designated shareable day header DOM element (`el`) as a crisp, high-DPI PNG.
 *
 * Uses live browser layout (`getBoundingClientRect`, `Range` visual line measurement, and `getComputedStyle`)
 * rendered directly onto an HTML5 2D Canvas after `document.fonts.ready`. Unlike SVG `<foreignObject>`,
 * Canvas 2D shares loaded web fonts (`Playfair Display`, `Nunito`, `Nunito Sans`), avoids cross-origin
 * stylesheet `SecurityError` tainting on GitHub Pages, and works consistently across desktop and mobile browsers.
 */

function parseRadius(raw: string, width: number, height: number): number {
  const n = parseFloat(raw)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(n, width / 2, height / 2)
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  if (r <= 0) {
    ctx.rect(x, y, w, h)
  } else {
    ctx.roundRect(x, y, w, h, r)
  }
}

function isTransparent(color: string | null | undefined): boolean {
  if (!color || color === 'transparent') return true
  const m = color.match(/rgba?\(([^)]+)\)/)
  if (!m) return false
  const parts = m[1].split(/[,/]/).map((s) => s.trim())
  return parts.length >= 4 && parseFloat(parts[3]) === 0
}

function applyTextTransform(text: string, transform: string): string {
  if (transform === 'uppercase') return text.toLocaleUpperCase('ru-RU')
  if (transform === 'lowercase') return text.toLocaleLowerCase('ru-RU')
  return text
}

interface VisualLine {
  text: string
  x: number
  y: number
  height: number
}

/** Extracts the exact browser-wrapped visual lines and coordinates of a live DOM Text node. */
function measureTextLines(node: Text, rootRect: DOMRect, textTransform: string): VisualLine[] {
  const full = node.nodeValue ?? ''
  if (!full.trim()) return []

  const range = document.createRange()
  const lines: { start: number; end: number; top: number }[] = []

  for (let i = 0; i < full.length; i++) {
    // Skip trailing newline/space collapse artifacts with zero-size rects
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) continue

    const last = lines[lines.length - 1]
    if (!last || Math.abs(rect.top - last.top) > rect.height * 0.45) {
      lines.push({ start: i, end: i + 1, top: rect.top })
    } else {
      last.end = i + 1
    }
  }

  const out: VisualLine[] = []
  for (const ln of lines) {
    range.setStart(node, ln.start)
    range.setEnd(node, ln.end)
    const rect = range.getBoundingClientRect()
    const slice = applyTextTransform(full.slice(ln.start, ln.end).replace(/\s+$/g, ''), textTransform)
    if (!slice.trim()) continue
    out.push({
      text: slice,
      x: rect.left - rootRect.left,
      y: rect.top - rootRect.top,
      height: rect.height,
    })
  }
  return out
}

async function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return await new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export async function renderShareElementToBlob(el: HTMLElement): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready } catch { /* proceed with fallback fonts */ }
  }

  const rootRect = el.getBoundingClientRect()
  const width = Math.max(280, Math.round(rootRect.width))
  const height = Math.max(140, Math.round(rootRect.height))
  // Render at >= 3x DPI (at least ~1400px wide for crisp social media uploads)
  const scale = Math.min(4, Math.max(3, Math.ceil(1440 / width)))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  ctx.scale(scale, scale)

  const rootStyle = getComputedStyle(el)
  const rootRadius = parseRadius(rootStyle.borderTopLeftRadius, width, height)
  const accent = (el.dataset.accent || rootStyle.getPropertyValue('--accent').trim() || '#4f98bf')
  const mode = el.dataset.mode === 'dark' ? 'dark' : 'light'

  ctx.save()
  roundedRect(ctx, 0, 0, width, height, rootRadius)
  ctx.clip()

  // 1) Root card surface + subtle editorial accent glow
  ctx.fillStyle = isTransparent(rootStyle.backgroundColor)
    ? (mode === 'dark' ? '#22343e' : '#ffffff')
    : rootStyle.backgroundColor
  ctx.fillRect(0, 0, width, height)

  const glow = ctx.createRadialGradient(width * 0.88, height * 0.08, 4, width * 0.88, height * 0.08, Math.max(width, height) * 0.78)
  glow.addColorStop(0, accent + (mode === 'dark' ? '40' : '26'))
  glow.addColorStop(0.55, accent + (mode === 'dark' ? '14' : '0c'))
  glow.addColorStop(1, accent + '00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  // Top accent stripe matching the card's visual signature
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, width, 5)

  // 2) Styled descendant boxes (badges, pills, icon tiles, dividers) strictly inside `el`
  const descendants = Array.from(el.querySelectorAll<HTMLElement>('*'))
  for (const child of descendants) {
    const cs = getComputedStyle(child)
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue
    const r = child.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    const x = r.left - rootRect.left
    const y = r.top - rootRect.top
    const rad = parseRadius(cs.borderTopLeftRadius, r.width, r.height)

    if (!isTransparent(cs.backgroundColor)) {
      roundedRect(ctx, x, y, r.width, r.height, rad)
      ctx.fillStyle = cs.backgroundColor
      ctx.fill()
    }
    const bw = parseFloat(cs.borderTopWidth)
    if (bw > 0 && cs.borderTopStyle !== 'none' && !isTransparent(cs.borderTopColor)) {
      roundedRect(ctx, x + bw / 2, y + bw / 2, Math.max(0, r.width - bw), Math.max(0, r.height - bw), Math.max(0, rad - bw / 2))
      ctx.lineWidth = bw
      ctx.strokeStyle = cs.borderTopColor
      ctx.stroke()
    }

    if (child instanceof HTMLImageElement && child.src) {
      const loaded = await loadCorsImage(child.currentSrc || child.src)
      if (loaded) {
        ctx.save()
        roundedRect(ctx, x, y, r.width, r.height, rad)
        ctx.clip()
        ctx.drawImage(loaded, x, y, r.width, r.height)
        ctx.restore()
      }
    }
  }

  // 3) Text nodes strictly inside `el`, preserving exact browser line wrapping, typography, and colors
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let current: Node | null
  while ((current = walker.nextNode())) {
    const textNode = current as Text
    const parent = textNode.parentElement
    if (!parent) continue
    const cs = getComputedStyle(parent)
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue

    const lines = measureTextLines(textNode, rootRect, cs.textTransform)
    if (!lines.length) continue

    const fontSize = parseFloat(cs.fontSize) || 16
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`
    ctx.fillStyle = cs.color
    ctx.textBaseline = 'middle'
    if ('letterSpacing' in ctx) {
      ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        cs.letterSpacing && cs.letterSpacing !== 'normal' ? cs.letterSpacing : '0px'
    }

    for (const ln of lines) {
      ctx.fillText(ln.text, ln.x, ln.y + ln.height * 0.52)
    }
  }

  // 4) Outer card border so the exported PNG has a crisp edge on both light and dark feeds
  const rootBorderWidth = Math.max(1, parseFloat(rootStyle.borderRightWidth) || 1)
  roundedRect(
    ctx,
    rootBorderWidth / 2,
    rootBorderWidth / 2,
    width - rootBorderWidth,
    height - rootBorderWidth,
    Math.max(0, rootRadius - rootBorderWidth / 2),
  )
  ctx.lineWidth = rootBorderWidth
  ctx.strokeStyle = isTransparent(rootStyle.borderRightColor)
    ? (mode === 'dark' ? '#3a5460' : '#d3e2ea')
    : rootStyle.borderRightColor
  ctx.stroke()

  ctx.restore()

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Не удалось сформировать PNG-изображение'))), 'image/png')
  })
}

export async function downloadShareElementPng(el: HTMLElement, filename: string): Promise<void> {
  const blob = await renderShareElementToBlob(el)
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}

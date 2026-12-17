import { generateTonalSpotPalette, isHex, type TonalSpotPalette } from './color'
import type { ThemeMode } from './types'

/**
 * High-DPI Canvas 2D PNG exporter for standalone shareable blocks:
 * - Shareable Day Header (`DayShareCard`)
 * - Individual User Track Group cards (`TrackFeed`)
 *
 * Renders the exact Material Design 3 Tonal Spot surfaces, containers, outlines, and text tones
 * derived from the active accent color, skips all interface-only controls (`[data-export-ignore="true"]`,
 * including custom scrollbars and action buttons), preserves Cyrillic web fonts (`Unbounded` + `Onest`),
 * and renders inline SVG icons at vector sharpness.
 */

export interface ShareExportOptions {
  /** Optional subtle editorial footer appended to user-group exports (e.g. date + day theme). */
  footerLeft?: string
  footerRight?: string
  /** Optional top accent stripe (defaults to true). */
  topStripe?: boolean
}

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

/** True when `node` or any ancestor inside `root` carries `data-export-ignore="true"`. */
export function isExportIgnored(node: Node | null, root: HTMLElement): boolean {
  let cur: HTMLElement | null = node instanceof HTMLElement ? node : node?.parentElement ?? null
  while (cur && cur !== root) {
    if (cur.dataset.exportIgnore === 'true') return true
    cur = cur.parentElement
  }
  return cur === root && root.dataset.exportIgnore === 'true'
}

function isHidden(el: Element): boolean {
  const cs = getComputedStyle(el)
  return cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0
}

function isAncestorHidden(node: Node, root: HTMLElement): boolean {
  let cur: HTMLElement | null = node instanceof HTMLElement ? node : node.parentElement
  while (cur && cur !== root) {
    if (isHidden(cur)) return true
    cur = cur.parentElement
  }
  return false
}

interface VisualLine {
  text: string
  x: number
  y: number
  height: number
  bottom: number
}

/** Extracts exact browser-wrapped visual lines and coordinates of a live DOM Text node. */
function measureTextLines(node: Text, rootRect: DOMRect, textTransform: string): VisualLine[] {
  const full = node.nodeValue ?? ''
  if (!full.trim()) return []

  const range = document.createRange()
  const lines: { start: number; end: number; top: number }[] = []

  for (let i = 0; i < full.length; i++) {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) continue

    const last = lines[lines.length - 1]
    if (!last || Math.abs(rect.top - last.top) > Math.max(3, rect.height * 0.42)) {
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
    const y = rect.top - rootRect.top
    out.push({
      text: slice,
      x: rect.left - rootRect.left,
      y,
      height: rect.height,
      bottom: y + rect.height,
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

async function renderSvgToImage(svg: SVGSVGElement, width: number, height: number, fallbackColor: string): Promise<HTMLImageElement | null> {
  try {
    const clone = svg.cloneNode(true) as SVGSVGElement
    const cs = getComputedStyle(svg)
    const color = cs.color || fallbackColor
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(Math.max(1, Math.round(width * 3))))
    clone.setAttribute('height', String(Math.max(1, Math.round(height * 3))))
    const xml = new XMLSerializer().serializeToString(clone).replace(/currentColor/g, color)
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    return await new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = uri
    })
  } catch {
    return null
  }
}

function drawCoverFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  palette: TonalSpotPalette,
) {
  ctx.save()
  roundedRect(ctx, x, y, w, h, r)
  ctx.fillStyle = palette.secondaryContainer
  ctx.fill()
  ctx.strokeStyle = palette.outlineVariant
  ctx.lineWidth = 1
  ctx.stroke()

  const cx = x + w / 2
  const cy = y + h / 2
  ctx.strokeStyle = palette.onSecondaryContainer
  ctx.fillStyle = palette.onSecondaryContainer
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.arc(cx - 3, cy + 4, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(cx, cy + 4)
  ctx.lineTo(cx, cy - 6)
  ctx.lineTo(cx + 5, cy - 4)
  ctx.stroke()
  ctx.restore()
}

function truncateToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0 || ctx.measureText(text).width <= maxWidth) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return text.slice(0, Math.max(1, lo)) + '…'
}

export async function renderShareElementToBlob(el: HTMLElement, options: ShareExportOptions = {}): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready } catch { /* proceed with fallback fonts */ }
  }

  const rootRect = el.getBoundingClientRect()
  const rootStyle = getComputedStyle(el)
  const padTop = parseFloat(rootStyle.paddingTop) || 16
  const padBottom = parseFloat(rootStyle.paddingBottom) || padTop
  const padLeft = parseFloat(rootStyle.paddingLeft) || 16
  const padRight = parseFloat(rootStyle.paddingRight) || padLeft

  const width = Math.max(260, Math.round(rootRect.width))
  const mode: ThemeMode = el.dataset.mode === 'dark' ? 'dark' : 'light'
  const rawSeed = el.dataset.accent || rootStyle.getPropertyValue('--accent-seed').trim() || '#4f98bf'
  const palette = generateTonalSpotPalette(isHex(rawSeed) ? rawSeed : '#4f98bf', mode)
  const isDayCard = el.dataset.shareCard === 'true'

  // Measure the true bottom of visible, non-ignored content so ignored corner buttons leave zero blank space.
  const htmlChildren = Array.from(el.querySelectorAll<HTMLElement>('*')).filter(
    (c) => !isExportIgnored(c, el) && !isAncestorHidden(c, el) && !isHidden(c),
  )

  const textEntries: { parent: HTMLElement; lines: VisualLine[] }[] = []
  let maxContentBottom = 0

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let curNode: Node | null
  while ((curNode = walker.nextNode())) {
    const textNode = curNode as Text
    const parent = textNode.parentElement
    if (!parent || isExportIgnored(parent, el) || isAncestorHidden(parent, el) || isHidden(parent)) continue
    const cs = getComputedStyle(parent)
    const lines = measureTextLines(textNode, rootRect, cs.textTransform)
    if (lines.length) {
      textEntries.push({ parent, lines })
      for (const ln of lines) {
        if (ln.bottom > maxContentBottom) maxContentBottom = ln.bottom
      }
    }
  }

  for (const child of htmlChildren) {
    if (child instanceof HTMLImageElement || !isTransparent(getComputedStyle(child).backgroundColor)) {
      const r = child.getBoundingClientRect()
      if (r.height > 0) {
        const b = r.bottom - rootRect.top
        if (b > maxContentBottom) maxContentBottom = b
      }
    }
  }

  const measuredHeight = maxContentBottom > 0
    ? Math.min(Math.round(rootRect.height), Math.round(maxContentBottom + padBottom))
    : Math.round(rootRect.height)

  const hasFooter = Boolean(options.footerLeft || options.footerRight)
  const footerHeight = hasFooter ? 34 : 0
  const height = Math.max(108, measuredHeight) + footerHeight

  // Render at >= 3x DPI (at least ~1440px wide for crisp social media uploads)
  const scale = Math.min(4, Math.max(3, Math.ceil(1440 / width)))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  ctx.scale(scale, scale)

  const rootRadius = Math.max(14, parseRadius(rootStyle.borderTopLeftRadius, width, height))

  ctx.save()
  roundedRect(ctx, 0, 0, width, height, rootRadius)
  ctx.clip()

  // 1) Root MD3 Tonal Spot card surface (opaque, exact match to live CSS token role)
  const baseFill = !isTransparent(rootStyle.backgroundColor)
    ? rootStyle.backgroundColor
    : (isDayCard ? palette.surfaceContainerHigh : palette.surfaceContainerLow)
  ctx.fillStyle = baseFill
  ctx.fillRect(0, 0, width, height)

  // Subtle MD3 Tonal Spot radial ambient wash (primaryContainer in top-right, tertiaryContainer whisper in bottom-left)
  const primaryGlow = ctx.createRadialGradient(
    width * 0.9,
    height * 0.08,
    4,
    width * 0.9,
    height * 0.08,
    Math.max(width, height) * 0.76,
  )
  primaryGlow.addColorStop(0, palette.primaryContainer + (mode === 'dark' ? '66' : '88'))
  primaryGlow.addColorStop(0.58, palette.primaryContainer + (mode === 'dark' ? '1f' : '29'))
  primaryGlow.addColorStop(1, palette.primaryContainer + '00')
  ctx.fillStyle = primaryGlow
  ctx.fillRect(0, 0, width, height)

  if (isDayCard) {
    const tertiaryGlow = ctx.createRadialGradient(
      width * 0.08,
      height * 0.95,
      4,
      width * 0.08,
      height * 0.95,
      Math.max(width, height) * 0.62,
    )
    tertiaryGlow.addColorStop(0, palette.tertiaryContainer + (mode === 'dark' ? '38' : '4a'))
    tertiaryGlow.addColorStop(1, palette.tertiaryContainer + '00')
    ctx.fillStyle = tertiaryGlow
    ctx.fillRect(0, 0, width, height)
  }

  if (options.topStripe !== false) {
    ctx.fillStyle = palette.primary
    ctx.fillRect(0, 0, width, 4)
  }

  // 2) Styled HTML boxes & cover images strictly inside `el` (excluding [data-export-ignore])
  for (const child of htmlChildren) {
    const cs = getComputedStyle(child)
    const r = child.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    const x = r.left - rootRect.left
    const y = r.top - rootRect.top
    if (y >= measuredHeight) continue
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
      } else {
        drawCoverFallback(ctx, x, y, r.width, r.height, rad, palette)
      }
    }
  }

  // 3) Inline SVG icons inside non-ignored elements
  const svgs = Array.from(el.querySelectorAll('svg')).filter(
    (s) => !isExportIgnored(s, el) && !isAncestorHidden(s, el) && !isHidden(s),
  )
  for (const svg of svgs) {
    const r = svg.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    const x = r.left - rootRect.left
    const y = r.top - rootRect.top
    if (y >= measuredHeight) continue
    const img = await renderSvgToImage(svg, r.width, r.height, palette.onSurfaceVariant)
    if (img) ctx.drawImage(img, x, y, r.width, r.height)
  }

  // 4) Text nodes preserving exact browser line breaks, Cyrillic typography (`Unbounded` / `Onest`), and MD3 contrast colors
  for (const { parent, lines } of textEntries) {
    const cs = getComputedStyle(parent)
    const fontSize = parseFloat(cs.fontSize) || 15
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`
    ctx.fillStyle = cs.color || palette.onSurface
    ctx.textBaseline = 'middle'
    if ('letterSpacing' in ctx) {
      ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        cs.letterSpacing && cs.letterSpacing !== 'normal' ? cs.letterSpacing : '0px'
    }
    for (const ln of lines) {
      if (ln.y < measuredHeight) {
        ctx.fillText(ln.text, ln.x, ln.y + ln.height * 0.52)
      }
    }
  }

  // 5) Optional MD3 tonal editorial context footer for exported user track groups
  if (hasFooter) {
    const fy = measuredHeight
    ctx.fillStyle = palette.surfaceContainer
    ctx.fillRect(0, fy, width, footerHeight)

    ctx.strokeStyle = palette.outlineVariant
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, fy + 0.5)
    ctx.lineTo(width, fy + 0.5)
    ctx.stroke()

    const fontFamily = rootStyle.fontFamily || "'Onest', sans-serif"
    ctx.font = `600 11px ${fontFamily}`
    ctx.textBaseline = 'middle'
    if ('letterSpacing' in ctx) {
      ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px'
    }

    const rightText = options.footerRight ?? ''
    const rightWidth = rightText ? ctx.measureText(rightText).width : 0
    if (rightText) {
      ctx.fillStyle = palette.primary
      ctx.fillText(rightText, width - padRight - rightWidth, fy + footerHeight * 0.52)
    }
    if (options.footerLeft) {
      ctx.fillStyle = palette.onSurfaceVariant
      const avail = width - padLeft - padRight - (rightWidth ? rightWidth + 14 : 0)
      const leftText = truncateToWidth(ctx, options.footerLeft, avail)
      ctx.fillText(leftText, padLeft, fy + footerHeight * 0.52)
    }
  }

  // 6) Crisp outer MD3 outline-variant border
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
  ctx.strokeStyle = !isTransparent(rootStyle.borderRightColor)
    ? rootStyle.borderRightColor
    : palette.outlineVariant
  ctx.stroke()

  ctx.restore()

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Не удалось сформировать PNG-изображение'))), 'image/png')
  })
}

export async function downloadShareElementPng(el: HTMLElement, filename: string, options?: ShareExportOptions): Promise<void> {
  const blob = await renderShareElementToBlob(el, options)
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

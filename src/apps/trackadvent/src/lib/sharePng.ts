import { generateTonalSpotPalette, isHex, seasonAccent, type TonalSpotPalette } from './color'
import { formatLongDate } from './date'
import {
  formatReleaseDate,
  formatTrackCount,
  isAlbumEntry,
  isDelegatedTrack,
  releaseBadgeLabel,
  safeFilenameSlug,
  type TrackGroup,
} from './tracks'
import type { ThemeMode } from './types'

/**
 * Standalone, viewport-independent PNG export renderer for TrackAdvent.
 *
 * Architectural principles:
 * - Exports are standalone visual compositions built directly from structured day/user data,
 *   NEVER screenshots of the live interactive DOM.
 * - Dynamic content-aware export width (`MIN_*_EXPORT_WIDTH` .. `EXPORT_CARD_WIDTH = 600` logical px @ 3x DPI),
 *   unaffected by browser viewport width, scrollbars, live web card widths, or collapsed UI state.
 * - Interactive controls (download buttons, edit/delete/like/reorder buttons, drag handles,
 *   cover zoom overlays, external-link icons) do not exist in the export templates and reserve 0px.
 * - Text wrapping is computed purely against the computed export content boundaries.
 */

export const EXPORT_CARD_WIDTH = 600
export const MIN_DAY_CARD_EXPORT_WIDTH = 380
export const MIN_USER_GROUP_EXPORT_WIDTH = 340
const DEFAULT_EXPORT_SCALE = 3
const MAX_CANVAS_DIMENSION = 14_400

const FONT_DISPLAY = "'Unbounded', 'Google Sans', system-ui, -apple-system, sans-serif"
const FONT_BODY = "'Google Sans', system-ui, -apple-system, sans-serif"

export type TextMeasurer = (text: string, font: string, letterSpacingPx?: number) => number

export interface DayCardExportData {
  date: string
  title: string
  description?: string | null
  icon?: string | null
  accentColor?: string | null
  mode: ThemeMode
  width?: number
}

export interface UserGroupExportData {
  date: string
  dayTitle?: string | null
  group: TrackGroup
  accentColor?: string | null
  mode: ThemeMode
  width?: number
}

export interface DayCardExportLayout {
  kind: 'day-card'
  width: number
  height: number
  padX: number
  contentWidth: number
  seed: string
  mode: ThemeMode
  palette: TonalSpotPalette
  dateText: string
  dateFont: string
  datePillWidth: number
  datePillHeight: number
  metaY: number
  brandText: string
  brandFont: string
  icon: string | null
  iconBox: { x: number; y: number; size: number } | null
  titleX: number
  titleY: number
  titleMaxWidth: number
  titleFont: string
  titleLineHeight: number
  titleLetterSpacing: number
  titleLines: string[]
  descriptionX: number
  descriptionY: number
  descriptionMaxWidth: number
  descriptionFont: string
  descriptionLineHeight: number
  descriptionLines: string[]
}

export interface ExportTrackItemLayout {
  id: string
  isAlbum: boolean
  isDelegated: boolean
  coverUrl: string | null
  x: number
  y: number
  width: number
  height: number
  coverX: number
  coverY: number
  coverSize: number
  textX: number
  textMaxWidth: number
  badgeText: string | null
  badgeWidth: number
  badgeHeight: number
  titleY: number
  titleLines: string[]
  metaY: number
  metaFirstLineX: number
  metaLines: string[]
  /** Present only when actual `like_count > 1`; omitted (null) for 0 or 1 likes. */
  likeCount: number | null
  likeBadge: { x: number; y: number; width: number; text: string } | null
}

export interface UserGroupExportLayout {
  kind: 'user-group'
  width: number
  height: number
  padX: number
  contentWidth: number
  seed: string
  mode: ThemeMode
  palette: TonalSpotPalette
  nicknameX: number
  nicknameY: number
  nicknameMaxWidth: number
  nicknameFont: string
  nicknameLineHeight: number
  nicknameLines: string[]
  delegatedBadge: { x: number; y: number; width: number; height: number; text: string } | null
  itemsFontTitle: string
  itemsTitleLineHeight: number
  itemsFontMeta: string
  itemsMetaLineHeight: number
  itemsFontLike: string
  items: ExportTrackItemLayout[]
  footerY: number
  footerHeight: number
  footerFont: string
  footerLineHeight: number
  footerLeftLines: string[]
  footerRightText: string
  footerRightWidth: number
}

/**
 * Normalizes a publication's like count for static PNG export rendering.
 * - 0 likes -> `null` (omitted)
 * - 1 like  -> `null` (preserves existing single-like visual behavior)
 * - >1 likes -> exact integer count
 * Accepts numbers, numeric strings, and bigints so PostgreSQL/PostgREST serialization never drops counts.
 */
export function normalizeExportLikeCount(value: unknown): number | null {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'bigint'
        ? Number(value)
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value.trim())
          : NaN
  if (!Number.isFinite(num)) return null
  const count = Math.floor(num)
  return count > 1 ? count : null
}

/** Deterministic fallback text measurer used in headless/Node unit tests when Canvas 2D is absent. */
export const approximateTextMeasurer: TextMeasurer = (text, font, letterSpacingPx = 0) => {
  const sizeMatch = font.match(/(\d+(?:\.\d+)?)px/)
  const fontSize = sizeMatch ? parseFloat(sizeMatch[1]) : 15
  const isDisplay = font.includes('Unbounded')
  const isBold = /\b(600|700|800)\b/.test(font)
  const baseFactor = isDisplay ? 0.66 : isBold ? 0.56 : 0.52

  let total = 0
  const glyphs = Array.from(text)
  for (const ch of glyphs) {
    if (ch === ' ') total += fontSize * 0.28
    else if (/[.,:;!|'"«»()[\]]/.test(ch)) total += fontSize * 0.3
    else if (/[ШЩЖМЮЫФWMW@#%]/.test(ch)) total += fontSize * (baseFactor + 0.18)
    else if (/[A-ZА-ЯЁ]/.test(ch)) total += fontSize * (baseFactor + 0.08)
    else total += fontSize * baseFactor
  }
  if (glyphs.length > 1 && letterSpacingPx) {
    total += (glyphs.length - 1) * letterSpacingPx
  }
  return total
}

function splitLongToken(token: string, maxWidth: number, measure: (s: string) => number): string[] {
  const chars = Array.from(token)
  const parts: string[] = []
  let cur = ''
  for (const ch of chars) {
    const next = cur + ch
    if (cur && measure(next) > maxWidth) {
      parts.push(cur)
      cur = ch
    } else {
      cur = next
    }
  }
  if (cur) parts.push(cur)
  return parts
}

/**
 * Wraps arbitrary multiline Cyrillic/Latin text strictly within `maxWidth` logical pixels.
 * Preserves explicit paragraph breaks and safely splits unbroken long tokens (such as URLs)
 * so text never overflows or clips against the export card boundary.
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
  firstLineMaxWidth?: number,
): string[] {
  if (!text) return []
  const safeMax = Math.max(40, maxWidth)
  const safeFirstMax = firstLineMaxWidth !== undefined ? Math.max(40, firstLineMaxWidth) : safeMax
  const rawParagraphs = text.replace(/\r\n/g, '\n').split('\n')
  const lines: string[] = []
  const lineLimit = () => (lines.length === 0 ? safeFirstMax : safeMax)

  for (const rawPara of rawParagraphs) {
    const cleaned = rawPara.replace(/[ \t]+/g, ' ').trim()
    if (!cleaned) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('')
      }
      continue
    }

    const words = cleaned.split(' ')
    let current = ''

    for (const word of words) {
      if (!word) continue
      const limit = lineLimit()
      if (!current) {
        if (measure(word) <= limit) {
          current = word
        } else {
          const broken = splitLongToken(word, limit, measure)
          for (let i = 0; i < broken.length - 1; i++) lines.push(broken[i])
          current = broken[broken.length - 1] ?? ''
        }
        continue
      }

      const candidate = `${current} ${word}`
      if (measure(candidate) <= limit) {
        current = candidate
      } else {
        lines.push(current)
        const nextLimit = lineLimit()
        if (measure(word) <= nextLimit) {
          current = word
        } else {
          const broken = splitLongToken(word, nextLimit, measure)
          for (let i = 0; i < broken.length - 1; i++) lines.push(broken[i])
          current = broken[broken.length - 1] ?? ''
        }
      }
    }

    if (current) lines.push(current)
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop()
  }
  return lines
}

/**
 * Computes the standalone export layout for a Day Information Card.
 * Excludes the download button and all interactive controls so both title and description
 * wrap naturally across the full export content width.
 */
export function layoutDayCardExport(
  data: DayCardExportData,
  measure: TextMeasurer = approximateTextMeasurer,
): DayCardExportLayout {
  const padX = 28
  const padTop = 26
  const padBottom = 28

  const seed = isHex(data.accentColor) ? data.accentColor.toLowerCase() : seasonAccent(data.date).toLowerCase()
  const palette = generateTonalSpotPalette(seed, data.mode)

  const dateFont = `700 11.5px ${FONT_BODY}`
  const dateText = formatLongDate(data.date).toLocaleUpperCase('ru-RU')
  const datePillHeight = 26
  const naturalDatePillWidth = Math.ceil(measure(dateText, dateFont, 0.7) + 22)
  const brandFont = `600 13px ${FONT_DISPLAY}`
  const brandText = 'trackadvent'
  const brandBlockWidth = 23 + 7 + Math.ceil(measure(brandText, brandFont, -0.25))
  const metaY = padTop

  const cleanIcon = data.icon?.trim() || null
  const iconSize = 44
  const iconGap = 14
  const titleFont = `600 24px ${FONT_DISPLAY}`
  const titleLineHeight = 31
  const titleLetterSpacing = -0.45
  const cleanTitle = data.title.trim() || 'Тема дня'

  const descriptionFont = `400 15.5px ${FONT_BODY}`
  const descriptionLineHeight = 23.5
  const cleanDesc = data.description?.trim() ?? ''

  // Dynamic content-aware export width (PNG-only; does not affect web card layout).
  const metaRowNeeded = padX * 2 + naturalDatePillWidth + 24 + brandBlockWidth
  const titleSingleLineNeeded =
    padX * 2 +
    (cleanIcon ? iconSize + iconGap : 0) +
    Math.ceil(measure(cleanTitle, titleFont, titleLetterSpacing)) +
    6
  const descParagraphWidths = cleanDesc
    ? cleanDesc.replace(/\r\n/g, '\n').split('\n').map((p) => Math.ceil(measure(p.trim(), descriptionFont, 0)))
    : [0]
  const descSingleLineNeeded = cleanDesc ? padX * 2 + Math.max(...descParagraphWidths) + 6 : 0

  const preferredWidth = Math.max(
    MIN_DAY_CARD_EXPORT_WIDTH,
    metaRowNeeded,
    titleSingleLineNeeded,
    descSingleLineNeeded,
  )
  const width = data.width !== undefined
    ? Math.max(320, Math.round(data.width))
    : Math.min(EXPORT_CARD_WIDTH, preferredWidth)
  const contentWidth = width - padX * 2
  const datePillWidth = Math.min(contentWidth * 0.68, naturalDatePillWidth)

  const headingTop = metaY + datePillHeight + 18
  const iconBox = cleanIcon ? { x: padX, y: headingTop, size: iconSize } : null

  const titleX = cleanIcon ? padX + iconSize + iconGap : padX
  const titleMaxWidth = cleanIcon ? contentWidth - iconSize - iconGap : contentWidth
  const titleLines = wrapTextLines(
    cleanTitle,
    titleMaxWidth,
    (s) => measure(s, titleFont, titleLetterSpacing),
  )

  const titleBlockHeight = Math.max(1, titleLines.length) * titleLineHeight
  const headingHeight = cleanIcon ? Math.max(iconSize, titleBlockHeight) : titleBlockHeight
  const titleY = cleanIcon && titleBlockHeight < iconSize
    ? headingTop + Math.round((iconSize - titleBlockHeight) / 2)
    : headingTop

  // Full export content width for description — zero space reserved for any corner download button.
  const descriptionX = padX
  const descriptionMaxWidth = contentWidth
  const descriptionLines = cleanDesc
    ? wrapTextLines(cleanDesc, descriptionMaxWidth, (s) => measure(s, descriptionFont, 0))
    : []

  const descriptionY = headingTop + headingHeight + (descriptionLines.length > 0 ? 12 : 0)
  const contentBottom = descriptionLines.length > 0
    ? descriptionY + descriptionLines.length * descriptionLineHeight
    : headingTop + headingHeight

  const height = Math.ceil(contentBottom + padBottom)

  return {
    kind: 'day-card',
    width,
    height,
    padX,
    contentWidth,
    seed,
    mode: data.mode,
    palette,
    dateText,
    dateFont,
    datePillWidth,
    datePillHeight,
    metaY,
    brandText,
    brandFont,
    icon: cleanIcon,
    iconBox,
    titleX,
    titleY,
    titleMaxWidth,
    titleFont,
    titleLineHeight,
    titleLetterSpacing,
    titleLines,
    descriptionX,
    descriptionY,
    descriptionMaxWidth,
    descriptionFont,
    descriptionLineHeight,
    descriptionLines,
  }
}

/**
 * Computes a compact, standalone editorial export layout for a User's Daily Track & Album Collection.
 * - No user avatar.
 * - Excludes all interactive controls (download, reorder, drag handles, edit, delete,
 *   album subtrack toggles, cover zoom overlays, and external-link icons).
 * - Displays a subtle static like count ONLY when `entry.like_count > 1` without increasing card height.
 */
export function layoutUserGroupExport(
  data: UserGroupExportData,
  measure: TextMeasurer = approximateTextMeasurer,
): UserGroupExportLayout {
  const padX = 18
  const padTop = 16
  const padBottom = 12

  const seed = isHex(data.accentColor) ? data.accentColor.toLowerCase() : seasonAccent(data.date).toLowerCase()
  const palette = generateTonalSpotPalette(seed, data.mode)
  const { group } = data

  const nicknameFont = `700 15.5px ${FONT_BODY}`
  const nicknameLineHeight = 20
  const nicknameX = padX
  const nicknameY = padTop

  const delegatedText = 'по заявке'
  const delegatedFont = `600 10.5px ${FONT_BODY}`
  const delegatedBadgeWidth = group.isDelegated
    ? Math.ceil(measure(delegatedText, delegatedFont, 0) + 26)
    : 0
  const delegatedBadgeHeight = 19

  const itemsFontTitle = `600 13.5px ${FONT_BODY}`
  const itemsTitleLineHeight = 17
  const itemsFontMeta = `400 11.5px ${FONT_BODY}`
  const itemsMetaLineHeight = 15
  const itemsFontLike = `600 12px ${FONT_BODY}`
  const kindBadgeFont = `700 9px ${FONT_BODY}`

  const footerFont = `600 11px ${FONT_BODY}`
  const footerLineHeight = 14
  const footerRightText = 't. trackadvent'
  const footerRightWidth = Math.ceil(measure(footerRightText, footerFont, 0))
  const dateLabel = formatLongDate(data.date)
  const footerLeftRaw = data.dayTitle?.trim() ? `${dateLabel} · ${data.dayTitle.trim()}` : dateLabel

  // Pass 1: Prepare normalized publication fields & compute content-aware dynamic PNG width
  // (strictly for PNG exports; interactive web buttons reserve 0px and never influence width).
  const preparedEntries = group.entries.map((entry) => {
    const isAlbum = isAlbumEntry(entry)
    const entryDelegated = isDelegatedTrack(entry)
    const itemPadX = 9
    const itemPadY = isAlbum ? 7 : 6
    const coverSize = isAlbum ? 38 : 36
    const coverGap = 10

    const likeCount = normalizeExportLikeCount(entry.like_count)
    const likeText = likeCount !== null ? String(likeCount) : ''
    const likeWidth = likeCount !== null ? Math.ceil(15 + measure(likeText, itemsFontLike, 0)) : 0
    const likeGap = likeCount !== null ? 10 : 0

    const kindBadge = releaseBadgeLabel(entry.release_type, entry.kind, true)
    const badgeText = kindBadge ?? (!group.isDelegated && entryDelegated ? 'ПО ЗАЯВКЕ' : null)
    const badgeHeight = badgeText ? 14 : 0
    const badgeWidth = badgeText ? Math.ceil(measure(badgeText, kindBadgeFont, 0.4) + 10) : 0
    const badgeInlineGap = badgeText ? 6 : 0

    const cleanTitle = entry.title.trim() || 'Без названия'
    const albumCount = isAlbum ? formatTrackCount(entry.track_count ?? entry.album_tracks?.length) : null
    const releaseLabel = isAlbum ? formatReleaseDate(entry.release_date) : null
    const metaString = [
      entry.artist?.trim() || 'Исполнитель не указан',
      releaseLabel,
      albumCount,
    ].filter(Boolean).join(' · ')

    const titleNaturalWidth = Math.ceil(measure(cleanTitle, itemsFontTitle, 0))
    const metaNaturalWidth = Math.ceil(
      (badgeText ? badgeWidth + badgeInlineGap : 0) + measure(metaString, itemsFontMeta, 0),
    )
    const naturalRowWidth =
      padX * 2 +
      itemPadX * 2 +
      coverSize +
      coverGap +
      Math.max(titleNaturalWidth, metaNaturalWidth) +
      likeWidth +
      likeGap +
      12

    return {
      entry,
      isAlbum,
      entryDelegated,
      itemPadX,
      itemPadY,
      coverSize,
      coverGap,
      likeCount,
      likeText,
      likeWidth,
      likeGap,
      badgeText,
      badgeHeight,
      badgeWidth,
      badgeInlineGap,
      cleanTitle,
      metaString,
      naturalRowWidth,
    }
  })

  const cleanNick = group.nickname.trim() || 'Участник'
  const singleLineMeasure = measure(cleanNick, nicknameFont, 0)
  const headerNeeded = padX * 2 + Math.ceil(singleLineMeasure) + (group.isDelegated ? delegatedBadgeWidth + 8 : 0) + 6
  const maxRowNeeded = preparedEntries.reduce((max, p) => Math.max(max, p.naturalRowWidth), 0)
  const footerDateFloor = padX * 2 + Math.ceil(measure(dateLabel, footerFont, 0)) + 18 + footerRightWidth
  const footerFullSingle = padX * 2 + Math.ceil(measure(footerLeftRaw, footerFont, 0)) + 18 + footerRightWidth
  // Let short/medium day titles expand modestly without letting a very long day title bloat a compact track card
  const footerPreferred = Math.max(footerDateFloor, Math.min(440, footerFullSingle))

  const preferredWidth = Math.max(
    MIN_USER_GROUP_EXPORT_WIDTH,
    headerNeeded,
    maxRowNeeded,
    footerPreferred,
  )
  const width = data.width !== undefined
    ? Math.max(320, Math.round(data.width))
    : Math.min(EXPORT_CARD_WIDTH, preferredWidth)
  const contentWidth = width - padX * 2

  const singleLineNickWidth = group.isDelegated
    ? contentWidth - delegatedBadgeWidth - 8
    : contentWidth

  let nicknameLines: string[]
  let delegatedBadge: UserGroupExportLayout['delegatedBadge'] = null
  let headerBottom: number

  if (group.isDelegated && singleLineMeasure <= singleLineNickWidth) {
    nicknameLines = [cleanNick]
    const badgeX = Math.min(
      padX + contentWidth - delegatedBadgeWidth,
      Math.ceil(nicknameX + singleLineMeasure + 8),
    )
    delegatedBadge = {
      x: badgeX,
      y: nicknameY + Math.round((nicknameLineHeight - delegatedBadgeHeight) / 2),
      width: delegatedBadgeWidth,
      height: delegatedBadgeHeight,
      text: delegatedText,
    }
    headerBottom = nicknameY + nicknameLineHeight
  } else {
    nicknameLines = wrapTextLines(cleanNick, contentWidth, (s) => measure(s, nicknameFont, 0))
    if (!nicknameLines.length) nicknameLines = ['Участник']
    const nickBlockHeight = nicknameLines.length * nicknameLineHeight
    let curBottom = nicknameY + nickBlockHeight
    if (group.isDelegated) {
      delegatedBadge = {
        x: nicknameX,
        y: curBottom + 4,
        width: delegatedBadgeWidth,
        height: delegatedBadgeHeight,
        text: delegatedText,
      }
      curBottom = delegatedBadge.y + delegatedBadgeHeight
    }
    headerBottom = curBottom
  }

  // Pass 2: Wrap every publication strictly against the computed export content boundaries
  const items: ExportTrackItemLayout[] = []
  let cursorY = headerBottom + 10
  const itemGap = 4

  for (const p of preparedEntries) {
    const {
      entry,
      isAlbum,
      entryDelegated,
      itemPadX,
      itemPadY,
      coverSize,
      coverGap,
      likeCount,
      likeText,
      likeWidth,
      likeGap,
      badgeText,
      badgeHeight,
      badgeWidth,
      badgeInlineGap,
      cleanTitle,
      metaString,
    } = p

    const itemX = padX
    const itemWidth = contentWidth
    const textX = itemX + itemPadX + coverSize + coverGap
    const fullTextWidth = itemWidth - itemPadX * 2 - coverSize - coverGap
    const textMaxWidth = fullTextWidth - likeWidth - likeGap

    const titleLines = wrapTextLines(cleanTitle, textMaxWidth, (s) => measure(s, itemsFontTitle, 0))

    const metaFirstLineX = badgeText ? textX + badgeWidth + badgeInlineGap : textX
    const metaFirstLineLimit = badgeText ? textMaxWidth - badgeWidth - badgeInlineGap : textMaxWidth
    const metaLines = wrapTextLines(
      metaString,
      textMaxWidth,
      (s) => measure(s, itemsFontMeta, 0),
      metaFirstLineLimit,
    )

    const titleMetaGap = 1.5
    const textBlockHeight =
      titleLines.length * itemsTitleLineHeight +
      titleMetaGap +
      Math.max(1, metaLines.length) * itemsMetaLineHeight

    const innerHeight = Math.max(coverSize, textBlockHeight)
    const itemHeight = Math.ceil(innerHeight + itemPadY * 2)

    const coverX = itemX + itemPadX
    const coverY = cursorY + Math.round((itemHeight - coverSize) / 2)
    const textStartY = cursorY + (itemHeight - textBlockHeight) / 2
    const titleY = textStartY
    const metaY = titleY + titleLines.length * itemsTitleLineHeight + titleMetaGap

    const likeBadge = likeCount !== null
      ? {
          x: itemX + itemWidth - itemPadX - likeWidth,
          y: cursorY + itemHeight / 2,
          width: likeWidth,
          text: likeText,
        }
      : null

    items.push({
      id: entry.id,
      isAlbum,
      isDelegated: entryDelegated,
      coverUrl: entry.cover_url,
      x: itemX,
      y: cursorY,
      width: itemWidth,
      height: itemHeight,
      coverX,
      coverY,
      coverSize,
      textX,
      textMaxWidth,
      badgeText,
      badgeWidth,
      badgeHeight,
      titleY,
      titleLines,
      metaY,
      metaFirstLineX,
      metaLines,
      likeCount,
      likeBadge,
    })

    cursorY += itemHeight + itemGap
  }

  if (items.length > 0) cursorY -= itemGap

  const footerY = Math.ceil(cursorY + padBottom)
  const footerLeftMaxWidth = Math.max(120, contentWidth - footerRightWidth - 14)
  const footerLeftLines = wrapTextLines(footerLeftRaw, footerLeftMaxWidth, (s) => measure(s, footerFont, 0))
  const footerHeight = Math.max(30, Math.ceil(footerLeftLines.length * footerLineHeight + 14))
  const height = footerY + footerHeight

  return {
    kind: 'user-group',
    width,
    height,
    padX,
    contentWidth,
    seed,
    mode: data.mode,
    palette,
    nicknameX,
    nicknameY,
    nicknameMaxWidth: contentWidth,
    nicknameFont,
    nicknameLineHeight,
    nicknameLines,
    delegatedBadge,
    itemsFontTitle,
    itemsTitleLineHeight,
    itemsFontMeta,
    itemsMetaLineHeight,
    itemsFontLike,
    items,
    footerY,
    footerHeight,
    footerFont,
    footerLineHeight,
    footerLeftLines,
    footerRightText,
    footerRightWidth,
  }
}

/* ───────────────────────── Browser Canvas 2D Rendering Pipeline ───────────────────────── */

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  if (r <= 0) ctx.rect(x, y, w, h)
  else ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
}

function setCanvasFont(ctx: CanvasRenderingContext2D, font: string, letterSpacingPx = 0) {
  ctx.font = font
  if ('letterSpacing' in ctx) {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      letterSpacingPx ? `${letterSpacingPx}px` : '0px'
  }
}

function createCanvasMeasurer(ctx: CanvasRenderingContext2D): TextMeasurer {
  return (text, font, letterSpacingPx = 0) => {
    setCanvasFont(ctx, font, letterSpacingPx)
    return ctx.measureText(text).width
  }
}

async function ensureExportFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  try {
    await Promise.allSettled([
      document.fonts.load(`600 24px 'Unbounded'`, 'Музыка TrackAdvent'),
      document.fonts.load(`700 13px 'Unbounded'`, 't. trackadvent'),
      document.fonts.load(`400 15.5px 'Google Sans'`, 'Музыка каждого дня'),
      document.fonts.load(`600 15px 'Google Sans'`, 'Альбом треков'),
      document.fonts.load(`700 17px 'Google Sans'`, 'Публикации'),
    ])
    await document.fonts.ready
  } catch {
    /* proceed with fallback system fonts if font subsystem rejects */
  }
}

function upgradeExportCoverUrl(url: string): string {
  return url.replace(/\/\d+x\d+(?=($|[?#]))/, '/400x400')
}

async function loadSingleImage(src: string): Promise<HTMLImageElement | null> {
  return await new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

async function loadExportCover(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null
  const upgraded = upgradeExportCoverUrl(url)
  const first = await loadSingleImage(upgraded)
  if (first) return first
  if (upgraded !== url) return await loadSingleImage(url)
  return null
}

function drawCoverFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
  isAlbum: boolean,
  palette: TonalSpotPalette,
) {
  ctx.save()
  roundedRect(ctx, x, y, size, size, radius)
  ctx.fillStyle = palette.secondaryContainer
  ctx.fill()
  ctx.strokeStyle = palette.outlineVariant
  ctx.lineWidth = 1
  ctx.stroke()

  const cx = x + size / 2
  const cy = y + size / 2
  ctx.strokeStyle = palette.onSecondaryContainer
  ctx.fillStyle = palette.onSecondaryContainer
  ctx.lineWidth = 1.9
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (isAlbum) {
    ctx.beginPath()
    ctx.arc(cx, cy, 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, 3, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.arc(cx - 3.5, cy + 4.5, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx - 0.3, cy + 4.5)
    ctx.lineTo(cx - 0.3, cy - 6.5)
    ctx.lineTo(cx + 5.5, cy - 4.2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawSparkleIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx + r * 0.22, cy - r * 0.22, cx + r, cy)
  ctx.quadraticCurveTo(cx + r * 0.22, cy + r * 0.22, cx, cy + r)
  ctx.quadraticCurveTo(cx - r * 0.22, cy + r * 0.22, cx - r, cy)
  ctx.quadraticCurveTo(cx - r * 0.22, cy - r * 0.22, cx, cy - r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawHeartIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  const s = size
  ctx.beginPath()
  ctx.moveTo(cx, cy + s * 0.85)
  ctx.bezierCurveTo(cx - s * 1.15, cy + s * 0.1, cx - s * 1.1, cy - s * 0.95, cx, cy - s * 0.3)
  ctx.bezierCurveTo(cx + s * 1.1, cy - s * 0.95, cx + s * 1.15, cy + s * 0.1, cx, cy + s * 0.85)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  radius: number,
  palette: TonalSpotPalette,
  mode: ThemeMode,
  isDayCard: boolean,
) {
  roundedRect(ctx, 0, 0, width, height, radius)
  ctx.clip()

  ctx.fillStyle = isDayCard ? palette.surfaceContainerHigh : palette.surfaceContainerLow
  ctx.fillRect(0, 0, width, height)

  const primaryGlow = ctx.createRadialGradient(
    width * 0.92,
    height * 0.06,
    4,
    width * 0.92,
    height * 0.06,
    Math.max(width, height) * 0.72,
  )
  primaryGlow.addColorStop(0, palette.primaryContainer + (mode === 'dark' ? '66' : '8c'))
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
    tertiaryGlow.addColorStop(0, palette.tertiaryContainer + (mode === 'dark' ? '3a' : '4f'))
    tertiaryGlow.addColorStop(1, palette.tertiaryContainer + '00')
    ctx.fillStyle = tertiaryGlow
    ctx.fillRect(0, 0, width, height)
  }

  // Top MD3 primary accent bar
  ctx.fillStyle = palette.primary
  ctx.fillRect(0, 0, width, 4)
}

function drawCardOuterBorder(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  radius: number,
  palette: TonalSpotPalette,
) {
  roundedRect(ctx, 0.5, 0.5, width - 1, height - 1, Math.max(0, radius - 0.5))
  ctx.lineWidth = 1
  ctx.strokeStyle = palette.outlineVariant
  ctx.stroke()
}

function computeSafeScale(width: number, height: number): number {
  const maxAllowed = Math.floor(MAX_CANVAS_DIMENSION / Math.max(width, height))
  return Math.max(1.5, Math.min(DEFAULT_EXPORT_SCALE, maxAllowed || 1.5))
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Не удалось сформировать PNG-изображение'))),
      'image/png',
    )
  })
}

function triggerBlobDownload(blob: Blob, filename: string) {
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

/** Renders the standalone Day Information Card PNG blob. */
export async function renderDayCardPngBlob(data: DayCardExportData): Promise<Blob> {
  await ensureExportFontsLoaded()

  const probe = document.createElement('canvas')
  const probeCtx = probe.getContext('2d')
  if (!probeCtx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  const plan = layoutDayCardExport(data, createCanvasMeasurer(probeCtx))
  const scale = computeSafeScale(plan.width, plan.height)

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(plan.width * scale)
  canvas.height = Math.round(plan.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  ctx.scale(scale, scale)
  const radius = 20
  const { palette } = plan

  ctx.save()
  drawCardShell(ctx, plan.width, plan.height, radius, palette, plan.mode, true)

  // 1) Date pill
  roundedRect(ctx, plan.padX, plan.metaY, plan.datePillWidth, plan.datePillHeight, 999)
  ctx.fillStyle = palette.primaryContainer
  ctx.fill()
  ctx.strokeStyle = palette.outlineVariant
  ctx.lineWidth = 1
  ctx.stroke()

  setCanvasFont(ctx, plan.dateFont, 0.7)
  ctx.fillStyle = palette.onPrimaryContainer
  ctx.textBaseline = 'middle'
  ctx.fillText(plan.dateText, plan.padX + 11, plan.metaY + plan.datePillHeight * 0.52)

  // 2) Brand lockup (`t. trackadvent`) on top-right
  setCanvasFont(ctx, plan.brandFont, -0.25)
  const brandTextW = ctx.measureText(plan.brandText).width
  const markSize = 23
  const brandRight = plan.width - plan.padX
  const brandTextX = brandRight - brandTextW
  const markX = brandTextX - 7 - markSize
  const markY = plan.metaY + (plan.datePillHeight - markSize) / 2

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(markX, markY, markSize, markSize, [7, 7, 7, 2])
  ctx.fillStyle = palette.primary
  ctx.fill()
  setCanvasFont(ctx, `700 11.5px ${FONT_DISPLAY}`, 0)
  ctx.fillStyle = palette.onPrimary
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('t.', markX + markSize / 2, markY + markSize * 0.53)
  ctx.restore()

  setCanvasFont(ctx, plan.brandFont, -0.25)
  ctx.fillStyle = palette.onSurfaceVariant
  ctx.textBaseline = 'middle'
  ctx.fillText(plan.brandText, brandTextX, plan.metaY + plan.datePillHeight * 0.52)

  // 3) Optional custom day icon tile
  if (plan.icon && plan.iconBox) {
    roundedRect(ctx, plan.iconBox.x, plan.iconBox.y, plan.iconBox.size, plan.iconBox.size, 13)
    ctx.fillStyle = palette.secondaryContainer
    ctx.fill()
    ctx.strokeStyle = palette.outlineVariant
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.save()
    setCanvasFont(ctx, `400 22px ${FONT_BODY}`, 0)
    ctx.fillStyle = palette.onSecondaryContainer
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(plan.icon, plan.iconBox.x + plan.iconBox.size / 2, plan.iconBox.y + plan.iconBox.size * 0.54)
    ctx.restore()
  }

  // 4) Full-width editorial day title (`Unbounded`)
  setCanvasFont(ctx, plan.titleFont, plan.titleLetterSpacing)
  ctx.fillStyle = palette.onSurface
  ctx.textBaseline = 'middle'
  for (let i = 0; i < plan.titleLines.length; i++) {
    const ln = plan.titleLines[i]
    if (!ln) continue
    ctx.fillText(ln, plan.titleX, plan.titleY + i * plan.titleLineHeight + plan.titleLineHeight * 0.52)
  }

  // 5) Full-width day description (`Google Sans`, wrapping edge-to-edge with zero download button gap)
  if (plan.descriptionLines.length > 0) {
    setCanvasFont(ctx, plan.descriptionFont, 0)
    ctx.fillStyle = palette.onSurfaceVariant
    ctx.textBaseline = 'middle'
    for (let i = 0; i < plan.descriptionLines.length; i++) {
      const ln = plan.descriptionLines[i]
      if (!ln) continue
      ctx.fillText(
        ln,
        plan.descriptionX,
        plan.descriptionY + i * plan.descriptionLineHeight + plan.descriptionLineHeight * 0.52,
      )
    }
  }

  drawCardOuterBorder(ctx, plan.width, plan.height, radius, palette)
  ctx.restore()

  return await canvasToPngBlob(canvas)
}

/** Draws a precomputed User Group export layout onto any Canvas 2D context. */
export function drawUserGroupLayoutToContext(
  ctx: CanvasRenderingContext2D,
  plan: UserGroupExportLayout,
  covers: readonly (HTMLImageElement | null)[],
): void {
  const radius = 16
  const { palette } = plan

  ctx.save()
  drawCardShell(ctx, plan.width, plan.height, radius, palette, plan.mode, false)

  // 1) Author nickname (flush left, no avatar) + optional delegated attribution pill
  setCanvasFont(ctx, plan.nicknameFont, 0)
  ctx.fillStyle = palette.onSurface
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < plan.nicknameLines.length; i++) {
    ctx.fillText(
      plan.nicknameLines[i],
      plan.nicknameX,
      plan.nicknameY + i * plan.nicknameLineHeight + plan.nicknameLineHeight * 0.52,
    )
  }

  if (plan.delegatedBadge) {
    const b = plan.delegatedBadge
    roundedRect(ctx, b.x, b.y, b.width, b.height, 999)
    ctx.fillStyle = palette.tertiaryContainer
    ctx.fill()
    ctx.strokeStyle = palette.outlineVariant
    ctx.lineWidth = 1
    ctx.stroke()

    drawSparkleIcon(ctx, b.x + 10.5, b.y + b.height / 2, 3.8, palette.onTertiaryContainer)
    setCanvasFont(ctx, `600 10.5px ${FONT_BODY}`, 0)
    ctx.fillStyle = palette.onTertiaryContainer
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(b.text, b.x + 18, b.y + b.height * 0.52)
  }

  // 2) Compact saved-order track & album rows (no action buttons or external-link icons; static like count only if > 1)
  for (let idx = 0; idx < plan.items.length; idx++) {
    const item = plan.items[idx]
    const coverImg = covers[idx] ?? null
    const itemRadius = 10

    if (item.isAlbum) {
      const grad = ctx.createLinearGradient(item.x, item.y, item.x + item.width, item.y + item.height)
      grad.addColorStop(0, palette.secondaryContainer)
      grad.addColorStop(0.75, palette.surfaceContainerHigh)
      roundedRect(ctx, item.x, item.y, item.width, item.height, itemRadius)
      ctx.fillStyle = grad
      ctx.fill()
      ctx.strokeStyle = palette.outline
      ctx.lineWidth = 1
      ctx.stroke()
    } else {
      roundedRect(ctx, item.x, item.y, item.width, item.height, itemRadius)
      ctx.fillStyle = palette.surfaceContainer
      ctx.fill()
      ctx.strokeStyle = palette.outlineVariant
      ctx.lineWidth = 1
      ctx.stroke()
    }

    const coverRadius = 7
    if (item.isAlbum) {
      // Subtle layered album frame behind cover
      roundedRect(ctx, item.coverX + 2.5, item.coverY - 2.5, item.coverSize, item.coverSize, coverRadius)
      ctx.fillStyle = palette.surfaceContainer
      ctx.fill()
      ctx.strokeStyle = palette.outline
      ctx.lineWidth = 1
      ctx.stroke()
    }

    if (coverImg) {
      ctx.save()
      roundedRect(ctx, item.coverX, item.coverY, item.coverSize, item.coverSize, coverRadius)
      ctx.clip()
      ctx.drawImage(coverImg, item.coverX, item.coverY, item.coverSize, item.coverSize)
      ctx.restore()
    } else {
      drawCoverFallback(ctx, item.coverX, item.coverY, item.coverSize, coverRadius, item.isAlbum, palette)
    }

    setCanvasFont(ctx, plan.itemsFontTitle, 0)
    ctx.fillStyle = palette.onSurface
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < item.titleLines.length; i++) {
      ctx.fillText(
        item.titleLines[i],
        item.textX,
        item.titleY + i * plan.itemsTitleLineHeight + plan.itemsTitleLineHeight * 0.52,
      )
    }

    // Inline album / delegated badge on the metadata row (keeps album rows compact)
    if (item.badgeText) {
      const badgeY = item.metaY + (plan.itemsMetaLineHeight - item.badgeHeight) / 2
      roundedRect(ctx, item.textX, badgeY, item.badgeWidth, item.badgeHeight, 999)
      ctx.fillStyle = item.isAlbum ? palette.primary : palette.tertiaryContainer
      ctx.fill()
      setCanvasFont(ctx, `700 9px ${FONT_BODY}`, 0.4)
      ctx.fillStyle = item.isAlbum ? palette.onPrimary : palette.onTertiaryContainer
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(item.badgeText, item.textX + 5, badgeY + item.badgeHeight * 0.54)
    }

    setCanvasFont(ctx, plan.itemsFontMeta, 0)
    ctx.fillStyle = palette.onSurfaceVariant
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < item.metaLines.length; i++) {
      const lineX = i === 0 ? item.metaFirstLineX : item.textX
      ctx.fillText(
        item.metaLines[i],
        lineX,
        item.metaY + i * plan.itemsMetaLineHeight + plan.itemsMetaLineHeight * 0.52,
      )
    }

    // Static like count (only when like_count > 1; zero interactive button chrome, guaranteed legible contrast)
    if (item.likeBadge) {
      ctx.save()
      drawHeartIcon(ctx, item.likeBadge.x + 5, item.likeBadge.y, 4.6, palette.primary)
      setCanvasFont(ctx, plan.itemsFontLike, 0)
      ctx.fillStyle = item.isAlbum ? palette.onSecondaryContainer : palette.onSurface
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(item.likeBadge.text, item.likeBadge.x + 14, item.likeBadge.y + 0.5)
      ctx.restore()
    }
  }

  // 3) Editorial context footer strip
  ctx.fillStyle = palette.surfaceContainer
  ctx.fillRect(0, plan.footerY, plan.width, plan.footerHeight)
  ctx.strokeStyle = palette.outlineVariant
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, plan.footerY + 0.5)
  ctx.lineTo(plan.width, plan.footerY + 0.5)
  ctx.stroke()

  setCanvasFont(ctx, plan.footerFont, 0)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const footerTextHeight = plan.footerLeftLines.length * plan.footerLineHeight
  const footerStartY = plan.footerY + (plan.footerHeight - footerTextHeight) / 2

  ctx.fillStyle = palette.onSurfaceVariant
  for (let i = 0; i < plan.footerLeftLines.length; i++) {
    ctx.fillText(
      plan.footerLeftLines[i],
      plan.padX,
      footerStartY + i * plan.footerLineHeight + plan.footerLineHeight * 0.52,
    )
  }

  ctx.fillStyle = palette.primary
  const rightX = plan.width - plan.padX - plan.footerRightWidth
  ctx.fillText(plan.footerRightText, rightX, plan.footerY + plan.footerHeight * 0.52)

  drawCardOuterBorder(ctx, plan.width, plan.height, radius, palette)
  ctx.restore()
}

/** Renders the standalone User Daily Track/Album Collection PNG blob. */
export async function renderUserGroupPngBlob(data: UserGroupExportData): Promise<Blob> {
  await ensureExportFontsLoaded()

  const probe = document.createElement('canvas')
  const probeCtx = probe.getContext('2d')
  if (!probeCtx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  const plan = layoutUserGroupExport(data, createCanvasMeasurer(probeCtx))

  // Wait for all track/album cover artwork to finish loading in parallel before drawing
  const covers = await Promise.all(plan.items.map((item) => loadExportCover(item.coverUrl)))

  const scale = computeSafeScale(plan.width, plan.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(plan.width * scale)
  canvas.height = Math.round(plan.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Браузер не поддерживает Canvas 2D для экспорта PNG')

  ctx.scale(scale, scale)
  drawUserGroupLayoutToContext(ctx, plan, covers)

  return await canvasToPngBlob(canvas)
}

export async function downloadDayCardPng(data: DayCardExportData, filename?: string): Promise<void> {
  const blob = await renderDayCardPngBlob(data)
  triggerBlobDownload(blob, filename ?? `trackadvent-${data.date}.png`)
}

export async function downloadUserGroupPng(data: UserGroupExportData, filename?: string): Promise<void> {
  const blob = await renderUserGroupPngBlob(data)
  const slug = safeFilenameSlug(data.group.nickname)
  triggerBlobDownload(blob, filename ?? `trackadvent-${data.date}-${slug}.png`)
}

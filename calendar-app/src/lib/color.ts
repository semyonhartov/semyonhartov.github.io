import type { ThemeMode } from './types'

/** Surface colours (must match --surface in styles.css); used to guarantee readable accent text. */
export const SURFACE: Record<ThemeMode, string> = { light: '#ffffff', dark: '#22343e' }
const SEASON = { winter: '#4f98bf', spring: '#4f9a6b', summer: '#c27a2c', autumn: '#b86a52' }

export function seasonAccent(date: string): string {
  const m = Number(date.slice(5, 7))
  return m === 12 || m <= 2 ? SEASON.winter : m <= 5 ? SEASON.spring : m <= 8 ? SEASON.summer : SEASON.autumn
}

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

type RGB = [number, number, number]
function toRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function toHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
}
/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
function mix(a: string, b: string, t: number): string {
  const ca = toRgb(a), cb = toRgb(b)
  return toHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * t) as RGB)
}

/** Text colour that is readable on top of the accent (white or near-black, whichever contrasts more). */
export function onAccent(accent: string): string {
  return contrast(accent, '#ffffff') >= contrast(accent, '#000000') ? '#ffffff' : '#000000'
}

/** Variant of the accent that reaches ≥4.5:1 against the surface — for text and icons on cards. */
export function accentText(accent: string, mode: ThemeMode): string {
  const surface = SURFACE[mode]
  const target = mode === 'light' ? '#000000' : '#ffffff'
  let out = accent
  for (let t = 0; t <= 1 && contrast(out, surface) < 4.5; t += 0.05) out = mix(accent, target, t)
  return out
}

/** Inline CSS variables that retint a subtree (calendar cell, day popup, …) to a custom accent. */
export function accentStyle(accent: string | null | undefined, mode: ThemeMode, fallback: string): Record<string, string> {
  const base = isHex(accent) ? accent : fallback
  return { '--accent': base, '--accent-deep': accentText(base, mode), '--on-accent': onAccent(base) }
}

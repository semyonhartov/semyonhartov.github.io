import {
  argbFromHex,
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
  SchemeTonalSpot,
} from '@material/material-color-utilities'
import type { ThemeMode } from './types'

const SEASON = { winter: '#4f98bf', spring: '#4f9a6b', summer: '#c27a2c', autumn: '#b86a52' }

export function seasonAccent(date: string): string {
  const m = Number(date.slice(5, 7))
  return m === 12 || m <= 2 ? SEASON.winter : m <= 5 ? SEASON.spring : m <= 8 ? SEASON.summer : SEASON.autumn
}

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export interface TonalSpotPalette {
  seed: string
  mode: ThemeMode
  primary: string
  onPrimary: string
  primaryContainer: string
  onPrimaryContainer: string
  secondary: string
  onSecondary: string
  secondaryContainer: string
  onSecondaryContainer: string
  tertiary: string
  onTertiary: string
  tertiaryContainer: string
  onTertiaryContainer: string
  surface: string
  surfaceDim: string
  surfaceBright: string
  surfaceContainerLowest: string
  surfaceContainerLow: string
  surfaceContainer: string
  surfaceContainerHigh: string
  surfaceContainerHighest: string
  onSurface: string
  onSurfaceVariant: string
  outline: string
  outlineVariant: string
  error: string
  onError: string
  errorContainer: string
  onErrorContainer: string
  scrim: string
}

const paletteCache = new Map<string, TonalSpotPalette>()

/**
 * Generates an authentic Material Design 3 Tonal Spot palette in HCT color space
 * from any `#rrggbb` accent seed color and theme mode (`light` | `dark`).
 */
export function generateTonalSpotPalette(seedHex: string, mode: ThemeMode): TonalSpotPalette {
  const normalized = isHex(seedHex) ? seedHex.toLowerCase() : SEASON.winter
  const cacheKey = `${normalized}:${mode}`
  const cached = paletteCache.get(cacheKey)
  if (cached) return cached

  const hct = Hct.fromInt(argbFromHex(normalized))
  const scheme = new SchemeTonalSpot(hct, mode === 'dark', 0)
  const hex = (dc: { getArgb: (s: SchemeTonalSpot) => number }) => hexFromArgb(dc.getArgb(scheme)).toLowerCase()

  const palette: TonalSpotPalette = {
    seed: normalized,
    mode,
    primary: hex(MaterialDynamicColors.primary),
    onPrimary: hex(MaterialDynamicColors.onPrimary),
    primaryContainer: hex(MaterialDynamicColors.primaryContainer),
    onPrimaryContainer: hex(MaterialDynamicColors.onPrimaryContainer),
    secondary: hex(MaterialDynamicColors.secondary),
    onSecondary: hex(MaterialDynamicColors.onSecondary),
    secondaryContainer: hex(MaterialDynamicColors.secondaryContainer),
    onSecondaryContainer: hex(MaterialDynamicColors.onSecondaryContainer),
    tertiary: hex(MaterialDynamicColors.tertiary),
    onTertiary: hex(MaterialDynamicColors.onTertiary),
    tertiaryContainer: hex(MaterialDynamicColors.tertiaryContainer),
    onTertiaryContainer: hex(MaterialDynamicColors.onTertiaryContainer),
    surface: hex(MaterialDynamicColors.surface),
    surfaceDim: hex(MaterialDynamicColors.surfaceDim),
    surfaceBright: hex(MaterialDynamicColors.surfaceBright),
    surfaceContainerLowest: hex(MaterialDynamicColors.surfaceContainerLowest),
    surfaceContainerLow: hex(MaterialDynamicColors.surfaceContainerLow),
    surfaceContainer: hex(MaterialDynamicColors.surfaceContainer),
    surfaceContainerHigh: hex(MaterialDynamicColors.surfaceContainerHigh),
    surfaceContainerHighest: hex(MaterialDynamicColors.surfaceContainerHighest),
    onSurface: hex(MaterialDynamicColors.onSurface),
    onSurfaceVariant: hex(MaterialDynamicColors.onSurfaceVariant),
    outline: hex(MaterialDynamicColors.outline),
    outlineVariant: hex(MaterialDynamicColors.outlineVariant),
    error: hex(MaterialDynamicColors.error),
    onError: hex(MaterialDynamicColors.onError),
    errorContainer: hex(MaterialDynamicColors.errorContainer),
    onErrorContainer: hex(MaterialDynamicColors.onErrorContainer),
    scrim: hex(MaterialDynamicColors.scrim),
  }

  paletteCache.set(cacheKey, palette)
  return palette
}

/** Original global website card surfaces (`--surface` in light & dark modes). */
export const SURFACE: Record<ThemeMode, string> = {
  light: '#ffffff',
  dark: '#22343e',
}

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

/** Text colour readable directly on top of an arbitrary hex fill. */
export function onAccent(accent: string): string {
  return contrast(accent, '#ffffff') >= contrast(accent, '#000000') ? '#ffffff' : '#000000'
}

/** Ensures >= 4.5:1 WCAG AA contrast for accent text against a given surface (defaults to global `--surface`). */
export function accentText(accent: string, mode: ThemeMode, surfaceOverride?: string): string {
  const normalized = isHex(accent) ? accent.toLowerCase() : SEASON.winter
  const surface = surfaceOverride ?? SURFACE[mode]
  const base = surfaceOverride ? generateTonalSpotPalette(normalized, mode).primary : normalized
  if (contrast(base, surface) >= 4.5) return base
  const target = mode === 'light' ? '#000000' : '#ffffff'
  let out = base
  for (let t = 0.05; t <= 1 && contrast(out, surface) < 4.5; t += 0.05) out = mix(base, target, t)
  return out
}

/**
 * Global seasonal accent tokens for `.app` (homepage, header, global modals, and main calendar).
 * Never mutates global page/card surfaces and never depends on any selected day's accent color.
 */
export function globalAccentStyle(seasonalSeed: string, mode: ThemeMode): Record<string, string> {
  const base = isHex(seasonalSeed) ? seasonalSeed.toLowerCase() : SEASON.winter
  return {
    '--accent': base,
    '--accent-deep': accentText(base, mode, SURFACE[mode]),
    '--on-accent': onAccent(base),
  }
}

/**
 * Scoped custom-accent tokens for an individual `.day.has-accent` cell inside the main calendar grid.
 * Keeps the main calendar's own surfaces intact while tinting only that specific day chip.
 */
export function cellAccentStyle(accent: string | null | undefined, mode: ThemeMode, fallback: string): Record<string, string> {
  const base = isHex(accent) ? accent.toLowerCase() : fallback.toLowerCase()
  const surface = SURFACE[mode]
  return {
    '--cell-accent': base,
    '--cell-accent-deep': accentText(base, mode, surface),
    '--cell-accent-soft': mix(surface, base, mode === 'dark' ? 0.24 : 0.14),
    '--cell-accent-line': mix(mode === 'dark' ? '#3a5460' : '#d3e2ea', base, 0.45),
  }
}

/**
 * Generates the complete set of Material Design 3 Tonal Spot CSS custom properties
 * scoped strictly to an individual calendar day card container (`.day-panel`).
 */
export function dayTonalSpotStyle(accent: string | null | undefined, mode: ThemeMode, fallback: string): Record<string, string> {
  const seed = isHex(accent) ? accent.toLowerCase() : fallback.toLowerCase()
  const p = generateTonalSpotPalette(seed, mode)
  const readablePrimary = accentText(seed, mode, p.surfaceContainer)

  return {
    '--accent-seed': seed,
    '--md-primary': p.primary,
    '--md-on-primary': p.onPrimary,
    '--md-primary-container': p.primaryContainer,
    '--md-on-primary-container': p.onPrimaryContainer,
    '--md-secondary': p.secondary,
    '--md-on-secondary': p.onSecondary,
    '--md-secondary-container': p.secondaryContainer,
    '--md-on-secondary-container': p.onSecondaryContainer,
    '--md-tertiary': p.tertiary,
    '--md-on-tertiary': p.tertiaryContainer ? p.onTertiary : onAccent(p.tertiary),
    '--md-tertiary-container': p.tertiaryContainer,
    '--md-on-tertiary-container': p.onTertiaryContainer,
    '--md-surface': p.surface,
    '--md-surface-dim': p.surfaceDim,
    '--md-surface-bright': p.surfaceBright,
    '--md-surface-container-lowest': p.surfaceContainerLowest,
    '--md-surface-container-low': p.surfaceContainerLow,
    '--md-surface-container': p.surfaceContainer,
    '--md-surface-container-high': p.surfaceContainerHigh,
    '--md-surface-container-highest': p.surfaceContainerHighest,
    '--md-on-surface': p.onSurface,
    '--md-on-surface-variant': p.onSurfaceVariant,
    '--md-outline': p.outline,
    '--md-outline-variant': p.outlineVariant,
    '--md-error': p.error,
    '--md-on-error': p.onError,
    '--md-error-container': p.errorContainer,
    '--md-on-error-container': p.onErrorContainer,

    // Scoped semantic aliases inside the day card subtree only
    '--accent': p.primary,
    '--accent-deep': readablePrimary,
    '--on-accent': p.onPrimary,
    '--accent-soft': p.primaryContainer,
    '--on-accent-soft': p.onPrimaryContainer,
    '--accent-line': p.outline,
  }
}

/** Alias preserved for day-scoped MD3 Tonal Spot custom properties. */
export const accentStyle = dayTonalSpotStyle

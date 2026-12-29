import {
  argbFromHex,
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
  SchemeTonalSpot,
} from '@material/material-color-utilities';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface SeasonConfig {
  id: Season;
  seed: string;
  companionSeed: string;
  labelRu: string;
  monthsRu: string;
  icon: string;
}

export const SEASON_ORDER: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'] as const;

export const SEASON_META: Record<Season, SeasonConfig> = {
  winter: {
    id: 'winter',
    seed: '#0284C7',
    companionSeed: '#38BDF8',
    labelRu: 'Зима',
    monthsRu: 'Дек – Фев',
    icon: 'ac_unit',
  },
  spring: {
    id: 'spring',
    seed: '#22C55E',
    companionSeed: '#8B5CF6',
    labelRu: 'Весна',
    monthsRu: 'Мар – Май',
    icon: 'eco',
  },
  summer: {
    id: 'summer',
    seed: '#14B8A6',
    companionSeed: '#F59E0B',
    labelRu: 'Лето',
    monthsRu: 'Июн – Авг',
    icon: 'wb_sunny',
  },
  autumn: {
    id: 'autumn',
    seed: '#EA580C',
    companionSeed: '#EA580C',
    labelRu: 'Осень',
    monthsRu: 'Сен – Ноя',
    icon: 'park',
  },
};

export interface M3PaletteTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  scrim: string;
  shadow: string;
  surfaceTint: string;
}

const CSS_TOKEN_MAP: ReadonlyArray<readonly [keyof M3PaletteTokens, string]> = [
  ['primary', '--md-sys-color-primary'],
  ['onPrimary', '--md-sys-color-on-primary'],
  ['primaryContainer', '--md-sys-color-primary-container'],
  ['onPrimaryContainer', '--md-sys-color-on-primary-container'],
  ['secondary', '--md-sys-color-secondary'],
  ['onSecondary', '--md-sys-color-on-secondary'],
  ['secondaryContainer', '--md-sys-color-secondary-container'],
  ['onSecondaryContainer', '--md-sys-color-on-secondary-container'],
  ['tertiary', '--md-sys-color-tertiary'],
  ['onTertiary', '--md-sys-color-on-tertiary'],
  ['tertiaryContainer', '--md-sys-color-tertiary-container'],
  ['onTertiaryContainer', '--md-sys-color-on-tertiary-container'],
  ['error', '--md-sys-color-error'],
  ['onError', '--md-sys-color-on-error'],
  ['errorContainer', '--md-sys-color-error-container'],
  ['onErrorContainer', '--md-sys-color-on-error-container'],
  ['background', '--md-sys-color-background'],
  ['onBackground', '--md-sys-color-on-background'],
  ['surface', '--md-sys-color-surface'],
  ['surfaceDim', '--md-sys-color-surface-dim'],
  ['surfaceBright', '--md-sys-color-surface-bright'],
  ['surfaceContainerLowest', '--md-sys-color-surface-container-lowest'],
  ['surfaceContainerLow', '--md-sys-color-surface-container-low'],
  ['surfaceContainer', '--md-sys-color-surface-container'],
  ['surfaceContainerHigh', '--md-sys-color-surface-container-high'],
  ['surfaceContainerHighest', '--md-sys-color-surface-container-highest'],
  ['onSurface', '--md-sys-color-on-surface'],
  ['surfaceVariant', '--md-sys-color-surface-variant'],
  ['onSurfaceVariant', '--md-sys-color-on-surface-variant'],
  ['outline', '--md-sys-color-outline'],
  ['outlineVariant', '--md-sys-color-outline-variant'],
  ['inverseSurface', '--md-sys-color-inverse-surface'],
  ['inverseOnSurface', '--md-sys-color-inverse-on-surface'],
  ['inversePrimary', '--md-sys-color-inverse-primary'],
  ['scrim', '--md-sys-color-scrim'],
  ['shadow', '--md-sys-color-shadow'],
  ['surfaceTint', '--md-sys-color-surface-tint'],
];

const paletteCache = new Map<string, M3PaletteTokens>();

export function detectSeason(date: Date = new Date()): Season {
  let month = date.getMonth() + 1;
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Moscow',
      month: 'numeric',
    }).format(date);
    const parsed = Number(formatted);
    if (parsed >= 1 && parsed <= 12) {
      month = parsed;
    }
  } catch {
    // Fallback to local Date month when Intl timezone database is unavailable.
  }

  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

export function generateM3Palette(seedHex: string, mode: ResolvedTheme): M3PaletteTokens {
  const normalized = /^#[0-9a-f]{6}$/i.test(seedHex)
    ? seedHex.toLowerCase()
    : SEASON_META.winter.seed.toLowerCase();
  const cacheKey = `${normalized}:${mode}`;
  const cached = paletteCache.get(cacheKey);
  if (cached) return cached;

  const hct = Hct.fromInt(argbFromHex(normalized));
  const scheme = new SchemeTonalSpot(hct, mode === 'dark', 0.0);
  const hex = (dc: { getArgb: (s: SchemeTonalSpot) => number }): string =>
    hexFromArgb(dc.getArgb(scheme)).toLowerCase();

  const tokens: M3PaletteTokens = {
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
    error: hex(MaterialDynamicColors.error),
    onError: hex(MaterialDynamicColors.onError),
    errorContainer: hex(MaterialDynamicColors.errorContainer),
    onErrorContainer: hex(MaterialDynamicColors.onErrorContainer),
    background: hex(MaterialDynamicColors.background),
    onBackground: hex(MaterialDynamicColors.onBackground),
    surface: hex(MaterialDynamicColors.surface),
    surfaceDim: hex(MaterialDynamicColors.surfaceDim),
    surfaceBright: hex(MaterialDynamicColors.surfaceBright),
    surfaceContainerLowest: hex(MaterialDynamicColors.surfaceContainerLowest),
    surfaceContainerLow: hex(MaterialDynamicColors.surfaceContainerLow),
    surfaceContainer: hex(MaterialDynamicColors.surfaceContainer),
    surfaceContainerHigh: hex(MaterialDynamicColors.surfaceContainerHigh),
    surfaceContainerHighest: hex(MaterialDynamicColors.surfaceContainerHighest),
    onSurface: hex(MaterialDynamicColors.onSurface),
    surfaceVariant: hex(MaterialDynamicColors.surfaceVariant),
    onSurfaceVariant: hex(MaterialDynamicColors.onSurfaceVariant),
    outline: hex(MaterialDynamicColors.outline),
    outlineVariant: hex(MaterialDynamicColors.outlineVariant),
    inverseSurface: hex(MaterialDynamicColors.inverseSurface),
    inverseOnSurface: hex(MaterialDynamicColors.inverseOnSurface),
    inversePrimary: hex(MaterialDynamicColors.inversePrimary),
    scrim: hex(MaterialDynamicColors.scrim),
    shadow: hex(MaterialDynamicColors.shadow),
    surfaceTint: hex(MaterialDynamicColors.surfaceTint),
  };

  paletteCache.set(cacheKey, tokens);
  return tokens;
}

export function applyM3PaletteToRoot(
  tokens: M3PaletteTokens,
  mode: ResolvedTheme,
  season: Season,
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!root) return;

  root.dataset.theme = mode;
  root.dataset.season = season;
  root.style.colorScheme = mode;

  for (const [key, cssVar] of CSS_TOKEN_MAP) {
    root.style.setProperty(cssVar, tokens[key]);
  }

  if (typeof document !== 'undefined') {
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = tokens.surface;
    }
  }
}

function relativeLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((value) => {
    const srgb = value / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(hexA: string, hexB: string): number {
  const [hi, lo] = [relativeLuminance(hexA), relativeLuminance(hexB)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

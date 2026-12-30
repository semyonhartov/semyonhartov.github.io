import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyM3PaletteToRoot,
  detectSeason,
  generateM3Palette,
  SEASON_META,
  SEASON_ORDER,
  type M3PaletteTokens,
  type ResolvedTheme,
  type Season,
  type ThemePreference,
} from './seasonal';

export { SEASON_META, SEASON_ORDER };
export type { M3PaletteTokens, ResolvedTheme, Season, ThemePreference };

const STORAGE_KEY = 'hartov-theme-preference';
const LEGACY_STORAGE_KEY = 'theme-preference';
const PREFERENCE_CYCLE: readonly ThemePreference[] = ['system', 'light', 'dark'];

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  autoSeason: Season;
  season: Season;
  seasonOverride: Season | null;
  tokens: M3PaletteTokens;
  setPreference: (next: ThemePreference) => void;
  cyclePreference: () => void;
  setSeasonOverride: (next: Season | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw === 'system' || raw === 'light' || raw === 'dark') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in private contexts.
  }
  return 'system';
}

function readSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(readSystemTheme);
  const [autoSeason] = useState<Season>(() => detectSeason());
  const [seasonOverride, setSeasonOverride] = useState<Season | null>(null);

  const resolvedTheme: ResolvedTheme = preference === 'system' ? systemTheme : preference;
  const season: Season = seasonOverride ?? autoSeason;

  const tokens = useMemo(
    () => generateM3Palette(SEASON_META[season].seed, resolvedTheme),
    [season, resolvedTheme],
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useLayoutEffect(() => {
    applyM3PaletteToRoot(tokens, resolvedTheme, season);
  }, [tokens, resolvedTheme, season]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const cyclePreference = useCallback(() => {
    setPreferenceState((current) => {
      const next = PREFERENCE_CYCLE[(PREFERENCE_CYCLE.indexOf(current) + 1) % PREFERENCE_CYCLE.length];
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors.
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedTheme,
      autoSeason,
      season,
      seasonOverride,
      tokens,
      setPreference,
      cyclePreference,
      setSeasonOverride,
    }),
    [preference, resolvedTheme, autoSeason, season, seasonOverride, tokens, setPreference, cyclePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

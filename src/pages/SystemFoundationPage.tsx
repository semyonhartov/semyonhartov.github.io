import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { M3_SPRING_SNAPPY } from '../shared/theme/motion';
import {
  SEASON_META,
  SEASON_ORDER,
  useTheme,
  type ThemePreference,
} from '../shared/theme/ThemeProvider';
import { Icon } from '../shared/ui/Icon';

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: string;
}> = [
  { value: 'system', label: 'Системная', icon: 'contrast' },
  { value: 'light', label: 'Светлая', icon: 'light_mode' },
  { value: 'dark', label: 'Тёмная', icon: 'dark_mode' },
];

const SITE_ROUTES = [
  { path: '/', label: 'Главная', icon: 'home', stage: 'Этап 3' },
  { path: '/news', label: 'Новости', icon: 'newspaper', stage: 'Этап 3' },
  { path: '/projects', label: 'Проекты', icon: 'deployed_code', stage: 'Этап 3' },
  { path: '/creative', label: 'Творчество', icon: 'palette', stage: 'Этап 3' },
  { path: '/energy', label: 'Энергетики', icon: 'bolt', stage: 'Этап 3' },
  { path: '/links', label: 'Ссылки', icon: 'link', stage: 'Этап 3' },
  { path: '/about', label: 'О себе', icon: 'person', stage: 'Этап 3' },
  { path: '/admin', label: 'Админка', icon: 'admin_panel_settings', stage: 'Этап 4' },
] as const;

const SUBPROJECT_ROUTES = [
  {
    path: '/trackadvent',
    label: 'TrackAdvent',
    detail: 'Музыкальный календарь (логика сохранена в src/apps/trackadvent)',
    icon: 'calendar_month',
  },
  {
    path: '/roulette',
    label: 'MusRoulette',
    detail: 'Музыкальная рулетка (логика сохранена в src/apps/roulette)',
    icon: 'casino',
  },
  {
    path: '/_template',
    label: 'Шаблон /_template',
    detail: 'Заготовка нового подпроекта (в production редирект на /)',
    icon: 'widgets',
  },
] as const;

export function SystemFoundationPage() {
  const { pathname } = useLocation();
  const {
    preference,
    resolvedTheme,
    autoSeason,
    season,
    seasonOverride,
    tokens,
    setPreference,
    setSeasonOverride,
  } = useTheme();

  const surfaceRamp = [
    { label: 'Surface', token: '--md-sys-color-surface', bg: tokens.surface, fg: tokens.onSurface },
    {
      label: 'Container Low',
      token: '--md-sys-color-surface-container-low',
      bg: tokens.surfaceContainerLow,
      fg: tokens.onSurface,
    },
    {
      label: 'Container',
      token: '--md-sys-color-surface-container',
      bg: tokens.surfaceContainer,
      fg: tokens.onSurface,
    },
    {
      label: 'Container High',
      token: '--md-sys-color-surface-container-high',
      bg: tokens.surfaceContainerHigh,
      fg: tokens.onSurface,
    },
    {
      label: 'Container Highest',
      token: '--md-sys-color-surface-container-highest',
      bg: tokens.surfaceContainerHighest,
      fg: tokens.onSurface,
    },
  ];

  const roleSwatches = [
    { label: 'Primary', bg: tokens.primary, fg: tokens.onPrimary },
    { label: 'Primary Container', bg: tokens.primaryContainer, fg: tokens.onPrimaryContainer },
    { label: 'Secondary', bg: tokens.secondary, fg: tokens.onSecondary },
    { label: 'Tertiary', bg: tokens.tertiary, fg: tokens.onTertiary },
  ];

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface">
      <div className="mx-auto flex max-w-[var(--md-sys-layout-max-width)] flex-col gap-5 px-[var(--md-sys-layout-gutter)] py-6 md:py-8">
        {/* Top bar — compact Dux Shell density */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
              <Icon name="hub" filled size={22} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold text-on-surface">hartov.ru</div>
              <div className="text-xs text-on-surface-variant">
                Этап 1: фундамент M3 Expressive и монорепозиторий
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-m3-sm bg-surface-container-high px-3 py-1.5 font-mono text-xs text-on-surface-variant">
              <Icon name="route" size={16} />
              <span>{pathname}</span>
            </span>

            {/* Manual Theme Switcher */}
            <div
              className="inline-flex items-center rounded-m3-full bg-surface-container p-1"
              role="radiogroup"
              aria-label="Выбор темы оформления"
            >
              {THEME_OPTIONS.map((opt) => {
                const active = preference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPreference(opt.value)}
                    className={`relative inline-flex items-center gap-1.5 rounded-m3-full px-3 py-1.5 text-xs font-medium transition-[color,border-radius] duration-150 active:rounded-m3-sm ${
                      active ? 'text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="theme-pill"
                        transition={M3_SPRING_SNAPPY}
                        className="absolute inset-0 rounded-m3-full bg-primary"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon name={opt.icon} filled={active} size={16} />
                      <span>{opt.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Asymmetric 12-col Bento grid */}
        <main className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Seasonal M3 Tonal Palette Workbench */}
          <section className="flex flex-col gap-5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold text-on-surface md:text-3xl">
                  Сезонная палитра M3
                </h1>
                <p className="mt-1.5 max-w-[58ch] text-sm text-on-surface-variant">
                  Динамическая генерация тонов в пространстве HCT (SchemeTonalSpot). Активный сезон:{' '}
                  <strong className="font-medium text-on-surface">
                    {SEASON_META[season].labelRu}
                  </strong>{' '}
                  ({SEASON_META[season].monthsRu}), режим:{' '}
                  <strong className="font-medium text-on-surface">
                    {resolvedTheme === 'dark' ? 'тёмный' : 'светлый'}
                  </strong>
                  .
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-m3-sm bg-secondary-container px-3 py-1.5 font-mono text-xs font-medium text-on-secondary-container">
                <Icon name={SEASON_META[season].icon} size={16} />
                <span>{SEASON_META[season].seed}</span>
              </span>
            </div>

            {/* Seasonal preview selector (session-only override) */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Предпросмотр сезонной палитры">
              <button
                type="button"
                onClick={() => setSeasonOverride(null)}
                className={`inline-flex items-center gap-1.5 rounded-m3-full px-3.5 py-2 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
                  seasonOverride === null
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Icon name="schedule" filled={seasonOverride === null} size={16} />
                <span>Авто ({SEASON_META[autoSeason].labelRu})</span>
              </button>
              {SEASON_ORDER.map((item) => {
                const meta = SEASON_META[item];
                const selected = seasonOverride === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSeasonOverride(item)}
                    className={`inline-flex items-center gap-1.5 rounded-m3-full px-3.5 py-2 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
                      selected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <Icon name={meta.icon} filled={selected} size={16} />
                    <span>{meta.labelRu}</span>
                  </button>
                );
              })}
            </div>

            {/* Tonal Surface Elevation Steps */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {surfaceRamp.map((step) => (
                <div
                  key={step.token}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-m3-md border border-outline-variant p-3"
                  style={{ backgroundColor: step.bg, color: step.fg }}
                >
                  <span className="text-xs font-medium leading-snug">{step.label}</span>
                  <span className="font-mono text-[11px] opacity-80">{step.bg}</span>
                </div>
              ))}
            </div>

            {/* Semantic Role Swatches */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {roleSwatches.map((swatch) => (
                <div
                  key={swatch.label}
                  className="flex min-w-0 flex-col justify-between gap-3 rounded-m3-md p-3"
                  style={{ backgroundColor: swatch.bg, color: swatch.fg }}
                >
                  <span className="text-xs font-medium">{swatch.label}</span>
                  <span className="font-mono text-[11px] opacity-90">{swatch.bg}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Right Column: Typography & Subprojects / SPA Routes */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Типографика и иконки
                </h2>
                <span className="inline-flex items-center gap-1 rounded-m3-sm bg-tertiary-container px-2.5 py-1 text-xs font-medium text-on-tertiary-container">
                  <Icon name="text_fields" size={15} />
                  <span>Unbounded + Google Sans</span>
                </span>
              </div>
              <p className="text-sm text-on-surface-variant">
                Заголовки набраны гарнитурой Unbounded с плотным межбуквенным трекингом, интерфейсный текст и
                подписи используют Google Sans, а вся системная графика рендерится через Material Symbols Rounded.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['home', 'newspaper', 'deployed_code', 'palette', 'bolt', 'link', 'person', 'tune'].map(
                  (glyph) => (
                    <span
                      key={glyph}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-m3-sm bg-surface-container-high text-on-surface"
                      title={glyph}
                    >
                      <Icon name={glyph} size={20} />
                    </span>
                  ),
                )}
              </div>
            </section>

            <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
              <h2 className="mb-3 font-display text-base font-semibold text-on-surface">
                Подпроекты и бэкапы в src/apps/
              </h2>
              <div className="flex flex-col gap-2">
                {SUBPROJECT_ROUTES.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="flex items-center gap-3 rounded-m3-md bg-surface-container px-3.5 py-3 text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-sm bg-primary-container text-on-primary-container">
                      <Icon name={item.icon} size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-on-surface">{item.label}</span>
                      <span className="block truncate text-xs text-on-surface-variant">{item.detail}</span>
                    </span>
                    <Icon name="chevron_right" size={18} className="text-on-surface-variant" />
                  </Link>
                ))}
              </div>
            </section>
          </div>

          {/* SPA Route Map */}
          <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 lg:col-span-12">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-on-surface">
                Карта SPA-маршрутов hartov.ru
              </h2>
              <span className="text-xs text-on-surface-variant">
                Прямые переходы на GitHub Pages обслуживаются через dist/404.html
              </span>
            </div>
            <nav aria-label="Карта маршрутов SPA" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
              {SITE_ROUTES.map((route) => {
                const isCurrent = pathname === route.path;
                return (
                  <Link
                    key={route.path}
                    to={route.path}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`flex flex-col gap-1.5 rounded-m3-md px-3 py-2.5 text-left transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
                      isCurrent
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                    }`}
                  >
                    <Icon name={route.icon} filled={isCurrent} size={18} />
                    <span className="text-xs font-medium">{route.label}</span>
                    <span className="font-mono text-[11px] opacity-75">{route.stage}</span>
                  </Link>
                );
              })}
            </nav>
          </section>
        </main>
      </div>
    </div>
  );
}

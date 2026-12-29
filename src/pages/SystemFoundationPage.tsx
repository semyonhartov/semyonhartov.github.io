import { Link, useLocation } from 'react-router-dom';
import { SEASON_META, SEASON_ORDER, useTheme } from '../shared/theme/ThemeProvider';
import { Icon } from '../shared/ui/Icon';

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
    detail: 'Заготовка с SubprojectShell и защитой маршрута',
    icon: 'widgets',
  },
] as const;

export function SystemFoundationPage() {
  const { pathname } = useLocation();
  const { resolvedTheme, autoSeason, season, seasonOverride, tokens, setSeasonOverride } = useTheme();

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
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Seasonal M3 Tonal Palette Workbench */}
      <section className="flex min-w-0 flex-col gap-5 rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-on-surface sm:text-2xl">
              Сезонная палитра M3
            </h1>
            <p className="mt-1.5 max-w-[56ch] text-sm text-on-surface-variant">
              Активный маршрут: <code className="font-mono text-xs text-on-surface">{pathname}</code>.
              Сезон:{' '}
              <strong className="font-medium text-on-surface">{SEASON_META[season].labelRu}</strong>{' '}
              ({SEASON_META[season].monthsRu}), режим:{' '}
              <strong className="font-medium text-on-surface">
                {resolvedTheme === 'dark' ? 'тёмный' : 'светлый'}
              </strong>
              .
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-m3-sm bg-secondary-container px-3 py-1.5 font-mono text-xs font-medium text-on-secondary-container">
            <Icon name={SEASON_META[season].icon} size={16} />
            <span>{SEASON_META[season].seed}</span>
          </span>
        </div>

        {/* Seasonal preview selector (session-only override) */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Предпросмотр сезонной палитры"
        >
          <button
            type="button"
            onClick={() => setSeasonOverride(null)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full px-3.5 py-2 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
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
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-m3-full px-3.5 py-2 text-xs font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-sm ${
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {surfaceRamp.map((step) => (
            <div
              key={step.token}
              className="flex min-w-0 flex-col justify-between gap-3 rounded-m3-md border border-outline-variant p-3"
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

      {/* Right Column: Typography & Preserved Subprojects */}
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
        <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-on-surface">
              Типографика и иконки
            </h2>
            <span className="inline-flex items-center gap-1 rounded-m3-sm bg-tertiary-container px-2.5 py-1 text-xs font-medium text-on-tertiary-container">
              <Icon name="text_fields" size={15} />
              <span>Unbounded + Google Sans</span>
            </span>
          </div>
          <p className="text-sm text-on-surface-variant">
            Оболочка MainShell и виджет ProfileMenu подключены. Содержимое разделов Главная, Новости,
            Проекты, Творчество, Энергетики, Ссылки и О себе будет собрано на Этапе 3.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {['home', 'newspaper', 'deployed_code', 'palette', 'bolt', 'bookmarks', 'person', 'tune'].map(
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

        <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <h2 className="mb-3 font-display text-base font-semibold text-on-surface">
            Подпроекты и шаблон
          </h2>
          <div className="flex flex-col gap-2">
            {SUBPROJECT_ROUTES.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="flex min-h-[56px] items-center gap-3 rounded-m3-md bg-surface-container px-3.5 py-3 text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-sm"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-sm bg-primary-container text-on-primary-container">
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-on-surface">{item.label}</span>
                  <span className="block truncate text-xs text-on-surface-variant">{item.detail}</span>
                </span>
                <Icon name="chevron_right" size={18} className="shrink-0 text-on-surface-variant" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

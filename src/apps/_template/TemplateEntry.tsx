import { Link, Navigate } from 'react-router-dom';
import { Icon } from '../../shared/ui/Icon';
import { SEASON_META, useTheme } from '../../shared/theme/ThemeProvider';

export default function TemplateEntry() {
  const { season, resolvedTheme } = useTheme();
  const isDev = import.meta.env.DEV;

  // На Этапе 2 сюда добавится проверка userProfile?.role === 'admin' и SubprojectShell
  if (!isDev) {
    return <Navigate replace to="/" />;
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[var(--md-sys-layout-max-width)] flex-col justify-center gap-6 px-[var(--md-sys-layout-gutter)] py-10">
      <div className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
            <Icon name="deployed_code" size={22} />
          </span>
          <div>
            <h1 className="font-display text-xl font-semibold text-on-surface">
              Шаблон подпроекта /_template
            </h1>
            <p className="text-sm text-on-surface-variant">
              Доступно только в режиме разработки (в production выполняется мгновенный редирект на главную).
            </p>
          </div>
        </div>

        <p className="mb-5 text-sm text-on-surface-variant">
          Активный сезон: {SEASON_META[season].labelRu}, тема: {resolvedTheme === 'dark' ? 'тёмная' : 'светлая'}.
          На Этапе 2 заготовка получит SubprojectShell и хук useAuth().
        </p>

        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-m3-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-[background-color,border-radius] duration-150 active:rounded-m3-md"
        >
          <Icon name="arrow_back" size={18} />
          <span>На главную hartov.ru</span>
        </Link>
      </div>
    </main>
  );
}

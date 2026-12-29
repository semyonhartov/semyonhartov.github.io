import { Navigate } from 'react-router-dom';
import { resolveTemplateRouteAccess } from '../../shared/auth/authHelpers';
import { useAuth } from '../../shared/auth/AuthProvider';
import { hasStoredSupabaseSession } from '../../shared/auth/supabaseClient';
import { SEASON_META, useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { SubprojectShell } from '../../shared/ui/SubprojectShell';

export default function TemplateEntry() {
  const { userProfile, authLoading, isAdmin, openAuthModal } = useAuth();
  const { season, resolvedTheme, tokens } = useTheme();

  const access = resolveTemplateRouteAccess({
    isDev: import.meta.env.DEV,
    authLoading,
    hasStoredSession: hasStoredSupabaseSession(),
    role: userProfile?.role ?? null,
  });

  if (access === 'redirect') {
    return <Navigate replace to="/" />;
  }

  if (access === 'wait') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface text-on-surface-variant">
        <span className="text-sm">Проверка доступа...</span>
      </div>
    );
  }

  const seasonInfo = SEASON_META[season];

  return (
    <SubprojectShell title="Шаблон проекта" badge="/_template">
      <main className="mx-auto flex max-w-[var(--md-sys-layout-max-width)] flex-col gap-5 px-[var(--md-sys-layout-gutter)] py-6 md:py-8">
        {/* Intro surface */}
        <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-semibold text-on-surface sm:text-2xl">
                Шаблон подпроекта hartov.ru
              </h1>
              <p className="mt-2 max-w-[62ch] text-sm text-on-surface-variant">
                Готовая заготовка для новых веб-приложений на едином домене. Включает оболочку
                SubprojectShell, сезонную палитру Material Design 3 Expressive и общий контекст
                авторизации Supabase Auth.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-m3-sm bg-tertiary-container px-3 py-1.5 text-xs font-medium text-on-tertiary-container">
              <Icon name="verified_user" size={16} />
              <span>{import.meta.env.DEV ? 'DEV-режим' : 'Администратор'}</span>
            </span>
          </div>
        </section>

        {/* Live context grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* useAuth() live state */}
          <section className="flex flex-col gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container text-on-primary-container">
                <Icon name="passkey" size={20} />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Хук useAuth()
                </h2>
                <p className="text-xs text-on-surface-variant">Единая сессия Supabase на hartov.ru</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2 rounded-m3-md bg-surface-container p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Статус</dt>
                <dd className="font-medium text-on-surface">
                  {userProfile ? 'Авторизован' : 'Гость'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Пользователь</dt>
                <dd className="truncate font-mono text-xs text-on-surface">
                  {userProfile?.username ?? userProfile?.email ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Роль</dt>
                <dd className="font-mono text-xs text-on-surface">
                  {isAdmin ? 'admin' : userProfile ? 'user' : 'guest'}
                </dd>
              </div>
            </dl>

            {!userProfile && (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-m3-full bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
              >
                <Icon name="login" size={18} />
                <span>Проверить вход</span>
              </button>
            )}
          </section>

          {/* useTheme() live state */}
          <section className="flex flex-col gap-4 rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-secondary-container text-on-secondary-container">
                <Icon name={seasonInfo.icon} size={20} />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Хук useTheme()
                </h2>
                <p className="text-xs text-on-surface-variant">Сезонная тональная палитра M3</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2 rounded-m3-md bg-surface-container p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Сезон</dt>
                <dd className="font-medium text-on-surface">
                  {seasonInfo.labelRu} ({seasonInfo.monthsRu})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Режим</dt>
                <dd className="font-medium text-on-surface">
                  {resolvedTheme === 'dark' ? 'Тёмный' : 'Светлый'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Primary токен</dt>
                <dd className="inline-flex items-center gap-2 font-mono text-xs text-on-surface">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3.5 w-3.5 rounded-m3-full border border-outline-variant"
                    style={{ backgroundColor: tokens.primary }}
                  />
                  <span>{tokens.primary}</span>
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Copy guide */}
        <section className="rounded-m3-lg border border-outline-variant bg-surface-container-low p-5">
          <h2 className="font-display text-base font-semibold text-on-surface">
            Как создать новый подпроект из шаблона
          </h2>
          <ol className="mt-3 flex flex-col gap-2 pl-5 text-sm text-on-surface-variant list-decimal">
            <li>
              Скопируйте директорию <code className="font-mono text-on-surface">src/apps/_template</code> в{' '}
              <code className="font-mono text-on-surface">src/apps/&lt;project-slug&gt;</code>.
            </li>
            <li>
              Уберите проверку <code className="font-mono text-on-surface">resolveTemplateRouteAccess</code>,
              оставив обёртку <code className="font-mono text-on-surface">SubprojectShell</code>.
            </li>
            <li>
              Зарегистрируйте ленивый маршрут в <code className="font-mono text-on-surface">src/App.tsx</code> и
              добавьте карточку в каталог проектов.
            </li>
          </ol>
        </section>
      </main>
    </SubprojectShell>
  );
}

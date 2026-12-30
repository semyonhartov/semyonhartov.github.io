import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { ProfileMenu } from '../auth/ProfileMenu';
import { Icon } from './Icon';

export interface SubprojectShellProps {
  title?: string;
  badge?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function SubprojectShell({ title, badge, actions, children }: SubprojectShellProps) {
  const { authNotice, clearAuthNotice } = useAuth();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface text-on-surface">
      <header className="sticky top-0 z-30 h-[58px] border-b border-outline-subtle bg-surface-container-low">
        <div className="mx-auto flex h-full max-w-[var(--md-sys-layout-max-width)] items-center justify-between gap-2 px-3 sm:px-[var(--md-sys-layout-gutter)]">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/"
              aria-label="Вернуться на главную hartov.ru"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-m3-full border border-outline-variant bg-surface-container-high px-3.5 py-1.5 text-sm font-medium text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-highest active:rounded-m3-md sm:min-h-[40px]"
            >
              <Icon name="arrow_back" size={18} />
              <span>hartov.ru</span>
            </Link>

            {title && (
              <span className="hidden truncate font-display text-sm font-semibold text-on-surface sm:inline">
                {title}
              </span>
            )}

            {badge && (
              <span className="hidden shrink-0 rounded-m3-sm bg-surface-container-high px-2.5 py-1 font-mono text-xs text-on-surface-variant md:inline">
                {badge}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <ProfileMenu />
          </div>
        </div>
      </header>

      {authNotice && (
        <div className="mx-auto w-full max-w-[var(--md-sys-layout-max-width)] px-3 pt-3 sm:px-[var(--md-sys-layout-gutter)]">
          <div
            role={authNotice.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-m3-md px-4 py-2.5 text-sm ${
              authNotice.kind === 'error'
                ? 'bg-error-container text-on-error-container'
                : 'bg-secondary-container text-on-secondary-container'
            }`}
          >
            <span className="min-w-0 flex-1">{authNotice.message}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              aria-label="Скрыть уведомление"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-full hover:bg-surface-container-highest"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { ProfileMenu } from '../auth/ProfileMenu';
import { M3_SPRING_SNAPPY } from '../theme/motion';
import { SEASON_META, useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';

interface NavEntry {
  to: string;
  label: string;
  icon: string;
}

const PRIMARY_NAV_ITEMS: readonly NavEntry[] = [
  { to: '/', label: 'Главная', icon: 'home' },
  { to: '/news', label: 'Новости', icon: 'newspaper' },
  { to: '/projects', label: 'Проекты', icon: 'deployed_code' },
  { to: '/creative', label: 'Творчество', icon: 'palette' },
  { to: '/energy', label: 'Энергетики', icon: 'bolt' },
  { to: '/links', label: 'Полезные ссылки', icon: 'bookmarks' },
  { to: '/about', label: 'О себе', icon: 'person' },
];

const DRAWER_STORAGE_KEY = 'hartov-drawer-collapsed';

function readDrawerCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DRAWER_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getSectionTitle(pathname: string): string {
  const match = PRIMARY_NAV_ITEMS.find((item) =>
    item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  if (match) return match.label;
  if (pathname.startsWith('/admin')) return 'Админ-панель';
  return 'hartov.ru';
}

export function MainShell() {
  const { pathname } = useLocation();
  const { season } = useTheme();
  const { isAdmin, authNotice, clearAuthNotice } = useAuth();

  const [collapsed, setCollapsed] = useState<boolean>(readDrawerCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const sectionTitle = getSectionTitle(pathname);
  const seasonInfo = SEASON_META[season];

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll and listen for Escape while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DRAWER_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function isRouteActive(to: string): boolean {
    return to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);
  }

  return (
    <div className="flex min-h-[100dvh] bg-surface text-on-surface">
      {/* Desktop persistent Navigation Drawer */}
      <aside
        aria-label="Основная навигация"
        className={`sticky top-0 hidden h-[100dvh] shrink-0 p-3 lg:flex ${
          collapsed ? 'w-[92px]' : 'w-[272px]'
        }`}
      >
        <div className="flex h-full w-full flex-col rounded-m3-xl border border-outline-variant bg-surface-container-low p-2.5">
          {/* Brand + collapse button */}
          <div
            className={`mb-3 flex items-center gap-2 px-1.5 py-1 ${
              collapsed ? 'flex-col justify-center' : 'justify-between'
            }`}
          >
            <Link
              to="/"
              className="inline-flex min-w-0 items-center gap-2.5 rounded-m3-md py-1 text-on-surface"
              aria-label="hartov.ru — на главную"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container font-display text-sm font-bold text-on-primary-container">
                SH
              </span>
              {!collapsed && (
                <span className="truncate font-display text-base font-semibold text-on-surface">
                  hartov.ru
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
              aria-label={collapsed ? 'Развернуть боковую панель' : 'Свернуть боковую панель'}
              aria-expanded={!collapsed}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color,border-radius] duration-150 hover:bg-surface-container-high hover:text-on-surface active:rounded-m3-md"
            >
              <Icon name={collapsed ? 'left_panel_open' : 'left_panel_close'} size={20} />
            </button>
          </div>

          {/* Primary navigation items */}
          <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Разделы сайта">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-[46px] items-center gap-3 rounded-m3-full px-3.5 text-sm font-medium transition-[color,border-radius] duration-150 active:rounded-m3-md ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    active
                      ? 'text-on-secondary-container'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-drawer-pill"
                      transition={M3_SPRING_SNAPPY}
                      className="absolute inset-0 rounded-m3-full bg-secondary-container"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-3">
                    <Icon name={item.icon} filled={active} size={21} weight={active ? 500 : 400} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                </Link>
              );
            })}

            {isAdmin && (
              <div className="mt-2 border-t border-outline-subtle pt-2">
                <Link
                  to="/admin"
                  title={collapsed ? 'Админ-панель' : undefined}
                  aria-current={isRouteActive('/admin') ? 'page' : undefined}
                  className={`relative flex min-h-[46px] items-center gap-3 rounded-m3-full px-3.5 text-sm font-medium transition-[color,border-radius] duration-150 active:rounded-m3-md ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isRouteActive('/admin')
                      ? 'text-on-tertiary-container'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  {isRouteActive('/admin') && (
                    <motion.span
                      layoutId="desktop-drawer-pill"
                      transition={M3_SPRING_SNAPPY}
                      className="absolute inset-0 rounded-m3-full bg-tertiary-container"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-3">
                    <Icon
                      name="admin_panel_settings"
                      filled={isRouteActive('/admin')}
                      size={21}
                    />
                    {!collapsed && <span className="truncate">Админ-панель</span>}
                  </span>
                </Link>
              </div>
            )}
          </nav>

          {/* Compact seasonal badge */}
          <div
            className={`mt-3 flex items-center gap-2.5 rounded-m3-md bg-surface-container px-3 py-2.5 text-xs text-on-surface-variant ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            title={`Сезонная палитра M3: ${seasonInfo.labelRu}`}
          >
            <Icon name={seasonInfo.icon} size={18} className="text-primary" />
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate font-medium text-on-surface">{seasonInfo.labelRu}</div>
                <div className="truncate text-[11px] text-on-surface-variant">
                  {seasonInfo.monthsRu}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (Mobile: Drawer trigger + brand + ProfileMenu; Desktop: Section title + ProfileMenu) */}
        <header className="sticky top-0 z-30 flex min-h-[60px] items-center justify-between gap-2 border-b border-outline-subtle bg-surface-container-low px-3 py-2 lg:border-b-0 lg:bg-surface-bar lg:px-6 lg:pt-4 lg:backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Открыть меню навигации"
              aria-expanded={mobileOpen}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full text-on-surface transition-[background-color,border-radius] duration-150 hover:bg-surface-container-high active:rounded-m3-md lg:hidden"
            >
              <Icon name="menu" size={22} />
            </button>

            <Link
              to="/"
              className="truncate font-display text-sm font-semibold text-on-surface lg:hidden"
            >
              hartov.ru
            </Link>

            <span className="hidden truncate font-display text-lg font-semibold text-on-surface lg:inline">
              {sectionTitle}
            </span>
          </div>

          <div className="shrink-0">
            <ProfileMenu />
          </div>
        </header>

        {/* Auth feedback banner */}
        {authNotice && (
          <div className="mx-auto w-full max-w-[var(--md-sys-layout-max-width)] px-[var(--md-sys-layout-gutter)] pt-3">
            <div
              role={authNotice.kind === 'error' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 rounded-m3-md px-4 py-3 text-sm ${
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
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-m3-full hover:bg-surface-container-highest/30"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Active page content */}
        <main className="mx-auto w-full max-w-[var(--md-sys-layout-max-width)] flex-1 px-[var(--md-sys-layout-gutter)] py-5 lg:py-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile slide-over Modal Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-scrim-overlay backdrop-blur-[2px] lg:hidden"
            onClick={(event) => {
              if (event.target === event.currentTarget) setMobileOpen(false);
            }}
          >
            <motion.aside
              key="mobile-drawer-panel"
              aria-label="Мобильная навигация"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={M3_SPRING_SNAPPY}
              className="flex h-full w-[min(300px,84vw)] flex-col rounded-r-m3-xl border-r border-outline-variant bg-surface-container-low p-3 text-on-surface"
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1.5 py-1">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-w-0 items-center gap-2.5 text-on-surface"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-m3-md bg-primary-container font-display text-sm font-bold text-on-primary-container">
                    SH
                  </span>
                  <span className="truncate font-display text-base font-semibold">hartov.ru</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Закрыть меню навигации"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-m3-full text-on-surface-variant transition-[background-color,color,border-radius] duration-150 hover:bg-surface-container-high hover:text-on-surface active:rounded-m3-md"
                >
                  <Icon name="close" size={20} />
                </button>
              </div>

              <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Разделы сайта">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  const active = isRouteActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[48px] items-center gap-3 rounded-m3-full px-4 text-sm font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-md ${
                        active
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                      }`}
                    >
                      <Icon name={item.icon} filled={active} size={21} weight={active ? 500 : 400} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}

                {isAdmin && (
                  <div className="mt-2 border-t border-outline-subtle pt-2">
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      aria-current={isRouteActive('/admin') ? 'page' : undefined}
                      className={`flex min-h-[48px] items-center gap-3 rounded-m3-full px-4 text-sm font-medium transition-[background-color,color,border-radius] duration-150 active:rounded-m3-md ${
                        isRouteActive('/admin')
                          ? 'bg-tertiary-container text-on-tertiary-container'
                          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                      }`}
                    >
                      <Icon name="admin_panel_settings" filled={isRouteActive('/admin')} size={21} />
                      <span className="truncate">Админ-панель</span>
                    </Link>
                  </div>
                )}
              </nav>

              <div className="mt-3 flex items-center gap-2.5 rounded-m3-md bg-surface-container px-3.5 py-2.5 text-xs text-on-surface-variant">
                <Icon name={seasonInfo.icon} size={18} className="text-primary" />
                <span>
                  Сезон: <strong className="font-medium text-on-surface">{seasonInfo.labelRu}</strong>{' '}
                  ({seasonInfo.monthsRu})
                </span>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

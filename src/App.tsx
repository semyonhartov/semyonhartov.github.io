import { lazy, Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import TemplateEntry from './apps/_template/TemplateEntry';
import { AboutPage } from './pages/AboutPage';
import { AdminPlaceholderPage } from './pages/AdminPlaceholderPage';
import { CreativePage } from './pages/CreativePage';
import { EnergyPage } from './pages/EnergyPage';
import { HomePage } from './pages/HomePage';
import { LinksPage } from './pages/LinksPage';
import { NewsPage } from './pages/NewsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { AuthProvider } from './shared/auth/AuthProvider';
import { ContentProvider } from './shared/content/ContentProvider';
import { ThemeProvider } from './shared/theme/ThemeProvider';
import { Icon } from './shared/ui/Icon';
import { MainShell } from './shared/ui/MainShell';

const TrackAdventEntry = lazy(() => import('./apps/trackadvent/TrackAdventEntry'));
const RouletteEntry = lazy(() => import('./apps/roulette/RouletteEntry'));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-surface text-on-surface-variant">
      <div className="inline-flex items-center gap-2.5 rounded-m3-full bg-surface-container-high px-4 py-2 text-sm">
        <Icon name="progress_activity" size={18} />
        <span>Загрузка модуля...</span>
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[var(--md-sys-layout-max-width)] flex-col items-start justify-center gap-4 px-[var(--md-sys-layout-gutter)] py-12">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-m3-md bg-error-container text-on-error-container">
        <Icon name="explore_off" size={24} />
      </span>
      <h1 className="font-display text-4xl font-bold text-on-surface">404</h1>
      <p className="max-w-[46ch] text-sm text-on-surface-variant">
        Запрошенная страница не найдена или адрес устарел.
      </p>
      <Link
        to="/"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-m3-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-[border-radius] duration-150 active:rounded-m3-md"
      >
        <Icon name="home" size={18} />
        <span>На главную</span>
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <ContentProvider>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  <Route element={<MainShell />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/news" element={<NewsPage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/creative" element={<CreativePage />} />
                    <Route path="/energy" element={<EnergyPage />} />
                    <Route path="/links" element={<LinksPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/admin" element={<AdminPlaceholderPage />} />
                  </Route>

                  <Route path="/_template" element={<TemplateEntry />} />
                  <Route path="/trackadvent/*" element={<TrackAdventEntry />} />
                  <Route path="/roulette/*" element={<RouletteEntry />} />

                  {/* Обратная совместимость со старыми URL */}
                  <Route path="/creativity" element={<Navigate replace to="/creative" />} />
                  <Route path="/energy-drinks" element={<Navigate replace to="/energy" />} />
                  <Route path="/setup" element={<Navigate replace to="/about" />} />
                  <Route path="/calendar/*" element={<Navigate replace to="/trackadvent" />} />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </ContentProvider>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </MotionConfig>
  );
}

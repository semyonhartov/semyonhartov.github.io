import { useLayoutEffect } from 'react';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { SubprojectShell } from '../../shared/ui/SubprojectShell';
import App from './src/ui/App';
import trackAdventCss from './src/ui/styles.css?inline';

export default function TrackAdventEntry() {
  const { resolvedTheme } = useTheme();
  const { session, authLoading, isAdmin, userProfile, openAuthModal, refreshProfile } = useAuth();

  // Mount TrackAdvent stylesheet once in <head> instead of reconciling 85KB inline <style> on every render
  useLayoutEffect(() => {
    const existing = document.head.querySelector<HTMLStyleElement>('style[data-app="trackadvent"]');
    if (existing) {
      return undefined;
    }
    const styleEl = document.createElement('style');
    styleEl.dataset.app = 'trackadvent';
    styleEl.textContent = trackAdventCss;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, []);

  return (
    <App
      externalMode={resolvedTheme}
      externalSession={session}
      externalAuthLoading={authLoading}
      externalIsAdmin={isAdmin}
      externalNickname={userProfile?.nickname ?? null}
      externalProfileKey={userProfile?.nickname ?? ''}
      onExternalNeedAuth={openAuthModal}
      onExternalProfileUpdated={() => void refreshProfile()}
      renderShell={({ actions, children }) => (
        <SubprojectShell title="TrackAdvent" actions={actions}>
          {children}
        </SubprojectShell>
      )}
    />
  );
}

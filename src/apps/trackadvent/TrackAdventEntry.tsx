import { useAuth } from '../../shared/auth/AuthProvider';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { SubprojectShell } from '../../shared/ui/SubprojectShell';
import App from './src/ui/App';
import trackAdventCss from './src/ui/styles.css?inline';

export default function TrackAdventEntry() {
  const { resolvedTheme } = useTheme();
  const { isAdmin, userProfile, openAuthModal, refreshProfile } = useAuth();

  return (
    <>
      <style data-app="trackadvent">{trackAdventCss}</style>
      <App
        externalMode={resolvedTheme}
        externalIsAdmin={isAdmin}
        externalProfileKey={userProfile?.nickname ?? ''}
        onExternalNeedAuth={openAuthModal}
        onExternalProfileUpdated={() => void refreshProfile()}
        renderShell={({ actions, children }) => (
          <SubprojectShell title="TrackAdvent" actions={actions}>
            {children}
          </SubprojectShell>
        )}
      />
    </>
  );
}

import { useCallback, useEffect, useRef } from 'react';
import { applyM3PaletteToRoot, SEASON_META } from '../../shared/theme/seasonal';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { SubprojectShell } from '../../shared/ui/SubprojectShell';
import legacyRouletteHtml from './legacy-roulette.html?raw';

export default function RouletteEntry() {
  const { tokens, resolvedTheme, season } = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const syncIframeTheme = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    const seasonalSeed = SEASON_META[season].seed;
    applyM3PaletteToRoot(tokens, resolvedTheme, season, doc.documentElement);
    doc.documentElement.dataset.seasonalSeed = seasonalSeed;
    doc.defaultView?.dispatchEvent(
      new CustomEvent('hartov:theme-sync', {
        detail: { theme: resolvedTheme, season, seed: seasonalSeed },
      }),
    );
  }, [tokens, resolvedTheme, season]);

  useEffect(() => {
    syncIframeTheme();
  }, [syncIframeTheme]);

  return (
    <SubprojectShell title="MusRoulette">
      <iframe
        ref={iframeRef}
        onLoad={syncIframeTheme}
        srcDoc={legacyRouletteHtml}
        title="Музыкальная рулетка"
        className="block h-[calc(100dvh-58px)] w-full border-0 bg-surface"
      />
    </SubprojectShell>
  );
}

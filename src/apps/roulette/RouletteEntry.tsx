import legacyRouletteHtml from './legacy-roulette.html?raw';

export default function RouletteEntry() {
  return (
    <iframe
      srcDoc={legacyRouletteHtml}
      title="Музыкальная рулетка"
      className="block h-[100dvh] w-full border-0 bg-surface"
    />
  );
}

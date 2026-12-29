import App from './src/ui/App';
import trackAdventCss from './src/ui/styles.css?inline';

export default function TrackAdventEntry() {
  return (
    <>
      <style data-app="trackadvent">{trackAdventCss}</style>
      <App />
    </>
  );
}

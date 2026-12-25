# TrackAdvent mounted under /trackadvent/

Calendar is built separately with Vite and copied into the Astro site's existing `dist/trackadvent/`. Astro continues to own `/`, `/projects`, and all existing routes. Legacy `/calendar` links redirect to `/trackadvent/`.

For local calendar development from repository root:

```sh
cd calendar-app
npm install
copy .env.example .env.local # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Set GitHub Actions repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` before deployment. The anon key is intended for the browser and only safe with the database RLS policies enabled. Never add a service-role key here.

The live page is `https://hartov.ru/trackadvent/`. Supabase Auth redirect URLs should include `https://hartov.ru/trackadvent/` (and the local Vite URL if needed).

## Development / checks

```sh
npm ci
npm run dev        # http://localhost:5173/trackadvent/
npm run typecheck
npm test           # colour contrast, calendar rendering (icon/accent), URL checks
npm run build      # tsc + vite build -> dist/
```

Source layout: `src/lib` (supabase client, API helpers, day-scoped MD3 Tonal Spot HCT colour engine, date utils, track/album grouping & reordering, standalone data-driven PNG export renderer), `src/ui` (App, Calendar, DayDialog, DayShareCard, TrackFeed, TrackAdder, DayEditor, Collapsible, Expandable, CoverLightbox, ScrollArea, Icons, AdminThemes, AuthDialog, Modal, `styles.css` Cyrillic typography, scoped MD3 day tokens, overlay scrollbars, 4-column mobile calendar & smooth height motion system).
The backend lives in the separate private `Supabase/` folder and is deployed manually.

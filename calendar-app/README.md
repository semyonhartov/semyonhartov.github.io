# TrackAdvent mounted under /calendar/

Calendar is built separately with Vite and copied into the Astro site's existing `dist/calendar/`. Astro continues to own `/`, `/projects`, and all existing routes.

For local calendar development from repository root:

```sh
cd calendar-app
npm install
copy .env.example .env.local # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Set GitHub Actions repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` before deployment. The anon key is intended for the browser and only safe with the database RLS policies enabled. Never add a service-role key here.

The live page is `https://semyonhartov.github.io/calendar/`. Supabase Auth redirect URLs must include `https://semyonhartov.github.io/calendar/` (and the local Vite URL if needed).

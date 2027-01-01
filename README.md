# MapPoster

Design a map poster of any place and download it as a print-ready PNG, JPEG or PDF.

## Run it

Needs Node.js 22 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm test` | Unit tests |
| `npm run build && npm run test:e2e` | Browser tests against the production build. Map tiles, search and Supabase are mocked. Set `NEXT_PUBLIC_SUPABASE_URL=https://supabase.test` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test` for both |
| `supabase/tests/run.sh` | Database tests on a throwaway local PostgreSQL |

The first browser test run needs `npx playwright install chromium`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `NOMINATIM_USER_AGENT` | Identifies your deployment to Nominatim. Set it to your app name and a contact address or URL. Defaults to `MapPoster/1.0` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address, for the audience statistics and `/admin`. Read when building |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key. Never use a secret key here |

## How it works

- `src/lib/poster/layout.ts` works out where everything goes, on a poster 2400 units wide.
- `src/lib/poster/draw.ts` draws the frame and labels. The preview and the export both use it, so they match.
- `src/lib/poster/export.ts` renders the map at print resolution and saves the file.
- `src/lib/kiesel.ts` holds the shapes of Kiesel, the mascot, from [kiesel-mascot](https://github.com/amodmulay/kiesel-mascot). The app and the poster both draw from it. The icons in `src/app` use the small version, which has larger eyes and no mouth.
- `src/components/Intro.tsx` is the opening screen. It stays until the visitor presses Start.
- `src/data/sponsors.ts` sets who is shown in the four advertising spaces: opening screen, below the poster, in the settings and after a download. A space without a sponsor takes no room.
- `src/lib/mapStyle.ts` turns a theme from `src/data/themes.json` into a MapLibre style.
- `src/app/api/geocode` is the search route. It caches results and sends at most one request per second to Nominatim from each server instance.

If you add a new map, font or search host, allow it in the content security policy in `next.config.ts`.

## Audience statistics

`/admin` shows figures for selling advertising: visits, visitors, countries and regions, devices, sources, popular places,
how often each moment that could carry an ad occurs, and sponsor results (views, visits reached, clicks and click rate).
A view counts when at least half of a sponsor's message is visible for a second. It has date, country and device filters
and a CSV export.

- `src/lib/analytics.ts` sends events, `src/app/api/events` checks them and passes them to Supabase. Only the production
  deployment on Vercel saves anything.
- `supabase/migrations` holds the database part. The tables are `public.mapposter_*`. The Supabase project is shared with
  other apps, so apply both files in order with the SQL editor, not with `supabase db push`. They need that project's
  `public._require_admin()` function, which decides who can open the dashboard (accounts listed in
  `public.tanken_admins`). Both are already applied to the `tanken` project.
- Visits are counted without cookies or identifiers. Returning visitors are only counted if the visitor agrees. Search
  text, addresses, coordinates and poster titles are never sent. If you collect more, update `/privacy` first.
- Events are deleted after 13 months. `mapposter.limits()` caps how many are saved, to protect the shared database.
- Signing in to `/admin` stops that browser's own visits from being counted.

## Map data

Maps use [OpenFreeMap](https://openfreemap.org) tiles, © [OpenMapTiles](https://www.openmaptiles.org/), with data from [OpenStreetMap](https://www.openstreetmap.org/copyright). Search uses [Nominatim](https://operations.osmfoundation.org/policies/nominatim/). Keep the credit line on exported posters, because the licences require it.

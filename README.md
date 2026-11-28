# Tanren (鍛錬) — Forge the body

A premium, iPhone-first fitness and nutrition companion for a fat-loss & muscle-gain journey, built around an **Indian vegetarian (South Indian-focused) lifestyle**. *Tanren* is the Japanese word for forging the body through disciplined training.

> Internal identifiers (IndexedDB name `cut100`, cache prefixes, backup `app: "cut100"`) are intentionally unchanged from the original project name so existing data and installs carry over.

- Offline-first: every record lives in IndexedDB (Dexie) and the UI is fully reactive.
- Optional cloud sync & auth via **Supabase** (Row Level Security; users only see their own rows).
- Installable PWA with iOS standalone mode, splash screens, safe-area layout and a service worker.
- Transparent calculations (BMR / TDEE / deficit / macros) that you can override.
- Food values marked **Verified** (IFCT 2017 / USDA), **Estimate** (cooked dishes) or **Label** (products).

## Going live — checklist

1. **Supabase**: run `supabase/migrations/0001_init.sql`, `0002_cardio.sql`, `0003_meals_done.sql` and `0004_cardio_session.sql` in order in the SQL editor. Enable Email auth. Add the project URL + publishable key to your host's env vars (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_URL`; legacy projects can use `SUPABASE_ANON_KEY` instead). They are inlined at build time via `env` in `next.config.ts`, so **redeploy after changing them**.
2. **Supabase Auth → URL configuration**: set Site URL to your domain and add it to Redirect URLs (magic links).
3. **Deploy** on Vercel (or any `next start` host). Security headers, HSTS, a camera-only Permissions-Policy and long cache headers for `/exercises/*` are set in `next.config.ts`. `robots.ts` disallows indexing (personal app).
4. **Assets**: generated automatically by `prebuild` on every `npm run build` — PNG icons/splash from `public/icons/icon.svg`, and the 61 exercise demo GIFs (~17 MB) downloaded into `public/exercises/`. The GIFs are third-party and are **not committed** to the repo; run `npm run gifs` locally if you need them before a build.
5. **First sign-in** on each device: More → Account & sync. Local data is queued and uploaded in 200-row chunks; failures retry with backoff.
6. **Licensing**: the exercise GIFs' authors retain rights, which is why they are downloaded at build time rather than stored in this repository. Keep the deployed app for personal use.

## Highlights beyond the basics

- **Barcode scanner** (camera, iOS Safari compatible) → Open Food Facts label values → saved as a "label" food with the barcode for traceability. Manual number entry fallback.
- **Week's shopping list** from a weekly meal plan (raw ingredients + recipe ingredients scaled to the planned grams, netted against inventory).
- **Cardio sessions** — walks, runs, cycling, machines — with MET-based kcal estimates, synced to Supabase.
- **Custom exercise demos** — attach your own GIF/photo to any exercise (stored on-device only).
- **Patterns** in Analytics — correlations in your own logs (sleep → calories, workout days → steps, …), shown only with ≥10 days and |r| ≥ 0.3.
- **61 exercises with local demo GIFs**, progression coach, plate calculator, sets-per-muscle, weekly insights, adaptive targets, protein spread, quick plates, recipe scaling, mood & notes.

- **Live workout screen**: progress ring, muscle-coloured exercise cards, big tap-to-edit set values with a set editor sheet, floating rest timer, PR trophies and a finish summary.
- **Progressive overload coach** ("try 42.5 kg × 8") with one-tap apply; **plate calculator + warm-up ramp** for barbell moves; **sets per muscle** vs the 10–20/week guideline.
- **Weekly insights & streaks** on Home, and **adaptive targets** (±100–150 kcal after 14 days of data, never below BMR or 1,400 kcal).
- **Protein spread** per meal, **₹ per gram of protein** sorting, **15 South Indian quick plates**, recipe scaling ½×–3× with shopping-list export.
- **Daily mood & notes**, and reminders for measurements and photos every 14 days.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Radix primitives (shadcn-style components) · Lucide · Recharts · Dexie (IndexedDB) · Supabase · Zod · React Hook Form · vaul (bottom sheets) · sonner (toasts)

## Quick start

```bash
npm install
npm run icons      # generates PNG icons + iOS splash screens from public/icons/icon.svg
npm run dev        # http://localhost:3000
```

On first launch you get the onboarding flow. Choose **Try with demo data** to explore with 24 days of realistic sample history.

### Environment (optional — only for cloud sync)

Copy `.env.example` to `.env.local`:

```
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_…   # Project Settings → API Keys (legacy projects: SUPABASE_ANON_KEY)
APP_URL=https://your-domain
```

Without these the app runs 100% locally. With them, **More → Account & sync** lets you sign in (email + password, or magic link) and your data is pushed/pulled automatically whenever you're online.

### Supabase setup

1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init.sql` (or `supabase db push` with the CLI).
3. Auth → Providers → enable **Email**. For an installed PWA, email+password is the most reliable (magic links open in Safari, not the installed app).
4. Add the two public keys to `.env.local`.

Sync model: writes go to IndexedDB first and are queued (`sync_queue`). The engine pushes the queue and pulls rows with `updated_at > lastPull`, merging by newest `updated_at`. Progress photos are stored only on the device (the `progress_photos` table holds metadata only).

## Scripts

| Command            | What it does                                 |
| ------------------ | -------------------------------------------- |
| `npm run dev`      | Dev server                                   |
| `npm run build`    | Production build                             |
| `npm start`        | Serve the production build                   |
| `npm run typecheck`| `tsc --noEmit`                               |
| `npm run icons`    | Regenerate PNG icons & splash images (sharp) |

## Deploy

**Vercel** (recommended): import the repo, set the three env vars, deploy. `public/sw.js` is served with `Cache-Control: must-revalidate` (see `next.config.ts`) so updates roll out promptly. Any Node host that runs `next start` works too. The service worker is only registered in production builds.

## Install on iPhone

Open the deployed URL in Safari → **Share → Add to Home Screen**. The app launches full-screen (standalone), uses the dark status bar, respects the notch/home-indicator safe areas, and keeps working offline.

## Project structure

```
src/app/                 App Router pages ((tabs)/ route group has the bottom tab bar)
  (tabs)/home            Dashboard
  (tabs)/nutrition       Diary · foods · plans · meal-prep · recipes/[id]
  (tabs)/workout         Today · session/[id] · exercises · split · history
  (tabs)/progress        Overview · weight · measurements · photos · analytics · report
  (tabs)/more            Profile · targets · challenge · grocery · supplements · habits · account · data · about
  onboarding/            First-run wizard
src/components/          UI primitives (ui/), feature components, sheets, charts
src/lib/
  db/                    Dexie schema (index.ts), write-through repo with sync queue (repo.ts), seeding (seed.ts)
  data/                  Seed data: foods (IFCT/USDA), meal-prep recipes, exercises & default split, habits
  calc/                  BMR/TDEE/targets (body.ts), macros & suggestions (nutrition.ts), weight series (weight.ts)
  sync/engine.ts         Supabase push/pull engine
  hooks/                 Reactive data hooks (useLiveQuery), day status, analytics, timers
  nutrition|grocery|workout|habits/actions.ts   Domain actions
supabase/migrations/     SQL schema with RLS
public/                  manifest.webmanifest, sw.js, icons
scripts/generate-icons.mjs
```

## Methodology & data notes

- **BMR**: Mifflin–St Jeor (1990).
- **TDEE = lifestyle + training.** The lifestyle factor (1.2 desk job → 1.7 heavy labour, FAO/WHO PAL bands) describes the day *outside* the gym. Training is added from the weekly split: sessions × 55 min at 4.0 MET (Compendium of Physical Activities, resistance training) plus cardio-finisher minutes at 4.5 MET, using net METs (MET − 1) so rest isn't counted twice. Classic "moderately active ×1.55" multipliers already bundle 3–5 gym days, which is how a 95 kg desk worker gets a 2,500 kcal target; counting the gym once gives ≈ 2,000.
- **Deficit**: 15 / 20 / 25% of TDEE for BMI < 23 / 23–25 / ≥ 25 (Asian-Indian cut-offs), capped at 1% of bodyweight per week (≈ 11 kcal/day per kg), never below 1,500 kcal (men) / 1,200 kcal (women). Editable; the adaptive check compares the 14-day weight trend with the planned rate.
- **Cardio finisher**: each training day in the split carries a planned finisher (default 12 min treadmill walk). It's part of the calorie target, so logging it never "earns" food; skipping it is tracked as a missed finisher in Workout, Analytics and the weekly review.
- **Protein** 1.8 g/kg (range 1.2–2.4), **fat** 25% of kcal (min 0.6 g/kg), **fibre** 14 g/1,000 kcal.
- **BMI** categories use Asian-Indian cut-offs (23 / 25).
- **Weight trend** uses a 7-day rolling average; a single day's rise is never treated as fat gain.
- **Food data** (government sources, codes stored per food):
  - [Indian Food Composition Tables 2017, ICMR–National Institute of Nutrition](https://nin.res.in/ebooks/IFCT2017.pdf) — Table 1 proximate principles, per 100 g; energy converted kJ→kcal (÷4.184); "carbohydrate" is available carbohydrate (excludes fibre).
  - [USDA FoodData Central](https://fdc.nal.usda.gov) (SR Legacy) — used where IFCT has no entry (oats, tofu, kabuli chana, cooked rice/legumes, seeds, Greek yogurt).
  - [ICMR–NIN Nutrient Requirements for Indians, RDA 2020](https://www.nin.res.in/rdabook/brief_note.pdf) — adult protein RDA 0.83 g/kg/day (1 g/kg for cereal-based diets). CUT100's default 1.8 g/kg is a fat-loss/strength-training target, not the RDA.
  - Cooked dishes are recipe-based estimates built from the raw values above (the assumption is shown in each food's source line); product entries are typical label values. Every value is editable from Nutrition → Food database.
- **Food safety** (Meal prep): fridge ≤4 °C, cooked leftovers 3–4 days max, cooked rice 24 h, never reheat twice. Recipes cannot be saved with a fridge life above 4 days.
- **Expenses**: grocery purchases are the only real spend; per-meal/per-day/per-gram-protein costs are informational and not double counted.
- **Supplements**: tracked, never prescribed.

Tanren is a tracking tool, not medical advice, and does not guarantee any specific weight outcome.

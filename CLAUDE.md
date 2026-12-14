# Windowsill — plant-care PWA

An installable, offline-first plant-care app for one non-technical person on their own phone (iPhone or Android).
No backend, no accounts, no analytics, no third-party requests. All data stays on the phone.

- Live: https://lachork.github.io/windowsill-plant-app/ (repo: github.com/lachork/windowsill-plant-app) (GitHub Pages, `main` branch, repo root)
- Version: `APP_VERSION` in `app.js` (shown in Settings → About)

## Files
```
index.html            shell: <main>, bottom tab bar, toast region (aria-live), <dialog>
styles.css            all styles; light + dark (prefers-color-scheme); mobile-first 390px
app.js                everything else: dates, IndexedDB, routing, views, pot SVG, ics, backup
care-library.js       CARE_LIBRARY (22 species), CARE_BY_KEY, SYMPTOMS (plant doctor data)
manifest.webmanifest  relative paths (start_url/scope "./") so it works under the Pages subpath
sw.js                 cache-first app shell; CACHE_VERSION constant (bump every deploy!)
fonts/                self-hosted Outfit + Nunito Sans (latin, variable woff2)
icons/                icon-192, icon-512, icon-maskable-512, apple-touch-icon (180)
tools/make_icons.py   regenerates the icons with Pillow: `python tools/make_icons.py icons`
.nojekyll             stop GitHub Pages running Jekyll
```
`qr/` (QR PNG + printable card) is generated output, kept in the repo for convenience.

## Hard rules
- Plain HTML/CSS/JS. No framework, no build step, no npm deps at runtime.
- Never render user text with innerHTML. Use the `h()` helper (textContent). `trustedSVG()` is only for
  constant/numeric SVG strings generated in app.js (icons, pots).
- Dates: always the phone's local date. `todayKey()`, `parseKey()`, `addDays()`, `diffDays()` in app.js.
  Never `toISOString()` for "today"; parse `YYYY-MM-DD` as a local date.
- No emoji as icons; inline SVG only (`ICONS` map in app.js).
- One animation only: the soil gauge refilling after Water (`.gauge-fill` transition; off under reduced motion).
- 44px minimum tap targets; 16px body; nothing under 13px; sentence-case labels; no horizontal scroll at 360px.

## Design
- Feel: friendly, calm, everyday. Not a dashboard.
- Colors: white bg; deep green `#17452c` dominant; terracotta `#c8643b` supporting; water blue `#2f80ed` for
  Water buttons and due badges. Dark mode: bg `#0f1a14`, text `#e8f0ea`, accents tuned (CSS vars in `:root`).
- Type: Outfit 600/700 for headings and numbers; Nunito Sans body.
- Signature: Today screen's "windowsill" band (green, window panes, ledge). Each plant = SVG terracotta pot
  (`potMarkup()`), leaf shape from the species' `shape` (fan/tall/round/spiky/trail). The pill on the pot is
  the soil-moisture gauge: full right after watering, drains toward the next watering. Due → blue drop badge.
  Overdue → droopy, desaturated leaves. Shelf scrolls horizontally with scroll-snap.
- Bottom tab bar: Today, Plants, Plant doctor, Settings (safe-area padding). Add/edit is a full-screen sheet.

## Data model (IndexedDB `windowsill`, stores `plants` keyPath id, `meta` key/value)
```
plant = { id, name, speciesKey|null, room, light: "low"|"medium"|"bright indirect"|"direct",
          waterEveryDays, feedEveryDays|null, potSize: ""|"Small"|"Medium"|"Large", acquiredDate,
          notes, photo (JPEG dataURL ≤600px q0.7), thumb (160px square), sample (bool, example plants),
          log: [{ type: "water"|"feed"|"repot"|"mist"|"note", date: "YYYY-MM-DD", text? }],
          growth: [{ id, date, photo }]  // max 30 per plant }
meta.settings = { winterMode: "auto"|"on"|"off", hemisphere: "north"|"south", reminderTime: "09:00" }
meta.persistAsked = true   // navigator.storage.persist() requested once
localStorage "ws-install-dismissed" = install banner dismissed
```
`normalizePlant()` sanitises every plant on load and on backup import. Backup JSON =
`{ app: "windowsill", version, exportedAt, settings, plants }`.

## Care logic
- Next water = last `water` log date (or acquiredDate) + interval.
- Interval × 1.3 (rounded) when winter adjustment is active: on / off / auto (Nov–Feb north, May–Aug south).
  Hemisphere is guessed from the timezone on first launch.
- Moisture gauge = 1 − daysSinceWater / interval, clamped 0..1.
- App badge (`navigator.setAppBadge`) = number of plants due or overdue; updated on open, water, edits.
- Calendar export: one all-day VEVENT per plant, `RRULE:FREQ=DAILY;INTERVAL=<interval>`, VALARM at reminder
  time, stable `UID:windowsill-<plantId>@windowsill.app` + increasing SEQUENCE so re-import updates.
- Care library intervals are deliberately conservative; pet safety follows the ASPCA lists (ZZ plant and
  string of pearls aren't listed there by name, so they're marked toxic with a note). The app tells users
  intervals are starting points: check the soil.

## Routes (hash)
`#/today` · `#/plants` · `#/plant/<id>` · `#/add` · `#/edit/<id>` · `#/doctor` · `#/settings`

## Test (one pass, Playwright, iPhone 13 emulation)
Serve the folder (`python -m http.server 8765`), then load at 390×844, add a plant, water it, screenshot
Today + Plant detail in light and dark, and check `scrollWidth <= clientWidth` at 360/390/430 for every route.

## Deploy / update
1. Edit files. Bump `CACHE_VERSION` in `sw.js` (e.g. `windowsill-v2`), and `APP_VERSION` in app.js if user-visible.
2. `git add -A && git commit -m "..." && git push` (branch `main`). Pages rebuilds in about a minute.
3. Phones pick up the new version the next time the app is opened (new SW installs, old cache deleted);
   if it looks stale, close and reopen the app.
If a new file is added, also add it to `SHELL` in `sw.js` so it works offline.
QR code / printable card: `python tools/make_qr.py <live-url> qr` (needs `pip install qrcode pillow`).

## Out of scope for v1
Server push notifications, accounts/cloud sync, plant ID from photos, sharing between people.

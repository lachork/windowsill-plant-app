# Windowsill — plant-care PWA

An installable, offline-first plant-care app for one non-technical person on their own phone (iPhone or Android).
No backend, no accounts, no analytics, no trackers. All data stays on the phone, with ONE exception: the scanner's
plant ID (Pl@ntNet), described under "Scanner" below.

- Live: https://lachork.github.io/windowsill-plant-app/ (repo: github.com/lachork/windowsill-plant-app) (GitHub Pages, `main` branch, repo root)
- Version: `APP_VERSION` in `app.js` (shown in Settings → About)

## Files
```
index.html            shell: <main>, bottom tab bar, toast region (aria-live), <dialog>
styles.css            all styles; light + dark (prefers-color-scheme); mobile-first 390px
app.js                everything else: dates, IndexedDB, routing, views, pot SVG, ics, backup
plant-art.js          what grows out of each pot: `plantArt(key, { muted, tilt })` -> { back, front } SVG for all 1,000 kinds (1.23; 250 since 1.24, 1,000 since 1.26)
care-library.js       CARE_LIBRARY (1,000 species + 24 general-care entries), CARE_GROUPS, ASPCA_FIXES, GENUS_GROUP/FAMILY_GROUP, CARE_BY_KEY,
                      species traits, and the check-up engine (DOC_SYMPTOMS, DOC_QUESTIONS, CAUSES, diagnose())
doctor-tools.js       Plant Doctor camera, personal symptom references, drafts, history and recovery photos
scanner.js            plant scanner: camera, overlay, on-device color check, capture, Pl@ntNet identify (loaded before app.js)
config.js             PLANTNET_KEY ('YOUR_KEY' = plant ID off; the color check still works) and WINDOWSILL_PERSONAL (1.27: Bri's name,
                      birthday and note; null = no personal touches)
anyone/               builds the same app for anyone, without her touches (see "Two editions"); not loaded by the app
manifest.webmanifest  relative paths (start_url/scope "./") so it works under the Pages subpath
sw.js                 cache-first app shell; CACHE_VERSION constant (bump every deploy!)
fonts/                self-hosted Fraunces (+ italic) + Nunito Sans (latin, variable woff2; Fraunces subset with fontTools:
                      WONK 0, SOFT 50, wght 400-700, opsz 9-72; Outfit was dropped in 1.19)
icons/                icon-192, icon-512, icon-maskable-512, apple-touch-icon (180)
icons/splash/         iPhone launch screens (plain #17452c PNGs, 11 portrait sizes), listed in sw.js SHELL
tools/make_intro.py   regenerates the static launch-intro markup in index.html ("Sunrise")
tools/make_icons.py   regenerates icons + splash PNGs; also writes icons/splash/tags.html (the <link> tags
                      already in index.html; delete it after use):
                      `python tools/make_icons.py icons`
.nojekyll             stop GitHub Pages running Jekyll
```
`qr/` (QR PNG + printable card) is generated output, kept in the repo for convenience.

## Hard rules
- Network: the only request that ever leaves the phone is the Pl@ntNet identify call (and its reference
  images in the results), only when online and only after the user tapped Allow (meta.plantnetConsent).
  Never add any other external request, analytics or tracker. sw.js never caches cross-origin requests.
- Plain HTML/CSS/JS. No framework, no build step, no npm deps at runtime.
- Never render user text with innerHTML. Use the `h()` helper (textContent). `trustedSVG()` is only for
  constant/numeric SVG strings generated in app.js (icons, pots).
- Dates: always the phone's local date. `todayKey()`, `parseKey()`, `addDays()`, `diffDays()` in app.js.
  Never `toISOString()` for "today"; parse `YYYY-MM-DD` as a local date.
- No emoji as icons; inline SVG only (`ICONS` map in app.js).
- Animations: screen changes (1.20), the launch intro, the soil gauge refill (`.gauge-fill` transition), the scanner overlay, the shelf name bubble (1.18.5) and the pot bubble fade (1.19.1). All
  respect prefers-reduced-motion (gauge jumps; no sweep; the leaf trace stands still), except the launch intro, which plays in full
  (Logan's request, 1.22.5). Animate transform/opacity only.
- 44px minimum tap targets; 16px body; nothing under 13px; sentence-case labels; no horizontal scroll at 360px.

## Design ("Morning window", 1.19; Logan found the 1.18 look generic and "AI-made")
- Feel: friendly, calm, everyday. Not a dashboard. Everything borrows the app icon: sky glass behind green window
  bars, a clay pot on a cream sill. Direction doc: claude.ai/artifact/QeePCNXZy7Se7NnLh5hZr2.
- Colors (CSS vars in `:root`, dark = "evening window"): paper `--bg` #f8f4ec (not white), `--card` #fffdf8, linen
  `--surface`, hairline `--line` + `--ledge` (the 3px bottom edge), forest `--green` #1f4a33, clay `--terra` #c0603a
  (labels, active tab, list icons, Feed), sky `--glass`, water `--blue` #2c6b9a (Water buttons, progress), cream
  `--sill`. Use the vars; don't add new hard-coded colors.
- Type: Fraunces (`--display`) for titles, the greeting, big numbers and the intro wordmark; Nunito Sans (`--head` /
  `--body`) for everything you tap, names in lists at 800. Small labels ("Step 2 of 4", settings groups, "Water")
  are Fraunces italic in clay, sentence case: no ALL CAPS.
- Shapes: buttons are 12px rectangles; filter chips 10px; cards and lists 14px with a 1px hairline and a 3px ledge,
  no drop shadows. Pills only for the tab bubble and the shelf name bubble. Section switches (plant page
  Overview/Care/History, Add/Edit steps) are underlines with a clay bar.
- Windows: plant cards, the plant hero (no photo), the add/edit preview, the Plants welcome and the empty Today art
  share one background (`--win-*` vars, `.window-bg`): glass, two bars, cream sill. Small pot thumbnails get glass
  and a sill without bars.
- Icons: inline SVG, 2px stroke; newer ones mark one part `class="duo"` for a soft fill (the active tab fills it in clay).
- Signature: Today screen's "windowsill" band (green, window panes, cream ledge since 1.19). Each plant = SVG terracotta pot
  (`potMarkup()`), leaf shape from the species' `shape` (fan/tall/round/spiky/trail). The pill on the pot is
  the schedule gauge (time until the next soil check, not a measurement): full right after watering, drains. Due → blue drop badge.
  Overdue → droopy, desaturated leaves. Shelf scrolls horizontally with scroll-snap.
- Plant drawings (1.23, Logan: three different plants showed the same round-leaf pot; "make it accurate, especially
  with no photo"). `plant-art.js` draws every kind in the care guide as itself: its habit (trailing vines in front of
  the pot, a tree on a trunk, a rosette, fronds, cactus forms), leaf shape, color, markings and, where that is how you
  know it, flowers or fruit. A kind = a palette `c` [light, dark, accent] + parts (`fan`, `fountain`, `trunk`, `cloud`,
  `along`, `bush`, `fronds`, `vines`, `blooms`, `columns`, `rosette`, `shape`); leaf outlines live in `LEAF`, markings
  in `pattern()` (mid, veins, bands, melon, two, splash, dots, edge, center). 1.24 added the parts `daisy` and `rose` (flower heads), the shape `cap` and the leaf `zig`. `potMarkup()` uses it when the plant has a
  kind (a family-only match borrows `GROUP_ART`); a plant with no kind keeps the five simple `SHAPES`. Late plants get
  `muted` (dull olive colors, wider angles). Same flat pot, numbers and constants only (trustedSVG), no image files. A new
  kind in care-library.js needs an entry in `ART` (tests/plant-art.spec.js fails otherwise, and when a drawing leaves
  the picture or two kinds look the same). The launch intro's three pots are still the older static copies.
  1.26 (1,000 kinds): the 750 new drawings are one line each, built from the "1.25 recipes" block in plant-art.js
  (`tuft`, `grass`, `ferny`, `ros`, `clump`, `tree`, `climber`, `posts` make the plant; `plus(spec, ...)` adds flowers
  or fruit with `fl`, `flS` (on stalks), `daisy`, `rose`). New bloom kinds `trap` (flytrap) and `pitcher`. The leaf `tri`
  is a wedge that widens away from the stem: for pointed leaves use `sword` or `aloe`. White plants need a slightly gray
  palette or they vanish on the cream board. `GROUP_ART` has an entry for every group, the four new ones too. The
  drawing cache holds 1,200 pictures. Drawings were made from plant knowledge and checked by eye on boards
  (/mnt/project-files/plant-icons/), not against photos: when Logan names one that looks off, fix its `ART` line.
- Quiet window (1.21, Logan: "if Apple made Windowsill"; direction: claude.ai/artifact/AJ6hqBWMdB6CzWBVWYjr9E). It
  REPLACES these 1.19 choices (the older lines above and below are history): cards and lists have NO hairline and NO
  3px ledge (a card is `--card` on the paper, radius 20); lists are grouped (`ul.rows.group`: each `li` paints its own
  surface, inset divider via `li + li::before`); Overview/Care/History is a sliding control (`.profile-tabs`, thumb =
  `::before`), not underlines; plant tiles in the grid have no box (the window is the tile; the room line shows only in
  list layout); quiet controls use `--quiet`, dividers `--sep`. Clay italic labels stay for Settings groups and step
  counts only. Styles: the "1.21 Quiet window" block at the end of styles.css.
  - Home band = the same sky window as the plant cards (`--sky-*` on `.sill`): `daylight morning` (gold sun),
    `daylight afternoon`, `dusk` (peach), `night` (navy, light words); `skyTone()`. Dark theme: dark glass, light words.
    The greeting is the large title (`--sky-title`), the ring is small in the corner. Coming up is ONE list
    (`.coming-list`): the day sits at the end of each row (`.row-when`, full date for screen readers), no date headings.
  - Motion with a purpose (app.js "1.21 Quiet window motion"; reduced motion: none of it): a care action plays in order
    (`captureCarry` before the re-render, `playCarry` after; timings in `MOTION`): the closing row shows a green check
    (`ghostOf`: an inert, aria-hidden copy, class `closing-copy`; the real list is already updated), the pot on the sill
    refills where it stood and its leaves lift (`perkLeaves`, `.pot-leaves`), the ring advances (`--fill` is a registered
    custom property) and its count rolls (`rollText`), pots glide to their new places, then the row closes and what is
    below moves up (`closeGhosts`, FLIP). The last row closes before "All caught up" rises (`state.calmHold`). Water all
    runs along the sill pot by pot (`runGaugeAnimations`). Undo plays backwards (gauge drains, row reopens). Lists over
    12 rows skip the copies. `state.careDone` = keys (`careKey`) of care just finished.
  - Plant page: after watering the big number rolls and the bar runs to its new length; the name tucks into a slim top
    bar (`.detail-mini`, placed AFTER the window so the window's Back/Edit come first; `visibility: hidden` until the
    section control is stuck; the control sticks 58px down, inside that bar); sections slide in from the side the control
    moved; the window stretches when pulled past the top (iPhone rubber band, `onScroll`; not testable in Chromium).
  - Back from a plant returns the page into its card (`leavingPlant` + `shrinkToCard`: a fixed, inert copy of
    `.detail-top` shrinks onto the card/row/shelf pot and fades; Home fades in). Closing a sheet fades (no sideways
    push); a sheet rises 32px. Changing a room filter slides the tiles that stay (`glide` in `buildCollection`).
    Plant doctor: the bar's new segment fills as the step slides in (`.doc-progress span.fill`).
  - 1.23.5 (Logan: Back from a plant opened on the sill was "a box" shrinking onto the pot): when the plant's pot is on
    screen on the sill, only the plant travels (`returnToPot`, tried before `shrinkToCard`): the page's window copy fades
    where it is and a copy of the big pot (`.pot-return`, inert) glides to its own pot (`MOTION.potReturn`); the real pot
    stays hidden until it lands. A photo page sends its drawn pot. Sill out of view: the box still returns into the card.
  - Don't name a class `ghost` (`.btn.ghost` is the dialog Cancel button). Never rely on the copies for state.
  - Not built, on purpose: frosted glass (Logan uses Reduce Transparency), haptics (no web API on iPhone), dragging the
    add sheet down to close. The launch intro still ends on its green window and cross-fades into the sky band.
  - Test: tests/quiet-window.spec.js.
- Action sheet (1.24.1, `collectionSheet` = `actionSheet`; Logan: the Add a plant sheet should look "cleaner and more
  professional ... not the sharp edges"): a floating card, round on every corner (30px), 10px clear of the screen
  edges and the home bar, solid paper (no see-through, no blur). Choices sit in grouped lists (`.sheet-list`) with
  38px soft green icon tiles and inset dividers; a `null` entry in the choices starts a new group and Delete always
  gets its own. A choice can carry a hint line (5th value; the button keeps its short name via aria-label, the hint
  is its description). Used by Add a plant, the card menu, Sort and filter and History rows. Styles: the "1.24.1"
  block at the end of styles.css. Test: collection.spec.js (first test).
- Bottom tab bar (1.20): Home, Plant doctor, Settings (safe-area padding), warm linen bubble. Add/edit is a full-screen sheet.
- Home (1.20, Logan: an empty Today looked unfinished): one screen = the Today content (greeting, windowsill band, care
  to do, Coming up only when something is due within 7 days) followed by "Your plants" (`buildCollection`, the old Plants
  view: search, filters, grid, Scan/Add). Nothing to do = one slim "all caught up" card (`.calm-slim`), so the plants
  sit high. `#/plants` renders the same view (`views.plants = viewToday`) and scrolls to `#home-plants`; the Home tab
  link is `#/today`. HUB section for both is 'today'. Coming up rows guess 48px for `content-visibility` so the
  return position after Back stays put.
- Stay in the area she is in (1.19.1, Logan): the selected tab changes only when she taps a tab or opens Home or
  Settings themselves (`HUB_TABS`). A plant opened from Home stays under Home; a check-up started on a plant stays under
  Home. Each history entry stores `wsSection`, `wsDepth` and `wsPrev` (render() writes them with replaceState; never
  `replaceState(null, …)`, pass `history.state`). Back arrows use `backLink()` (history.back() when there is a screen to
  return to, else `sectionHome()`); finishing an edit or scan uses `returnTo(hash)` so no duplicate entries pile up.
  Use `goReplace()` (it marks the replace) rather than `location.replace`. Fallbacks after a delete go to `sectionHome()`.
- Plant page (1.19.1): "Edit" has a word next to the pencil; the tools sit under a "Log care" heading; More = Feed (out of
  season), Repot, Log an earlier day. "Identify again" is on Care ("Not right? Identify again"). One icon per meaning:
  pencil = Edit, notepad = Note, heart = Favorite, sun = light, leaf scan = "Check leaf color". Care = "Your plant" (what it
  is, schedule, spot, pot, pot gauge, notes) then "Care guide" (°F first via `fahrenheitFirst`). History = growth photos,
  timeline (each row: one chevron button, the whole row taps, opens Change date or details / Delete entry via `actionSheet`),
  Last 12 weeks, leaf color checks. Tapping the pot shows `.pot-tip` (4s). `pageTip()` explains the page once
  (`meta.plantTipSeen`; tests set it in `boot()` unless `tip: true`).
- Look (1.20, Logan): Settings > Look > Light or dark = Auto (match the phone) / Light / Dark (`THEMES`, `getTheme`, `setTheme`). styles.css
  keeps only `(prefers-color-scheme: dark)` blocks; `applyTheme()` (called before `init()`) rewrites those rules' media
  text to always/never true, remembering the original in `themeMedia`. Write new dark styles the same way, as
  `@media (prefers-color-scheme: dark)` blocks; nothing else is needed. Test: tests/look.spec.js.
- Plant doctor picker cards (1.20): no fixed height; content is centered (Logan: empty space under the names).
- Screen changes (1.20, Logan: screens "snapped"; `onHashChange`): the new view slides in 36px from the right when going
  deeper (wsDepth up), from the left going back, and fades up when switching areas (300/240ms, `revealContent`). A plant
  opened from a Home card or row grows out of that card (`pickedCard` + `growFromCard`, FLIP on `.detail-top`, the rest
  fades up). Only the incoming view moves; `main` clips sideways overflow. Tests that measure right after navigating
  call `settled(page)` (helpers.js). Reduced motion: none. Test: tests/transitions.spec.js.
- Plant doctor picker (1.20, Logan): no check mark and no lasting selection; a tap marks `.picked` only for the glide,
  then step 2 slides in from the right (Back slides from the left).
- Back stack (1.20.1): `history.scrollRestoration = 'manual'` (the app places every screen itself). `state.todayReturn`
  (`depth`, `direct`) restores Home's scroll when she steps back to that same Home entry, also after deeper screens; a
  tab tap starts Home at the top. A plant page she steps back onto for a deleted plant is skipped (`goneFromHistory`);
  only a freshly opened link says "Plant not found". `logAction` returns its undo (Check soil uses it for one Undo).
- 1.20.2 (Logan picked all five run-through ideas): tapping the tab of the screen she is already on scrolls to the top
  (tab bar click handler; no hash change). A plant opened as a new screen starts at the top on Overview (render()
  drops its `profileViews` entry); Back to a plant keeps its tab and spot. Removing her only watering in History sets
  `waterUnknown` ("?" + Check soil). The card menu has Feed only in the growing season. Room chips are hidden for
  rooms with no plant in the current list (active, or archived under its filter).
- "All caught up" (1.20, `calmCard`/`playCalm`, Logan: "play on the plants theme"): hidden until the launch intro is gone
  (no flash), then the card rises, a sprout grows in its badge (stem, two leaves unfurl and sway), the words settle and a
  vine runs along the bottom edge (a card-colored cover slides off it) with leaves budding one by one. After `CALM_HOLD`
  (2.1s; Logan found 3.4s too long) it rolls back up into itself, the entrance in reverse (Logan: no flying leaves): the vine's
  leaves close right to left as the vine pulls back, the words slide into the sprout, it folds into its soil and the
  card folds into the badge; the content below glides up (FLIP). CSS keyframes
  `calm-*`. Gone for the rest of the visit (`state.calmSeen`, reset when the app is hidden); a re-render while it shows
  doesn't replay it. Reduced motion: it stays, still.
- A plant named by its type (`namedAsType`: species name, botanical or alias) shows no repeated type line on its card
  or plant page.
- Plant photo hero (1.20, Logan: "smooshed", only a slice showed): starts under the status bar, about square
  (`aspect-ratio: 1`, max 56svh), so a phone photo keeps the whole plant.
- Press feedback: buttons and cards scale to .97 (transform only, none under reduced motion).
- Easy to use (1.22, Logan: "as simple as Apple's, for any age"; review: claude.ai/artifact/ADjaj4MyzkzAQMU4DjFJY4). One
  question per screen, one main button, tools only when there is enough to need them, plain words. Where it differs from
  older lines in this file, this wins. Styles: the "1.22 Easy to use" block at the end of styles.css.
  - Add plant = three steps in order (`viewEdit`, no tabs, no header Save; "Step N of 3" + bar; the header button is
    Cancel on step 1, Back after): 1 "What kind of plant is it?" (camera button, 12 common plants, search, "I don't know
    what it is"), 2 Name + photo + room + pot ("Continue to care" checks the name there), 3 "Watering <name>" (last
    watered tiles Today / Yesterday / Earlier / Not sure, light tiles, an "Every [n] days" stepper; feeding and notes sit
    under "More options"). Edit keeps its tabs and Save. `segPick()` = tile radios (`#f-light`, `#f-water-choice`),
    `stepper()` = number with − / +. Tests use `addName`, `addCare`, `addSave`, `lastWatered` (helpers.js).
  - `ask()` takes `opts.choices`: big buttons, a tap answers (no submit). `askClosing` keeps a programmatic close from
    cancelling the next dialog. Check soil is one question (Dry / Damp / Wet / Not sure: damp pauses 2 days, wet 3, not
    sure changes nothing); a plant with an unknown last watering gets a second question about when, then ONE Undo.
    "Still damp" on a row still offers 1-3 days.
  - When the status says check soil (`checkSoilFirst`), the big button is "Check soil" on Home rows and the water card
    (`.btn.water.check-soil`); Water is the small link next to it.
  - Small windowsills stay quiet: Your plants shows search, sort, room chips and the layout toggle from 9 plants
    (`COLLECTION_TOOLS_FROM`) or while one of them is in use; History shows search and chips from 10 entries
    (`HISTORY_TOOLS_FROM`). The Add button has a word ("Add plant"). The Home swipe hint is gone.
  - Plant doctor result: "What to do now" = the main action + "Remind me to re-check"; the rest under "More options"
    (`details.doc-more-acts`). Status word "Needs water", never "Overdue".
  - Settings in plain words: "Winter watering", "Which half of the world do you live in?", "Add to my calendar", "Save a
    backup", "Restore from a backup", "Save care log as a spreadsheet". "Erase all data" is the last row of Data &
    privacy and asks her to type ERASE. Scanner: "Auto on" / "Auto off", "Choose photo".
  - Chips and row links are 44px tall; a toast with Undo stays 8 seconds; back arrows say "Back to Home".
  - Never pass a possibly-null value to `Element.append` (it writes the word "null"; `h()` is safe). Audit A52.
  - Left out: iOS Larger Text support (needs a real iPhone). Test: tests/easy.spec.js.
  - 1.22.1 fine-tuning (Logan: "refine and preserve it"; found by walking every screen, light and dark): in Add, the
    keyboard's Go key on step 1 or 2 moves on (`nextFromName`; it used to save and skip the watering step); a name
    Windowsill filled in follows a new pick (`draft.autoName`), a typed one stays; the preview pot shows "?" only once
    she has seen the watering question (`draft.waterAsked`); the "Not sure?" line shows only with Not sure. The soil
    toast names the day the app will really ask again (`dueDate`, "in 20 days" past a week). A `<details>` opened at
    the bottom edge scrolls into view (one `toggle` listener; not in dialogs or the plant tools). "Add" keeps a word
    when the list tools appear. The Erase button says "Erase all data". Dark theme: the chosen segment is LIGHTER than
    its track (`.seg-opt`, `.profile-tabs`), and `.choice-btn` stands out from the dialog. Keep these when restyling.
  - 1.22.2 (Logan): feeding never counts days late (a feed skipped since spring read "101 days late"). Home's Feed row
    says "Due" in the calm color, the plant page "Feeding is due". Only watering says "N days late".
  - 1.22.3 (Logan: "list all at once ... the size we have now but scrollable"): the Add plant list holds every kind
    (`CARE_LIBRARY` minus generic), the 12 common ones first (`SPECIES_FIRST`), then A to Z, in a box that scrolls by
    itself (`clamp(220px, 100svh - 440px, 700px)`, overscroll contained) with "All N kinds of plants" under it. Going
    back to step 1 centers her pick in the box (`showPick`). Search shows every match.
    1.22.4 (Logan: "I don't know what it is" sat too low): the box leaves room for the count line and that link,
    which follows the count with no extra margin and stays on screen down to a 667px-tall iPhone.
    1.23.2 (Logan: after Back, the first pick still looked selected; "we don't need a checkmark"): in Add, nothing in
    the list stays marked (no `aria-pressed`, no tick, no "Selected:" line); `data-last` only keeps the list scrolled
    to where she was. Edit keeps its selected row and tick.

- 1.24.3 (four findings of the 1.24.2 bug pass, audit A58): the favorite heart is clay on the light plant-page button;
  a Feed row ("Due") sorts as due today, so late waterings come first (`dailyCare` `rank`); an archived plant's page has
  no Log care and no "Something wrong?" row (open plans still show); an empty check-up history says "No check-ups yet."
  The 12px tab labels under 374px were fixed in 1.25.1.
- 1.25.1 improvement pass (Logan 2026-12-22: "run through Windowsill and make significant improvements"; found by
  walking every screen and timing Add plant with 1,000 kinds). Styles: the "1.25.1" block at the end of styles.css.
  Test: tests/improve.spec.js.
  - Add plant list is ready for 1,000 kinds: a row holds an empty `.pot-slot` (the pot's exact box) and its pot is
    drawn when the row nears the box (`potWatch`, an IntersectionObserver on `#species-list`; the first
    `SPECIES_EAGER` rows are drawn at once). Drawing every pot up front took about 2 s per open, search clear and pick
    with 1,000 kinds on a mid phone (4x CPU throttle; 0.5 s with 250); now about 0.3 s and 0.1 s. Keep it lazy.
  - The list has a heading per letter (`.sp-letter`: "Most common", then A to Z) that sticks to the top of the box.
    No headings while searching.
  - Search order (`rank` in `drawSpecies`): names that start with the word, names with a word that starts with it,
    names that contain it, other names for a plant, Latin names; ties keep the library order. A plant found only by
    another name says so under its name ("Also called devil's ivy", `.sp-aka`) in place of the Latin name.
  - A name Windowsill fills in is never one she already has (`freshPlantName`: "Pothos", then "Pothos 2"; also for a
    scan's suggested name). A name she types is never changed (saving a duplicate still asks first). `namedAsType`
    treats "Pothos 2" as named by its type.
  - Home: the toast stops short of the care ring when the two would overlap (`fitToast`, called by `toast()` and at
    the end of `render()`; it sets `padding-right` on `.toast-region`), so she sees the ring advance. Scrolled away
    from the ring, on other screens, or under 200px of room: full width as before.
  - Care tab: a "How much" row (`sp.amount`) under Watering. The sitter sheet had it, her own Care tab did not.
  - Tab labels are 13px on phones under 374px too. `placeTabGlass` places the bubble from the tab's fractional
    rect (whole-pixel offsets left it up to half a pixel off, which is what failed at 320px before).
  - A saved check-up opened on an archived plant shows no "What to do now" (no re-check, pause or schedule change),
    only a line saying it is archived.
- 1.29.0 bug pass (Logan 2026-12-22: "check for bugs and improvements"; suite, every screen in light and dark, random
  taps on three dates). Test: audit.spec.js A64, A65.
  - Search compares folded text (`foldText`: lower case, no accents, no apostrophes or quotes of either kind, hyphens
    and dashes as spaces, single spaces, no punctuation at the end of a word). An iPhone types a curly apostrophe, so
    "bird’s nest" found nothing among names written with a straight one; "birds nest" and "mother in law" found
    nothing either. Used by the Add/Edit plant list (`speciesText` folds each kind once), Your plants, the Plant Doctor
    picker, plant History and Check-up history, and by `namedAsType`. Compare search text with `foldText`, never with
    a bare `toLowerCase()`. In the plant list, several words also match in any order ("fern boston").
  - Coming up: the day one week away reads "Next Tue". It used to show today's own weekday name.
- 1.29.1 (Logan 2026-12-23: two Plant Doctor answers tapped quickly were dropped, and a double tap zoomed the screen;
  "it shouldn't allow that anywhere"). An iPhone reads a second quick tap near the first as a double tap: it zooms and
  that tap never becomes a click. `html { touch-action: manipulation }` (the "1.29.1" block at the end of styles.css,
  plus the controls through `:where()`) turns the double tap off on every screen, sheet and dialog; scrolling and
  pinch zoom stay. Never add a `touch-action` that lets the double tap back in, and never fix zoom with
  `preventDefault` on touchend (that drops the tap). Plant Doctor questions: a card that moved in by itself after a
  one-answer tap takes no answer until its slide has ended (`guarded` in `docAsk`), so a second tap can't answer the
  next question unseen. Not testable in Chromium: the zoom itself (needs a real iPhone). Test: audit.spec.js A67.
- 1.29.0, the four ideas Logan picked from that pass ("Lets add those features"). Test: tests/guide.spec.js.
  - Plant guide (`viewGuide`, `#/guide` and `#/guide/<key>`): look up any kind without adding it. The list is every
    kind A to Z with the Add list's search (`foldText`, same ranking, "Also called") and lazy pots; a kind's page
    shows its drawing, "How often", the Care guide rows and pet safety, and "Add this plant" (`state.guidePick` ->
    `#/add`, where `pick()` runs once the sheet is built). Read-only, nothing is saved. Reached from the Add a plant
    sheet ("Look up a plant", its own group) and Settings > Plant care > Plant guide. It stays under the area she
    came from. Look keys up with `own(CARE_BY_KEY, key)`: a link can carry `__proto__`. Styles: the "1.29" block.
  - A plant opened from the windowsill grows out of its pot (`pickedPot` + `growFromPot`, the mirror of
    `returnToPot`): an inert copy of the sill pot glides to the page's big pot and grows to its size while the page
    fades in; the real pot is hidden until it lands. A page with a photo has no drawn pot, so it slides in as usual.
    Reduced motion: none.
  - Greeting from midnight to 4:59 is "Up late, Bri?" ("Up late?" with no name); it was "Good evening".
  - Plant Doctor picker: a plant that needs a soil check first (`checkSoilFirst`) and is due says "Check soil", also
    when its last watering is unknown (that one is due "today", which used to show its room).

## Data model (IndexedDB `windowsill` v2: stores `plants` keyPath id, `meta` key/value, `photos` keyPath id + index plantId)
```
plant = { id, name, speciesKey|null, room, light: "low"|"medium"|"bright indirect"|"direct",
          waterEveryDays, feedEveryDays|null, potSize: ""|"Small"|"Medium"|"Large", acquiredDate,
          potColor: "terracotta"|"white"|"sage"|"blue" (POT_COLORS; default terracotta),
          notes, photoId|null, thumbId|null, sample (bool, example plants), sci: string|null (from a scan),
          photo|null, thumb|null,             // LEGACY data URLs: only present if converting them failed
          log: [{ type: "water"|"feed"|"repot"|"mist"|"note", date: "YYYY-MM-DD", text?, tag? }],  // tag: MILESTONES key, notes only (1.17)
          archived?: { date, reason: "gifted"|"lost"|"stopped" },   // 1.17, absent = on the windowsill
          idScore?: 0..1,                     // 1.18: match score of the scan that named it; cleared when she picks the species
          growth: [{ id, date, photo? }],     // max 30; id = photo record id (photo = legacy data URL fallback)
          snoozeUntil: "YYYY-MM-DD"|null,      // "Still damp": not due until this date; watering clears it
          suggestDismissedUntil: "YYYY-MM-DD"|null,  // "Keep" on a smart-schedule suggestion (60 days)
          health: [{ date, green, yellow, brown, pale }],   // leaf color checks, whole percents, max 24
          observations: [{ id, date, condition: "dry"|"damp"|"wet"|"unsure", source: "check"|"stillDamp",
                           recheckUntil? }],   // soil checks she recorded (1.16), max 120, oldest dropped
          checkups: [{ id, date, symptoms: [DOC_SYMPTOMS keys ≤3], answers: { question: value | [values] (1.26.1) }, fromLog: { question: true },
                       flags: { flag: sentence }, topCause, ranked: [3 CAUSES keys], checklistDone: ['cause:stepIndex'],
                       followUp: date|null, outcome: 'better'|'same'|'worse'|null,
                       outcomes?: [{ date, outcome }] }] }  // 1.18: every answer, oldest first; 20 check-ups per plant, see below
meta.settings = { winterMode: "auto"|"on"|"off", hemisphere: "north"|"south", reminderTime: "09:00",
                  calendarMode: "daily"|"plant" }
meta.persistAsked = true            // navigator.storage.persist() requested once
meta.firstUse = "YYYY-MM-DD"        // set on first launch (backup nudge timing)
meta.lastBackup = "YYYY-MM-DD"|null // set on every backup export
meta.backupNudgeUntil = date|null   // backup card dismissed (14 days)
meta.lastIcsExport = { date, mode, signature }|null   // see Calendar below
meta.noteSeen = true|null           // the personal note card was closed on Today
meta.plantTipSeen = true|null       // 1.19.1: "How this page works" closed on a plant page
meta.plantnetConsent = true|null    // user tapped Allow on the plant ID explainer (Settings can turn it off)
photo  = { id, plantId, kind: "main"|"thumb"|"growth", date, blob }   // JPEG Blob via canvas.toBlob, q0.7
         // main ≤600px, thumb 160px square, growth ≤600px
localStorage "ws-install-dismissed" = Android/desktop install banner dismissed
localStorage "ws-theme" = "light"|"dark" (Settings > Look, 1.20; absent = match the phone; not in backups)
```
Photos (v1.3): plant records stay tiny (a few hundred bytes), so watering/editing never rewrites image data.
- All writes that touch photos go through `DB.putPlantAndPhotos(p, newRecs, deleteIds)` (one transaction);
  `DB.deletePlantAndPhotos(id)` uses the plantId index. Reset clears both stores. Plain care changes: `savePlant(p)`.
- Display: `photoImg(id, legacyDataURL, props)` gives an `<img decoding=async>` whose src is set only when it nears
  the screen (IntersectionObserver). Object URLs are cached (`photoURLs`, LRU 200) and revoked on delete/eviction
  (`forgetPhoto`). Lists use thumbs (`thumbOf(p)`); the full photo and growth photos only on plant detail.
- Migration v1 -> v2 runs in `onupgradeneeded` (`migratePhotosInUpgrade`, synchronous `dataURLToBlob`), then
  `migrateLeftoverPhotos()` retries anything left on every start. `extractPhotos()` is idempotent and lossless:
  only data-URL fields are touched and a failed conversion keeps the data URL on the plant (still displayed).
- Backup format is unchanged: export inlines photos as data URLs (`photo`, `thumb`, `growth[].photo`; ids
  stripped), built plant by plant as Blob parts with a progress toast. Import replaces everything and converts
  the data URLs back to Blobs plant by plant (progress toast, yields between plants). On phones, if preparing
  took > 2.5s, a "Backup ready · Save backup" dialog gets a fresh tap for the share sheet.
`normalizePlant()` sanitizes every plant (incl. snoozeUntil/suggestDismissedUntil) on load and on backup
import. It never trims `growth` or `checkups` (1.15.8): limits are enforced when adding, never by silent eviction.
Restore bounds future dates with `boundCareDates(p, backupDay(exportedAt))`: every choice that sets a date lives in
`CARE_DELAYS` and `MAX_AHEAD` derives from it (snooze 7, feed 3, follow-up 14 days past the backup day). Further out:
pause/feed snooze dropped, an open follow-up kept but due today. Past dates are kept as stored. Add a new picker
choice to CARE_DELAYS, never a literal list. Backup JSON = `{ app: "windowsill", version, exportedAt, settings, plants }` (plants include all fields).

## Care logic
- Next water = last `water` log date (or acquiredDate) + interval. Due date = later of next water and
  `snoozeUntil` (`dueDate()`); while snoozed the plant isn't due and shows "Checking again Tue".
- Interval × 1.3 (rounded) when winter adjustment is active (`isWinterOn(date)`): on / off / auto (Nov–Feb north,
  May–Aug south). Hemisphere is guessed from the timezone on first launch.
- Pot gauge (`scheduleLeft()`) = 1 − daysSinceWater / interval, clamped 0..1. It is schedule progress, NOT soil
  moisture (1.15.8): the shelf aria-label says "Pot gauge: N of M days left until the next soil check" (`gaugeText`),
  never a percentage, and the Care tab explains it. Unknown history keeps the question mark.
- Soil checks (1.16, `checkSoil(p)` -> `recordSoil(p, condition, until, source)`): Dry / Damp / Wet / Not sure. Dry never
  logs a watering (only Water does) and clears a pause; damp/wet pause 1-3 days (CARE_DELAYS.stillDamp, default 2 / 3).
  "Still damp" is the same path (source 'stillDamp'): one Undo removes the observation and the pause. Plants that need a
  soil check first (`checkSoilFirst`) show "Check soil" instead of "Still damp" on Today and the water card. A dry check on
  or after a too-wet check-up ends the `wetHold`. A soil check from today prefills the Plant Doctor soil question.
- "Why today?" (`whyRows(p)`, water card and the soil sheet): last watering, schedule and winter pace (with her
  hemisphere's months), the due day, a pause, a wet hold and the last soil check. Facts only, built from dueDate inputs.
- Damp when due (`dampSuggestion(p)`): 3+ watering cycles in the last 120 days with a damp/wet check on or after the due
  day (one per cycle; early checks don't count) suggest base + 2 days. Shown only when the rhythm suggestion isn't,
  with the dates; Update has Undo (`updateSchedule`), Keep hides suggestions for 60 days. Never changes anything itself.
- Today sorts ties by name, then type, then id (stable). Water all lists the due plants it leaves out (`.left-out`).
- History tab (1.17, `historyEvents(p)` -> `profileHistory`): one read-only timeline over log, observations, check-ups
  (+ outcomes), color checks, growth photos and the archive date. The arrays stay the source of truth. Order: date desc,
  then kind rank, then position (stable). Recovery photos show once, "Linked to the <date> check-up". Chips All / Care /
  Photos / Doctor / Notes, a search box (patches the list, never re-renders the page) and Load more (20 at a time).
  "Add" makes a note, a milestone (`MILESTONES`: new leaf, flowering, pruned, moved; stored as a note with `tag` and
  the label as text, so older versions still read it) or a repot, backdated up to today. Editing keeps the tag.
- Archive (1.17, `archivePlant` / `restorePlant` / `setArchived`, Undo on both): from the edit sheet and the Plants
  long-press sheet (1.18.4: no longer in the plant's More). `activePlants()` feeds Today, the ring, the badge (`dueCount`), anniversaries, spring
  repotting, the sitter sheet, the Plant Doctor picker and the calendar (.ics + signature). Plants hides archived plants
  except under the Archived filter (shown only when one exists). Open follow-ups stay saved and come back on restore;
  the restore dialog says when the next soil check is. A restored backup pulls a future archive date back to today.
- Backup counts under Export backup (`backupCounts`). Care log CSV (`careCSV`/`exportCSV`, Settings): no photos, BOM +
  CRLF, every cell quoted, cells starting with = + - @ tab or CR get a leading apostrophe; labeled "not a backup".
- Older versions (before 1.16) drop `observations` when they load or restore a backup; nothing else changes.
- Logging: `logAction(p, type, text?, date?)` — every log has Undo in the toast. "Different day?" backdates
  (max today). "Water all (N)" appears with 2+ due plants; one Undo reverts all. Watering clears snoozeUntil.
- Feeding (Today "Feed" section): only in the growing season (Mar–Sep north, Sep–Mar south). Next feed = last
  feed (or acquiredDate) + feedEveryDays, but never earlier than this season's start (no "90 days late" in spring).
- Smart schedule (`scheduleSuggestion()`): 4+ waterings; gaps > 3× interval are ignored (away); gaps that started
  in winter pace are divided by 1.3 before comparing to the base interval. If the last 3 gaps all differ from
  the base by 2+ days in the same direction, suggest the median of the last 8 gaps. "Keep" hides it for 60 days.
- App badge (`navigator.setAppBadge`) = number of plants due or overdue; updated on open, water, edits.
- Backup nudge card on Today: plants exist and lastBackup is 30+ days old, or never and firstUse is 14+ days ago.

## Plant check-up (v1.10, the "Plant doctor" tab; replaced the flat symptom list)
- Header (1.19.1): a back arrow top left on steps 2-4 (questions step back one at a time) and on step 1 when opened from
  another area; the plant glide on step 1 -> 2 starts after 60ms and takes 260ms (Logan found it slow).
- Routes: `#/doctor` (1 which plant: searchable grid in batches of 12 + "Check another plant") → `#/doctor/see` (2 up to 3 of 14
  symptom tiles) → `#/doctor/ask` (3: 2–4 questions, one card at a time) → `#/doctor/result` (4). `#/doctor/plant/<id>`
  starts for a plant (plant detail "Something wrong?", or the color-check link with `state.doctorPreset`) and
  `replaceState`s to /see, so the back gesture goes plant ← symptoms ← questions ← result. A step reached without its
  state (reload, restart) falls back to step 1. With no plants, start at symptoms and show three steps. Otherwise show four.
- No re-render on taps: tiles, chips, checklist ticks and actions patch the tapped element / a status line in place
  (tests assert the tapped element and scrollY don't move). Only a step change renders: scroll to top, focus the h1
  (preventScroll), CSS slide-in (`.doc-step.anim-fwd|back`, 220ms transform/opacity, `.view.doctor { overflow-x: clip }`
  so the 28px start never widens the page). NOT the View Transitions API: `document.startViewTransition()` crashed
  Playwright's WebKit (page closed) even with no named elements, so it is never called (test asserts it).
  Reduced motion: no animations or transitions. The hint "up to 3" floats above the sticky Next (never moves layout);
  the sticky footer subtracts `--ios-gap` like every bottom-pinned rule.
- The camera and file picker use the scanner’s local color analysis. Only confirmed symptoms enter the scoring engine.
  `#/doctor/history` searches the saved records by plant, symptom or cause. The single unfinished draft in
  `ws-doctor-draft` holds choices only. Photo previews remain in memory until explicitly saved.
- Recovery photos share the growth gallery’s 30-photo limit and backup format. Optional `growth[].checkupId` links
  photos to their check-up. Deleting a photo removes it from both views. The earliest linked photo provides the
  personal symptom reference. The photo store retries aborted Blob writes with bytes and MIME type on WebKit.
- Questions (`DOC_QUESTIONS`: soil, under, smell, where, feel, change, light, waterSource, air; each + "Not sure"): `doctorQuestions()` picks
  2–4 based on symptoms and species traits. Watering history is context only for soil. Prefill light from the plant's setting, change = repotted / new / fed from the log; shown with a
  "From your log" tag; changing the answer drops it. Tapping an answer auto-advances after 260ms; Back steps back.
- Several answers (1.26.1, Logan: "you should be able to select more than one"): questions with `multi` (under, where,
  feel, change, waterSource) take every answer that fits: chips are checkboxes, "Choose all that fit.", no auto-advance,
  and Back / Next stick above the tab bar (`.q-card.multi .q-nav`; Next is off until she picks). Answers in `only`
  ("Nothing", "All over", "Normal") and "Not sure" stand alone: picking one clears the rest and the other way round
  (`toggleAnswer`). Stored as one value, or an array of 2+ in the question's order (`cleanAnswer`, also used on
  import and for the draft; read with `answerList`). Each answer is its own evidence in `diagnose`. Soil, smell, dry
  air and light keep ONE answer on purpose (only one can be true; the soil answer decides thirst vs too wet) and still
  move on with a tap. Versions before 1.26.1 drop an array answer when they load it; the saved result stays.
  Tests use `docAnswer(page, text)` (helpers.js).
- Engine (`diagnose()` in care-library.js, pure, unit-tested in Node): evidence ids `s:<symptom>`, `a:<q>=<value>`,
  `c:<flag>`; each of the 22 CAUSES has weights (negative = contradicting). A cause with none of her symptoms among
  its positive evidence scores 0 at most (1.15.14). Score = sum; rank (ties by CAUSES order);
  top = Likely if score ≥ 6 and 3+ ahead, else Possible; others Possible if ≥ max(3, 60% of top), else Less likely.
  The result shows the strongest reason under the cause ("Because the soil is wet or soggy."); the other two sit in "More
  reasons". Winter adds only 1 to Winter rest (v1.15.4; 4 made it the most common winter answer), so a symptom decides.
  Reopened check-ups keep their saved cause and order (`savedOrder`), even if the scoring has changed since. Flags come from `doctorFlags(p)`: overdue, recent, winter /
  growing, repotted (≤45 days), longPot (≥18 months), newPlant (≤30 days), fedRecently (≤14 d), notFed (90+ days in
  season), scanYellow/scanBrown (color check ≤30 days, ≥15%), and species traits (`sp.traits`: tapWater, humidity,
  moveSensitive, rotProne from TRAIT_GROUPS/TRAIT_KEYS). Urgency: today (terracotta: root rot, spreading pests, thirst;
  pests start with "Move it away from other plants first"), week, watch. `treat` causes add a pets line;
  `TRAIT_TIPS` add a species note when the trait matches the top cause.
- Too wet (v1.15.4, `wetHold(p)`): while the newest check-up says overwater or rootrot, isn't marked Better, and no
  watering is logged on a later day, Today, the profile and the sitter sheet say "Check soil" instead of "late", and
  Water all leaves the plant out (`checkSoilFirst`, shared with an unknown last watering).
- Reasons from context flags are written per cause (`CAUSE_WHY`, v1.15.7; winter-only in 1.15.6). Every cause with a
  `c:winter` weight needs its own winter line, and a non-fact flag (trait or season) used by 2+ causes may keep its log
  sentence under at most one of them. Facts from her log (watered, fed, repotted, color check…) are shared as they are.
  doctor-engine.spec.js fails on a duplicate or a missing one. Overrides are lowercased after "Because" (`w.own`).
- The soil answer wins (v1.15.5): damp or wet rules out Too thirsty, dry rules out Too much water (both in `diagnose`).
  Too thirsty without a "dry" answer is never Likely, says "Check the soil first", and offers "I checked the soil"
  (`docCheckSoil`, re-scores the same check-up) instead of Water now. Wet soil with any other cause adds a line about
  letting it dry and also counts as a `wetHold`.
- Buttons match the result: too wet leads with Pause watering (root rot suggests 7 days); too thirsty offers Water now
  (hidden once watered) and no pause. Checklist ticks save one after another (`tickSave`), because overlapping saves
  of one plant look like an edit from another window.
- Check-up limit (1.15.8, `makeRoomForCheckup`): at 20, a new check-up asks before removing the oldest FINISHED one
  (outcome or no follow-up) that no recovery photo links to. If every one is open or linked, nothing is saved and a
  dialog says why. Color checks keep the latest 24 (`MAX_HEALTH`); the toast names the reading that was replaced.
- Result actions (plant only): Log what I did (note, prefilled with the ticked steps), Pause watering (snooze 3/5/7),
  Change watering schedule (`state.focusField = 'f-water'` then #/edit), Remind me to re-check (follow-up 3/7/14,
  default 7). Check-ups save on reaching the result (one record per session; going back and changing answers updates
  it). Today shows "How's <name> doing?" on the follow-up date (1.18: with the first linked and latest photo, steps done and
  earlier answers; `outcomes` keeps every answer, a new re-check never erases one): Better closes it; Same/Worse saves the outcome and
  reopens the result with the next cause in `ranked` highlighted ("Next most likely"). Plant detail lists check-ups.
- Copy: warm and brief; lengths in inches only (test greps for metric lengths). Symptom art: flat two-tone inline SVG
  `<symbol>`s injected once (`ensureDocArt`, `#doc-art`), drawn with `<use>`.
- Tests: tests/doctor-engine.spec.js (20+ fixture cases), tests/doctor.spec.js (flows light/dark, Chromium + WebKit,
  360/390/430, back gesture, no jumps, follow-up with the clock, history, backup round trip, hostile import).
  Contact sheet: `node tests/doctor-sheet.js` → tests/.out/doctor-contact-sheet.png.

## Calendar (.ics)
- Default `calendarMode: "daily"`: ONE timed event "Check Windowsill" at the reminder time (floating local time),
  `RRULE:FREQ=DAILY`, VALARM `TRIGGER:PT0M`, `UID:windowsill-daily@windowsill.app`.
- Option `"plant"`: one all-day VEVENT per plant, `RRULE:FREQ=DAILY;INTERVAL=<interval>`, VALARM at reminder time,
  `UID:windowsill-<plantId>@windowsill.app`. Doesn't adjust when watering early/late.
- Always increasing SEQUENCE + stable UIDs so re-import updates instead of duplicating.
- `meta.lastIcsExport.signature` = reminder time + per plant (sorted by id) species, title, interval and the series
  phase (start date mod interval) (`icsSignature()`, 1.15.14: an on-schedule watering keeps the same series, so it no
  longer asks to export again); in per-plant mode Settings shows "Changes to export" when it no longer matches.

## Launch intro ("Sunrise", 1.22.5) + launch screen
- Logan asked for an intro that "sells like a commercial" and picked Sunrise from two rounds of storyboards (the first
  round, one pot and one drop, was "bland"; /mnt/project-files/intro-directions/). About 3.7s since 1.23.4 (2.8s was
  "too fast" for the sun and plants to shine: the sun takes 2.3s to rise, the name holds about half a second), on every cold launch;
  never on visibilitychange/routing, never after an update reload (sessionStorage `ws-reloaded` < 10s).
- Story: the green launch screen clears to a night window that fills the top 60% of the screen (`--sill-y`); the sun
  rises from behind the sill to the top right; the sky goes navy -> peach -> the sky Home has right now; her plants
  stand on the sill as silhouettes, take color as the sun passes and lift their leaves; "Windowsill" rises letter by
  letter on the paper under the sill; then the window settles into the Home band and each pot lands on its real pot.
- Night (20:00-4:59, class `night`) and the dark theme: the moon instead (pale `--orb-*`), no peach layer, sky stays dark.
  The inline script in index.html sets `afternoon` / `dusk` / `night` on `#intro` (same hours as `skyNow`/`skyTone`),
  and `.intro` shares the `.sill` sky variables in styles.css, so the last frame always matches the band.
- Static `#intro` in index.html (aria-hidden, nothing focusable), generated by `python tools/make_intro.py` (the block
  between `<!-- intro:start -->` and `<!-- intro:end -->`). Sky layers, sun, bars, the dark cover under the sill and
  the wordmark are CSS animations (styles.css `.intro`), so they play before app.js loads. The inline script removes
  the overlay after 8s no matter what. `.intro-strip` repeats the green status-bar strip.
- `runIntro()` (app.js, times in `INTRO`, ms on the intro clock = the `.intro-orbit` animation's currentTime; a late
  start shifts only the script's part): once Home has rendered it copies up to three shelf pots that are fully on
  screen (the middle ones when there are more) into `.intro-pots`: a lit copy and a dark copy each (`copy()`; ids
  renamed, the due badge dropped, every leaf wrapped in `<g class="pl">` so the lift doesn't replace the leaf's own
  rotation). 1.24.2 (Logan: his own plant hung below the sill on his iPhone): `.intro-pots` IS the sill line (top
  `--sill-y`, height 0) and each pot is placed up from it, so a pot stands on the sill even when an installed iPhone
  settles its screen height (`--ios-gap`) after the pots were placed; the ending measures the sill and the pots when
  it starts. Never place a pot at a pixel measured earlier. Copies also drop the recovery badge. Pots appear at 350, color from 900, leaves lift from 1350 (one spring curve). At 3000 the sky scales (3350 held the finished picture "just a bit too long" for Logan)
  (scaleY) and the paper panel slides up to the real ledge (700ms, one ease-in-out), pots fly to their real pots, the
  greeting, other pots, the first sections and the tab bar rise in underneath, and the overlay fades over the last
  120ms when everything lines up. Transform + opacity only.
- Home with no plants (no `.sill`; 1.23.1, Logan: without plants the intro "looks empty"): three example pots stand
  in (bird of paradise, monstera, croton since 1.23.4: Logan saw two monsteras and asked for three different,
  cooler-looking plants; drawn by `potMarkup`, never saved). The middle one is a copy of the pot drawn on
  the empty Home when that is on screen (`landing`). 1.23.3 (Logan: the pot flew over the page and sat on the plant
  already in the window; "a lot cleaner"): Home stays covered by paper (`ov` background) while the sky and the ledge
  shrink onto Home's small window (`.empty-art`), the middle pot rides along, the side pots fade in the first 200ms,
  and Home is uncovered only when everything lines up (same timing as the band ending). Never show Home under a
  moving pot. No window to land on: all three fade.
  Not on Home (deep link, shortcut): fades out at once.
- Tap (click, so the tap can't fall through) or any key ends it at once; cancelling every animation leaves the real
  Home as it is. The update banner waits until the overlay is gone.
- Reduce Motion: the intro plays IN FULL (Logan, 2026-12-17: "I would like the full animation"). It is the one
  exception to the reduced-motion rule; don't add a reduced-motion fade back.
- Test: tests/lifecycle.spec.js (plays with 0/1/3/7 plants, her pots land within 1px, night = moon, skip, deep link,
  reduced motion plays in full).
- Launch screen: manifest `background_color` #17452c (Android splash); `apple-touch-startup-image` tags for iPhone
  (11 sizes incl. iPhone Air 1260×2736);
  status bar `black-translucent` with a fixed green `body::before` strip of height env(safe-area-inset-top) so the
  status bar never shows white and stays readable on white pages.

## Greeting (v1.6.1, fixed name since 1.6.3)
- This app is made for one person, Bri. The Today heading is `greeting()`: "Good morning" 5:00–11:59, "Good
  afternoon" 12:00–16:59, "Good evening" 17:00–23:59, "Up late, Bri?" 0:00–4:59 (1.29), + ", Bri!" (`OWNER`, from `WINDOWSILL_PERSONAL.name` in config.js
  since 1.27; no setting, by request). With no name: "Good morning!". The tab
  is still called Today. Coming back to the app re-renders when the greeting changed (`state.renderedGreeting`),
  not only on a new day. Font size clamps so it fits one line at 360px.

## Two editions (1.27, Logan 2026-12-22: "leave hers as is with the personal touches. But make the exact same app just removing her touches")
- Bri's app = the repo root, as always. Her touches are data in config.js: `WINDOWSILL_PERSONAL = { name, birthday,
  note }`. app.js reads it into `OWNER`, `BIRTHDAY`, `PERSONAL_NOTE` and works with any of them missing.
- For anyone = `python3 anyone/build.py SITE_DIR` on a clean copy: `WINDOWSILL_PERSONAL = null` (no name in the
  greeting, no birthday, no note), own storage (database/channel `windowsill-anyone`, keys `wsa-*`, caches
  `windowsill-anyone-vNN`), manifest id `./?app=anyone`, noindex kept unless `--index`. `anyone/README.md` has the
  publishing notes (second repo + `anyone/deploy-workflow.yml`, Pl@ntNet key and quota).
- One codebase: never fork the app for the other edition. A personal touch goes into `WINDOWSILL_PERSONAL`, never
  into text in a script (the build fails on the name). If you rename something `anyone/build.py` patches (the same
  lines as preview/build.py), update both. Test: tests/anyone.spec.js.

## Personal touches (v1.7; since 1.27 their values come from `WINDOWSILL_PERSONAL` in config.js)
- `BIRTHDAY` {month: 8, day: 31}: greeting "Happy birthday, Bri!", line "Have a lovely day. The plants say hi.",
  12 leaves drift across the band once per session (`.bday-leaf`, transform/opacity, start after the intro;
  none under reduced motion).
- `dailyLine()` under the summary: birthday > plant anniversary ("X has been with you for N years today", the
  date of `acquiredDate`; Feb 29 -> Feb 28) > winter soil reminder (Mon/Thu while winter pace is on) > one line
  per weekday (`DAY_LINES`). Nothing due: "All caught up. Nice work, Bri."
- Plant detail: "With you since March 2025 · 1 year" (`withYou()`), or "N years together today" on the day.
  Not for example plants.
- Growth photos: with 2+, the first and latest sit side by side with "N months of growth".
- Pot color: 4 swatches in add/edit (radio inputs), used by `potMarkup()` everywhere (overdue = muted version).
- `PERSONAL_NOTE` {text, from}: when text is set, a card "A note for you, Bri" shows on Today until "Thank you"
  (meta.noteSeen), then stays readable in Settings → About. Empty text = no card. Text is rendered with
  textContent (newlines kept via white-space: pre-line).
- Test: pw/check6.js (fakes the date with an init script: Aug 31 and an anniversary day).

## Layout rules (v1.3)
- On installed iPhones, main scrolls inside a two-row grid. Use appScroller() for page scroll operations.
  Keep tabs in the second row. setupPhoneLayout() measures the cold-launch shortfall against the layout
  viewport only. Fixed overlays still subtract --ios-gap. See audit A25 and bottom-tabs.spec.js.
- Keyboard (1.15.12): while a text field has focus, layout() never SHRINKS the shell (iOS 26 reports a keyboard-short
  innerHeight and pans the page to the field; a shrunk shell left most of the screen blank when typing a room). A width
  change (rotation) still re-measures. On focusout it scrolls the document back to 0 and re-measures (0/150/400ms).
- Today rows (`li.row`) are a grid: [thumb + text (min-width 0)] [button, never shrinks]; "Still damp"
  (`.row-extra`) sits in row 2 under the text column. Names clamp to 2 lines; rooms (`.row-room`) are one line
  with ellipsis and wrap below the status when both don't fit. Cards: name 2 lines, room 1 line.
- Plant detail Overview (1.15.13, Logan found it too busy): one compact water card (`profileStats`: status, progress,
  Water + "Still damp" side by side when due), feed + light as quiet list rows (`profileFacts`), Feed/Mist/Photo/Note/More
  as soft green tiles without borders (80px tall), and Plant Doctor as one "Something wrong?" row (open plans still show
  as cards under it). Logan found a tall water card "way too big" and 44px round tool icons "super small": keep the
  card compact and the tools large. No new boxed tiles or button rows here without asking.
- Plant page cleanup (1.18.3, Logan's layout review): the big blue Water button shows only when due or late; before that
  the card has a quiet "Watered it early? Log it" link. Out of season, Feed moves from the tiles into More (the tiles
  stretch to fill the row, `--tools`). The light row no longer repeats the room. "Recent activity" became one row
  (`latestActivity`: the newest entry, "See full history" opens the History tab). History = growth photos, the
  timeline (check-ups carry "Re-check <date>" and a Review button; the separate Check-ups list and jump links are gone),
  then leaf color checks. "Last 12 weeks" moved to the Care tab.
- 1.18.4 (same review): Care tab has one Light row ("Its spot: …" + the guide's line) and the schedule leads with
  today's number ("every 12 days in winter (9 the rest of the year)"). Plant cards show recovery once (the Recovering
  tag, or "Check-up due" on the day; no pot badge on cards). Archive and Delete live in Edit and the card menu, not in
  More (More = Feed out of season, Repot, Different day?, Identify again, one row). The card menu says "Add/Change cover
  photo"; the plant tile says "Growth photo". Plant Doctor step 1 starts with "Continue <name>'s check-up" cards for
  open follow-ups (`.doc-follow`), marks those plants "Follow-up due", and "Check another plant" is a link next to the
  count. The Today swipe hint shows on the first 3 days with care to do (`swipeTip`, localStorage `ws-swipe-tip`).
  Test: tests/layout-review.spec.js.
- Shelf names (1.18.5, `fitShelf` after every Today render, on resize and once fonts load): if every plant fits on the
  shelf with its full name (slot = name width, 72-150px, 2 lines max), names show in full. If not, names hide
  (`.shelf.names-hidden`) and the first tap on a pot gives it a small hop and shows its name in a bubble centered over
  the pot (`peekShelfPot`, `.shelf-bubble` inside `.sill`, tail points at the pot, clamped inside the band). A second
  tap, or a tap on the bubble, opens the plant; tapping elsewhere, scrolling the shelf or 3.5s hides it. Keyboard Enter
  (click detail 0) opens the plant directly. Reduced motion: no hop, no bubble motion.
- Tidy shelves (1.28, Logan 2026-12-22: with a lot of plants he wants "a nice and clean shelf that is automatically
  generated ... not super compact and ugly"). When the pots no longer fit in one line with their names, `fitShelf`
  arranges them (`shelfPlan`, numbers in `SHELF_TIER`): one line without names up to what fits at 70px a pot (5 at
  390px), then two shelves (`.shelf-row`; the upper one, `.upper`, is a cream board, the lower one is the sill), then
  pages of two shelves she swipes (`.shelf-page`, scroll-snap, `.shelf.tiers`). Plants are shared evenly over pages and
  rows (11 = 3+3 and 2+3, never 5+5 and 1); the lower shelf takes the odd one. More plants add pages, never smaller
  pots. Page dots sit on the cream ledge (`.shelf-dots`, a short bar past 8 pages; decorative, aria-hidden). The window's
  cross bar is dropped behind two shelves (`.sill.two-shelves`). Order = the care order, page by page, row by row.
  Logan then asked for the shelf to "look a bit more realistic": the upper shelf is a board with a lit top edge,
  a front face, a darker underside, a soft shadow on the glass under it and two brackets (gradients on
  `.shelf-row.upper` + its pseudo-elements, mixed from `--sill` / `--sill-edge`), and each pot stands in a small
  shadow (`.shelf.names-hidden .potwrap::after`). These shadows are the one exception to "no drop shadows".
  The regrouping moves the same `a.shelf-pot` nodes, so the name bubble, the carry glide (now also up/down), Back to
  the pot and lazy drawings work as before; the intro takes its pots from the lower shelf. Test: tests/shelves.spec.js.
- Unknown last watering (1.18.6): the pot's "?" means `needsSoilCheck` (added with "not sure", nothing logged). Its Check
  soil sheet also asks "Remember when you last watered it?" (Today / Yesterday / 3 days ago / A week ago / Other day / Not
  sure). A date logs a real backdated watering (`logAction`), which ends the "?"; soil is optional then.
- 1.18.6 also carries PR 14's tab bar (no line above the tabs, 56px tabs, the bubble fully wraps "Plant doctor").
- Tab bubble (1.18.7, `placeTabGlass`): each tab is as wide as its icon/label + `--tab-pad` (16px, 13px under 374px; min
  64px), and the bubble (`.tab-glass`, a real span in the nav) takes the selected tab's exact width, so its padding is even
  and it never reaches the next label (Logan: the fixed-width bubble almost touched "Plant doctor"). Moving between tabs
  is a transform-only FLIP (width set at once, translateX/scaleX animated, 380ms); none under reduced motion.
  1.20: Logan tried a leaf-shaped bubble (several shapes, warm and green glass, a dark green bar) and went back to this
  bubble ("the leaf doesn't look as good as I thought"). Don't re-pitch a leaf bubble.
- Toast: top of screen; bottom in the add/edit sheet and on plant detail (top would cover Back/Edit), lifted
  above the update banner when that shows (`body.has-update`). On Home it stops short of the care ring (1.25.1, `fitToast`).
- Coming back to the app (visibilitychange) only re-renders if the day changed (`state.renderedDay`), so focus and
  the keyboard survive; a timer also re-renders at local midnight while the app stays open.

## Care library (care-library.js)
- 1,000 kinds since 1.26 (Logan, 2026-12-22: "add up to 1000 plants and renders for each"; 250 since 1.24, 161 before).
  22 hand-written entries, then ~980 rows in `MORE_SPECIES` built from `CARE_GROUPS` templates (vine, aroid, alocasia,
  prayer, fern, palm, cane, ficus, hoya, peperomia, small, flowering, bromeliad, begonia, succulent, trailsucc,
  cactus, herb, patio, and since 1.26 orchid, airplant, carnivorous, veg). 1,000 is the ceiling Logan named: add a kind
  only by replacing one, or ask first. The 1.26 rows sit between `// 1.25:start` and `// 1.25:end` (the work was
  numbered 1.25 until 1.25.1 shipped first). The existing orchids moved from `bromeliad` to `orchid` and the air plant
  to `airplant`; carnivorous plants get the `tapWater` trait and no feeding (`feed` 0 = null). Fields: key, name, botanical, shape, waterEveryDays, feedEveryDays, light, lightText,
  humidity, temperature, cats, dogs ('safe'|'toxic'|'unknown'|'varies'), petNote, problems, tip, amount (how much to
  water, used by the sitter sheet), aliases, botanicalSynonyms. Species search matches name, botanical, aliases, synonyms.
- Pet safety: checked against the ASPCA cats and dogs lists on 2026-12-13 (the 89 kinds added in 1.24: against the ASPCA's own plant pages on
  2026-12-18; 'safe' only where that page says non-toxic to cats and dogs, Easter lily is toxic to cats and safe for dogs); `ASPCA_FIXES` (applied last) is the
  source of truth where rows disagreed. Not listed by species = 'unknown', shown as "unknown (treat as toxic)".
  A genus entry ("Begonia spp.") counts as listed for its species.
  The 750 kinds added in 1.26 (checked 2026-12-22): 'safe' only where the plant's own ASPCA page was read and says
  non-toxic to cats and dogs, where its whole genus is listed that way, or for a named variety of a species already
  confirmed (167 safe in all). Pages looked up and not found (Hoya bella, China doll, queen's tears, prickly pear,
  cat grass, strawberry begonia and others) stay 'unknown'. Toxic marks for the new kinds follow the ASPCA lists and
  well-known families (aroids, euphorbias, kalanchoes, aloes, bulbs, nightshades) and were not each looked up.
- Order matters for scanner matching: the base species comes before its cultivars (pothos before Neon pothos).
  tests/plant-art.spec.js (third test) fails when a species sits after one of its named varieties, when a key or name
  repeats, or when the count is not 1,000. Scanner care by family: Orchidaceae -> orchid, the carnivorous families ->
  carnivorous; Tillandsia -> airplant through the genera in the guide.
- Care by kind (v1.5): every species records its `group`. For each group (+ 'general') there is a hidden entry
  `general-<group>` ("Fern (general care)", `generic: true`, `groupLabel`), with water/feed = median and light =
  most common of the guide's species in that group; pets 'unknown' (aroid/alocasia: 'toxic', calcium oxalate), no
  "(ASPCA)" suffix. Generic entries never show in the species picker and never match by name.
  `careMatch(sci, commons, genus, family)` in scanner.js: species/synonym/common name -> GENUS_GROUP (curated,
  wins) -> LIBRARY_GENUS_GROUP (genera in the guide, majority group) -> FAMILY_GROUP -> general-general.
  Pl@ntNet gives `species.genus` and `species.family`; the genus falls back to the first word of the name.
  Plants keep the scanned scientific name in `p.sci` (plant detail: "Polystichum munitum · fern care").

## Scanner (scanner.js) — the one network exception
- Opened from Plants (header "Scan"), Add plant ("Scan the plant to identify it"; keeps the typed draft via
  `state.scanFrom = 'add'`), and plant detail ("Health check" -> `#/scan/<id>`). Tab bar hidden (`body.is-scan`).
- Camera starts on a tap (iOS): getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }),
  video playsinline + muted. Denied / no camera / start errors show a message; "Choose a photo instead" (file
  input) always works. Tracks stop on capture, on leaving the view (`state.leave`), when hidden, and on pagehide.
- Overlay: brackets drawn on a canvas around the center 70%; sweep line is a CSS transform animation (1.6s, off
  under reduced motion). Capture flash/scale via WAAPI (transform/opacity only).
- Color check (on-device, every 140ms): center crop -> 96×96 canvas -> HSV. Plant pixel: s > 0.18, v > 0.15,
  hue 15–170°. Pale: s < 0.3 & v > 0.55; green: hue ≥ 70; yellow: 40–70 (or 15–40 bright); brown: 15–40 with v < 0.65.
  Moving average (alpha 0.35). Words: "Point at the leaves" (< 12% plant), "Lots of brown" (≥ 20%), "Some
  yellowing" (yellow ≥ 15% or yellow+brown ≥ 20%), else "Mostly healthy color". Always "estimate", never "diagnosis".
- Motion (1.15.10, `frameMotion`/`motionStep`/`steadyStep`): 32×32 luminance grids 140ms apart -> exposure change
  removed -> one Lucas–Kanade step = camera shift in cells (1 cell ≈ 2% of the picture) + residual. Smoothed, with
  hysteresis: "Hold steady" above 1.1 cells or residual 14, steady again below 0.8 / 10. Steady time adds up to 1s
  (auto-capture) and a wobble takes off 2× its time instead of restarting. The old rule (raw luminance change > 6)
  depended on contrast: a dark plant against a window never counted as still in a hand (audit A27).
- Trace overlay (1.15.10, `.scan-trace` canvas, `drawTrace`): leaf mask (24×24 blocks, hue ≥ 40° only, so a terracotta
  pot or shelf isn't traced) -> marching-squares outline (`traceOutline`) drawn as a dashed line flowing along the
  leaf edges, plus leaf points that light up as a ring spreads from the plant's middle (1.7s). Ready = solid outline.
  rAF loop only while live; reduced motion: no loop, a still outline redrawn by the color check. The CSS sweep line
  shows only until leaves are found (`.has-plant`).
- Layout: `.view.scan { touch-action: manipulation }` with `pan-y` on its parts and `pan-x pan-y` on the results
  sheet (1.15.14; a double tap on the camera zoomed the page on iPhone and hid every button, and pan-y on the whole
  view also stopped the reference photos swiping sideways in WebKit). Phone sideways (iOS ignores the manifest's portrait lock): live camera fits the screen with controls in a
  176px column on the right; the stage stops at that column so brackets and color check stay centered (audit A28).
- Identify: POST https://my-api.plantnet.org/v2/identify/all?include-related-images=true&nb-results=3&lang=en&api-key=…
  multipart `images` (JPEG ≤1280px q0.8) + `organs=auto`. 15s timeout (AbortController), +5s per extra photo
  (1.15.14; "Sending N photos to Pl@ntNet…"). 404 = no match, 429 =
  "Try again tomorrow", 401/403 = unavailable; never retried automatically. Offline, no key, or "Not now": a
  friendly note; the color check and "Add as a new plant" (with the photo) still work.
- Results sheet: top 3 with common + botanical name, confidence bar, reference image (referrerpolicy no-referrer),
  tag "In your care guide" (species match) or "<Kind> care" (e.g. "Fern care", from `careMatch`). Tap -> Add plant
  prefilled (care, name, photo, `sci`); every match gets a schedule, worst case basic houseplant care.
- Credit "Plant ID by Pl@ntNet" in the results, the scanner and Settings → About.
- Results sheet closes by swiping down (touch drag from scrollTop 0, `sheetDrag`), the X, or tapping the dimmed
  backdrop; the page behind never scrolls (backdrop touch-action none, overscroll-behavior contain). After closing,
  "Show matches again" reopens it (`scan.lastSheet`); Retake clears it. While open, everything behind it is inert
  (incl. the skip link and tab bar, `sheetOutside`) and Escape closes it from anywhere. The drag locks a direction
  after 8px, so sideways swipes stay with the photo strip.
- Organ labels (1.18, `ORGANS`): each scan photo carries `organ` (auto/leaf/flower/fruit/bark, chips under the thumbnails),
  sent as one `organs` value per image in image order (Pl@ntNet v2 /identify: up to 5 images, organs must match them).
  Close or weak matches add "What to photograph next" (a flower, else one leaf, else the whole plant) and Add another angle.
- Weak IDs (1.18, `WEAK_ID` 0.3, `weakId()`): a plant named by a scan under 30% never says "safe" for pets (petText, the
  Care tab, the sitter sheet); picking the species by hand clears `idScore`.
- Identify again (1.18, plant More -> `state.reidentify` -> #/scan, `reidentify(p, m)`): compares now/new species, botanical
  name, water interval and pets; only species/sci/idScore change unless she ticks "Also use its care schedule". Log
  dates, due dates, photos and check-ups stay; a note tagged `identified` goes in History; Undo restores all.
- Choosing a match sets `draft.fromScan = {name, sci, score, how}`: Add plant shows an "Identified by your scan"
  card (photo, names, `careSummary()` of what was filled in, a low-confidence line under 30%, Save plant /
  Scan again) in place of the scan button, and the species
  list is collapsed behind "Change". Picking another species removes the card. Test: pw/check5.js.
- Care plan (1.15.9, `tuneCare(sp, {potSize, plantStage, light})` in care-library.js, pure): guide care is for a medium
  plant in a medium pot in the species' light. The scan card asks Pot size / Plant size (Young, Medium, Mature) / Light
  with one-tap chips (a photo can't show scale or age; Pl@ntNet only names the species). Small pot water ×0.8, large
  ×1.25; each step darker ×1.2 water, brighter ×0.9; young or darker feeds ×1.5 (never stacked); clamp 1–90 / 1–180.
  Choosing a species applies it too. A number she typed is kept (only values still equal to the previous plan move),
  and "Using the numbers you set" says so. Test: tests/care-plan.spec.js.
- Health check mode saves `{date, green, yellow, brown, pale}` to `p.health` (same day replaces, cap 24). Plant
  detail shows the latest, the change since the previous one (±5 points), and a check-up link (symptom
  preselected) when yellow or brown rose 10+ points.
- Key: config.js `PLANTNET_KEY` from my.plantnet.org → /settings/api-key. There, "expose my API key" must be
  ticked and Authorized domains must list full origins: `https://lachork.github.io` and `http://localhost:8765`
  (scheme + host + non-default port; no trailing slash). A missing origin gives 403 "CORS error: Origin not
  allowed". Verified 2026-12-13 from localhost: a non-plant test image returns 404 "Species not found" (= key + CORS OK).

## Other v1.4 features
- Plant-sitter sheet (`#/sitter`, Settings → Going away?): each plant with next water, how much (`sp.amount`) and the
  pet warning (always). 1.15.8: one projection `sitterSheet(opts)` feeds the preview, Print and "Share as a file"
  (`shareSitter`, `escHTML`). "What to include": private notes OFF by default, photos and room names on, plus an
  optional note for the sitter. Choices live in `sitterOpts` only while the sheet is open (reset on leave, not saved).
- Spring repotting check on Today (Mar–Apr north, Sep–Oct south): plants with no repot log (or acquired) 12+ months ago.
- Plant detail "Last 12 weeks": 7×12 dot grid (numeric SVG), blue = watered, terracotta = fed, ring = today.
- manifest shortcuts: "Add plant" (./#/add) and "Scan a plant" (./#/scan).

## iPhone specifics
- Safari and the Home Screen app have SEPARATE storage; Safari can wipe data after ~7 days unused.
  `safariMode()` = isIOS && !standalone: empty state leads with install steps; with plants, Today shows a
  persistent (non-dismissible) notice with an Export backup button.
- Files (backup, .ics): `saveFile()` uses the share sheet (`navigator.canShare({files})` → `navigator.share`) on
  phones, falling back to `<a download>`; AbortError (user cancelled) is silent. Desktop always downloads.
- Care library intervals are deliberately conservative; pet safety follows the ASPCA lists (ZZ plant and
  string of pearls aren't listed there by name, so they're marked toxic with a note). The app tells users
  intervals are starting points: check the soil.

## Routes (hash)
`#/today` · `#/plants` · `#/plant/<id>` · `#/add` · `#/edit/<id>` · `#/doctor` · `#/settings` · `#/scan` (identify)
· `#/scan/<id>` (health check for that plant) · `#/sitter` (plant-sitter sheet) · `#/guide`, `#/guide/<key>` (Plant guide, 1.29)
Views can set `state.leave` (cleanup run by render() before the next view; the scanner stops the camera).

## Automated tests (tests/, v1.7.3 audit) — run before every deploy
```
npm install                      # dev-only: @playwright/test + axe-core (never loaded by the app)
npx playwright install chromium webkit
npm test                         # whole suite, ~2 min; starts tests/server.js on 8765 itself
npx playwright test tests/audit.spec.js -g A05     # one test
npm run test:perf                # tests/perf/perf.js [label] -> tests/.out/perf-<label>.json (4x CPU throttle)
REAL_PLANTNET=1 npx playwright test -g "real call"  # one real Pl@ntNet request (uses the daily quota)
```
- Projects: `iphone-chromium` (iPhone 13 descriptor on Chromium, every test) and `iphone-webkit` (tests tagged
  `@webkit`: date math, ICS, overflow). `tests/helpers.js`: `boot()` (fake clock + timezone, skips the intro),
  `seed()`, `zoned()`, `noHScroll()`, an `errors` fixture that fails the test on any page error / console.error,
  `serve()` + `oldVersion(sha)` (git archive of an old commit, for migration and real-update tests).
- Specs: dates (every day of 2027 in 4 timezones, DST, leap, winter, snooze, backdating), data (0–200 plants,
  hostile text, backup round trip, bad/old/50 MB backups, IndexedDB missing, migration from 1.0.0/1.2.1/1.4.0/1.7.2),
  lifecycle (intro, offline + deep link, real SW update, rapid open/close), scanner (camera errors, stream
  cleanup, Pl@ntNet 200/404/429/500/timeout/offline, mocked), ui (axe on every route light/dark, 4 widths,
  covered buttons, keyboard), audit (one regression test per AUDIT.md finding).
- A new bug gets a test in audit.spec.js that fails before the fix. AUDIT.md has the findings and perf numbers.
- Behavior settled by the audit: winter pace is picked by the date of the last watering (no jump on Mar 1/Nov 1);
  import is all-or-nothing (`DB.replaceAll`) and requires `app: "windowsill"`; every failed write rolls back and
  toasts (`saveFailed`); actions are guarded against double taps (`inFlight`); other open copies reload after a
  write (BroadcastChannel 'windowsill', `reloadFromDB`, deferred while busy); `icon()` caches parsed SVG.
- 1.15.14: plant writes (`putPlantAndPhotos`, `putPlants`, `deletePlantAndPhotos`) run one at a time through
  `DB.queue`, each snapshotting the plant when its turn comes, so two quick actions on one plant never clash as
  "changed in another window". `DB.pending` counts as busy, and a reload that overlapped a save retries.
- Edit drafts (`ws-plant-draft`) are rebased on the plant when Edit opens: fields she didn't change follow the
  stored plant, and Save deletes only photos this edit replaced. Edit opens on the step holding `state.focusField`.
  A draft brought back from storage with real changes shows "Your unsaved changes from <day> are still here · Start
  over" (`restoredNote`); drafts older than 14 days (`DRAFT_MAX_AGE`, `savedAt`) are dropped.
- Backup (1.15.14): a missing or unreadable photo no longer stops it. It is left out, the dialog names it ("The backup
  has everything else"), and links to photo records that no longer exist are cleared (`repairMissingPhotos`).
- "Check soil" plants (`checkSoilFirst`) never look late: no droopy pot, no red card status, "Check soil" in the
  Plant Doctor picker. Today re-renders at 5:00, 12:00, 17:00, 20:00 (sky) and midnight while open, and retries a
  minute later if she is mid-task (`scheduleMidnight`, `skyNow`).
  Leaving a finished sheet (Save, Cancel) uses `goReplace()`, so Back never reopens it.

## Manual test (one pass, Playwright, iPhone 13 emulation)
Serve the folder (`node tests/server.js 8765`), then load at 390×844, add a plant, water it, screenshot
Today + Plant detail in light and dark, and check `scrollWidth <= clientWidth` at 360/390/430 for every route.
iPhone emulation is not standalone, so it exercises Safari mode. Wait for `#intro` to be detached after a cold
load before clicking/screenshotting (or record it: frames every ~250ms + a video). In-app confirms are a
`<dialog>`: click its button (page.on('dialog') does not see them).
v1.3 checks (all must pass):
- Layout: plant name "Grandma's enormous variegated monstera", room "Upstairs guest bathroom window"; every route
  (today, plants, plant, edit, add, doctor with that plant picked, settings) at 360/375/390/430:
  `scrollWidth <= clientWidth` and every `.btn.water`/`.btn.feed` fully inside the viewport. Toast with the long
  name stays inside; toast on plant detail doesn't overlap `.detail-bar a` or `.primary-action`.
- Migration: create a v1 DB (on a 404 page of the same origin) with data-URL photo/thumb/growth plus one corrupt
  data URL; load the app: DB version 2, Blobs in `photos`, no `data:` left in the good plant, corrupt one kept,
  photos display, reload doesn't duplicate.
- Perf: seed 15 plants × (main + thumb + 30 growth) Blobs, reload, log time to Today rendered, JS heap
  (CDP Runtime.getHeapUsage) and median `logAction(p,'water')` time; compare with the same 15 plants without
  photos (1.3.0: ~50ms, 2.4MB, ~5ms both ways). Gallery images load only when scrolled to.
- Backup round trip (17.6MB for that seed): export has data URLs and no ids; import restores 15×32 photo records.
- Intro absent when `ws-reloaded` was just set; present on a normal cold load. visibilitychange keeps focus in
  the Plants search.
v1.4 checks (scanner):
- Chromium flags --use-fake-ui-for-media-stream --use-fake-device-for-media-stream
  --use-file-for-fake-video-capture=<plant.y4m> (Pillow-made leaves video: 1.5s shaking, then still), context
  permissions ['camera']. Route config.js to a test key; route my-api.plantnet.org to a 3-result fixture (one
  in the library, one alias match, one unknown with "<b>" in the name) and bs.plantnet.org to a PNG.
- Expect: brackets drawn, sweep animating, meter shows % + words, "Hold steady…" seen, auto-capture ~3s after start,
  consent dialog before any call, exactly one POST with plant.jpg, sheet with tags + credit, unknown match ->
  custom plant with note and photo saved as Blobs, library match keeps the typed room, 404/429/500/timeout ->
  nomatch/limit/error/timeout with one call each, offline -> note and no call, hidden/leave -> track ended,
  health check saves + comparison + doctor link, sitter file escaped, backup keeps health, no overflow at
  360/375/390/430 on every route incl. #/scan (live), the results sheet, #/sitter. Top-level `state`, `byId`, `render`, `todayKey`,
`addDays` are reachable from `page.evaluate` for seeding test data (e.g. watering history, hemisphere).
- Copy is US English (fertilizer, color, gray, inches, drafts, fall) with lengths in inches only (v1.8; temperatures keep °F + °C).

## Deploy / update
1. Edit files. Bump `CACHE_VERSION` in `sw.js` (e.g. `windowsill-v2`), and `APP_VERSION` in app.js if user-visible.
2. `git add -A && git commit -m "..." && git push` (branch `main`). Pages rebuilds in about a minute.
3. Update flow on phones (v1.7.2, automatic; the banner-only flow left an iPhone stuck on an old version):
   `register('./sw.js', { updateViaCache: 'none' })` + `reg.update()` on every launch and on return to the app
   (at most once a minute). The new worker calls skipWaiting as soon as it has installed, so the NEXT cold launch
   runs the new files without any tap. While the old page is still on screen, "New version ready · Refresh" shows
   (never during the intro, the add/edit sheet, the scanner or a dialog); Refresh reloads. An app left open reloads
   by itself when she comes back after 30s+ away and isn't mid-task (`onAppVisible`). Reloads set sessionStorage
   `ws-reloaded` (skips the intro, 10s loop guard). Pages from before 1.7.2 also post {type:'SKIP_WAITING'}.
   Test: pw/upd2.js (own server on 8766 swaps the folder between launches; modes none / tap / stay).
   1.28.1 (Logan: the bar at the bottom "could be easily missed", and does Refresh really update without closing the
   app?): the news first comes as a pop-up in the middle of the screen ("A new version is ready" · Later / Refresh;
   `offerUpdate`, an `ask()` dialog, once per update: `upd.offered`). Same rules as the bar (never during the intro,
   a sheet, the scanner or another dialog) and it also waits for a toast to go, so Undo stays reachable. Later leaves
   the bar. Her tap on Refresh always reloads: no 10s loop guard (`reloadForUpdate(true)`), and if the new worker has
   not taken over yet it reloads on `controllerchange` (`upd.applying`). Tests that only want the bar set
   `upd.offered = true`. Test: lifecycle.spec.js "real update: Refresh on ..." (serves this version, then a copy
   numbered 99.0.0, taps Refresh in the open page and checks the version, the cache and the data).
   Toasts appear at the top of the screen (bottom in the add/edit sheet) so they never cover Water buttons.
If a new file is added, also add it to `SHELL` in `sw.js` so it works offline.
QR code / printable card: `python tools/make_qr.py <live-url> qr` (needs `pip install qrcode pillow`).

## Preview builds (iPhone testing before merge)
- `preview/` (README there): any open PR can be installed on Logan's iPhone as a second app, "WS Preview", at
  https://lachork.github.io/windowsill-preview/ (repo lachork/windowsill-preview, its workflow = `preview/deploy-workflow.yml`).
  It shows the newest-updated open PR labeled `preview` (checked every 10 minutes), or a PR number run by hand.
- `preview/build.py` keeps it apart from the live app on the same origin: DB/channel `windowsill-preview`,
  storage keys `wsp-*`, caches `wspreview-*`, its own SW scope. It fails loudly if a patch no longer matches.
- `preview/debug.js`: the "PR n" tab opens live scanner readings (light, leaves, motion, detail vs their limits),
  device info (orientation, safe-area insets, --ios-gap, bottom menu position) and a rotation log. Preview only.
- Nothing in `preview/` is loaded by the live app, and the live deploy is unchanged (merge `main` = deploy).

## Search engines (1.23.6, Logan: keep the app low-profile)
- index.html carries `<meta name="robots" content="noindex, nofollow">`; the preview build adds the same when a PR
  has none. Keep it. No robots.txt on purpose: crawlers only read it at the root of lachork.github.io, not in a
  project folder, and a Disallow there would stop them from seeing the noindex tag. The repos stay public (Pages).
  Test: audit.spec.js A53.

## Out of scope for v1
Server push notifications, accounts/cloud sync, plant ID from photos, sharing between people.

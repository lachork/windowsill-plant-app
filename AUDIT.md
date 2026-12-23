# Windowsill release audit (v1.7.2 → 1.7.3, follow-up 1.7.4)

2026-12-13. Severity: **Critical** (data loss or app unusable), **High** (wrong care info or a core flow broken for a
realistic case), **Medium** (wrong/ugly in an edge case, a11y failure), **Low** (cosmetic, very unlikely).
Status: **fixed** = fixed, with a regression test that fails on 1.7.2 and passes on 1.7.3 · **not fixed** · **suspected**.

How it was proven: `npm test` (Playwright, iPhone 13 emulation, Chromium for everything + WebKit for the tests
tagged `@webkit`). The same suite run against the 1.7.2 files: **35 failing tests** (list in
`tests/.out/before-failures.txt` after a run). On 1.7.3: **77 passed, 1 skipped** (the real Pl@ntNet call, opt-in).

## Findings

| ID | Sev | Area | Summary | Test (fails on 1.7.2) | Status |
|----|-----|------|---------|------|--------|
| A01 | Critical | Backup | Import cleared all plants first, then wrote them one by one. If it failed half way (phone full), she was left with a partial garden and an uncaught error. Now: prepared in memory, replaced in one transaction; a failure keeps every old plant and says "nothing was changed". | audit A01 | fixed |
| A02 | Critical | Storage | A failed write (storage full / iOS dropped the DB) still showed "Watered" and the plant looked watered; after a restart the watering was gone. Add plant closed the form and lost what she typed. Now: rolled back, toast "Couldn't save… free some space", form stays. Also Water all, snooze, Undo, examples. | audit A02 | fixed |
| A03 | High | Backup | A backup with `speciesKey: "constructor"` (or pot color / log type `toString`, `__proto__`) crashed rendering: lookups used plain objects. Routes `#/constructor`, `#/toString` and a bad `%` in `#/plant/…` threw. Now: own-property checks, safe decode. | audit A03 | fixed |
| A04 | High | Actions | Double-tapping Save added the plant twice; double-tapping Water logged two waterings; "Try with example plants" twice gave 8. | audit A04 | fixed |
| A05 | High | Care logic | With winter pace on, the due date jumped on Mar 1 / Nov 1 (a plant due Feb 26 suddenly showed Mar 1, or the reverse), because the interval was picked from *today's* season. Now the season of the last watering decides. | audit A05 | fixed |
| A06 | High | Two windows | Two open copies (Home Screen app + a Safari tab on Android, or two tabs) overwrote each other: B's later note erased A's watering. Now a BroadcastChannel reloads the other copy after every write (deferred while she's mid-task). | audit A06 | fixed |
| A08 | Medium | Start-up | On Android/desktop with site storage blocked, `localStorage` throws and the app showed a blank page. | audit A08 (Android) | fixed |
| A09 | Medium | Personal | A plant acquired Feb 29 said "0 years" on its first anniversary (Feb 28 of a common year). | audit A09, dates anniversaries | fixed |
| A10 | Medium | Care logic | Backdating an *older* watering ("Different day?") cleared a newer "Still damp" snooze, so the plant showed due again. | audit A10 | fixed |
| A11 | Medium | Backup | Any JSON with a `plants` array was accepted (wrong app); duplicate ids merged two plants; future-dated logs/acquired dates were imported (plant never due). | audit A11 | fixed |
| A12 | Medium | Personal | Long unbroken text (a pasted link in notes or a note log) made plant detail 865px wide at 360px: sideways scroll. Also the Plants filter chips. | data "N plants with hostile names" (Chromium + WebKit) | fixed |
| A13 | Medium | Photos | A growth photo that failed to save left an entry pointing at nothing (broken image in the gallery). | audit A13 | fixed |
| A14 | Medium | Layout | The "Add plant" button (FAB) and the update banner covered the last plant card and each other; with the banner the last Water button was partly hidden. | ui "every route … with the update banner" | fixed |
| A15 | Medium | A11y | axe-core (WCAG 2.1 AA) on every route: low contrast on the Water button (#2f80ed on white 3.7:1), tags, anniversary/note text, rank badges and 11px calendar labels; skip link didn't move focus. Now 0 violations on all 9 routes, light and dark. | ui axe light/dark, keyboard | fixed |
| A16 | Medium | Scanner | Double-tapping Start camera, or leaving/hiding the app while the camera was starting, left a camera stream running (green dot stays on). | scanner "never leave the camera on" | fixed |
| A17 | Medium | Scanner | Wrong care guide from a common name: "zebra plant" (Aphelandra) matched the zebra haworthia succulent; Escape didn't close the results sheet and focus was lost. Now common names match only within the same genus; sheet is a labelled modal dialog. | scanner "Pl@ntNet answers…" | fixed |
| A18 | Low | Scanner | Toasts on the scanner sat at the top, over the Close button. | scanner "toasts … clear of Close" | fixed |
| A19 | Medium | Calendar | .ics lines were folded at 75 *characters*, not bytes, splitting emoji in plant names (calendar apps show "�"); a newline in a name could inject calendar lines. | audit A19 | fixed |
| A20 | Medium | Dates | Add form opened before midnight and saved after: "today" was frozen at open, so Save refused the new date. | audit A20 | fixed |
| A21 | Low | Settings | Reset everything kept the last-backup date, the backup nudge and the plant-ID permission. | audit A21 | fixed |
| A22 | Low | Update | An update that became ready during a backup import could reload the page mid-import. | lifecycle "update ready while … an import runs" | fixed |
| A23 | Low | Storage | "Remove example plants" left their photos in storage (wasted space, never shown). | audit A23 | fixed |
| A24 | Medium | Scanner | Retake/leaving during "Identifying…" left the Pl@ntNet request running (its answer could pop up later); match tags under 4.5:1 in dark mode; the "Choose a photo" picker showed no keyboard focus. | scanner "Retake cancels…" | fixed |
| A25 | High | Layout (iPhone) | **1.7.4, found on Bri's phone:** on a cold launch of the Home Screen app, iOS sometimes lays the page out about a status bar's height short, so the tab bar floated above a blank band. Now a zero-height probe pinned to the bottom measures the real gap to the screen's bottom and `--ios-gap` moves every bottom-pinned element down by it (0 everywhere else; follows iOS when it corrects itself). Emulation can't reproduce iOS itself, so the test simulates a screen 50px taller than the layout. | audit A25, A25b | fixed (confirm on the phone) |
| A26 | Low | Scanner a11y | When the results sheet opened straight away (offline note, a fast answer), focus was moved into it one frame before it became visible, so the browser ignored it and Escape did nothing. Found as a flaky test (fails about half the time on 1.7.3). | scanner "Pl@ntNet answers…" (repeat-each 6) | fixed |
| A27 | High | Scanner | **1.15.10, reported by Logan:** auto-capture rarely fired; the ring kept saying "Hold steady" with the phone held still. Motion was raw brightness change (> 6), so a contrasty scene (dark leaves, bright window) read as moving at normal hand tremor, and one noisy frame restarted the 1s timer. Now: estimated camera shift (exposure-corrected), hysteresis, and a wobble slows the ring instead of restarting it. | audit A27, A27b, A27c | fixed (confirm on the phone) |
| A28 | High | Scanner layout | **1.15.10, reported by Logan:** the camera went full screen and hid every button. Two causes: a sideways phone forced the view 540px tall (camera filled the screen, shutter off the bottom), and a double tap on the camera zoomed the page. Now the sideways layout puts the controls in a right-hand column and the scanner can't zoom (`touch-action: pan-y`). | audit A28 | fixed (confirm on the phone) |
| A29 | — | Scanner | Feature: the up-and-down line is replaced by a trace of the leaves found (outline + scan wave); still under reduced motion; no loop after capture. | audit A29, A29b | added |
| P1 | High | Perf | 100+ plants: cold start 2.6s, Water all 1.75s, every Today render 0.7s+ with 4× CPU. Causes: icon SVG parsed from text on every render (hundreds per screen), date validation building a Date per log entry (normalize 200 plants = 0.6s), off-screen rows laid out. Fixed: icons parsed once and cloned, string-only date check, `content-visibility: auto` on long lists. | perf table below | fixed |
| A30 | Medium | Data | **1.15.14 audit:** two saves of one plant that overlapped (Water then Feed on a slow phone; a "Still damp" save still running when she tapped Water) were refused as "changed in another window" and the second action was rolled back. Also why dates "snooze across midnight" failed on and off. Plant writes now run one after another (`DB.queue`), and a cross-window reload that overlaps a save of this window waits and retries. | audit A30, dates "snooze across midnight" | fixed |
| A31 | High | Data | An edit draft left behind (back gesture, tab bar, iOS closing the app) kept the old photo ids. After "Use as profile photo", saving that edit deleted the NEW profile photo records, and every backup stopped with "a photo is missing". Edit now only deletes photos it replaced, and an old draft is rebased on the plant as it is now (fields she didn't touch follow the plant). A restore also clears the draft. | audit A31, A32 | fixed |
| A32 | Medium | Edit | The same left-over draft showed old values (7 days after the Care tab changed it to 11), then Save said "changed in another window" and lost the edit. | audit A32 | fixed |
| A33 | Medium | Edit | Plant Doctor "Change watering schedule" opened Edit on "Make it yours" with Care hidden and nothing focused. Edit now opens the step that holds `state.focusField`. After Save or Cancel, Back no longer reopens the finished form (`goReplace`). | audit A33 | fixed |
| A34 | Medium | Check-up | "Dry" soil alone made Too thirsty win for symptoms unrelated to thirst (sticky leaves, webbing: "Act today · Water now"), and a mushy stem with dry soil said Too thirsty, Likely. A cause none of her symptoms support now scores 0 at most, mushy stem counts against thirst, and dry soil counts a little less against root rot (-2). | audit A34, doctor-engine | fixed |
| A35 | Low | Calendar / sitter | Per-plant calendar: every on-schedule watering showed "Changes to export" (the signature held the next date, not the repeating series). The sitter sheet had no pet line for a plant with no species, though it promises one. | audit A35 | fixed |
| A36 | Low | Backup | One growth photo dated after today (a clock ahead) made a current backup "incomplete or damaged". It is now skipped like other future history; the "will be skipped" warning also compared the wrong plants after a nameless entry. | audit A36 | fixed |
| A37 | Medium | Scanner a11y | After a capture, Add photo or Retake, focus fell to `<body>` (VoiceOver jumped to the top). Photo captions in the results were 12.8px. | audit A37 | fixed |
| A38 | Medium | Scanner | Swiping the reference photos sideways moved the results sheet instead as soon as the finger drifted down a little. The sheet drag now locks a direction after 8px. | audit A38 | fixed |
| A40 | — | Edit | Improvement: an edit brought back from an earlier visit says so ("Start over"), and drafts older than 14 days are dropped. | audit A40 | added |
| A41 | Low | Today / check-up | "Check soil" plants drooped and showed red on cards; plants entered on her first day all counted as "new plant" for a month; the winter suggestion said "the rest of the year" with winter pace always on; clearing "Date acquired" while editing set it to today. Also: a backup with a missing photo now leaves it out and repairs the link instead of stopping (reliability spec). | audit A41 | fixed |
| A42 | Low | Today / scanner | The sky stayed at dusk after 8 pm; a midnight refresh skipped during a dialog wasn't retried; the results sheet only closed with Escape while focus was inside it and the skip link stayed focusable behind it. Also: scanner page touch-action split so the photo strip can pan sideways in WebKit; multi-photo identify gets 5s more per photo; Auto button reads "Auto capture" in VoiceOver; leaf outline computed per mask update, not per frame; rotating with the keyboard up fills the new screen. | audit A42, A28 | fixed |
| A43 | Medium | Layout (installed iPhone) | The 1.15.14 "rotating with the keyboard up fills the new screen" rule also ran on any resize while a text field had focus, so typing in Plants search could resize the screen and the list lost its place on Back. It now runs only when the width changes (a real rotation). | audit A43, collection return position | fixed |
| A39 | Low | Check-up / Today | "Repotted" was prefilled for "anything change in the last month?" up to 45 days after a repot; resuming a check-up dropped the answers from her log; the plant picker said "Overdue" where Today says "Check soil"; a Scan card re-fitted care on every redraw, undoing a number she typed; coming back across a greeting change re-rendered any screen (focus and keyboard lost). | audit A39 | fixed |
| A44 | Medium | Navigation (1.20) | After deleting a plant from its edit sheet, Back landed on the plant's old page: "Plant not found". A page she steps back onto for a plant that is gone is now skipped. | audit A44 | fixed |
| A45 | Medium | Navigation (1.20) | Home (now one long screen) lost her place after plant -> check-up or scan -> Back -> Back, and in a browser tab the browser's own scroll restore made a plant page reopen part-way down. `history.scrollRestoration = 'manual'`; `todayReturn` survives deeper screens. | audit A45 | fixed |
| A46 | Low | Check soil (1.18.6) | Answering both "when did you last water" and how the soil feels showed only the soil toast: the backdated watering had no Undo. One Undo now takes back both. | audit A46 | fixed |
| A47 | Low | Home / Plant doctor | With every plant archived, Home said "No plants match these filters · Clear filters" (which did nothing) and Plant doctor said "No matches. Try another name or room." | audit A47 | fixed |
| A48 | Low | Plant page / Plant doctor | The pot bubble said "The question mark means..." on a pot with no question mark (no watering logged, start date known); the Plant doctor search ignored the scanned botanical name (`p.species` never existed). | audit A48 | fixed |
| A49 | — | Navigation | Improvement (Logan): tapping the tab of the screen she is on scrolls it to the top; no second Home entry right after launch. A plant opened as a new screen starts at the top on Overview (stepping back to it keeps the tab and spot). | audit A49, profiles | added |
| A50 | Low | Pot gauge | Deleting her only watering entry left an empty bar next to "Water in N days" (counted from the day she got it). The last watering is unknown again: "?" and Check soil. | audit A50 | fixed |
| A51 | — | Home | Improvement (Logan): the card menu offers Feed only in the growing season; room chips show only rooms with a plant in the current list. | audit A51 | added |
| A52 | Medium | Plant page, Home | A plant with no care logged yet showed the word "null" on its page (`latestActivity` returned null into `append`), and Home showed "null" from the fourth day with care to do (the swipe hint). Fixed; the swipe hint is gone. | audit A52 | fixed |
| A53 | — | Whole app | Ease-of-use review (Logan, 1.22): Add plant in three steps, Check soil as the main button, one-question soil sheet, fewer controls on small windowsills, plain Settings words, 44px chips and links, 8 second Undo. | tests/easy.spec.js | added |
| A54 | Medium | Add plant | The keyboard's Go key in the name field saved the plant and skipped the watering step; going back and picking another kind kept the first kind's name. Go moves on; a filled-in name follows the pick. | tests/easy.spec.js | fixed |
| A55 | Low | Whole app | Fine-tuning pass on 1.22: "More options" at the bottom edge opened out of sight; the soil toast named the pause day when a dated watering had pushed the next check later; dark theme segments and answer buttons barely differed from their background; square corners on the plant list; no line above Erase all data. | tests/easy.spec.js | fixed |
| A56 | — | Home, plant page | Improvement (Logan): feeding no longer counts days late ("101 days late" after a skipped spring). It says "Due" / "Feeding is due". | tests/easy.spec.js | added |
| A57 | — | Add plant | Improvement (Logan): the list showed 12 kinds with no sign of the other 149. It now holds all of them (common first, then A to Z) in a box that scrolls by itself, with a count line. | tests/easy.spec.js | added |
| A58 | Low | Plant page, Home, Plant doctor, tab bar | Four findings of the 1.24.2 bug pass: the favorite heart was pale pink on the light button; a Feed that is "Due" sorted above late waterings; an archived plant still offered Log care and a new check-up and said "Tap to turn them on" on a row that could not be tapped; an empty check-up history said "No matching check-ups". Not fixed: tab labels are 12px under 374px wide (13px made the bubble miss its tab at 320px). | tests/audit.spec.js | fixed |
| A59 | Medium | Add plant | Opening the list, clearing a search and picking a kind each drew every pot again: about 0.5 s with 250 kinds and 2 s with 1,000 (4x CPU throttle). Pots are now drawn when their row nears the box (about 0.1 s and 0.3 s). | tests/improve.spec.js | fixed |
| A60 | Low | Home | The Undo toast covered the care ring, so the ring's advance after a watering was never seen. The toast stops short of the ring. | tests/improve.spec.js | fixed |
| A61 | Low | Tab bar | Tab labels were 12px under 374px wide (rule: nothing under 13px); the bubble was placed in whole pixels, up to half a pixel off its tab. | tests/improve.spec.js | fixed |
| A62 | Low | Plant doctor | A saved check-up on an archived plant still offered a re-check reminder, which would never show. | tests/improve.spec.js | fixed |
| A63 | — | Add plant, Care tab | Improvements (Logan: "make significant improvements"): letter headings in the Add list; search leads with names that start with the word and says "Also called …" for a match by another name; a second plant of a kind is named "Pothos 2"; the Care tab says how much to water. | tests/improve.spec.js | added |
| A64 | Medium | Search | The plant list, Your plants, the Plant Doctor picker and both histories compared text exactly: a name typed with the iPhone's curly apostrophe ("bird’s nest"), without the apostrophe or without a hyphen found nothing. | tests/audit.spec.js | fixed (1.29.0) |
| A65 | Low | Home | Coming up labeled the day one week away with today's own weekday name ("Tue" on a Tuesday). It now says "Next Tue". | tests/audit.spec.js | fixed (1.29.0) |
| A66 | — | Home, Plant doctor, new page | Improvements Logan picked from the 1.27 bug pass: the Plant guide (look up any plant without adding it), a plant opened from the windowsill grows out of its pot, "Up late?" from midnight to 5 AM, "Check soil" in the Plant Doctor picker for an unknown last watering. | tests/guide.spec.js | added (1.29.0) |
| A67 | Medium | Every screen, Plant doctor | A double tap zoomed the screen on iPhone, and the second of two quick taps was taken as a double tap and never reached its button (two Plant Doctor answers tapped quickly were dropped). `touch-action: manipulation` on the root turns the double tap off everywhere; pinch zoom stays. Also: a second tap after a one-answer question landed on the next question and answered it unseen; a card that moved in by itself now takes no answer until it has arrived. | tests/audit.spec.js | fixed (1.29.1) |

Every fix is the smallest change that makes its test pass; no UI was redesigned and no feature was added.

## Performance (Chromium, iPhone 13 viewport, CDP CPU throttle 4×, `npm run test:perf`)

Milliseconds unless noted. "After" shows two runs, because a single run varies by ±20–30% (that's how noisy a
throttled laptop is). Budgets are for a mid-range phone and assume 20 plants, the realistic case for Bri.

| Measure | Budget | 1.7.2 | 1.7.3 (run 1 / run 2) |
|---|---|---|---|
| Cold start to Today, 0 plants (intro skipped) | 1500 | 890 | 862 / 1041 |
| Cold start, 20 plants | 1500 | 1244 | 1279 / 1435 |
| Cold start, 100 plants | 2500 | 2625 | **1758 / 2284** |
| Cold start, 15 plants × 30 growth photos | 2000 | 1395 | 1037 / 2372 (noisy; photos load lazily) |
| Cold start, 200 plants × 240 waterings | — (stress) | 4523 | **2910 / 3275** |
| Water tap on Today, 20 plants | 300 | 254 | 201 / 214 |
| Water all (10 due), 100 plants | 1200 | 1752 | **1010 / 1004** |
| Water all, 200 plants | — | 2969 | **1683 / 1632** |
| Open a plant, 15 photo-heavy plants | 1200 | 1618 | **835 / 1153** |
| Plants tab, 100 plants | 800 | 967 | 800 / 629 |
| Longest task, 100 plants | — | 705 | 612 / 639 |
| JS heap: 0 / 20 / 100 plants (MB) | 10 | 1.7 / 1.9 / 2.2 | same |
| Heap after 50 / 100 navigations, 20 plants (MB) | +1 MB | 2.09 → 2.21 → 2.25 | 2.10 → 2.22 → 2.27 (no leak) |
| Object URLs alive, 15 photo plants | ≤ 200 (LRU) | 17 | 17 |
| Intro: frames over 33 ms out of ~200 (4 runs each) | ≤ 10 | 5 5 5 6 | 4 7 6 7 (same; varies) |
| First visit download | 500 KB | 343 KB, 8 requests | 354 KB, 8 requests |
| Offline cache | all shell files | 25 files, offline reload OK | 25 files, offline reload OK |

The update download is the files that changed (app.js, styles.css, scanner.js, sw.js ≈ 215 KB, less with gzip) because
`updateViaCache: 'none'` + cache-first. Water tap at 100 plants (600–800 ms with 4× throttle) is still over a
100 ms budget; a recent iPhone is several times faster than this throttle, so it should be well under that on her phone (unmeasured). Making it faster
would mean re-rendering only the tapped row: a redesign of the render path, left for later (see "Not fixed").

## Suspected, not confirmed (no code changed)
- **IntersectionObserver for photos keeps observing images that were removed by a re-render** (reviewer note). Heap
  after 100 navigations grows only 0.2 MB and object URLs stay at the LRU size, so no leak could be shown.
- **DB upgrade failure → memory-only mode.** If iOS fails the v1→v2 upgrade, the app falls back to "not saving";
  only reproducible on a real device with a corrupt store. The leftover-photo migration covers the normal case.
- **Pl@ntNet free quota (500/day) shared by the public key.** A note, not a defect: 429 shows "Try again tomorrow".

## Not fixed (Low), and why
- Service worker answers *every* in-scope navigation with index.html (e.g. `/windowsill-plant-app/foo`). Harmless
  for a hash-routed app; changing it risks the offline deep link that works now.
- Care-template oddities (ZZ "Raven" in the aroid group, some snake-plant shapes): care values are still sensible;
  changing them is a content change, not a bug fix.
- The intro's 6s safety timer removes the overlay but doesn't run its `finish()` bookkeeping; nothing visible
  depends on it (main and tab bar are already opaque by then, test "intro with N plants").
- A stale gauge-refill animation can replay once if she taps Water and switches tab within ~2 frames. Cosmetic.
- An object URL for a picked photo isn't revoked if she cancels Add plant (freed when the page closes).

- Water tap re-renders the whole Today screen: fine at 20 plants (≈200 ms at 4× throttle), slow at 100+
  plants. A targeted row update is a larger change than this audit allows.

## Things only a real iPhone can confirm
- [ ] Delete and re-add the Home Screen app once (1.7.2 note), then open it: About says 1.7.3.
- [ ] Data from before survives the update (plants, photos, growth photos, notes).
- [ ] Intro plays on a cold launch, about 4 seconds, smooth; tapping it skips straight to Today.
- [ ] Water a plant, then force-quit and reopen: still watered.
- [ ] Settings → Export backup opens the share sheet; save to Files; Import it back: "Imported N plants".
- [ ] Scanner: camera permission prompt, the green camera dot goes away after Close and after leaving the app.
- [ ] Plant ID works on cellular and Wi-Fi (one real call), and offline shows the friendly note.
- [ ] Airplane mode: the app opens and every tab works.
- [ ] Calendar export opens in Calendar with the reminder at the chosen time.
- [ ] VoiceOver: the Water button reads "Water <plant name>", toasts are read out.
- [ ] Storage-full behavior (only testable on a nearly full phone): saving shows "Couldn't save…".

## Test infrastructure
- `tests/server.js` replaces `python -m http.server`, which dropped files under 4 parallel workers.
- Migration tests build each old version with `git archive <sha>` into `tests/.out/v-<sha>` (needs git + tar) and
  serve it on the same origin as the current one: 1.0.0 (fbbaf4e, DB v1 data-URL photos), 1.2.1, 1.4.0, 1.7.2.
- The real service-worker update test installs 1.7.2's worker, swaps the served folder, and checks the next launch.

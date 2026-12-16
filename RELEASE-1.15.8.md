# Windowsill 1.15.8 · Protect real records

Branch `repair/v1.15.7-protect-records` (the branch name predates the renumbering), started from `main` at 19a77eb
(1.15.6) and brought up to date with c51ec8b (1.15.7, cause reasons). This release: APP_VERSION 1.15.8, cache
windowsill-v42.

The brief called this release v1.15.4, but 1.15.4–1.15.7 were already used by the Doctor and reason fixes.

## Findings and evidence

All four were confirmed in code first, then reproduced with a regression test in `tests/repair.spec.js` that fails on
1.15.6 and passes here. Only disposable test data in fresh Playwright browser contexts.

| # | Finding on 1.15.6 | Evidence | Fix |
|---|---|---|---|
| 1 | Restore dropped any `snoozeUntil` more than 3 days past today, so the Doctor's 5- and 7-day pauses came back as `null`. `feedSnoozeUntil` and `followUp` had no bound at all (a year-2099 follow-up was accepted). | R1 tests: Jun 13/15/17 pauses exported fine; after import only Jun 13 survived (same as the brief). A 7-day pause set through the visible Doctor controls was lost the same way. | `CARE_DELAYS` lists every choice (still damp 1–3, pause 3/5/7, feed 1–3, re-check 3/7/14, postpone check 1–3). The pickers use it and `MAX_AHEAD` derives from it. `boundCareDates()` keeps a date if an action could have set it by the day the backup was made (`backupDay(exportedAt)`). Past dates are kept as stored. Impossible pause or feed dates are dropped. An impossible open follow-up stays open and is due today. |
| 2 | Saving check-up 21 sliced the array: the oldest record was deleted even with an open follow-up, and recovery photos kept a `checkupId` pointing at nothing. `normalizePlant` also trimmed `checkups` to 20 and `growth` to 30 on every load and import. | Probe on 1.15.6: 20 check-ups, oldest with open follow-up and a linked photo, then save one more. Result `{n:20, hasC0:false, openFollowUps:0, orphanPhoto:1}`. | No schema change. `makeRoomForCheckup()` asks before removing the oldest finished, unlinked check-up. If none qualifies, nothing is written and a dialog explains what to do. Normalization no longer trims, so older or edited backups keep every record. Color checks stay a rolling 24, and the toast now names the reading that was replaced. Settings says recent scans are not part of backups. |
| 3 | Shelf pots said "Soil moisture estimated 57 percent", but the value is elapsed days divided by the interval. | R3: the aria-label contained "moisture"/"percent". | The label is now "Pot gauge: 4 of 7 days left until the next soil check." (or "the next soil check is due"). The Care tab has a "Pot gauge" row explaining it is schedule-based, not a soil measurement. The fill, animation and the "?" for unknown history are unchanged. |
| 4 | The sitter sheet and shared file always included private plant notes. | R4: preview and file contained the note. | One projection, `sitterSheet()`, feeds the preview, Print and the file. Private notes are off by default. Photos and room names are checkboxes (on). There's an optional sitter note that is not saved, and pet warnings are always included. Choices reset when the sheet closes. |

Deliberately not changed: an overdue pot still droops and desaturates (a documented signature of the illustration).
No copy says the plant is wilting. If you'd like a neutral overdue pot, that's a one-line design decision for later.

## Tests

Environment: Node + @playwright/test 1.66.0, Chromium 160 (iPhone 13 emulation). WebKit could not be downloaded in the
build container (the browser CDN is blocked there). The `@webkit` specs therefore ran on Chromium only, and WebKit is
still unverified.

| Run | Result |
|---|---|
| Baseline 1.15.6, `npx playwright test --project=iphone-chromium` | 189 passed, 1 skipped |
| New `tests/repair.spec.js` on 1.15.6 | 9 failed |
| New tests on 1.15.8, `--repeat-each 4` | 36 passed |
| Full suite on 1.15.8 (with 1.15.7 merged) | 199 passed, 1 skipped |
| `git diff --check` | clean |

The skip is the opt-in real Pl@ntNet call (`REAL_PLANTNET=1`), which stays mocked. axe-core light and dark covers
`#/sitter` with the new controls (part of ui.spec, passing). One existing assertion changed on purpose: the sitter
test in doctor-care.spec.js now expects notes to be off by default and the pet warning in its own field.

Not done in this pass: `npm run test:perf` timings, the 0/1/2/20/100/200-plant and width matrix beyond what the
existing suite covers, and physical-iPhone checks.

## Privacy

Less leaves the phone: notes are excluded unless chosen, and photos and rooms are optional. Sitter thumbnails are
canvas re-encodes (no EXIF). The filename is `plant-sitter-sheet-<date>.html` and contains no notes. No new network
request, permission or stored field.

## Compatibility, migration and rollback

There's no migration. Data written by 1.15.8 is readable by 1.15.7. Two downgrade caveats:
- 1.15.7 trims check-ups to 20 on load. A plant that gained more than 20 by importing an old backup would lose the
  extras the next time 1.15.7 saves it.
- Restoring a 1.15.8 backup in 1.15.7 still drops pauses longer than 3 days. That is the original bug.

Rollback: revert the merge commit on `main` and bump CACHE_VERSION again (windowsill-v43). Phones pick it up on their
next launch.

## Five-minute iPhone check (installed app)

1. Settings → About shows 1.15.8.
2. Plant Doctor → a too-wet result → Pause watering 7 days. Export a backup, import it, and the plant still says
   "Checking again" for the same day.
3. Going away? → the sheet shows no notes. Untick Photos and Room names, type a sitter note, then Share as a file.
   Open the file: it matches the screen.
4. Today: VoiceOver on a shelf pot reads "Pot gauge: … days left until the next soil check".
5. Turn the phone sideways and back. The bottom menu returns to the bottom (open item from 1.15.6).

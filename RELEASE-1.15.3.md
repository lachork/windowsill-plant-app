# Windowsill v1.15.3

Reliability, protection and refinement · December 15, 2026

**Release decision** — Ready for a physical iPhone check before publishing. The app remains local-first. Bri’s greeting, personal note, artwork, tab bar, motion, camera consent and offline shell remain in place. No new service, dependency, account, analytics or permission was added.

## What changed

| Area | Previous risk | What to expect now |
| --- | --- | --- |
| Add Plant and Scan | Saving a plant could record watering today without a decision. | Last watered defaults to “I’m not sure.” Today, Yesterday and Pick a date create an explicit entry. Saving early leaves the date unknown. |
| Today and profiles | A missing date could imply a dry pot or a watering recommendation. | An unknown plant has a question mark, a soil check and no moisture percentage. It stays out of Water All. Still damp postpones the check. Logging water starts its schedule. Undo restores the previous state. |
| Plant Doctor and editing | A stale page could bring back a deleted plant or overwrite newer care. | Saves compare the stored record in the same transaction as the write. An unsuccessful check-up cannot claim it was saved. A double submission creates one result. |
| Backups | Missing photos could disappear from a successful export. | The app checks ownership and decodes referenced images. An unreadable image stops export, names the affected plant and leaves the previous backup date intact. |
| Calendar | Postponement and season changes could disagree with exported reminders. | The first reminder uses the effective check date, including Still damp. Its repeat interval uses the season on that date. Settings identifies changes that need another export. |
| Badge | Only watering was counted. | The badge uses Today’s pending tasks, including in-season feeding and Doctor follow-ups. One plant can have more than one task. |

Existing watering logs are preserved. Earlier releases did not record which entries were automatic, so the update cannot reliably correct those retroactively. For a pre-update unsaved Add draft, choose the date again. This avoids treating the old default as a confirmed watering.

## Data and recovery

- Each plant gets a private revision on save. Old records acquire it on first write. Backup JSON omits this internal field. Ordinary saves reject missing or conflicting records. The editor merges non-overlapping changes and the scanner checks for a competing reading on the same day.
- A bulk watering transaction checks the entire selection before writing. A stale member cancels the batch. The app rolls back failed actions and gives feedback.
- Import validates the file and displays confirmation. New backups contain plant and image counts. Count mismatches or unreadable images block replacement. Older files without counts can still be recovered with a warning when damage is detected. Invalid or future history entries are filtered with a warning.
- The restore checks the collection again under the write lock. Plants, photos and supported settings are replaced together. Images are converted one plant at a time to the existing byte representation. This avoids a WebKit stall reproduced with 100 Blobs in one transaction. Photo IDs are regenerated on import. Check-up links on recovery photos are preserved.
- Recent scans and unfinished drafts are device-local. Backups contain personal notes and photos in readable JSON. Store them privately. The browser cannot confirm where a shared file was ultimately saved. Keep the last known good backup until the replacement is verified.
- Per-plant calendars are fixed exports. They cannot track later watering, changed seasons or postponements automatically. Use Daily for a general reminder to check all care. Badge refresh depends on supported browser APIs and the app running or reopening.

## Verification

**253 passed, 0 failed, 1 skipped** in 2.7 minutes. Chromium passed 173 cases and WebKit passed 80. The 100-photo regression passed in both engines. JavaScript syntax and Git whitespace checks passed.

- Tested with disposable browser storage. No personal collection was opened or modified. The optional live Pl@ntNet test was skipped to avoid using identification quota. Simulated responses and camera failure, cancellation and cleanup paths ran locally.
- Exercised light and dark modes at 320, 360, 375, 390, 393, 402, 430 and 440 CSS pixels. Coverage included Today, Plants, profiles, edit, add, Doctor, Settings, sitter and scan routes with and without the update banner. Automated axe checks ran in Chromium. Keyboard and reduced-motion checks supplement visual inspection.
- Exercised offline launch and deep links, a real service worker upgrade from v1.7.2 and v1.15.2, and stored-data migrations from v1.0.0, v1.2.1, v1.4.0 and v1.7.2. Cache v37 limits cleanup to other Windowsill version caches during activation.
- Simulated two-window edits, delete during Doctor, stale bulk, photo and delete writes, concurrent restore, failed storage writes, interrupted drafts and missing or damaged images. Tested time zones, daylight saving transitions, seasonal dates, reminder export and badge counts.
- A separate WebKit run exported 20 plants, 1,200 log entries and 100 generated JPEG images, restored them and exported again. The names, logs and image data matched. The first export took 5.2 seconds for about 2.6 MB. The test accepted the share prompt automatically. The 50 MB synthetic import test also passed in Chromium.

## Performance

Local WebKit with an iPhone-sized viewport. The two versions used the same collection and actions. Render and individual watering values are medians of five runs, search is the median of nine inputs, and bulk time is one observation per version. Timing varies with machine load.

| Task | v1.15.2 | v1.15.3 |
| --- | ---: | ---: |
| Today, 200 due plants | 52 ms | 53 ms |
| Search after loading 200 cards | 4 ms | 4 ms |
| Log water with 100 plants | 51 ms | 42 ms |
| Water 95 plants together | 1,484 ms | 1,495 ms |
| Today, 200 plants with 60 logs each | 30 ms | 30 ms |

The first paired single-save run measured 50 and 67 ms. After limiting ordinary saves to the plants store, the repeat measured 51 and 42 ms. Treat those numbers as comparable. Bulk time was dominated by IndexedDB writes, about 1.48 seconds. Keeping one transaction prevents partially watered collections. No rendering redesign was warranted.

## Review scores

These are engineering judgments on a ten-point scale. They describe confidence in the tested behavior.

| Area | Score | Remaining limit |
| --- | ---: | --- |
| Data protection | 9 | Browser storage can be cleared. Local backups remain essential. |
| Daily care and clarity | 9 | Earlier automatic logs cannot be identified reliably. |
| Navigation and accessibility | 8 | Physical iPhone, large text and VoiceOver still need hands-on checks. |
| Responsiveness | 8 | Large restores and bulk actions still take time. |
| Release readiness | 8 | Home Screen installation, real camera, calendar import and OS badges need device verification. |

## Before publishing

1. On a test iPhone, save a backup to Files and confirm it opens. Use a disposable collection for restore testing.
2. Launch from the Home Screen, switch tabs while scrolling, open and close the keyboard and return from the camera. Check navigation placement, accessibility and reduced motion.
3. Add an unknown plant, postpone its soil check and confirm the calendar date. Verify the badge after completing feeding and a Doctor follow-up.
4. Reopen offline and check a profile, a recovery image and the check-up history. Confirm the installed version in Settings.

## Maintenance

Run `npm test` after installing the project’s test dependencies and Playwright browsers. Historical upgrade tests need Git history and tar. The test runner excludes extracted snapshots from discovery. Regression tests for this release live in `tests/reliability.spec.js`.

The local recovery branch `recovery/v1.15.2` points to `8c2052a`. It protects the code only. It cannot restore a user’s plant collection. If rollback is needed, prepare a reviewed release from that baseline with a fresh cache version and test data compatibility first. Earlier app versions do not understand unknown watering or revision checks. Avoid editing the same collection from mixed versions.

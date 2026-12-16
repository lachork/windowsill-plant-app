# Windowsill Preview (test builds on a real iPhone)

Nothing in this folder is loaded by the live app. It builds any open pull request into a second app,
**Windowsill Preview**, at https://lachork.github.io/windowsill-preview/, which Logan installs on his own iPhone
next to the real app. Merging still deploys the live app exactly as before.

## How it fits together
- `lachork/windowsill-preview` (public, Pages source = GitHub Actions) holds one workflow, a copy of
  `deploy-workflow.yml`. It reads this repo (public, no token), builds the chosen PR and deploys its own Pages
  site. It has no way to write to this repo or the live site.
- `build.py` turns a checkout into a preview build, in place. It keeps everything apart from the live app even
  though both are on lachork.github.io: database `windowsill-preview`, sync channel `windowsill-preview`,
  storage keys `wsp-*`, caches `wspreview-*` (its worker only deletes `wspreview-*`; the live worker only
  deletes `windowsill-vNN`), service worker scope `/windowsill-preview/`, name "WS Preview", icons with a blue
  PREVIEW band. A required patch that no longer matches fails the build instead of shipping a mixed build.
- `debug.js` becomes `preview-debug.js`: the "PR n" tab on the right edge opens a panel with live scanner
  readings, device info and a log of rotations. See the comment at the top of the file.

## Choosing which PR the preview shows
- **Label a PR `preview`.** Every 10 minutes the workflow shows the newest-updated open PR with that label and
  picks up new commits.
- **Or run it by hand:** windowsill-preview → Actions → Deploy preview → Run workflow, with a PR number. That
  PR stays on the preview (new commits included) until another number is run or it closes. Run it with the box
  empty to go back to the label rule.
- The preview's Settings → About shows e.g. "1.15.9 preview PR 3", and the panel shows the commit.

## For PR authors
- Nothing to do beyond the label. If you rename something `build.py` patches (the `indexedDB.open('windowsill'`
  call, `BroadcastChannel('windowsill')`, `CACHE_VERSION` / the `/^windowsill-v\d+$/` cleanup in sw.js, the
  `'./app.js',` SHELL entry, `<title>`, `apple-mobile-web-app-title`), update `build.py` in the same PR; the
  workflow uses a PR's own `preview/` folder when it has one.
- Scanner readings: `build.py` inserts a `window.wsDebugScan({...})` call into `tick()` just before
  `if (progress === 1) capture(`. If you restructure `tick()`, call it yourself (the build then leaves it alone):
  `if (window.wsDebugScan) window.wsDebugScan({ light, plant, diff, detail, hint, progress, auto, mode, limits, extra })`.
  `limits` overrides the thresholds the panel compares against (`{ light, motion, detail, plant, closer }`);
  `extra` is any `{label: value}` you want listed.
- Plant ID works on the preview: the Pl@ntNet key is limited to the lachork.github.io origin, which this shares.

## Test locally
```
python3 preview/build.py /tmp/site --pr 0 --sha local --tools preview   # on a copy of the repo (git archive HEAD)
```

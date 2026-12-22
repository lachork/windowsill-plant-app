# Windowsill for anyone

The repo root is the app made for Bri: her name in the greeting, a birthday greeting and a note, all set in
`config.js` (`WINDOWSILL_PERSONAL`). This folder builds the exact same app without them, for anyone to use.
Nothing here is loaded by her app, and her deploy is unchanged (merge `main` = deploy).

## What differs
| | Bri's app | For anyone |
|---|---|---|
| Greeting | "Good morning, Bri!" | "Good morning!" |
| Birthday (Aug 31) | greeting, line and drifting leaves | none |
| Note on Home and in Settings → About | yes | none |
| Data on the phone | database `windowsill`, keys `ws-*`, caches `windowsill-vNN` | `windowsill-anyone`, `wsa-*`, `windowsill-anyone-vNN` |

Everything else (care guide, scanner, Plant doctor, backups, the intro) is the same code. A new feature merged to
`main` is in both; a new personal touch belongs in `WINDOWSILL_PERSONAL`, never in app.js text (`build.py` fails
if the name shows up in a script, and tests/anyone.spec.js covers both editions).

## Build
```
git archive HEAD | tar -x -C /tmp/site        # or any clean checkout
python3 anyone/build.py /tmp/site             # in place; add --index to let search engines list it,
                                              # --plantnet-key KEY for its own Pl@ntNet key ('YOUR_KEY' = plant ID off)
node tests/server.js 8770 /tmp/site           # look at it
```

## Publish
`deploy-workflow.yml` is meant for a second public repo with Pages source = GitHub Actions (the same setup as
lachork/windowsill-preview). It builds `main` of this repo and deploys its own Pages site once an hour when `main`
moved, or when run by hand. It cannot write to this repo or to Bri's site.

- Plant ID: the Pl@ntNet key in config.js only works on the origins listed in the Pl@ntNet account
  (lachork.github.io, localhost) and has one daily quota. Published on lachork.github.io it works as is and shares
  that quota with Bri's app; on another domain, add the origin in the Pl@ntNet account or build with another key.
- Backups made by one edition restore in the other (same format).

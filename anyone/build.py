#!/usr/bin/env python3
"""Turn a checkout of Windowsill into the edition for ANYONE, in place.

Bri's app (the repo root, lachork.github.io/windowsill-plant-app/) carries her personal touches in config.js
(`WINDOWSILL_PERSONAL`: her name in the greeting, her birthday, Logan's note). This build is the exact same app with
those removed, published somewhere else. Nothing in this folder is loaded by her app.

Both may end up on the same origin (lachork.github.io) and on the same phone, so this build keeps its data apart,
the same way preview/build.py does:

  config.js      WINDOWSILL_PERSONAL = null   (no name, no birthday, no note)
  IndexedDB      'windowsill'          -> 'windowsill-anyone'
  Broadcast      'windowsill'          -> 'windowsill-anyone'
  localStorage / sessionStorage keys 'ws-*' -> 'wsa-*'
  SW caches      'windowsill-vNN'      -> 'windowsill-anyone-vNN' (and it only ever deletes its own)
  manifest id    './?app=anyone'

Required patches fail the build loudly if the code they rely on changed.

Usage: python3 anyone/build.py SITE_DIR [--plantnet-key KEY] [--index]
  --plantnet-key  use another Pl@ntNet key ('YOUR_KEY' turns plant ID off; the default keeps the repo's key, which
                  only works on the origins listed in the Pl@ntNet account and shares its daily quota with Bri's app)
  --index         let search engines list it (drops the noindex tag; the default keeps it)
"""
import argparse, json, os, re, shutil, sys

def die(msg):
    print('anyone build: ' + msg, file=sys.stderr)
    sys.exit(1)

def read(site, name):
    with open(os.path.join(site, name), encoding='utf-8') as f:
        return f.read()

def write(site, name, text):
    with open(os.path.join(site, name), 'w', encoding='utf-8') as f:
        f.write(text)

def sub_required(text, pattern, repl, what, count=0, flags=0):
    new, n = re.subn(pattern, repl, text, count=count, flags=flags)
    if not n:
        die('could not ' + what + ' (pattern ' + pattern + ' not found). Update anyone/build.py for this change.')
    return new

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('site')
    ap.add_argument('--plantnet-key', default=None)
    ap.add_argument('--index', action='store_true')
    a = ap.parse_args()
    site = a.site

    # ---- config.js: no personal touches ----
    cfg = read(site, 'config.js')
    cfg = sub_required(cfg, r"const WINDOWSILL_PERSONAL = \{.*?\n\};", "const WINDOWSILL_PERSONAL = null;", 'remove the personal touches', 1, re.S)
    cfg = re.sub(r"/\* Personal touches for the one person.*?\*/\n", "/* The edition for anyone: no personal touches. */\n", cfg, flags=re.S)
    if a.plantnet_key is not None:
        if not re.fullmatch(r"[A-Za-z0-9_]+", a.plantnet_key):
            die('the Pl@ntNet key has unexpected characters')
        cfg = sub_required(cfg, r"const PLANTNET_KEY = '[^']*';", "const PLANTNET_KEY = '" + a.plantnet_key + "';", 'set the Pl@ntNet key', 1)
    write(site, 'config.js', cfg)

    # ---- app.js: own database, own sync channel ----
    js = read(site, 'app.js')
    js = sub_required(js, r"indexedDB\.open\('windowsill'", "indexedDB.open('windowsill-anyone'", 'rename the database')
    js = sub_required(js, r"new BroadcastChannel\('windowsill'\)", "new BroadcastChannel('windowsill-anyone')", 'rename the sync channel')
    write(site, 'app.js', js)

    # ---- storage keys 'ws-*' -> 'wsa-*' in every script + index.html ----
    for name in sorted(os.listdir(site)):
        if name.endswith('.js') or name == 'index.html':
            t = read(site, name)
            t2 = re.sub(r"""(['"`])ws-""", r"\1wsa-", t)
            if t2 != t:
                write(site, name, t2)

    # ---- sw.js: own caches, only deletes its own ----
    sw = read(site, 'sw.js')
    sw = sub_required(sw, r"const CACHE_VERSION = 'windowsill-v(\d+)';", r"const CACHE_VERSION = 'windowsill-anyone-v\1';", 'set the cache name', 1)
    sw = sub_required(sw, re.escape(r"/^windowsill-v\d+$/"), r"/^windowsill-anyone-v\\d+$/", 'limit cache cleanup to its own caches')
    if re.search(r"windowsill-v\d", sw):
        die("sw.js still mentions a cache name of Bri's app; check the cleanup code")
    write(site, 'sw.js', sw)

    # ---- index.html: search engines ----
    if a.index:
        html = read(site, 'index.html')
        html = sub_required(html, r'[ \t]*<meta name="robots"[^>]*>\n', '', 'drop the noindex tag', 1)
        write(site, 'index.html', html)

    # ---- manifest: a different app from hers, even on one origin ----
    man = json.loads(read(site, 'manifest.webmanifest'))
    man.update(id='./?app=anyone')
    write(site, 'manifest.webmanifest', json.dumps(man, indent=2, ensure_ascii=False) + '\n')

    # ---- nothing of Bri's may be left in what ships ----
    for junk in ['tests', 'tools', 'preview', 'anyone', 'pw', '.github', 'node_modules', 'qr', 'package.json', 'package-lock.json', 'playwright.config.js']:
        p = os.path.join(site, junk)
        if os.path.isdir(p):
            shutil.rmtree(p)
        elif os.path.exists(p):
            os.remove(p)
    for name in os.listdir(site):
        if name.endswith('.md'):
            os.remove(os.path.join(site, name))
    open(os.path.join(site, '.nojekyll'), 'w').close()
    # (code comments still tell the app's history by first name, as the public repo does; nothing on screen may)
    if re.search(r"\bBri\b|Logan", read(site, 'config.js')):
        die('config.js still carries personal touches')
    for name in sorted(os.listdir(site)):
        if name.endswith(('.js', '.html', '.webmanifest')):
            if re.search(r"""['"`>]Bri\b|\bBri[!'"`<]""", read(site, name)):
                die(name + ' still has the name in its text; move it into WINDOWSILL_PERSONAL')
    print('anyone build ready in ' + site)

if __name__ == '__main__':
    main()

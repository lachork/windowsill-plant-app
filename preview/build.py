#!/usr/bin/env python3
"""Turn a checkout of Windowsill (main or any PR branch) into a PREVIEW build, in place.

The preview is a second, separate app ("Windowsill Preview") that Logan installs on his own iPhone next to the
live app. It must never share anything with the live app, even when both are served from the same origin
(lachork.github.io/windowsill-plant-app/ and lachork.github.io/windowsill-preview/):

  IndexedDB      'windowsill'          -> 'windowsill-preview'
  Broadcast      'windowsill'          -> 'windowsill-preview'
  localStorage / sessionStorage keys 'ws-*' -> 'wsp-*'
  SW caches      'windowsill-vNN'      -> 'wspreview-<sha>'   (and it only ever deletes its own 'wspreview-*')
  SW scope       ./ of /windowsill-preview/ (the live worker's scope is /windowsill-plant-app/)
  Name + icon    "Windowsill Preview", "WS Preview", icons with a PREVIEW band

It also adds the debug overlay (preview/debug.js -> preview-debug.js) and a hook in scanner.js tick() that feeds
it live readings. Required patches fail the build loudly if a PR changed the code they rely on.

Usage: python3 build.py SITE_DIR --pr 3 --sha abc1234 --title "Care schedules" [--tools DIR_WITH_debug.js]
Pillow is optional (icons keep their normal look without it).
"""
import argparse, json, os, re, shutil, sys, time

def die(msg):
    print('preview build: ' + msg, file=sys.stderr)
    sys.exit(1)

def warn(msg):
    print('preview build (warning): ' + msg)

def read(site, name):
    with open(os.path.join(site, name), encoding='utf-8') as f:
        return f.read()

def write(site, name, text):
    with open(os.path.join(site, name), 'w', encoding='utf-8') as f:
        f.write(text)

def sub_required(text, pattern, repl, what, count=0):
    new, n = re.subn(pattern, repl, text, count=count)
    if not n:
        die('could not ' + what + ' (pattern ' + pattern + ' not found). Update preview/build.py for this change.')
    return new

def badge_icons(site):
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        warn('Pillow not installed; icons keep the normal look')
        return
    fonts = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf']
    def font(size):
        for path in fonts:
            if os.path.exists(path):
                return ImageFont.truetype(path, size)
        try:
            return ImageFont.load_default(size)
        except TypeError:
            return ImageFont.load_default()
    # (file, band top, band bottom) as a share of the height. Maskable icons are cropped to a circle (safe zone =
    # center 80%), so their band sits higher.
    for name, top, bottom in [('icon-192.png', .84, 1), ('icon-512.png', .84, 1), ('apple-touch-icon.png', .84, 1),
                              ('icon-maskable-512.png', .72, .82)]:
        path = os.path.join(site, 'icons', name)
        if not os.path.exists(path):
            warn('no icons/' + name)
            continue
        im = Image.open(path).convert('RGBA')
        w, h = im.size
        d = ImageDraw.Draw(im)
        y0, y1 = int(h * top), int(h * bottom)
        d.rectangle([0, y0, w, y1], fill=(47, 128, 237, 255))  # water blue #2f80ed: stands out from the terracotta pot
        f = font(max(10, int((y1 - y0) * .62)))
        text = 'PREVIEW'
        box = d.textbbox((0, 0), text, font=f)
        tw, th = box[2] - box[0], box[3] - box[1]
        d.text(((w - tw) / 2 - box[0], y0 + (y1 - y0 - th) / 2 - box[1]), text, font=f, fill=(255, 255, 255, 255))
        im.convert('RGB').save(path) if name == 'apple-touch-icon.png' else im.save(path)

SCAN_HOOK = ("try { if (window.wsDebugScan) window.wsDebugScan({ light: typeof light !== 'undefined' && typeof g !== 'undefined' ? light / g.length : null, "
             "plant: scan.ema ? scan.ema.plant : null, diff: typeof diff !== 'undefined' ? diff : null, "
             "detail: typeof detail !== 'undefined' && typeof g !== 'undefined' ? detail / g.length : null, "
             "hint: typeof hint !== 'undefined' ? hint : null, progress: typeof progress !== 'undefined' ? progress : null, "
             "auto: !!scan.auto, mode: scan.mode }); } catch (e) { /* preview debug only */ }\n")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('site')
    ap.add_argument('--pr', required=True)
    ap.add_argument('--sha', required=True)
    ap.add_argument('--title', default='')
    ap.add_argument('--pinned', action='store_true', help='keep showing this PR until another one is chosen')
    ap.add_argument('--tools', default=os.path.dirname(os.path.abspath(__file__)))
    a = ap.parse_args()
    site, sha = a.site, a.sha[:7]
    built = time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())

    # ---- app.js: own database, own sync channel, visible version ----
    js = read(site, 'app.js')
    js = sub_required(js, r"indexedDB\.open\('windowsill'", "indexedDB.open('windowsill-preview'", 'rename the database')
    js = sub_required(js, r"new BroadcastChannel\('windowsill'\)", "new BroadcastChannel('windowsill-preview')", 'rename the sync channel')
    js, n = re.subn(r"(const APP_VERSION = ')([^']+)'", r"\g<1>\g<2> preview PR " + a.pr + "'", js, count=1)
    if not n:
        warn('APP_VERSION not found')
    write(site, 'app.js', js)

    # ---- storage keys 'ws-*' -> 'wsp-*' in every script + index.html ----
    for name in sorted(os.listdir(site)):
        if name.endswith('.js') or name == 'index.html':
            t = read(site, name)
            t2 = re.sub(r"""(['"`])ws-""", r"\1wsp-", t)
            if t2 != t:
                write(site, name, t2)

    # ---- sw.js: own caches, only deletes its own, caches the overlay ----
    sw = read(site, 'sw.js')
    sw = sub_required(sw, r"const CACHE_VERSION = '[^']*';", "const CACHE_VERSION = 'wspreview-" + sha + "-" + str(int(time.time())) + "';", 'set the cache name', 1)
    sw = sub_required(sw, re.escape(r"/^windowsill-v\d+$/"), r"/^wspreview-/", 'limit cache cleanup to preview caches')
    if re.search(r"windowsill-v\d", sw):
        die('sw.js still mentions a live cache name; check the cleanup code')
    sw = sub_required(sw, r"'\./app\.js',", "'./app.js', './preview-debug.js',", 'add the overlay to SHELL', 1)
    write(site, 'sw.js', sw)

    # ---- scanner.js: feed the overlay (skipped if the scanner already calls wsDebugScan) ----
    sc = read(site, 'scanner.js')
    if 'wsDebugScan' in sc:
        print('scanner.js already calls wsDebugScan')
    else:
        m = re.search(r"^([ \t]*)if \(progress === 1\) capture\(", sc, re.M)
        if m:
            sc = sc[:m.start()] + m.group(1) + SCAN_HOOK + sc[m.start():]
            write(site, 'scanner.js', sc)
        else:
            warn('scanner tick() changed; the overlay shows only the plant share and status text. '
                 'Call window.wsDebugScan?.({light, plant, diff, detail, hint, progress, auto, mode, limits}) from tick().')

    # ---- index.html: name, noindex, overlay ----
    html = read(site, 'index.html')
    html = sub_required(html, r"<title>[^<]*</title>", "<title>Windowsill Preview</title>", 'set the title', 1)
    html = sub_required(html, r'(<meta name="apple-mobile-web-app-title" content=")[^"]*"', r'\1WS Preview"', 'set the Home Screen name', 1)
    if 'name="robots"' not in html:  # the app carries its own tag since 1.23.6
        html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta name="robots" content="noindex, nofollow">', 1)
    info = json.dumps({'pr': a.pr, 'sha': sha, 'title': a.title, 'built': built})
    html = sub_required(html, r"</body>", '  <script>window.WS_PREVIEW = ' + info.replace('<', '\\u003c') + ';</script>\n'
                        '  <script src="./preview-debug.js"></script>\n</body>', 'add the overlay script', 1)
    write(site, 'index.html', html)
    shutil.copyfile(os.path.join(a.tools, 'debug.js'), os.path.join(site, 'preview-debug.js'))

    # ---- manifest ----
    man = json.loads(read(site, 'manifest.webmanifest'))
    man.update(name='Windowsill Preview', short_name='WS Preview', id='./?app=preview')
    write(site, 'manifest.webmanifest', json.dumps(man, indent=2, ensure_ascii=False) + '\n')

    badge_icons(site)

    # ---- drop dev-only files, record what was built ----
    for junk in ['tests', 'tools', 'preview', 'anyone', '.github', 'node_modules', 'qr', 'package.json', 'package-lock.json', 'playwright.config.js']:
        p = os.path.join(site, junk)
        if os.path.isdir(p):
            shutil.rmtree(p)
        elif os.path.exists(p):
            os.remove(p)
    for name in os.listdir(site):
        if name.endswith('.md'):
            os.remove(os.path.join(site, name))
    open(os.path.join(site, '.nojekyll'), 'w').close()
    write(site, 'preview.json', json.dumps({'pr': a.pr, 'sha': a.sha, 'title': a.title, 'built': built, 'pinned': a.pinned}, indent=2) + '\n')
    print('preview build ready: PR ' + a.pr + ' at ' + sha)

if __name__ == '__main__':
    main()

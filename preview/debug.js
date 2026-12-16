/* Windowsill PREVIEW debug overlay. Never loaded by the live app: preview/build.py copies this file into a
 * preview build as preview-debug.js and adds a <script> tag for it. Nothing here touches the app's data.
 *
 * - A small "PR n" handle sits on the right edge. Tap it to open or close the panel.
 * - Device: orientation, viewport sizes, safe-area insets, --ios-gap, where the bottom menu sits, standalone.
 * - Scanner (on #/scan): live readings from tick(): light, plant share, motion, detail, each next to the limit
 *   that triggers its hint, so "why does it say Hold steady" can be read off the screen.
 *   The readings come from window.wsDebugScan(info), which build.py inserts into scanner.js tick() (or the
 *   scanner code calls it itself). Without it, only the plant share and the status text are shown.
 * - Events: the last resize / orientation changes with the bottom menu's position at that moment.
 * - Copy puts a text snapshot on the clipboard (paste it into the chat).
 * Text only goes in with textContent. */
(function () {
  'use strict';
  const P = window.WS_PREVIEW || {};
  const LIMITS = { light: 46, motion: 6, detail: 6, plant: 0.12, closer: 0.18 }; // scanner.js tick() (1.15.8)
  const last = { scan: null, scanAt: 0 };
  const events = [];
  let open = false, atBottom = false, timer = null;

  window.wsDebugScan = function (info) { last.scan = info; last.scanAt = performance.now(); };

  const el = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text != null) n.textContent = text; return n; };
  const r1 = x => (x == null || Number.isNaN(x)) ? '–' : (Math.round(x * 10) / 10).toString();
  const pc = x => (x == null || Number.isNaN(x)) ? '–' : Math.round(x * 100) + '%';

  // Safe-area probe: a hidden fixed box padded by the env() insets.
  const probe = el('div', 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)');
  function insets() {
    const s = getComputedStyle(probe);
    return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(v => parseFloat(v) || 0);
  }
  function orient() {
    const o = screen.orientation;
    return (o ? o.type + ' ' + o.angle + '°' : 'n/a') + (typeof window.orientation === 'number' ? ' (window.orientation ' + window.orientation + ')' : '');
  }
  function tabbar() {
    const t = document.querySelector('.tabbar');
    if (!t) return 'not found';
    const b = t.getBoundingClientRect(), vv = window.visualViewport, h = vv ? vv.height : innerHeight;
    const hidden = getComputedStyle(t).display === 'none' || t.offsetParent === null && getComputedStyle(t).position !== 'fixed';
    const gap = Math.round(h - b.bottom);
    return 'top ' + Math.round(b.top) + ' bottom ' + Math.round(b.bottom) + ' of ' + Math.round(h) +
      (hidden ? ' (hidden)' : gap === 0 ? ' (at the bottom)' : ' (' + Math.abs(gap) + 'px ' + (gap > 0 ? 'ABOVE' : 'BELOW') + ' the bottom)');
  }

  function deviceLines() {
    const [t, r, b, l] = insets(), vv = window.visualViewport;
    const gap = getComputedStyle(document.documentElement).getPropertyValue('--ios-gap').trim() || '0';
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    return [
      ['Orientation', orient()],
      ['Window', innerWidth + ' × ' + innerHeight + (vv ? '  visual ' + Math.round(vv.width) + ' × ' + Math.round(vv.height) + ' at ' + Math.round(vv.offsetTop) : '')],
      ['Screen', screen.width + ' × ' + screen.height + ' @' + devicePixelRatio + 'x'],
      ['Safe area', 'top ' + t + '  right ' + r + '  bottom ' + b + '  left ' + l],
      ['--ios-gap', gap],
      ['Bottom menu', tabbar()],
      ['Installed', standalone ? 'yes (Home Screen app)' : 'no (browser tab)'],
      ['Theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'] ,
      ['Reduced motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'on' : 'off'],
      ['Route', location.hash || '#/']
    ];
  }

  function scanLines() {
    const S = typeof scan !== 'undefined' ? scan : null; // scanner.js top-level state
    if (!S) return [['Scanner', 'scanner.js state not found']];
    const v = S.video, out = [
      ['Phase', S.phase + '  mode ' + S.mode + '  auto ' + (S.auto ? 'on' : 'off')],
      ['Camera', v ? (v.videoWidth + ' × ' + v.videoHeight + '  readyState ' + v.readyState) : 'off']
    ];
    const status = document.querySelector('.scan-status');
    const d = last.scan, fresh = d && performance.now() - last.scanAt < 1000;
    if (d && fresh) {
      const L = Object.assign({}, LIMITS, d.limits || {});
      const row = (name, val, ok, need) => [name, val + '  ' + (ok ? 'ok' : 'NO') + '  (' + need + ')'];
      out.push(
        row('Light', r1(d.light), !(d.light < L.light), 'needs ≥ ' + L.light),
        row('Leaves', pc(d.plant), !(d.plant < L.plant), 'needs ≥ ' + pc(L.plant) + ', ≥ ' + pc(L.closer) + ' not "closer"'),
        row('Motion', r1(d.diff), !(d.diff > L.motion), 'steady at ≤ ' + L.motion),
        row('Detail', r1(d.detail), !(d.detail < L.detail), 'needs ≥ ' + L.detail),
        ['Hint', d.hint ? '"' + d.hint + '"' : '(none: ready)'],
        ['Steady', Math.round((d.progress || 0) * 100) + '% of ' + (typeof STEADY_MS !== 'undefined' ? STEADY_MS : '?') + ' ms' + (d.auto === false ? ' (auto-capture off)' : '')]
      );
      if (d.extra) Object.keys(d.extra).forEach(k => out.push([k, String(d.extra[k])]));
    } else {
      out.push(['Leaves', S.ema ? pc(S.ema.plant) : '–'],
        ['Readings', d ? 'paused (no frames in the last second)' : 'not available in this build (no wsDebugScan call in tick)']);
    }
    out.push(['Status text', status ? '"' + status.textContent.trim() + '"' : '–']);
    const stage = document.querySelector('.scan-stage');
    out.push(['Ready class', stage && stage.classList.contains('ready') ? 'yes' : 'no']);
    return out;
  }

  function snapshot() {
    const sec = (title, rows) => title + '\n' + rows.map(([k, v]) => '  ' + k + ': ' + v).join('\n');
    const parts = [
      'Windowsill preview PR ' + (P.pr || '?') + ' (' + (P.sha || '?') + ')' + (P.title ? ' "' + P.title + '"' : ''),
      'Built ' + (P.built || '?') + '  app ' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'),
      navigator.userAgent,
      sec('Device', deviceLines())
    ];
    if ((location.hash || '').startsWith('#/scan')) parts.push(sec('Scanner', scanLines()));
    if (events.length) parts.push('Events\n' + events.map(e => '  ' + e).join('\n'));
    return parts.join('\n\n');
  }

  // ---- UI ----
  const Z = 2147483000;
  const handle = el('button', 'position:fixed;right:0;top:42%;z-index:' + Z + ';width:26px;height:56px;padding:0;border:0;' +
    'border-radius:10px 0 0 10px;background:rgba(200,100,59,.85);color:#fff;font:700 11px/1.1 system-ui;writing-mode:vertical-rl;' +
    'opacity:.75;touch-action:manipulation', 'PR ' + (P.pr || '?'));
  handle.type = 'button';
  handle.setAttribute('aria-label', 'Preview debug panel');
  const panel = el('div', 'position:fixed;left:8px;right:8px;z-index:' + (Z + 1) + ';max-height:46vh;overflow:auto;' +
    'background:rgba(10,16,12,.9);color:#e8f0ea;border-radius:12px;padding:8px 10px;font:12px/1.35 ui-monospace,Menlo,monospace;' +
    'box-shadow:0 6px 24px rgba(0,0,0,.4);-webkit-user-select:text;user-select:text');
  panel.hidden = true;
  const bar = el('div', 'display:flex;gap:6px;margin-bottom:6px;position:sticky;top:-8px;background:inherit;padding-top:2px');
  const btn = (label, fn) => { const b = el('button', 'flex:1;min-height:36px;border:1px solid #5a6b60;border-radius:8px;background:#1d2a22;color:#fff;font:600 12px system-ui', label); b.type = 'button'; b.onclick = fn; bar.appendChild(b); return b; };
  const body = el('div');
  btn('Close', () => toggle(false));
  const moveBtn = btn('Move down', () => { atBottom = !atBottom; place(); });
  const copyBtn = btn('Copy', async () => {
    const text = snapshot();
    try { await navigator.clipboard.writeText(text); copyBtn.textContent = 'Copied'; }
    catch (e) { const ta = el('textarea', 'width:100%;height:120px'); ta.value = text; body.prepend(ta); ta.select(); copyBtn.textContent = 'Select + copy'; }
    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
  });
  btn('Clear log', () => { events.length = 0; draw(); });
  panel.append(bar, body);

  function place() {
    panel.style.top = atBottom ? '' : 'calc(env(safe-area-inset-top) + 8px)';
    panel.style.bottom = atBottom ? 'calc(env(safe-area-inset-bottom) + 70px)' : '';
    moveBtn.textContent = atBottom ? 'Move up' : 'Move down';
  }
  function section(title, rows) {
    const box = el('div', 'margin:4px 0 8px');
    box.appendChild(el('div', 'color:#f0a37f;font-weight:700;margin-bottom:2px', title));
    rows.forEach(([k, v]) => {
      const line = el('div', 'display:flex;gap:8px');
      line.append(el('span', 'flex:0 0 96px;color:#9fb5a7', k), el('span', 'flex:1;word-break:break-word', String(v)));
      box.appendChild(line);
    });
    return box;
  }
  function draw() {
    if (!open) return;
    const keep = body.scrollTop;
    body.textContent = '';
    body.appendChild(section('Build', [
      ['PR', (P.pr || '?') + (P.title ? '  ' + P.title : '')],
      ['Commit', (P.sha || '?') + '  built ' + (P.built || '?')],
      ['App', typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?']
    ]));
    if ((location.hash || '').startsWith('#/scan')) body.appendChild(section('Scanner', scanLines()));
    body.appendChild(section('Device', deviceLines()));
    if (events.length) body.appendChild(section('Events (newest first)', events.slice().reverse().map((e, i) => [String(events.length - i), e])));
    body.scrollTop = keep;
  }
  function toggle(on) {
    open = on; panel.hidden = !on;
    clearInterval(timer);
    if (on) { place(); draw(); timer = setInterval(draw, 250); }
  }
  handle.addEventListener('click', e => { e.stopPropagation(); toggle(!open); });

  function logEvent(kind) {
    const tm = new Date().toTimeString().slice(0, 8);
    events.push(tm + ' ' + kind + ': ' + orient().split(' (')[0] + ', ' + innerWidth + '×' + innerHeight + ', menu ' + tabbar());
    if (events.length > 15) events.shift();
  }
  // Log right away and again once things settle (iOS reports the final size late after a rotation).
  const settle = kind => { logEvent(kind); setTimeout(() => logEvent(kind + ' +500ms'), 500); };
  if (screen.orientation) screen.orientation.addEventListener('change', () => settle('orientation'));
  else window.addEventListener('orientationchange', () => settle('orientation'));
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => logEvent('resize'), 120); });

  // Keyboard: log the window, the visible area and any page pan when a field gains or loses focus.
  const kb = kind => e => {
    if (!e.target.matches || !e.target.matches('input, textarea, [contenteditable]')) return;
    const vv = window.visualViewport, v = () => vv ? ' visual ' + Math.round(vv.height) + ' at ' + Math.round(vv.offsetTop) : '';
    const note = () => (e.target.id || e.target.tagName.toLowerCase()) + v() + ', page y ' + Math.round(scrollY) +
      ', shell ' + (document.documentElement.style.getPropertyValue('--shell-height') || '-');
    logEvent(kind + ' ' + note());
    setTimeout(() => logEvent(kind + ' +600ms ' + note()), 600);
  };
  document.addEventListener('focusin', kb('keyboard'));
  document.addEventListener('focusout', kb('keyboard closed'));

  function mount() { document.body.append(probe, handle, panel); logEvent('start'); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

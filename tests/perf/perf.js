// Performance measurements (dev-only). Chromium, iPhone 13 size, CPU throttled 4x via CDP.
// Run: node tests/perf/perf.js [label]   (starts its own server on :8767; writes tests/.out/perf-<label>.json)
const { chromium, devices } = require('@playwright/test');
const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const label = process.argv[2] || 'run', PORT = 8767, URL = `http://localhost:${PORT}/`;
const out = path.join(__dirname, '..', '.out'); fs.mkdirSync(out, { recursive: true });
const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// 1x1 jpeg-ish blob made in the page (a 600px canvas JPEG ~ a real photo record)
const SEED = async ({ n, photos, logs }) => {
  const t = todayKey();
  const mkBlob = async (w, hue) => { const c = document.createElement('canvas'); c.width = w; c.height = w; const g = c.getContext('2d');
    for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${(hue + i * 9) % 360},55%,${30 + (i % 5) * 8}%)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * w, w / 6, w / 12, Math.random() * 3, 0, 7); g.fill(); }
    return new Promise(r => c.toBlob(r, 'image/jpeg', 0.7)); };
  const keys = CARE_LIBRARY.filter(s => !s.generic).map(s => s.key);
  for (let i = 0; i < n; i++) {
    const log = []; for (let k = logs; k > 0; k--) log.push({ type: k % 9 ? 'water' : 'feed', date: addDays(t, -k * 3 - (i % 3)) });
    const p = normalizePlant({ name: `Plant ${i + 1} ${['Fern', 'Monstera', 'Pothos', 'Snake'][i % 4]}`, room: ['Kitchen', 'Bedroom', 'Living room'][i % 3],
      speciesKey: keys[i % keys.length], waterEveryDays: 3 + (i % 9), acquiredDate: addDays(t, -400), log });
    const recs = [];
    if (photos) {
      p.photoId = uid(); p.thumbId = uid();
      recs.push({ id: p.photoId, plantId: p.id, kind: 'main', date: t, blob: await mkBlob(600, i * 30) }, { id: p.thumbId, plantId: p.id, kind: 'thumb', date: t, blob: await mkBlob(160, i * 30) });
      for (let g = 0; g < photos; g++) { const id = uid(); p.growth.push({ id, date: addDays(t, -g * 10) }); recs.push({ id, plantId: p.id, kind: 'growth', date: p.growth[g].date, blob: await mkBlob(600, i * 30 + g * 7) }); }
    }
    await DB.putPlantAndPhotos(p, recs);
  }
};

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), String(PORT)], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch();
  const res = { label, when: new Date().toISOString(), cpu: '4x', scenarios: {} };
  const fresh = async () => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] }); const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Performance.enable');
    return { ctx, page, cdp, throttle: r => cdp.send('Emulation.setCPUThrottlingRate', { rate: r }) };
  };
  const longTasks = page => page.evaluate(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }); });
  const heapMB = async cdp => { await cdp.send('HeapProfiler.collectGarbage'); const { usedSize } = await cdp.send('Runtime.getHeapUsage'); return +(usedSize / 1048576).toFixed(2); };

  for (const sc of [{ name: '0 plants', n: 0 }, { name: '20 plants', n: 20, logs: 60 }, { name: '100 plants', n: 100, logs: 60 }, { name: '15 photo-heavy plants', n: 15, photos: 30, logs: 60 }, { name: '200 plants, 2y daily logs', n: 200, logs: 240 }]) {
    const { ctx, page, cdp, throttle } = await fresh();
    await page.goto(URL); await page.waitForSelector('#intro', { state: 'detached', timeout: 15000 });
    if (sc.n) await page.evaluate(SEED, { n: sc.n, photos: sc.photos || 0, logs: sc.logs || 0 });
    await throttle(4);
    // cold start (skip the intro so we measure data loading + first render, not the 3.9s animation)
    const starts = [];
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => sessionStorage.setItem('ws-reloaded', String(Date.now())));
      const t0 = Date.now(); await page.reload({ waitUntil: 'commit' });
      await page.waitForFunction(() => document.querySelector('main .view') && !document.getElementById('intro'), null, { polling: 16, timeout: 30000 });
      starts.push(Date.now() - t0);
    }
    const r = { coldStartMs: median(starts), heapMB: await heapMB(cdp) };
    // interactive: a Water tap -> DOM updated
    if (sc.n) {
      await page.evaluate(() => { state.plants.forEach((p, i) => { if (i < 10) p.log = p.log.filter(e => e.type !== 'water').concat([{ type: 'water', date: addDays(todayKey(), -60) }]); }); render(false); });
      const taps = [];
      for (let i = 0; i < 5; i++) {
        const ms = await page.evaluate(async () => { const b = document.querySelector('.row .btn.water'); if (!b) return null; const name = b.getAttribute('aria-label');
          const t0 = performance.now(); b.click(); await new Promise(r => { const ob = new MutationObserver(() => { if (![...document.querySelectorAll('.row .btn.water')].some(x => x.getAttribute('aria-label') === name)) { ob.disconnect(); r(); } }); ob.observe(document.body, { childList: true, subtree: true }); setTimeout(r, 3000); });
          await new Promise(r => requestAnimationFrame(() => r())); return Math.round(performance.now() - t0); });
        if (ms != null) taps.push(ms);
      }
      r.waterTapMs = median(taps);
      // Water all with 10 due
      await page.evaluate(() => { state.plants.slice(0, 10).forEach(p => { p.log.push({ type: 'water', date: addDays(todayKey(), -60) }); p.log = p.log.filter(e => !(e.type === 'water' && e.date >= addDays(todayKey(), -1))); }); render(false); });
      r.waterAllMs = await page.evaluate(async () => { const b = [...document.querySelectorAll('button')].find(x => /^Water all/.test(x.textContent)); if (!b) return null; const t0 = performance.now(); b.click();
        await new Promise(r => { const iv = setInterval(() => { if (!document.querySelector('.row .btn.water')) { clearInterval(iv); r(); } }, 5); setTimeout(() => { clearInterval(iv); r(); }, 8000); }); return Math.round(performance.now() - t0); });
      // open the plant with the most growth photos / longest log
      await longTasks(page);
      const id = await page.evaluate(() => state.plants.reduce((a, b) => (b.growth.length + b.log.length > a.growth.length + a.log.length ? b : a)).id);
      r.openPlantMs = await page.evaluate(async id => { const t0 = performance.now(); location.hash = '#/plant/' + id; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - t0); }, id);
      r.waterOnDetailMs = await page.evaluate(async () => { const b = document.querySelector('.primary-action'); if (!b) return null; const t0 = performance.now(); b.click(); await new Promise(r => setTimeout(r, 0)); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - t0); });
      // Plants grid: render + scroll to the end
      r.plantsTabMs = await page.evaluate(async () => { const t0 = performance.now(); location.hash = '#/plants'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - t0); });
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); } });
      await page.waitForTimeout(500);
      r.longTasksOver50 = await page.evaluate(() => window.__lt.filter(d => d > 50));
      // search typing
      r.searchKeyMs = await page.evaluate(async () => { const i = document.querySelector('input[type="search"]'); if (!i) return null; const t = []; for (const ch of 'fern') { const t0 = performance.now(); i.value += ch; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); t.push(performance.now() - t0); } return Math.round(Math.max(...t)); });
      // leak check: 50 navigations between tabs and plants
      const ids = await page.evaluate(() => state.plants.slice(0, 5).map(p => p.id));
      const before = await heapMB(cdp);
      const nav = async rounds => { for (let i = 0; i < rounds; i++) await page.evaluate(async h => { location.hash = h; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30))); }, ['#/today', '#/plants', `#/plant/${ids[i % ids.length]}`, '#/settings', '#/doctor'][i % 5]); };
      await nav(50); const after50 = await heapMB(cdp); await nav(50); const after100 = await heapMB(cdp);
      r.heapNavMB = { before, after50, after100 };
      r.domNodes = await page.evaluate(() => document.getElementsByTagName('*').length);
      const m = await cdp.send('Performance.getMetrics'); const get = k => (m.metrics.find(x => x.name === k) || {}).value;
      r.listeners = get('JSEventListeners'); r.documents = get('Documents');
      r.objectURLs = await page.evaluate(() => typeof photoURLs !== 'undefined' ? photoURLs.size : null);
    }
    res.scenarios[sc.name] = r; console.log(sc.name, JSON.stringify(r));
    await ctx.close();
  }
  // Intro frame timing at 4x (rAF deltas during the 3.9s intro) + does it delay data loading?
  { const { ctx, page, throttle } = await fresh(); await page.goto(URL); await page.waitForSelector('#intro', { state: 'detached', timeout: 15000 });
    await page.evaluate(() => sessionStorage.clear()); await throttle(4);
    await page.addInitScript(() => { window.__f = []; let last = performance.now(); const tick = t => { window.__f.push(t - last); last = t; if (document.getElementById('intro') || window.__f.length < 5) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.reload(); await page.waitForSelector('#intro', { state: 'detached', timeout: 15000 });
    const f = await page.evaluate(() => window.__f.slice(2));
    const t = await page.evaluate(() => ({ viewAt: Math.round(performance.getEntriesByType('mark').length ? 0 : 0) }));
    const renderedAt = await page.evaluate(() => Math.round(window.__renderedAt || -1));
    res.intro = { frames: f.length, p95FrameMs: +[...f].sort((a, b) => a - b)[Math.floor(f.length * 0.95)].toFixed(1), framesOver33: f.filter(x => x > 33.4).length, framesOver50: f.filter(x => x > 50).length };
    console.log('intro', JSON.stringify(res.intro)); await ctx.close(); }
  // Bytes: first visit and an update (CDP network)
  { const { ctx, page, cdp } = await fresh(); await cdp.send('Network.enable'); let bytes = 0; const files = {};
    cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
    cdp.on('Network.responseReceived', e => { files[e.requestId] = e.response.url.replace(URL, ''); });
    await page.goto(URL); await page.waitForSelector('#intro', { state: 'detached', timeout: 15000 }); await page.waitForTimeout(2500);
    const cached = await page.evaluate(async () => { const k = await caches.keys(); const c = await caches.open(k[0]); return (await c.keys()).map(r => r.url.replace(location.origin + location.pathname.replace(/[^/]*$/, ''), '')); });
    res.bytes = { firstVisitKB: Math.round(bytes / 1024), requests: Object.keys(files).length, cachedFiles: cached.length, cached };
    await ctx.setOffline(true); await page.reload(); const offlineOk = await page.waitForSelector('main .view', { timeout: 10000 }).then(() => true, () => false);
    res.bytes.offlineReloadOk = offlineOk; console.log('bytes', JSON.stringify({ ...res.bytes, cached: undefined })); await ctx.close(); }
  fs.writeFileSync(path.join(out, `perf-${label}.json`), JSON.stringify(res, null, 1));
  await browser.close(); srv.kill();
})().catch(e => { console.error(e); process.exit(1); });

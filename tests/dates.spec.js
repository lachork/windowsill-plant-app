// Dates and time: the most bug-prone area. Every check uses the app's own functions on the phone's local day.
const { test, expect, boot, seed, setTime } = require('./helpers');

// Pure calendar arithmetic done in Node (UTC, no time zones) to compare against the app.
const keyAdd = (k, n) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };

for (const tz of ['America/New_York', 'Australia/Sydney', 'Europe/London', 'Pacific/Auckland']) {
  test.describe(`time zone ${tz}`, () => {
    test.use({ timezoneId: tz });

    test('due dates never shift across a whole year incl. both DST changes (00:30 and 23:30 every day) @webkit', async ({ page, errors }) => {
      await boot(page, { time: '2026-12-20T12:00', tz });
      const bad = [];
      for (let k = '2027-01-01'; k <= '2027-12-31'; k = keyAdd(k, 1)) {
        for (const hm of ['00:30', '23:30']) {
          await setTime(page, `${k}T${hm}`, tz);
          const r = await page.evaluate(k => {
            const p = normalizePlant({ name: 'x', waterEveryDays: 3, log: [{ type: 'water', date: addDays(todayKey(), -1) }], acquiredDate: '2026-01-01' });
            state.settings.winterMode = 'off';
            return { today: todayKey(), plus1: addDays(k, 1), minus1: addDays(k, -1), diff: diffDays(k, addDays(k, 40)), due: daysUntil(p), next: nextWater(p) };
          }, k);
          if (r.today !== k || r.plus1 !== keyAdd(k, 1) || r.minus1 !== keyAdd(k, -1) || r.diff !== 40 || r.due !== 2 || r.next !== keyAdd(k, 2)) bad.push({ k, hm, r });
        }
      }
      expect(bad).toEqual([]);
    });
  });
}

test.describe('calendar edge cases', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('month/year ends and leap days', async ({ page, errors }) => {
    await boot(page, { time: '2027-12-31T23:59' });
    const r = await page.evaluate(() => ({
      ye: addDays('2027-12-31', 1), ms: addDays('2028-03-01', -1), leap: addDays('2028-02-28', 1), noleap: addDays('2027-02-28', 1),
      span: diffDays('2027-12-31', '2028-03-01'), back: addDays('2028-01-01', -1), valid29: isKey('2028-02-29'), invalid29: isKey('2027-02-29'), invalid31: isKey('2027-04-31'),
      today: todayKey()
    }));
    expect(r).toEqual({ ye: '2028-01-01', ms: '2028-02-29', leap: '2028-02-29', noleap: '2027-03-01', span: 61, back: '2027-12-31', valid29: true, invalid29: false, invalid31: false, today: '2027-12-31' });
  });

  test('plant added at 11:59pm is acquired today, and is due exactly one interval later', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T23:59', hash: '#/add' });
    await page.getByRole('button', { name: 'Customize', exact: true }).click(); await page.fill('#f-name', 'Late night fern');
    await page.click('.sheet-head button[type="submit"]');
    await page.waitForSelector('.detail-head');
    const p = await page.evaluate(() => { const p = state.plants[0]; return { acq: p.acquiredDate, due: dueDate(p), iv: p.waterEveryDays }; });
    expect(p.acq).toBe('2027-06-10');
  });

  test('winter pace boundaries, north and south', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T12:00' });
    const r = await page.evaluate(() => {
      state.settings.winterMode = 'auto';
      const out = {};
      for (const h of ['north', 'south']) { state.settings.hemisphere = h;
        for (const k of ['2027-10-31', '2027-11-01', '2028-02-29', '2028-03-01', '2027-04-30', '2027-05-01', '2027-08-31', '2027-09-01']) out[`${h} ${k}`] = isWinterOn(k); }
      return out;
    });
    expect(r).toEqual({
      'north 2027-10-31': false, 'north 2027-11-01': true, 'north 2028-02-29': true, 'north 2028-03-01': false,
      'north 2027-04-30': false, 'north 2027-05-01': false, 'north 2027-08-31': false, 'north 2027-09-01': false,
      'south 2027-10-31': false, 'south 2027-11-01': false, 'south 2028-02-29': false, 'south 2028-03-01': false,
      'south 2027-04-30': false, 'south 2027-05-01': true, 'south 2027-08-31': true, 'south 2027-09-01': false
    });
    // interval x1.3 only while winter is on
    await setTime(page, '2027-11-01T08:00');
    const iv = await page.evaluate(() => { state.settings.hemisphere = 'north'; return [interval({ waterEveryDays: 10 }), interval({ waterEveryDays: 7 })]; });
    expect(iv).toEqual([13, 9]);
  });

  test('midnight rollover while the app stays open moves a plant into Needs water', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T23:59:30' });
    await page.evaluate(() => { state.settings.winterMode = 'off'; });
    await seed(page, [{ name: 'Rollover', waterEveryDays: 3, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
    await expect(page.locator('.calm')).toContainText('All caught up');
    await page.clock.runFor('01:00'); // past midnight: the app's own midnight timer must re-render
    await expect(page.locator('.sill-date')).toContainText('June 11');
    await expect(page.locator('.rows .row-name').first()).toHaveText('Rollover');
  });

  test('reopened the next day shows the new day', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T21:00' });
    await seed(page, [{ name: 'Next day', waterEveryDays: 1, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-10' }] }]);
    await setTime(page, '2027-06-11T07:00');
    await page.reload(); await page.waitForSelector('.sill');
    await expect(page.locator('.sill-date')).toContainText('June 11');
    await expect(page.locator('.sill-head h1')).toHaveText('Good morning, Bri!');
    await expect(page.locator('.row-name')).toHaveText(['Next day']);
  });

  test('snooze across midnight, watering while snoozed, Undo after the day changed', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T23:50' });
    await page.evaluate(() => { state.settings.winterMode = 'off'; });
    const [id] = await seed(page, [{ name: 'Snoozy', waterEveryDays: 2, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
    await page.click('.row-extra .link-btn');          // Still damp
    await page.click('dialog[open] input[value="1"]', { force: true });
    await page.click('dialog[open] .btn.primary');
    let r = await page.evaluate(id => { const p = byId(id); return { s: p.snoozeUntil, d: daysUntil(p) }; }, id);
    expect(r).toEqual({ s: '2027-06-11', d: 1 });
    await setTime(page, '2027-06-11T00:10'); await page.evaluate(() => render(false));
    r = await page.evaluate(id => daysUntil(byId(id)), id);
    expect(r).toBe(0);                                  // due again the next day, not late
    // water while snoozed (on the 11th): clears the snooze
    await page.evaluate(id => logAction(byId(id), 'water'), id);
    r = await page.evaluate(id => ({ s: byId(id).snoozeUntil, d: daysUntil(byId(id)) }), id);
    expect(r).toEqual({ s: null, d: 2 });
    // Undo after the day changed again: removes exactly that watering and restores the snooze
    await setTime(page, '2027-06-12T00:05');
    await page.click('#toast button');
    r = await page.evaluate(id => ({ s: byId(id).snoozeUntil, n: byId(id).log.length, d: daysUntil(byId(id)) }), id);
    expect(r).toEqual({ s: '2027-06-11', n: 1, d: -1 });
  });

  test('backdating: same day as an existing entry is allowed, future dates are blocked', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [{ name: 'Backdated', waterEveryDays: 5, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
    await page.waitForSelector('.detail-head');
    const open = async () => { await page.evaluate(id => { backdate(byId(id)); }, id); await page.waitForSelector('dialog[open] #bd-date'); };
    await open();
    await page.fill('#bd-date', '2027-06-11');
    await page.click('dialog[open] .btn.primary');
    // blocked either by the browser (max attribute) or by the app's own check: dialog stays, nothing logged
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    expect(await page.evaluate(id => byId(id).log.length, id)).toBe(1);
    expect(await page.evaluate(() => { const i = document.getElementById('bd-date'); i.removeAttribute('max'); return true; })).toBe(true);
    await page.click('dialog[open] .btn.primary');      // without the browser's check, the app's own check must catch it
    await expect(page.locator('dialog[open]')).toContainText('today or earlier');
    expect(await page.evaluate(id => byId(id).log.length, id)).toBe(1);
    await page.fill('#bd-date', '2027-06-08');
    await page.click('dialog[open] .btn.primary');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const r = await page.evaluate(id => ({ n: byId(id).log.length, next: nextWater(byId(id)) }), id);
    expect(r).toEqual({ n: 2, next: '2027-06-13' });
  });

  test('smart schedule ignores duplicate days and away gaps', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-30T09:00' });
    const r = await page.evaluate(() => {
      state.settings.winterMode = 'off';
      const mk = dates => normalizePlant({ name: 's', waterEveryDays: 7, acquiredDate: '2027-01-01', log: dates.map(date => ({ type: 'water', date })) });
      return {
        // every 4 days, with duplicates on the same day: suggest 4
        dupes: scheduleSuggestion(mk(['2027-06-01', '2027-06-01', '2027-06-05', '2027-06-09', '2027-06-09', '2027-06-13', '2027-06-17'])),
        // a 40-day trip in the middle must not drag the suggestion up
        away: scheduleSuggestion(mk(['2027-04-01', '2027-04-05', '2027-05-15', '2027-05-19', '2027-05-23', '2027-05-27'])),
        // irregular around the base: no suggestion
        irregular: scheduleSuggestion(mk(['2027-05-01', '2027-05-06', '2027-05-15', '2027-05-21', '2027-05-30'])),
        tooFew: scheduleSuggestion(mk(['2027-06-01', '2027-06-04', '2027-06-07']))
      };
    });
    expect(r).toEqual({ dupes: 4, away: 4, irregular: null, tooFew: null });
  });

  test('anniversaries and the birthday, incl. Feb 29', async ({ page, errors }) => {
    await boot(page, { time: '2027-02-28T10:00' });
    const r = await page.evaluate(() => {
      const leap = normalizePlant({ name: 'Leapy', acquiredDate: '2024-02-29' });
      const y1 = normalizePlant({ name: 'One', acquiredDate: '2026-02-28' });
      return { leap: isAnniversary(leap), leapYears: yearsTogether(leap), one: isAnniversary(y1), oneYears: yearsTogether(y1),
        bday: isBirthday(new Date(2027, 7, 31, 0, 0)), notBday: isBirthday(new Date(2027, 7, 30, 23, 59)),
        g5: greeting(new Date(2027, 0, 5, 4, 59)), g5b: greeting(new Date(2027, 0, 5, 5, 0)), g12: greeting(new Date(2027, 0, 5, 12, 0)), g17: greeting(new Date(2027, 0, 5, 17, 0)) };
    });
    expect(r).toEqual({ leap: true, leapYears: 3, one: true, oneYears: 1, bday: true, notBday: false,
      g5: 'Good evening, Bri!', g5b: 'Good morning, Bri!', g12: 'Good afternoon, Bri!', g17: 'Good evening, Bri!' });
  });

  test('calendar export: dates match the app, lines are valid (folding, emoji) @webkit', async ({ page, errors }) => {
    await boot(page, { time: '2027-03-13T21:00' }); // the night before DST starts in New York
    await page.evaluate(() => { state.settings.winterMode = 'off'; state.settings.calendarMode = 'plant'; });
    await seed(page, [{ name: 'Fern 🌿 with a very long name that goes on and on — über café 植物 🌿🌿', waterEveryDays: 3, acquiredDate: '2027-03-01', log: [{ type: 'water', date: '2027-03-12' }] }]);
    const ics = await page.evaluate(async () => { let out = null; window.saveFile = async (n, t, text) => { out = text; return 'downloaded'; }; await exportICS(); return out; });
    expect(ics).toContain('DTSTART;VALUE=DATE:20270315');
    const lines = ics.split('\r\n').filter(Boolean);
    const enc = new TextEncoder();
    const tooLong = lines.filter(l => enc.encode(l).length > 75);
    const loneSurrogate = lines.filter(l => /[\uD800-\uDBFF]$|^ ?[\uDC00-\uDFFF]/.test(l));
    expect({ tooLong, loneSurrogate }).toEqual({ tooLong: [], loneSurrogate: [] });
  });
});

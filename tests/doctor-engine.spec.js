// Plant check-up engine (care-library.js) unit tests: pure functions, run in Node (no browser).
const fs = require('fs'), path = require('path'), vm = require('vm');
const { test, expect } = require('@playwright/test');

const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'care-library.js'), 'utf8') +
  '\n;this.E = { cleanAnswer, toggleAnswer, DOC_Q, diagnose, CAUSE_WHY, doctorQuestions, CAUSES, CAUSE_BY_KEY, DOC_SYMPTOMS, DOC_QUESTIONS, CARE_BY_KEY, TRAIT_TIPS };', ctx);
const E = ctx.E;
const traitFlags = key => Object.fromEntries(Object.keys(E.CARE_BY_KEY[key].traits).map(t => [t, `${E.CARE_BY_KEY[key].name} trait`]));
const run = (symptoms, answers = {}, flags = {}) => E.diagnose({ symptoms, answers, flags });

const CASES = [
  ['yellow + soft + soggy soil + watered 2 days ago -> too much water (Likely)', ['yellow'], { soil: 'wet', feel: 'soft' }, { recent: 'Watered 2 days ago' }, ['overwater'], 'Likely'],
  ['yellow + soft + slightly damp + watered recently -> too much water', ['yellow'], { soil: 'damp', feel: 'soft' }, { recent: 'Watered 2 days ago' }, ['overwater'], 'Likely'],
  ['drooping + crispy + dry soil + overdue -> thirsty', ['droop'], { soil: 'dry', feel: 'crispy' }, { overdue: '3 days overdue' }, ['underwater'], 'Likely'],
  ['mushy stem + sour smell -> root rot, act today', ['mushy'], { smell: 'sour' }, {}, ['rootrot'], 'Likely'],
  ['webbing / tiny dots -> spider mites', ['bugs'], { under: 'mites' }, {}, ['mites'], 'Likely'],
  ['cottony blobs -> mealybugs', ['bugs'], { under: 'cotton' }, {}, ['mealybugs'], 'Likely'],
  ['sticky + brown bumps -> scale', ['sticky'], { under: 'bumps' }, {}, ['scale'], 'Likely'],
  ['tiny flies + damp soil -> fungus gnats', ['flies'], { soil: 'damp' }, {}, ['gnats'], 'Likely'],
  ['brown tips + calathea -> tap water or dry air', ['tips'], {}, traitFlags('calathea'), ['tapwater', 'humidity'], null],
  ['leaf drop + moved + fiddle leaf fig -> getting used to a new spot', ['drop'], { change: 'moved' }, traitFlags('fiddle-leaf-fig'), ['moved'], 'Likely'],
  ['leggy + dim room -> not enough light', ['leggy'], { light: 'dim' }, {}, ['lowlight'], 'Likely'],
  ['white crust -> salt buildup', ['crust'], {}, {}, ['salts'], 'Likely'],
  ['white crust + fed recently -> salt buildup', ['crust', 'tips'], { change: 'fed' }, {}, ['salts'], 'Likely'],
  ['oldest leaves yellow, rest fine -> old leaves retiring', ['yellow'], { where: 'old', feel: 'normal', soil: 'damp' }, {}, ['aging'], null],
  ['no growth in winter -> winter rest', ['nogrowth'], {}, { winter: 'Winter pace is on' }, ['dormancy'], null],
  ['drooping after a repot -> settling in', ['droop'], { change: 'repotted', soil: 'damp' }, {}, ['transplant'], 'Likely'],
  ['spots + direct sun -> too much sun', ['spots', 'pale'], { light: 'direct' }, {}, ['sunburn'], 'Likely'],
  ['snake plant + yellow + wet soil -> too much water', ['yellow', 'droop'], { soil: 'wet' }, traitFlags('snake-plant'), ['overwater', 'rootrot'], null],
  ['brown tips + dry air in winter, fern -> dry air', ['tips', 'curl'], { feel: 'crispy' }, { winter: 'Winter pace is on', ...traitFlags('boston-fern') }, ['humidity'], null],
  ['pale + not fed in months -> needs feeding', ['pale'], { where: 'old', light: 'bright' }, { notFed: 'Not fed since March', growing: 'Growing season' }, ['hungry'], null]
];

for (const [name, sy, an, fl, want, conf] of CASES) {
  test(`engine: ${name}`, () => {
    const r = run(sy, an, fl);
    expect(want, JSON.stringify(r.slice(0, 3).map(x => [x.key, x.score]))).toContain(r[0].key);
    if (conf) expect(r[0].conf).toBe(conf);
    expect(r[0].why.length).toBeGreaterThan(0);
    expect(r[0].why.length).toBeLessThanOrEqual(3);
  });
}

test('engine: root rot is "Act today", pests say to move it away first, pet line only for treatments', () => {
  expect(E.CAUSE_BY_KEY.rootrot.urgency).toBe('today');
  for (const k of ['mites', 'mealybugs', 'scale']) { expect(E.CAUSE_BY_KEY[k].urgency).toBe('today'); expect(E.CAUSE_BY_KEY[k].steps[0]).toMatch(/away from other plants first/); }
  expect(E.CAUSES.filter(c => c.treat).every(c => c.steps.join(' ').match(/alcohol|neem|insecticidal soap/))).toBe(true);
});

test('engine: "Not sure" everywhere still gives a sensible, non-empty result for every symptom', () => {
  for (const s of E.DOC_SYMPTOMS) {
    const qs = E.doctorQuestions([s.key]);
    expect(qs.length).toBeGreaterThanOrEqual(2); expect(qs.length).toBeLessThanOrEqual(4);
    const r = run([s.key], Object.fromEntries(qs.map(q => [q, 'unsure'])));
    expect(r.length).toBe(E.CAUSES.length);
    expect(r[0].score, s.key).toBeGreaterThan(0);
    expect(r[0].why.length).toBeGreaterThan(0);
    expect(['Likely', 'Possible']).toContain(r[0].conf);
  }
});

test('engine: deterministic, negative evidence lowers a cause, confidence labels only', () => {
  expect(JSON.stringify(run(['yellow', 'droop'], { soil: 'wet' }))).toBe(JSON.stringify(run(['yellow', 'droop'], { soil: 'wet' })));
  const dry = run(['droop'], { soil: 'dry' }).find(x => x.key === 'underwater').score, wet = run(['droop'], { soil: 'wet' }).find(x => x.key === 'underwater').score;
  expect(wet).toBeLessThan(dry);
  for (const x of run(['spots'], {})) expect(['Likely', 'Possible', 'Less likely']).toContain(x.conf);
});

test('engine: questions follow the symptoms, most informative first', () => {
  expect(E.doctorQuestions(['bugs'])[0]).toBe('under');
  expect(E.doctorQuestions(['mushy'])[0]).toBe('smell');
  expect(E.doctorQuestions(['leggy'])[0]).toBe('light');
  expect(E.doctorQuestions(['yellow', 'droop', 'drop'])).toContain('soil');
});

test('copy: inches only, no metric lengths anywhere in the app text', () => {
  for (const f of ['care-library.js', 'app.js', 'scanner.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    expect(src.match(/\d\s?cm\b|centimet/g), f).toBeNull();
  }
});

test('doctor questions use plant traits without changing a generic check-up', () => {
  expect(E.doctorQuestions(['tips'])).not.toContain('waterSource');
  expect(E.doctorQuestions(['tips'], { tapWater: 'Sensitive' })).toContain('waterSource');
  expect(E.doctorQuestions(['curl'], { humidity: 'Prefers humid air' })).toContain('air');
  expect(E.doctorQuestions(['drop'], { moveSensitive: 'Sensitive' })).toContain('change');
  const flags = traitFlags('calathea');
  const rank = v => run(['tips'], { waterSource: v }, flags).find(r => r.key === 'tapwater').score;
  expect(rank('tap')).toBeGreaterThan(rank('soft'));
});

test('winter alone never outranks a symptom: winter rest wins only for no new growth', () => {
  const winter = { winter: 'Winter pace is on' };
  for (const { key } of E.DOC_SYMPTOMS) {
    const r = run([key], {}, winter);
    if (key === 'nogrowth') expect(r[0].key).toBe('dormancy');
    else { expect(r[0].key, key).not.toBe('dormancy'); expect(r.find(x => x.key === 'dormancy').conf, key).toBe('Less likely'); }
  }
});

test('the soil answer wins: every 1-2 symptom check-up, every answer, with and without log facts', () => {
  const keys = E.DOC_SYMPTOMS.map(s => s.key), sets = [];
  keys.forEach((a, i) => { sets.push([a]); for (const b of keys.slice(i + 1)) sets.push([a, b]); });
  const wrong = []; let n = 0;
  for (const flags of [{ winter: 'w', overdue: 'l' }, { winter: 'w', recent: 'r' }, { growing: 'g', overdue: 'l' }, { growing: 'g' }]) for (const sy of sets) {
    const qs = E.doctorQuestions(sy, flags).map(k => E.DOC_QUESTIONS.find(q => q.key === k));
    const walk = (i, a) => {
      if (i < qs.length) { for (const [v] of qs[i].opts) walk(i + 1, { ...a, [qs[i].key]: v }); return; }
      n++; const r = run(sy, a, flags), top = r[0], shown = r.slice(0, 4).filter(x => x.score > 0).map(x => x.key);
      if (top.score <= 0 || (['damp', 'wet'].includes(a.soil) && shown.includes('underwater')) || (a.soil === 'dry' && shown.includes('overwater')) ||
        (top.key === 'underwater' && a.soil !== 'dry' && top.conf === 'Likely')) wrong.push([sy, a, top.key]);
    };
    walk(0, {});
  }
  expect(n).toBeGreaterThan(50000);
  expect(wrong.slice(0, 5)).toEqual([]);
});

test('winter reasons explain the cause they sit under', () => {
  const generic = 'Winter pace is on, and plants drink and grow less in winter';
  const uses = E.CAUSES.filter(c => c.ev['c:winter'] > 0).map(c => c.key), same = [];
  const r = run(['nogrowth'], {}, { winter: generic });
  for (const k of uses) if (r.find(x => x.key === k).why.find(w => w.id === 'c:winter').text === generic) same.push(k);
  expect(same).toEqual([]);   // every cause has its own winter line now
  expect(r.find(x => x.key === 'cold').why[0].text).toBe('Winter drafts from windows and doors are common');
});

// Facts from her own log read the same under every cause they support. Seasons and species traits are explanations,
// so each cause they support needs its own sentence (one cause may keep the flag's own sentence, except winter).
const FACT_FLAGS = ['recent', 'overdue', 'repotted', 'longPot', 'newPlant', 'fedRecently', 'notFed', 'scanYellow', 'scanBrown', 'rotProne'];
test('no two causes share a seasonal or trait reason, and none falls back to the generic winter line', () => {
  const seen = new Map(), dup = [], fallback = {}, missing = [];
  for (const [cause, reasons] of Object.entries(E.CAUSE_WHY)) {
    expect(E.CAUSE_BY_KEY[cause], cause).toBeTruthy();
    for (const [id, text] of Object.entries(reasons)) {
      expect(E.CAUSE_BY_KEY[cause].ev[id], `${cause} ${id} has no positive weight`).toBeGreaterThan(0);
      const t = text.toLowerCase().trim();
      if (seen.has(t)) dup.push(`${cause} ${id} = ${seen.get(t)}`); else seen.set(t, `${cause} ${id}`);
      expect(text, `${cause} ${id}`).not.toMatch(/\.$|^\s|\s$/);
    }
  }
  for (const c of E.CAUSES) for (const [id, w] of Object.entries(c.ev)) {
    if (w <= 0 || !id.startsWith('c:') || FACT_FLAGS.includes(id.slice(2)) || (E.CAUSE_WHY[c.key] || {})[id]) continue;
    if (id === 'c:winter') missing.push(c.key); else (fallback[id] = fallback[id] || []).push(c.key);
  }
  expect(dup).toEqual([]);
  expect(missing).toEqual([]);
  expect(Object.entries(fallback).filter(([, ks]) => ks.length > 1)).toEqual([]);
  // And the engine really shows each one under its cause.
  const flags = Object.fromEntries(['winter', 'humidity', 'tapWater', 'moveSensitive', 'rotProne'].map(f => [f, `log line for ${f}`]));
  for (const [cause, reasons] of Object.entries(E.CAUSE_WHY)) for (const [id, text] of Object.entries(reasons)) {
    const all = E.diagnose({ symptoms: [], answers: {}, flags: { [id.slice(2)]: flags[id.slice(2)] } }).find(r => r.key === cause);
    expect(all.why.find(w => w.id === id), `${cause} ${id}`).toMatchObject({ text, own: true });
  }
});

test('1.26.1: a question can take several answers; each one counts, and answers that stand alone stay alone', () => {
  const both = run(['bugs'], { under: ['mites', 'cotton'] });
  expect(both.slice(0, 2).map(r => r.key).sort()).toEqual(['mealybugs', 'mites']);                 // both pests rank on top
  const one = run(['drop'], { change: 'moved' }), two = run(['drop'], { change: ['moved', 'repotted'] });
  expect(one.find(r => r.key === 'moved').score).toBe(two.find(r => r.key === 'moved').score);       // adding an answer takes nothing away
  expect(two.find(r => r.key === 'transplant').score).toBeGreaterThan(one.find(r => r.key === 'transplant').score);
  expect(two.find(r => r.key === 'transplant').why.some(w => w.id === 'a:change=repotted')).toBe(true);
  expect(JSON.stringify(run(['yellow'], { soil: 'wet' }))).toBe(JSON.stringify(run(['yellow'], { soil: ['wet'] }))); // one answer, either shape

  const { toggleAnswer: t, cleanAnswer: c, DOC_Q: Q } = E;
  expect(t(Q.change, undefined, 'moved')).toBe('moved');
  expect([...t(Q.change, 'moved', 'fed')]).toEqual(['moved', 'fed']);                               // the question's order
  expect([...t(Q.change, ['moved', 'fed'], 'repotted')]).toEqual(['moved', 'repotted', 'fed']);
  expect(t(Q.change, ['moved', 'fed'], 'moved')).toBe('fed');                                       // a second tap takes it off
  expect(t(Q.change, 'moved', 'moved')).toBeUndefined();
  expect(t(Q.change, ['moved', 'fed'], 'nothing')).toBe('nothing');                                 // "Nothing" clears the rest
  expect(t(Q.change, 'nothing', 'moved')).toBe('moved');
  expect(t(Q.change, ['moved', 'fed'], 'unsure')).toBe('unsure');
  expect(t(Q.under, 'unsure', 'mites')).toBe('mites');
  expect(t(Q.soil, 'dry', 'wet')).toBe('wet');                                                      // soil keeps one answer
  expect(c(Q.soil, ['dry', 'wet'])).toBeUndefined();
  expect([...c(Q.change, ['fed', '<b>', 'moved', 'moved', 7, 'nothing'])]).toEqual(['moved', 'fed']);
  expect(c(Q.change, ['nope'])).toBeUndefined();
  expect(c(Q.change, { length: 2 })).toBeUndefined();
});

/* Windowsill Plant Doctor. All image processing stays on this device. */
'use strict';

// One unfinished check-up per device. Never serialize images, scores or plant records here.
const DOC_DRAFT = 'ws-doctor-draft';
function clearDoctorDraft() {
  try { localStorage.removeItem(DOC_DRAFT); } catch (_) { /* storage unavailable */ }
}
function saveDoctorDraft(st) {
  if (st.viewing || st.checkupId) return;
  if (!st.symptoms.length) { clearDoctorDraft(); return; }
  const { plantId, symptoms, answers, fromLog, qi } = st;
  try {
    localStorage.setItem(DOC_DRAFT, JSON.stringify({ plantId, symptoms, answers, fromLog, qi, asking: !!st.qs.length, date: todayKey() }));
  } catch (_) { /* Continue the current session if storage is blocked. */ }
}
function doctorResume() {
  let d;
  try { d = JSON.parse(localStorage.getItem(DOC_DRAFT)); } catch (_) { return null; }
  if (!d || !Array.isArray(d.symptoms) || !isKey(d.date)) return null;
  const p = byId(d.plantId);
  if (d.plantId !== null && !p) return null;
  const keys = [...new Set(d.symptoms.filter(k => own(DOC_SYMPTOM, k)))].slice(0, DOC_MAX_SYMPTOMS);
  if (!keys.length) return null;
  const box = h('aside', { class: 'doc-resume', 'aria-label': 'Unfinished check-up' });
  const resume = () => {
    startCheckup(p, keys);
    const st = state.doctor;
    if (d.asking) {
      st.qs = doctorQuestions(keys, st.flags);
      for (const key of st.qs) {
        const answer = cleanAnswer(DOC_Q[key], d.answers?.[key]);
        if (!d.fromLog?.[key] && answer !== undefined) st.answers[key] = answer;
      }
      // Answers from her log are filled in again from the log as it is now, with their tag (1.15.14).
      const pre = doctorPrefill(p, st.flags);
      for (const key of st.qs) if (!st.answers[key] && pre[key]) { st.answers[key] = pre[key]; st.fromLog[key] = true; }
      const index = Number.isInteger(d.qi) ? Math.max(0, Math.min(d.qi, st.qs.length - 1)) : 0;
      const missing = st.qs.findIndex(key => !st.answers[key]);
      st.qi = missing === -1 ? index : Math.min(index, missing);
      st.resumed = true;
      go('#/doctor/ask');
    } else if (route().id === 'see') render();
    else go('#/doctor/see');
  };
  box.append(h('div', { class: 'row-text' }, h('strong', { text: 'Continue · ' + (p?.name || 'Unsaved plant') }),
    h('span', { class: 'muted small', text: fmt(d.date) + ' · ' + keys.map(k => DOC_SYMPTOM[k].label).join(', ') })),
    h('button', { type: 'button', class: 'btn primary small', onclick: resume }, 'Resume'),
    h('button', { type: 'button', class: 'link-btn', onclick: () => { clearDoctorDraft(); if (!route().id) { state.doctor = docFresh(); render(); } else box.remove(); } }, 'Discard'));
  return box;
}

function doctorHistory() {
  const wrap = h('div', { class: 'view doctor' });
  const rows = state.plants.flatMap(p => [...p.checkups].reverse().map(c => ({ p, c })))
    .sort((a, b) => b.c.date.localeCompare(a.c.date));
  const query = h('input', { class: 'doc-search', type: 'search', placeholder: 'Plant, symptom or cause', 'aria-label': 'Search check-up history' });
  const list = h('ul', { class: 'doc-timeline' });
  const status = h('p', { role: 'status', class: 'muted small' });
  const more = h('button', { type: 'button', class: 'btn secondary wide', onclick: () => draw(true) }, 'Show more check-ups');
  let filtered, shown;
  function draw(append = false) {
    if (!append) {
      const term = query.value.trim().toLowerCase();
      filtered = rows.filter(({ p, c }) => [p.name, CAUSE_BY_KEY[c.topCause].title, ...c.symptoms.map(k => DOC_SYMPTOM[k].label)].join(' ').toLowerCase().includes(term));
      shown = 0;
      status.textContent = filtered.length ? plural(filtered.length, 'check-up') : rows.length ? 'No matching check-ups.' : 'No check-ups yet.';
      list.querySelectorAll('img').forEach(img => photoIO?.unobserve(img));
      list.replaceChildren();
    }
    const start = shown;
    for (const { p, c } of filtered.slice(start, start + 12)) {
      const photos = p.growth.filter(g => g.checkupId === c.id);
      const outcome = c.outcome ? { better: 'Better', same: 'About the same', worse: 'Worse' }[c.outcome] : c.followUp ? 'Re-check ' + fmt(c.followUp) : '';
      const first = photos[0];
      list.append(h('li', null, h('button', { class: 'doc-entry', type: 'button', onclick: () => openCheckup(p, c) },
        first ? photoImg(first.photo ? null : first.id, first.photo, { alt: '', class: 'doc-history-thumb' }) : null,
        h('span', { class: 'muted small', text: fmt(c.date, { month: 'short', day: 'numeric', year: 'numeric' }) + (outcome ? ' · ' + outcome : '') }),
        h('strong', { text: p.name + ' · ' + CAUSE_BY_KEY[c.topCause].title }),
        h('span', { class: 'small', text: c.symptoms.map(k => DOC_SYMPTOM[k].label).join(', ') }),
        photos.length ? h('span', { class: 'small', text: plural(photos.length, 'recovery photo') }) : null)));
      shown++;
    }
    more.hidden = shown >= filtered.length;
    if (append) list.children[start]?.firstChild.focus();
  }
  query.addEventListener('input', () => draw());
  wrap.append(h('header', { class: 'page-head' }, h('a', { href: '#/doctor', class: 'doc-return' }, icon('back'), 'Plant doctor'), h('h1', { text: 'Check-up history' })),
    h('div', { class: 'pad' }, query, status, list, more));
  draw();
  return wrap;
}

// Native mobile capture and library picker. Decode only after an explicit selection.
function doctorPhotoInputs(onPhoto) {
  const controls = h('div', { class: 'doc-photo-actions' });
  let busy = false;
  for (const camera of [true, false]) {
    const input = h('input', { type: 'file', accept: 'image/*', capture: camera ? 'environment' : null, hidden: true });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = '';
      if (!file || busy) return;
      busy = true;
      controls.querySelectorAll('button').forEach(b => b.disabled = true);
      try {
        const { photo } = await processPhoto(file, false);
        if (controls.isConnected) await onPhoto(photo);
      } catch (_) { toast('Couldn’t read that photo. Try a different image.'); }
      finally { busy = false; controls.querySelectorAll('button').forEach(b => b.disabled = false); }
    });
    controls.append(input, h('button', { type: 'button', class: 'btn secondary small', onclick: () => input.click() }, camera ? 'Take photo' : 'Choose photo'));
  }
  return controls;
}

function doctorCamera(st, tiles, toggle, sync) {
  const panel = h('details', { class: 'doc-camera' }, h('summary', null, icon('camera'), 'Check a leaf photo'),
    h('p', { class: 'muted small', text: 'Center one leaf in daylight. Color can suggest symptoms, but can’t identify a disease. Analysis stays on this device. Only saved photos go into backups.' }));
  const output = h('div', { class: 'doc-analysis', 'aria-live': 'polite' });
  const draw = () => {
    output.replaceChildren();
    if (!st.leaf) return;
    const { c, preview } = st.leaf;
    const keys = c.plant < 0.25 ? [] : [
      ...(c.yellow >= 0.15 ? ['yellow'] : []), ...(c.brown >= 0.12 ? ['tips', 'spots'] : []), ...(c.pale >= 0.2 ? ['pale'] : [])
    ];
    const message = c.plant < 0.25 ? 'Too little leaf color. Move closer or choose symptoms below.' :
      !keys.length ? 'No clear color changes. Check the leaf and choose what you see below.' :
      'Which do you see? Tap to confirm. Lighting and natural markings can affect the result.';
    output.append(h('img', { src: preview, alt: 'Leaf being checked' }));
    if (c.plant >= 0.25) {
      const colors = ['green', 'yellow', 'brown', 'pale'].map(key => Math.round(c[key] * 100) + '% ' + key);
      output.append(h('p', { class: 'small muted', text: 'Estimated leaf colors · ' + colors.join(' · ') }));
    }
    output.append(h('p', { class: 'small', text: message }));
    for (const k of keys) {
      const button = h('button', { type: 'button', class: 'btn secondary small doc-suggestion', 'data-key': k,
        onclick: () => toggle(button) }, DOC_SYMPTOM[k].label);
      tiles.push(button);
      output.append(button);
    }
    output.append(h('button', { type: 'button', class: 'link-btn', onclick: () => { st.leaf = null; refresh(); } }, 'Remove photo'));
    sync();
  };
  const refresh = () => {
    for (let i = tiles.length - 1; i >= 0; i--) if (tiles[i].classList.contains('doc-suggestion')) tiles.splice(i, 1);
    draw();
  };
  panel.append(doctorPhotoInputs(async photo => {
    const preview = await blobToDataURL(photo);
    const img = new Image();
    img.src = preview;
    await img.decode();
    if (!panel.isConnected) return;
    const { c } = analyzeSource(img, img.naturalWidth, img.naturalHeight);
    st.leaf = { photo, preview, c };
    refresh();
  }), output);
  if (st.leaf) { panel.open = true; draw(); }
  return panel;
}

// Link existing growth-photo records to the check-up. No second copy in the plant or backup.
function doctorRecovery(p, record, st) {
  const panel = h('section', { class: 'section doc-recovery' });
  let saving = false;
  async function save(photo) {
    if (saving || !panel.isConnected || !photo) return;
    if (p.growth.length >= MAX_GROWTH_PHOTOS) { toast('Your growth gallery is full. Remove an older photo first.'); return; }
    saving = true;
    const id = uid(), date = todayKey();
    const growth = [...p.growth, { id, date, checkupId: record.id }];
    try {
      await DB.putPlantAndPhotos({ ...p, growth }, [{ id, plantId: p.id, kind: 'growth', date, blob: photo }]);
      p.growth = growth;
      st.leaf = null;
      if (panel.isConnected) { draw(); toast('Saved to recovery and growth photos'); storageWarning(); }
    } catch (err) { saveFailed(err); }
    finally { saving = false; }
  }
  function draw() {
    const shots = p.growth.filter(g => g.checkupId === record.id);
    panel.replaceChildren(h('h2', { text: 'Recovery photos' }), h('p', { class: 'muted small',
      text: shots.length ? 'Use the same angle and light. Manage photos in the plant’s growth gallery.' : 'Save a starting photo, then return here to compare progress. Photos also appear in the growth gallery.' }));
    if (shots.length) {
      const compare = h('div', { class: 'doc-compare' });
      function show(i) {
        compare.replaceChildren();
        for (const index of i ? [0, i] : [0]) {
          const g = shots[index], label = index === 0 ? 'Before' : index === shots.length - 1 ? 'Latest' : 'Follow-up';
          compare.append(h('figure', null, photoImg(g.photo ? null : g.id, g.photo, { alt: p.name + ', ' + label + ', ' + fmt(g.date) }),
            h('figcaption', { text: label + ' · ' + fmt(g.date) })));
        }
      }
      show(shots.length - 1);
      panel.append(compare);
      if (shots.length > 2) {
        const select = h('select', { class: 'doc-search', 'aria-label': 'Compare with starting photo', onchange: e => show(Number(e.target.value)) },
          shots.slice(1).map((g, i) => h('option', { value: String(i + 1), selected: i === shots.length - 2, text: 'Photo ' + (i + 2) + ' · ' + fmtLong(g.date) })));
        panel.append(select);
      }
    }
    if (st.leaf) panel.append(h('div', { class: 'doc-preview' },
      h('img', { src: st.leaf.preview, alt: 'Checked leaf' }),
      h('button', { type: 'button', class: 'btn secondary', onclick: () => save(st.leaf.photo) }, 'Save checked leaf photo')));
    panel.append(doctorPhotoInputs(save));
  }
  draw();
  return panel;
}

// Photos from the user's own earlier check-ups are examples, not a verified diagnosis.
function doctorReferences() {
  if (!state.plants.some(p => p.growth.some(g => g.checkupId))) return null;
  const panel = h('details', { class: 'doc-camera doc-references' }, h('summary', null, 'Your symptom photos'));
  panel.addEventListener('toggle', () => {
    if (!panel.open || panel.querySelector('select')) return;
    const entries = [];
    for (const p of state.plants) for (const c of p.checkups) {
      const first = p.growth.find(g => g.checkupId === c.id);
      if (first) entries.push({ p, c, first });
    }
    entries.sort((a, b) => b.first.date.localeCompare(a.first.date));
    const select = h('select', { class: 'doc-search', 'aria-label': 'Filter reference photos by symptom' },
      h('option', { value: '' }, 'All symptoms'),
      DOC_SYMPTOMS.filter(s => entries.some(e => e.c.symptoms.includes(s.key))).map(s => h('option', { value: s.key }, s.label)));
    const gallery = h('div', { class: 'doc-compare' });
    const draw = () => {
      gallery.querySelectorAll('img').forEach(img => photoIO?.unobserve(img));
      gallery.replaceChildren(...entries.filter(e => !select.value || e.c.symptoms.includes(select.value)).slice(0, 12).map(({ p, c, first }) =>
        h('figure', null, photoImg(first.photo ? null : first.id, first.photo, { alt: p.name + ' on ' + fmt(first.date) }),
          h('figcaption', { text: p.name + ' · ' + c.symptoms.map(k => DOC_SYMPTOM[k].label).join(', ') }))));
    };
    select.addEventListener('change', draw);
    panel.append(h('p', { class: 'muted small', text: 'Starting photos from your 12 most recent matching check-ups. Labels reflect the symptoms you chose.' }), select, gallery);
    draw();
  });
  return panel;
}

/* Windowsill plant art (1.23): what grows out of the pot, drawn to look like each kind of plant.
 * Everything here is numbers and constants (it is rendered through trustedSVG in app.js); no user text.
 * plantArt(key, { muted, tilt }) -> { back, front } SVG strings in potMarkup()'s 100 x 122 box
 * (soil line y = 68, pot rim 66-79). `back` sits behind the pot, `front` hangs in front of it.
 * A kind is a palette `c` [light, dark, accent] plus a list of parts (see the part makers below). */
'use strict';
const plantArt = (() => {
  const OX = 50, OY = 68, RAD = Math.PI / 180;
  const n1 = v => Math.round(v * 10) / 10;
  const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);

  /* Leaf outlines: base at 0,0, tip up (negative y). [path, half width, length] */
  const LEAF = {
    oval: ['M0 0C-17-12-15-32 0-46C15-32 17-12 0 0Z', 12, 46],
    paddle: ['M0 0C-5-6-15-14-14-30C-13-42-5-47 0-48C5-47 13-42 14-30C15-14 5-6 0 0Z', 13, 48],
    fat: ['M0 0C-9-6-13-22-11-34A11 11 0 0 1 11-34C13-22 9-6 0 0Z', 11, 45],
    round: ['M0-6A17 17 0 0 1 0-40A17 17 0 0 1 0-6Z', 15, 40],
    heart: ['M0-5C-6 3-20 2-20-12C-20-27-8-36 0-47C8-36 20-27 20-12C20 2 6 3 0-5Z', 17, 47],
    kerrii: ['M0 0C-18-7-21-21-14-28Q-8-35 0-26Q8-35 14-28C21-21 18-7 0 0Z', 15, 32],
    arrow: ['M0-9L-10 5Q-18-4-14-19Q-8-35 0-49Q8-35 14-19Q18-4 10 5Z', 12, 49],
    lance: ['M0 0Q-10-18-4-38L0-49L4-38Q10-18 0 0Z', 6, 49],
    sword: ['M-4 0Q-10-24-3-45L0-52L3-45Q10-24 4 0Z', 6, 52],
    finger: ['M-3 0Q-5-30-4-42A4 4 0 0 1 4-42Q5-30 3 0Z', 3.5, 46],
    needle: ['M-1.6 0L0-48L1.6 0Z', 1, 48],
    split: ['M0 0C-15-3-23-16-17-29L-10-24-15-35-8-40-4-30-5-43Q0-49 5-43L4-30 10-39 16-34 10-24 19-28C25-14 15-3 0 0ZM-7-27Q-12-22-7-17Q-4-21-7-27ZM7-31Q3-25 7-20Q12-26 7-31Z', 17, 46],
    holey: ['M0 0C-17-12-15-32 0-46C15-32 17-12 0 0ZM-6-14Q-10-19-6-24Q-3-19-6-14ZM6-18Q3-23 6-28Q10-23 6-18ZM-5-29Q-8-33-4-37Q-2-33-5-29Z', 12, 46],
    fiddle: ['M0 0C-10-4-19-13-13-21Q-9-25-16-32Q-21-44-9-48Q0-52 10-47Q21-42 15-30Q9-24 14-20C19-12 11-3 0 0Z', 16, 50],
    lobed: ['M0 0L-5-12L-19-10L-12-24L-17-36L-6-32L0-48L6-32L17-36L12-24L19-10L5-12Z', 13, 48],
    deep: ['M0 0L-4-10L-17-6L-8-17L-19-20L-8-25L-16-33L-5-33L0-48L5-33L16-33L8-25L19-20L8-17L17-6L4-10Z', 12, 48],
    scallop: ['M0 0Q-7-3-7-9Q-13-9-11-16Q-17-16-13-24Q-19-28-11-34Q-7-43 0-45Q9-40 12-34Q19-28 13-24Q17-16 11-16Q13-9 7-9Q7-3 0 0Z', 13, 45],
    wing: ['M0 0C-14-4-19-20-8-47C4-36 15-24 12-9Q8-1 0 0Z', 11, 47],
    tri: ['M0 0L-16-27Q0-36 16-27Z', 11, 32],
    aloe: ['M0 0L-7-10-5-16-8-21-6-26-8-33-4-38 0-47 3-37 3-29 7-26 5-20 7-15 5-9Z', 6, 47],
    ribbon: ['M0 0Q-9-9-6-20Q-10-30-5-39L0-50L5-39Q10-30 6-20Q9-9 0 0Z', 7, 50],
    pad: ['M0 0C-16-4-17-34 0-40C17-34 16-4 0 0Z', 13, 40],
    zig: ['M0 0L-3-4L-10-8L-3-11L-10-16L-3-19L-10-24L-3-27L-9-32L-3-35L-7-40L0-46L7-40L3-35L9-32L3-27L10-24L3-19L10-16L3-11L10-8L3-4Z', 8, 46]
  };
  const hw = (W, t) => W * Math.sin(Math.PI * Math.pow(Math.min(.98, Math.max(.02, t)), .85));

  /* Overdue plants: every color is pulled toward a dull olive. */
  function mute(hex) {
    const v = parseInt(hex.slice(1), 16), r = v >> 16, g = v >> 8 & 255, b = v & 255;
    const l = .3 * r + .59 * g + .11 * b, m = (c, o) => Math.round((c * .3 + l * .7) * .62 + o * .38);
    return '#' + [m(r, 154), m(g, 163), m(b, 122)].map(c => c.toString(16).padStart(2, '0')).join('');
  }

  function pattern(p, W, T, ac, k, o = {}) {
    const sw = n1(1.3 / k);
    if (p === 'mid') return `<path d="M0-3L0-${n1(T * .8)}" stroke="${ac}" stroke-width="${sw}" fill="none"/>`;
    if (p === 'veins') {
      let d = `M0-2L0-${n1(T * .88)}`;
      [.26, .46, .64].forEach(t => { const x = n1(hw(W, t + .1) * .78), y = n1(T * t), y2 = n1(T * (t + .14)); d += `M0-${y}L-${x}-${y2}M0-${y}L${x}-${y2}`; });
      return `<path d="${d}" stroke="${ac}" stroke-width="${n1((o.pw || 1) / k)}" fill="none" stroke-linecap="round"/>`;
    }
    if (p === 'bands') {
      let d = '';
      [.24, .42, .6, .77].forEach(t => { const x = n1(hw(W, t) * .72), y = T * t; d += `M-${x}-${n1(y - 2)}Q0-${n1(y + 3.5)} ${x}-${n1(y - 2)}`; });
      return `<path d="${d}" stroke="${ac}" stroke-width="${n1(1.9 / k)}" fill="none" stroke-linecap="round"/>`;
    }
    if (p === 'melon') {
      let d = `M0-4L0-${T - 5}`;
      [.7, 1.3].forEach(f => { const x = n1(W * f * 1.25); d += `M0-4Q-${x}-${n1(T / 2)} 0-${T - 4}M0-4Q${x}-${n1(T / 2)} 0-${T - 4}`; });
      return `<path d="${d}" stroke="${ac}" stroke-width="${n1((o.pw || .8) / k)}" fill="none" stroke-linecap="round"/>`;
    }
    if (p === 'two') { // two broad stripes along the leaf
      const x = n1(W * 1.05);
      return `<path d="M0-5Q-${x}-${n1(T / 2)} 0-${T - 5}M0-5Q${x}-${n1(T / 2)} 0-${T - 5}" stroke="${ac}" stroke-width="${n1((o.pw || 1.7) / k)}" fill="none" stroke-linecap="round"/>`;
    }
    if (p === 'splash' || p === 'dots') {
      const pts = p === 'dots' ? [[.22, -.3], [.36, .42], [.52, -.45], [.66, .3], [.8, -.1], [.5, .05]] : [[.3, -.42], [.55, .4], [.78, -.2]];
      return pts.map(([t, f]) => p === 'dots'
        ? `<circle cx="${n1(hw(W, t) * f)}" cy="-${n1(T * t)}" r="${n1(1.5 / k)}" fill="${ac}"/>`
        : `<ellipse cx="${n1(hw(W, t) * f)}" cy="-${n1(T * t)}" rx="${n1(hw(W, t) * .36)}" ry="${n1(T * .085)}" fill="${ac}"/>`).join('');
    }
    return '';
  }

  /* One leaf. o: { w width factor, p pattern, flip } */
  function leaf(x, y, ang, len, kind, cols, i, o = {}) {
    const [d, W, T] = LEAF[kind], k = len / T, kx = k * (o.w || 1);
    const main = cols[i % 2], ac = cols[2];
    const half = n1(T / 2);
    let body;
    if (o.p === 'edge') body = `<path d="${d}" fill="${ac}"/><g transform="translate(0 -${half}) scale(${o.in || .7} .86) translate(0 ${half})"><path d="${d}" fill="${main}"/></g>`;
    else if (o.p === 'center') body = `<path d="${d}" fill="${main}"/><g transform="translate(0 -${half}) scale(.5 .7) translate(0 ${half})"><path d="${d}" fill="${ac}"/></g>`;
    else body = `<path d="${d}" fill="${main}" fill-rule="evenodd"/>` + pattern(o.p === undefined ? 'none' : o.p, W, T, ac, k, o);
    if (o.p === 'edge' || o.p === 'center') body += pattern(o.p2 || 'none', W, T, cols[3] || cols[1], k, o);
    return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(ang)}) scale(${+kx.toFixed(3)} ${+k.toFixed(3)})">${body}</g>`;
  }
  const line = (x1, y1, x2, y2, c, w) => `<path d="M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const spreadAngles = (n, sp) => Array.from({ length: n }, (_, i) => n === 1 ? 0 : -sp + 2 * sp * i / (n - 1));
  const outerFirst = a => a.map((ang, i) => [ang, i]).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]));

  /* ---------------- Parts ---------------- */
  const PART = {
    /* Leaves from one point, optionally on bare stalks (st = share of the length that is stalk). */
    fan(s, e) {
      const [x0, y0] = s.at || [OX, OY], cols = e.cols(s.c), out = [];
      const angs = spreadAngles(s.n, s.sp);
      outerFirst(angs).forEach(([a0, i]) => {
        const edge = s.n === 1 ? 0 : Math.abs(a0) / s.sp;
        let a = a0 + (s.lean || 0) + e.tilt, len = s.len + ((s.e == null ? s.len * .78 : s.e) - s.len) * edge;
        if (e.muted) { a = Math.max(-108, Math.min(108, a * 1.5 + (a0 === 0 ? 12 : 0))); len *= .92; }
        const st = (s.st || 0) * len, bx = x0 + st * sin(a), by = y0 - st * cos(a);
        if (st) out.push(line(x0, y0, bx, by, s.sc ? e.col(s.sc) : cols[1], s.sw || 1.6));
        out.push(leaf(bx, by, a + (s.nod || 0) * Math.sign(a0 || (i % 2 ? 1 : -1)) * (e.muted ? 1.5 : 1), len - st, s.l, cols, i, s));
      });
      return out.join('');
    },
    /* Thin leaves that arch over (spider plant, dracaena tufts, ponytail palm). */
    fountain(s, e) {
      const [x0, y0] = s.at || [OX, OY], cols = e.cols(s.c), w = s.w || 2.4;
      return outerFirst(spreadAngles(s.n, s.sp)).map(([a0, i]) => {
        const a = (a0 + e.tilt) * (e.muted ? 1.25 : 1), curl = (s.curl == null ? 55 : s.curl) * (a0 / s.sp || .15) * (e.muted ? 1.4 : 1);
        const L = s.len * (1 - .18 * Math.abs(a0) / s.sp * (s.even ? 0 : 1));
        const cx = x0 + L * .62 * sin(a), cy = y0 - L * .62 * cos(a), tx = cx + L * .48 * sin(a + curl), ty = cy - L * .48 * cos(a + curl);
        const nx = cos(a) * w, ny = sin(a) * w;
        let o = `<path d="M${n1(x0 - nx)} ${n1(y0 - ny)}Q${n1(cx - nx)} ${n1(cy - ny)} ${n1(tx)} ${n1(ty)}Q${n1(cx + nx)} ${n1(cy + ny)} ${n1(x0 + nx)} ${n1(y0 + ny)}Z" fill="${cols[i % 2]}"/>`;
        if (s.stripe) o += `<path d="M${n1(x0)} ${n1(y0)}Q${n1(cx)} ${n1(cy)} ${n1(x0 + (tx - x0) * .9)} ${n1(y0 + (ty - y0) * .9)}" stroke="${cols[2]}" stroke-width="${n1(w * .55)}" fill="none" stroke-linecap="round"/>`;
        return o;
      }).join('');
    },
    /* Woody stem. style: plain | cane | braid | bulb | roots | fork */
    trunk(s, e) {
      const c = e.col(s.c || '#8a6a4a'), d = e.col(s.c2 || '#6f5238'), h = s.h, w = s.w || 3, top = OY - h, x = s.x || OX;
      if (s.style === 'braid') return `<path d="M${x - 3} 70Q${x + 5} ${n1(OY - h * .25)} ${x - 3} ${n1(OY - h * .5)}Q${x + 5} ${n1(OY - h * .75)} ${x} ${top}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="M${x + 3} 70Q${x - 5} ${n1(OY - h * .25)} ${x + 3} ${n1(OY - h * .5)}Q${x - 5} ${n1(OY - h * .75)} ${x} ${top}" stroke="${d}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
      if (s.style === 'bulb') return `<path d="M${x - 11} 70Q${x - 12} ${OY - 10} ${x - 3} ${n1(OY - h * .6)}L${x - 2} ${top}h4L${x + 3} ${n1(OY - h * .6)}Q${x + 12} ${OY - 10} ${x + 11} 70Z" fill="${c}"/>`;
      if (s.style === 'roots') return `<path d="M${x - 13} 70Q${x - 14} ${OY - 9} ${x - 6} ${OY - 12}Q${x - 5} ${n1(OY - h * .8)} ${x - 2} ${top}h4Q${x + 4} ${n1(OY - h * .7)} ${x + 7} ${OY - 11}Q${x + 14} ${OY - 8} ${x + 12} 70Z" fill="${c}"/><path d="M${x - 2} 70Q${x - 3} ${OY - 8} ${x} ${OY - 12}" stroke="${d}" stroke-width="1.4" fill="none"/>`;
      if (s.style === 'fork') return `<path d="M${x} 70L${x} ${n1(OY - h * .45)}M${x} ${n1(OY - h * .4)}Q${x - 2} ${n1(OY - h * .7)} ${x - (s.f || 12)} ${top}M${x} ${n1(OY - h * .4)}Q${x + 3} ${n1(OY - h * .6)} ${x + (s.f || 12)} ${n1(top + h * .22)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
      let o = `<path d="M${n1(x - w / 2 - .8)} 70L${n1(x - w / 2)} ${top}h${w}L${n1(x + w / 2 + .8)} 70Z" fill="${c}"/>`;
      if (s.style === 'cane') for (let y = OY - 6; y > top + 3; y -= 7) o += line(x - w / 2, y, x + w / 2, y, d, 1);
      return o;
    },
    /* A crown: leaves scattered in an oval, each pointing away from its middle. */
    cloud(s, e) {
      const [cx, cy] = s.at, cols = e.cols(s.c), out = [];
      for (let i = s.n - 1; i >= 0; i--) {
        const r = Math.sqrt((i + .5) / s.n), th = i * 137.5 + (s.turn || 0);
        const px = cx + s.rx * r * sin(th), py = cy - s.ry * r * cos(th);
        let a = Math.atan2(px - cx, -(py - cy) + s.ry * (s.up == null ? .5 : s.up)) / RAD;
        if (e.muted) a = a * 1.3 + Math.sign(a || 1) * 14;
        out.push(leaf(px - s.len * .35 * sin(a), py + s.len * .35 * cos(a), a + (s.droop || 0) * Math.sign(a || 1), s.len * (1 - .18 * r), s.l, cols, i, s));
      }
      return out.join('');
    },
    /* One stem with leaves left and right (fiddle leaf fig, rubber plant). */
    along(s, e) {
      const cols = e.cols(s.c), x = s.x || OX, base = s.from == null ? OY : s.from, out = [];
      if (!s.bare) out.push(line(x, 70, x, base - s.h, e.col(s.tc || '#8a6a4a'), s.tw || 2.6));
      for (let i = 0; i < s.n; i++) {
        const t = s.n === 1 ? 1 : i / (s.n - 1), y = base - s.h * (s.lo == null ? .28 : s.lo) - s.h * (1 - (s.lo == null ? .28 : s.lo)) * t, side = i % 2 ? 1 : -1;
        let a = side * ((s.a0 || 62) - ((s.a0 || 62) - (s.a1 || 22)) * t) + e.tilt;
        if (e.muted) a = Math.max(-125, Math.min(125, a * 1.5));
        out.push(leaf(x, y, a, s.len * (1 - (s.taper || .15) * (1 - t)), s.l, cols, i, s));
      }
      if (s.topLeaf !== false) out.push(leaf(x, base - s.h, e.tilt + (e.muted ? 20 : 0), s.len * .9, s.l, cols, 1, s));
      return out.join('');
    },
    /* Several leafy stems (herbs, small bushy plants). k = leaf pairs on each stem. */
    bush(s, e) {
      const [x0, y0] = s.at || [OX, OY], cols = e.cols(s.c), out = [], k = s.k || 2;
      outerFirst(spreadAngles(s.n, s.sp)).forEach(([a0, i]) => {
        const a = (a0 + e.tilt) * (e.muted ? 1.4 : 1), H = s.h * (1 - (s.fall == null ? .25 : s.fall) * Math.abs(a0) / (s.sp || 1));
        const tx = x0 + H * sin(a), ty = y0 - H * cos(a);
        out.push(line(x0, y0, tx, ty, e.col(s.sc || '') || cols[1], s.sw || 1.4));
        for (let j = 0; j < k; j++) {
          const t = (j + 1) / (k + .6), px = x0 + H * t * sin(a), py = y0 - H * t * cos(a), L = s.len * (1 - .12 * j);
          out.push(leaf(px, py, a - (s.open || 58), L, s.l, cols, i + j, s), leaf(px, py, a + (s.open || 58), L, s.l, cols, i + j + 1, s));
        }
        if (s.tip !== false) out.push(leaf(tx, ty, a, s.len * (s.tipLen || .95), s.l, cols, i, s));
      });
      return out.join('');
    },
    /* Arching fronds with small leaflets on both sides (ferns, palms). pin: line | dot | hair */
    fronds(s, e) {
      const [x0, y0] = s.at || [OX, OY], cols = e.cols(s.c), out = [], arch = s.arch == null ? 1 : s.arch;
      outerFirst(spreadAngles(s.n, s.sp)).forEach(([a0, i]) => {
        const a = (a0 + e.tilt) * (e.muted ? 1.25 : 1), L = s.len * (1 - (s.fall == null ? .2 : s.fall) * Math.abs(a0) / (s.sp || 1));
        const bend = a + (a0 === 0 ? 8 : Math.sign(a0) * (18 + Math.abs(a0) * .5)) * arch * (e.muted ? 1.4 : 1);
        const cx = x0 + L * .6 * sin(a), cy = y0 - L * .6 * cos(a), tx = cx + L * .5 * sin(bend), ty = cy - L * .5 * cos(bend);
        const m = s.m || 6, pl = s.pl || 8;
        let d = '', dots = '';
        for (let j = 0; j < m; j++) {
          const t = (s.t0 || .22) + (1 - (s.t0 || .22)) * j / (m - .4), u = 1 - t;
          const px = u * u * x0 + 2 * u * t * cx + t * t * tx, py = u * u * y0 + 2 * u * t * cy + t * t * ty;
          const dx = 2 * u * (cx - x0) + 2 * t * (tx - cx), dy = 2 * u * (cy - y0) + 2 * t * (ty - cy), ta = Math.atan2(dx, -dy) / RAD;
          const l = pl * (s.even ? 1 : Math.sin(Math.PI * (.18 + .74 * t)) + .15), sw = s.sweep || 58;
          [-1, 1].forEach(sd => {
            const ex = px + l * sin(ta + sd * sw), ey = py - l * cos(ta + sd * sw);
            if (s.pin === 'dot') dots += `<circle cx="${n1(px + (l * .55) * sin(ta + sd * 80))}" cy="${n1(py - (l * .55) * cos(ta + sd * 80))}" r="${s.pw || 2.4}" fill="${cols[(i + j) % 2]}"/>`;
            else d += `M${n1(px)} ${n1(py)}L${n1(ex)} ${n1(ey)}`;
          });
        }
        if (d) out.push(`<path d="${d}" stroke="${cols[i % 2]}" stroke-width="${s.pw || 2.4}" stroke-linecap="round" fill="none"/>`);
        out.push(`<path d="M${x0} ${y0}Q${n1(cx)} ${n1(cy)} ${n1(tx)} ${n1(ty)}" stroke="${e.col(s.rc || '') || cols[1]}" stroke-width="${s.rw || 1.3}" fill="none" stroke-linecap="round"/>`, dots);
      });
      return out.join('');
    },
    /* Vines that hang over the rim, in front of the pot. bead = round beads on a string, rope = one thick tail. */
    vines(s, e) {
      const cols = e.cols(s.c), out = [], per = s.per || 1, drop = e.muted ? 4 : 0;
      for (let v = 0; v < per; v++) [-1, 1].forEach((sd, q) => {
        const inner = v === 1, x1 = OX + sd * (inner ? 17 : 27), end = (s.end || 110) - (inner ? (s.step == null ? 14 : s.step) : 0) - (q && !inner ? 6 : 0) + drop;
        const P = [[x1, 69], [OX + sd * (inner ? 22 : 37), 74], [OX + sd * (inner ? 27 : 41), end - 18], [OX + sd * (inner ? 24 : 36), end]];
        const d = `M${P[0][0]} ${P[0][1]}C${P[1][0]} ${P[1][1]} ${P[2][0]} ${n1(P[2][1])} ${P[3][0]} ${n1(P[3][1])}`;
        if (s.rope) { out.push(`<path d="${d}" stroke="${cols[1]}" stroke-width="${s.rope}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${cols[0]}" stroke-width="${n1(s.rope * .62)}" fill="none" stroke-linecap="round" stroke-dasharray="2.4 2.6"/>`); return; }
        out.push(`<path d="${d}" stroke="${e.col(s.sc || '') || cols[1]}" stroke-width="${s.sw || 1.5}" fill="none" stroke-linecap="round"/>`);
        const k = s.k || 4;
        for (let j = 0; j < k; j++) {
          const t = .2 + .8 * j / (k - 1 || 1), u = 1 - t;
          const px = u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0];
          const py = u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1];
          if (s.bead) out.push(`<circle cx="${n1(px + (j % 2 ? 1.6 : -1.6))}" cy="${n1(py)}" r="${s.bead}" fill="${cols[(j + v) % 2]}"/>`);
          else out.push(leaf(px, py, 180 + sd * (j % 2 ? -1 : 1) * (s.swing || 38) - sd * 8, s.len * (1 - .12 * (j / k)), s.l, cols, j + v, s));
        }
      });
      return out.join('');
    },
    /* Flowers and fruit. pts: [x, y, turn?, size?] */
    blooms(s, e) {
      const c = e.col(s.c), c2 = e.col(s.c2 || '#f2d66b'), r = s.r || 4, out = [];
      s.pts.forEach(([x, y, rot = 0, k = 1]) => {
        if (s.stem) out.push(`<path d="M${s.stem[0]} ${s.stem[1]}Q${n1((s.stem[0] + x) / 2 + (s.bow || 0) * Math.sign(x - s.stem[0] || 1))} ${n1((s.stem[1] + y) / 2 - 4)} ${x} ${y}" stroke="${e.col(s.sc || '#3d7a4d')}" stroke-width="${s.sw || 1.4}" fill="none" stroke-linecap="round"/>`);
        const R = r * k;
        let b = '';
        if (s.kind === 'dot') b = `<circle r="${n1(R)}" fill="${c}"/>`;
        else if (s.kind === 'five') b = [0, 72, 144, 216, 288].map(a => `<circle cx="${n1(R * .62 * sin(a))}" cy="${n1(-R * .62 * cos(a))}" r="${n1(R * .56)}" fill="${c}"/>`).join('') + `<circle r="${n1(R * .34)}" fill="${c2}"/>`;
        else if (s.kind === 'umbel') b = [[0, 0], [-1, .15], [1, .15], [-.5, -.75], [.5, -.75], [0, .8], [-1.5, -.5], [1.5, -.5]].map(([dx, dy], j) => `<circle cx="${n1(dx * R * .62)}" cy="${n1(dy * R * .62)}" r="${n1(R * .36)}" fill="${j % 3 === 1 ? c2 : c}"/>`).join('');
        else if (s.kind === 'spathe') b = `<path d="M0 2C${n1(-R * 1.1)} ${n1(-R * .5)} ${n1(-R * .7)} ${n1(-R * 2)} 0 ${n1(-R * 2.7)}C${n1(R * .7)} ${n1(-R * 2)} ${n1(R * 1.1)} ${n1(-R * .5)} 0 2Z" fill="${c}"/><path d="M0 0L0 ${n1(-R * 1.5)}" stroke="${c2}" stroke-width="${n1(R * .42)}" stroke-linecap="round"/>`;
        else if (s.kind === 'trumpet') b = `<path d="M0 0L${n1(-R * 1.5)} ${n1(-R * 1.5)}Q${n1(-R * .8)} ${n1(-R * 1.1)} ${n1(-R * .5)} ${n1(-R * 2)}Q0 ${n1(-R * 1.3)} ${n1(R * .5)} ${n1(-R * 2)}Q${n1(R * .8)} ${n1(-R * 1.1)} ${n1(R * 1.5)} ${n1(-R * 1.5)}Z" fill="${c}"/><path d="M0 ${n1(-R * .6)}L0 ${n1(-R * 1.5)}" stroke="${c2}" stroke-width="1.3" stroke-linecap="round"/>`;
        else if (s.kind === 'spike') b = [0, 1, 2, 3].map(j => `<ellipse cy="${n1(-j * R * .8)}" rx="${n1(R * (.62 - j * .09))}" ry="${n1(R * .55)}" fill="${j % 2 ? c2 : c}"/>`).join('');
        else if (s.kind === 'bell') b = `<path d="M0 0L${n1(-R)} ${n1(R * .9)}L0 ${n1(R * .5)}L${n1(R)} ${n1(R * .9)}Z" fill="${c}"/><path d="M${n1(-R * .55)} ${n1(R * .6)}Q0 ${n1(R * 2.3)} ${n1(R * .55)} ${n1(R * .6)}Z" fill="${c2}"/>`;
        else if (s.kind === 'up') b = [-28, 0, 28].map(a => `<path d="M0 0Q${n1(-R * .7)} ${n1(-R)} 0 ${n1(-R * 2)}Q${n1(R * .7)} ${n1(-R)} 0 0Z" fill="${c}" transform="rotate(${a})"/>`).join('');
        else if (s.kind === 'star') b = [0, 60, 120, 180, 240, 300].map((a, j) => `<path d="M0 0Q${n1(-R * .95)} ${n1(-R)} 0 ${n1(-R * 2)}Q${n1(R * .95)} ${n1(-R)} 0 0Z" fill="${j % 2 ? c : e.col(s.c3 || s.c)}" transform="rotate(${a})"/>`).join('') + `<circle r="${n1(R * .34)}" fill="${c2}"/>`;
        else if (s.kind === 'trap') b = [-30, 30].map(a => `<g transform="rotate(${a})"><ellipse cy="${n1(-R)}" rx="${n1(R * .58)}" ry="${n1(R)}" fill="${c}"/><ellipse cy="${n1(-R)}" rx="${n1(R * .3)}" ry="${n1(R * .68)}" fill="${c2}"/><path d="M${n1(Math.sign(a) * R * .5)} ${n1(-R * 1.6)}l${n1(Math.sign(a) * R * .45)} ${n1(-R * .3)}M${n1(Math.sign(a) * R * .6)} ${n1(-R)}l${n1(Math.sign(a) * R * .5)} 0M${n1(Math.sign(a) * R * .5)} ${n1(-R * .4)}l${n1(Math.sign(a) * R * .45)} ${n1(R * .3)}" stroke="${c}" stroke-width="${n1(Math.max(.8, R * .16))}" stroke-linecap="round"/></g>`).join('');
        else if (s.kind === 'pitcher') b = `<path d="M${n1(-R * .22)} 0Q${n1(-R * .75)} ${n1(-R * 1.6)} ${n1(-R * .62)} ${n1(-R * 3)}H${n1(R * .62)}Q${n1(R * .75)} ${n1(-R * 1.6)} ${n1(R * .22)} 0Z" fill="${c}"/><path d="M${n1(-R * .55)} ${n1(-R * 3.1)}Q${n1(R * .1)} ${n1(-R * 4.4)} ${n1(R * .9)} ${n1(-R * 3.5)}Q${n1(R * .2)} ${n1(-R * 3.3)} ${n1(-R * .55)} ${n1(-R * 3.1)}Z" fill="${e.col(s.c3 || s.c)}"/><ellipse cy="${n1(-R * 3)}" rx="${n1(R * .62)}" ry="${n1(R * .22)}" fill="${c2}"/>`;
        else if (s.kind === 'fruit') b = `<ellipse rx="${n1(R * (s.long || 1))}" ry="${n1(R)}" fill="${c}"/><circle cx="${n1(-R * .3)}" cy="${n1(-R * .3)}" r="${n1(R * .26)}" fill="#ffffff" fill-opacity=".4"/>`;
        out.push(`<g transform="translate(${x} ${y}) rotate(${rot})">${b}</g>`);
      });
      return out.join('');
    },
    /* Upright columns: cactus stems, lucky bamboo, pencil stems. cols: [x, height, width, lean?] */
    columns(s, e) {
      const cols = e.cols(s.c), out = [];
      s.cols.forEach(([x, h, w, lean = 0], i) => {
        const r = w / 2, inner = [];
        inner.push(`<path d="M${-r} 2V${n1(-h + r)}A${r} ${r} 0 0 1 ${r} ${n1(-h + r)}V2Z" fill="${cols[i % 2]}"/>`);
        if (s.rib) inner.push(`<path d="M0 0V${n1(-h + 2)}" stroke="${cols[i % 2 ? 0 : 1]}" stroke-width="${n1(w * .22)}" stroke-linecap="round"/>`);
        if (s.rings) for (let y = -6; y > -h + 3; y -= s.rings) inner.push(`<path d="M${-r} ${y}H${r}" stroke="${cols[2]}" stroke-width="1.1"/>`);
        if (s.spines) for (let y = -4; y > -h + 2; y -= 5.5) inner.push(`<path d="M${-r} ${y}l-2.2-1.6M${r} ${n1(y - 2.5)}l2.2-1.6" stroke="${cols[2]}" stroke-width="1" stroke-linecap="round"/>`);
        if (s.leafy) for (let y = -h * .45; y > -h + 1; y -= 6) inner.push(`<ellipse cx="${-r - 1.6}" cy="${n1(y)}" rx="2.3" ry="1.3" fill="${cols[2]}" transform="rotate(-35 ${-r - 1.6} ${n1(y)})"/><ellipse cx="${r + 1.6}" cy="${n1(y - 3)}" rx="2.3" ry="1.3" fill="${cols[2]}" transform="rotate(35 ${r + 1.6} ${n1(y - 3)})"/>`);
        out.push(`<g transform="translate(${x} ${OY}) rotate(${lean + (e.muted ? Math.sign(x - OX || 1) * 5 : 0)})">${inner.join('')}</g>`);
      });
      return out.join('');
    },
    /* A rosette seen from the side and a little from above (echeveria, hens and chicks). */
    rosette(s, e) {
      const [x, y] = s.at || [OX, OY - 2], cols = e.cols(s.c), R = s.r || 22, out = [];
      [[7, 80, 1, .5], [6, 58, .88, .7], [3, 26, .7, .95]].forEach(([n, sp, f, up], ring) => spreadAngles(n, sp).forEach((a, i) => {
        const aa = a * (e.muted ? 1.15 : 1);
        out.push(`<g transform="translate(${x} ${n1(y - ring * R * .1)}) rotate(${n1(aa)})"><path d="M0 0C${n1(-R * .3)} ${n1(-R * .3)} ${n1(-R * .26)} ${n1(-R * f * .8)} 0 ${n1(-R * f * (.9 + up * .2))}C${n1(R * .26)} ${n1(-R * f * .8)} ${n1(R * .3)} ${n1(-R * .3)} 0 0Z" fill="${cols[(ring + i) % 2]}"/>${s.tips ? `<circle cy="${n1(-R * f * (.9 + up * .2) + 1.6)}" r="1.5" fill="${cols[2]}"/>` : ''}</g>`);
      }));
      return out.join('');
    },
    /* Anything that is one of a kind. */
    shape(s, e) {
      const c = e.cols(s.c), col = e.col;
      switch (s.id) {
        case 'barrel': {
          let o = `<ellipse cx="50" cy="50" rx="24" ry="21" fill="${c[1]}"/>`;
          [-17, -9, 0, 9, 17].forEach((x, i) => { o += `<ellipse cx="${50 + x}" cy="50" rx="${i === 2 ? 5 : 4.2}" ry="${21 - Math.abs(x) * .28}" fill="${i % 2 ? c[1] : c[0]}"/>`; });
          [-17, -9, 0, 9, 17].forEach(x => [34, 43, 52, 61].forEach(y => { if (Math.abs(x) < 15 || (y > 38 && y < 60)) o += `<path d="M${50 + x - 2} ${y}h4M${50 + x} ${y - 2}v4" stroke="${c[2]}" stroke-width="1" stroke-linecap="round"/>`; }));
          return o + `<ellipse cx="50" cy="30.5" rx="7" ry="2.6" fill="${c[2]}"/>`;
        }
        case 'bunny': {
          const padAt = (x, y, rx, ry, rot, k) => `<g transform="translate(${x} ${y}) rotate(${rot + (e.muted ? Math.sign(rot || 1) * 8 : 0)})"><ellipse cy="${-ry}" rx="${rx}" ry="${ry}" fill="${c[k]}"/>${[[-.45, -.6], [.45, -.6], [0, -1], [-.4, -1.4], [.4, -1.4], [0, -1.7], [0, -.3]].map(([dx, dy]) => `<circle cx="${n1(dx * rx)}" cy="${n1(dy * ry)}" r="1.1" fill="${c[2]}"/>`).join('')}</g>`;
          return padAt(36, 40, 8, 10, -22, 1) + padAt(63, 38, 7, 9, 24, 1) + padAt(50, 70, 14, 18, 0, 0) + padAt(50, 30, 5, 6.5, 6, 1);
        }
        case 'moon': return `<path d="M43 70V50h14V70Z" fill="${c[1]}"/><path d="M50 70V50" stroke="${c[0]}" stroke-width="3"/><circle cx="50" cy="38" r="15" fill="${col(s.top)}"/>` + [-9, 0, 9].map(x => `<ellipse cx="${50 + x}" cy="38" rx="3" ry="${15 - Math.abs(x) * .45}" fill="${col(s.top2)}"/>`).join('') + [[41, 32], [50, 27], [59, 32], [41, 44], [59, 44], [50, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#ffffff" fill-opacity=".75"/>`).join('');
        case 'stones': return [[36, 63, 9, 7.5, 0], [56, 61, 11, 9, 1], [72, 64.5, 6.5, 5.5, 0]].map(([x, y, rx, ry, k]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c[k]}"/><path d="M${x} ${y - ry + .6}V${y + 2}" stroke="${c[2]}" stroke-width="1.5" stroke-linecap="round"/><circle cx="${x - rx * .45}" cy="${y - ry * .25}" r="1" fill="${c[2]}"/><circle cx="${x + rx * .45}" cy="${y - ry * .3}" r="1" fill="${c[2]}"/>`).join('') + (s.flower ? `<g transform="translate(56 50)">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 0L0-6.5" stroke="${col(s.flower)}" stroke-width="2" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}<circle r="1.8" fill="${col('#f2d66b')}"/></g>` : '');
        case 'pencil': {
          let d = '';
          const twig = (x, y, a, L, depth) => {
            const x2 = x + L * sin(a), y2 = y - L * cos(a);
            d += `M${n1(x)} ${n1(y)}L${n1(x2)} ${n1(y2)}`;
            if (depth) { twig(x2, y2, a - 24 - depth * 3, L * .72, depth - 1); twig(x2, y2, a + 20 + depth * 4, L * .66, depth - 1); if (depth > 1) twig(x2, y2, a + 2, L * .6, depth - 2); }
          };
          twig(50, 69, e.muted ? 6 : -2, 20, 3); twig(47, 69, -24, 13, 2); twig(53, 69, 26, 12, 2);
          return `<path d="${d}" stroke="${c[0]}" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M50 69L${n1(50 + 20 * sin(-2))} ${n1(69 - 20)}" stroke="${c[1]}" stroke-width="3.2" stroke-linecap="round"/>`;
        }
        case 'staghorn': {
          const ant = (rot, k, i) => `<g transform="translate(50 64) rotate(${rot * (e.muted ? 1.4 : 1)}) scale(${k})"><path d="M-3 0Q-6-18-4-26L-12-44-8-46-2-34-1-48 3-48 3-34 9-45 13-43 5-26Q6-16 3 0Z" fill="${c[i]}"/></g>`;
          return ant(-58, .72, 1) + ant(56, .78, 1) + ant(-24, .95, 0) + ant(26, .9, 0) + ant(2, 1.05, 1) + `<ellipse cx="50" cy="64" rx="13" ry="7" fill="${c[2]}"/>`;
        }
        case 'tiers': {
          let o = `<path d="M50 70V12" stroke="${col('#7a5c40')}" stroke-width="2.4" stroke-linecap="round"/>`, d = '', d2 = '';
          [[60, 27], [48, 22], [36, 17], [25, 12]].forEach(([y, w], t) => [-1, 1].forEach(sd => {
            const dy = e.muted ? 7 : 0;
            const seg = `M50 ${y}Q${50 + sd * w * .5} ${y - 3 + dy / 2} ${50 + sd * w} ${y + 2 + dy}`;
            if (t % 2) d2 += seg; else d += seg;
            for (let j = 1; j <= 4; j++) { const px = 50 + sd * w * j / 4.3, py = y - 2 + (j * j) * .25 + dy * j / 4; (t % 2 ? d2 = d2 + `M${n1(px)} ${n1(py)}l${sd * 1.5}-4.5M${n1(px)} ${n1(py)}l${sd * 2.5} 3.5` : d = d + `M${n1(px)} ${n1(py)}l${sd * 1.5}-4.5M${n1(px)} ${n1(py)}l${sd * 2.5} 3.5`); }
          }));
          return o + `<path d="${d}" stroke="${c[0]}" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="${d2}" stroke="${c[1]}" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M50 13V6M50 12l-4-3M50 12l4-3" stroke="${c[0]}" stroke-width="2.2" stroke-linecap="round"/>`;
        }
        case 'chain': { // flat jointed stems that arch out and down (holiday cacti)
          const out = [];
          s.stems.forEach(([a0, n], i) => {
            let x = 50 + a0 * .08, y = 68, a = a0 + e.tilt;
            for (let j = 0; j < n; j++) {
              const L = 13 - j * 1.2;
              out.push(leaf(x, y, a, L + 2, 'pad', c, i + j, { w: .62 }));
              x += L * sin(a); y -= L * cos(a); a += Math.sign(a0 || 1) * (s.bend || 26) * (e.muted ? 1.3 : 1);
            }
            if (s.flower && i % 2 === 0) out.push(`<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)})"><path d="M0 2L-4-5 0-3 4-5Z" fill="${col(s.flower)}"/><path d="M0-1L-3-10 0-7 3-10Z" fill="${col(s.flower2 || s.flower)}"/></g>`);
          });
          return out.join('');
        }
        case 'airplant': return PART.fountain({ n: 9, sp: 78, len: 34, w: 2.6, curl: 46, at: [50, 67], c: s.c }, e) + PART.fountain({ n: 4, sp: 26, len: 22, w: 2, curl: 20, at: [50, 66], c: [s.tip, s.tip2, s.tip] }, e);
        case 'baby': // spider plant runner with a plantlet
          return `<path d="M52 68Q84 62 87 86" stroke="${c[1]}" stroke-width="1.4" fill="none"/>` + PART.fountain({ n: 5, sp: 80, len: 11, w: 1.5, curl: 60, at: [87, 88], c: s.c, stripe: true }, e);
        case 'feet': return `<path d="M30 69Q22 70 20 77M38 69Q33 74 34 80M66 69Q73 71 76 79M60 69Q63 74 61 79" stroke="${col('#b08a5c')}" stroke-width="3.4" stroke-linecap="round" fill="none"/>`;
        case 'stake': return `<path d="M50 70V10" stroke="${col('#b79a6a')}" stroke-width="1.8" stroke-linecap="round"/>`;
      }
      return '';
    }
  };

  /* ---------------- Part makers (keep the table below short) ---------------- */
  const fan = (l, n, sp, len, o) => ({ h: 'fan', l, n, sp, len, ...o });
  const fountain = (n, sp, len, o) => ({ h: 'fountain', n, sp, len, ...o });
  const trunk = (h, o) => ({ h: 'trunk', ...o, h2: h });
  const cloud = (l, n, at, rx, ry, len, o) => ({ h: 'cloud', l, n, at, rx, ry, len, ...o });
  const along = (l, n, ht, len, o) => ({ h: 'along', l, n, ht, len, ...o });
  const bush = (l, n, sp, ht, len, o) => ({ h: 'bush', l, n, sp, ht, len, ...o });
  const fronds = (n, sp, len, o) => ({ h: 'fronds', n, sp, len, ...o });
  const vines = (l, len, o) => ({ h: 'vines', l, len, front: true, ...o });
  const blooms = (kind, c, pts, o) => ({ h: 'blooms', kind, c, pts, ...o });
  const columns = (cols, o) => ({ h: 'columns', cols, ...o });
  const shape = (id, o) => ({ h: 'shape', id, ...o });
  const rosette = o => ({ h: 'rosette', ...o });

  const G = ['#4a9d5b', '#2f7a48', '#cfe3b0'];           // everyday green
  const DEEP = ['#3c8552', '#245f3f', '#b9d6a2'];        // glossy dark green
  const LIME = ['#8fc04c', '#6ea03a', '#e2efb4'];
  const BLUE = ['#6fa391', '#4a7f72', '#cfe2d6'];        // blue-green
  const GRAY = ['#93ad8d', '#6d8f74', '#dfe8d2'];        // gray-green
  const PURPLE = ['#7d5a8f', '#5b3f72', '#d9c3df'];
  const trailing = (leaf, c, o = {}) => ({ c, parts: [fan(leaf, o.n || 5, 66, o.top || 32, { e: (o.top || 32) * .8, w: o.w, p: o.p, st: .2 }), vines(leaf, o.len || 11, { k: o.k || 4, w: o.w, p: o.p, per: o.per || 1, sc: o.sc, end: o.end })] });
  const stalked = (leaf, c, n, len, o = {}) => ({ c, parts: [fan(leaf, n, o.sp || 52, len, { st: o.st == null ? .5 : o.st, e: len * (o.e || .84), nod: o.nod == null ? 16 : o.nod, w: o.w, p: o.p, p2: o.p2, sc: o.sc, sw: o.sw })] });
  const herb = (leaf, c, o = {}) => ({ c, parts: [bush(leaf, o.n || 5, o.sp || 44, o.ht || 40, o.len || 12, { k: o.k || 2, w: o.w, p: o.p, sc: o.sc, open: o.open, fall: o.fall })] });
  const palm = (c, n, sp, len, o = {}) => ({ c, parts: [fronds(n, sp, len, { m: 7, pl: 10, pw: 2.2, pin: 'line', ...o })] });
  /* 1.25 recipes for the bigger library: one line per kind stays readable. */
  const P3 = [[36, 34], [50, 24], [64, 34]], P5 = [[30, 40], [40, 28], [50, 20], [60, 28], [70, 40]];
  const P7 = [[26, 46], [36, 34], [44, 24], [56, 24], [64, 34], [74, 46], [50, 38]];
  const S1 = [[50, 16]], S2 = [[38, 24], [62, 18]], S3 = [[36, 26], [50, 14], [64, 24]];
  const tuft = (l, c, n, sp, len, o) => ({ c, parts: [fan(l, n, sp, len, o)] });           // leaves from the soil
  const grass = (c, n, sp, len, o) => ({ c, parts: [fountain(n, sp, len, o)] });
  const ferny = (c, n, sp, len, o) => ({ c, parts: [fronds(n, sp, len, o)] });
  const ros = (c, r, o) => ({ c, parts: [rosette({ r, ...o })] });
  const clump = (c, list, o) => ({ c, parts: list.map(([x, r, y]) => rosette({ r, at: [x, y || 66], ...o })) });
  const tree = (l, c, h, n, o = {}) => ({ c, parts: [trunk(h, { w: o.tw || 2.6, style: o.ts, f: o.f, c: o.tc }),
    cloud(l, n, [50, Math.max(28, OY - h - (o.lift == null ? 4 : o.lift))], o.rx || 26, o.ry || 18, o.len || 15, { w: o.w, up: o.up == null ? .3 : o.up, droop: o.droop, p: o.p })] });
  const climber = (l, c, n, len, o = {}) => { const { h, ...r } = o; return { c, parts: [shape('stake'), along(l, n, h || Math.min(44, 62 - len), len, { bare: true, a0: 70, a1: 40, lo: .12, taper: .1, ...r })] }; };
  const posts = (c, list, o) => ({ c, parts: [columns(list, o)] });
  const plus = (spec, ...parts) => ({ c: spec.c, parts: [...spec.parts, ...parts] });
  const fl = (kind, c, pts, r, o) => blooms(kind, c, pts, { r, ...o });                        // flowers among the leaves
  const flS = (kind, c, pts, r, o) => blooms(kind, c, pts, { r, stem: [50, 62], ...o });       // flowers on their own stems
  const daisy = (c, c2, pts, r, o) => ({ h: 'daisy', c, c2, pts, r, ...o });
  const rose = (c, c2, pts, r, o) => ({ h: 'rose', c, c2, pts, r, ...o });

  const ART = {
    /* --- vines --- */
    pothos: trailing('heart', ['#5fa052', '#3b7746', '#e6dc8a'], { p: 'splash' }),
    'marble-queen-pothos': trailing('heart', ['#a9c486', '#7fa869', '#f4eecb'], { p: 'splash' }),
    'neon-pothos': trailing('heart', ['#b5d44a', '#93b93c', '#d9ea8a']),
    'njoy-pothos': trailing('heart', ['#5c9a55', '#3e7b4a', '#f3edd4'], { p: 'edge' }),
    'manjula-pothos': trailing('heart', ['#8fb46b', '#5d8f58', '#f5e9c4'], { p: 'splash', w: 1.15 }),
    'cebu-blue-pothos': trailing('lance', ['#6fa39a', '#4a7f76', '#cfe2dc'], { w: 1.5, p: 'mid', len: 13 }),
    'satin-pothos': trailing('heart', ['#5f8f7c', '#3d6c5f', '#d5e3d6'], { p: 'dots' }),
    'heartleaf-philodendron': trailing('heart', DEEP, { per: 2, k: 4 }),
    'philodendron-brasil': trailing('heart', ['#3f8a50', '#2c6c43', '#c9dc55'], { p: 'center' }),
    'philodendron-micans': trailing('heart', ['#55694a', '#3d4f3c', '#a9684e'], { p: 'mid' }),
    'monstera-adansonii': trailing('holey', ['#56a25f', '#337a49', '#cfe3b0'], { len: 14, top: 28, k: 3, w: 1.1 }),
    'mini-monstera': { c: ['#5fa257', '#357545', '#cfe3b0'], parts: [shape('stake'), along('split', 6, 44, 21, { bare: true, a0: 70, a1: 40, lo: .12, taper: .1 })] },
    'arrowhead-plant': stalked('arrow', ['#7fb46a', '#4f8f52', '#e3efc6'], 6, 46, { p: 'center', st: .42, sp: 58 }),
    'tradescantia-zebrina': { c: ['#7b5a93', '#6a4a85', '#dfe3d2'], parts: [fan('oval', 5, 64, 32, { p: 'two', w: .8, st: .15 }), vines('oval', 14, { k: 4, p: 'two', pw: 1.1, w: .85, per: 2, sc: '#7b4a80' })] },
    'tradescantia-nanouk': { c: ['#d79ab8', '#7fa970', '#f3e6da'], parts: [bush('oval', 5, 46, 38, 17, { k: 2, p: 'two', pw: 1.3, w: .9, sc: '#b9789a', sw: 2.2, open: 52 })] },
    'grape-ivy': trailing('lobed', ['#4a8b4f', '#2f6a41', '#b9d6a2'], { len: 13, top: 22, per: 2, k: 3, sc: '#7a5c40' }),
    'swedish-ivy': trailing('scallop', ['#6cb05c', '#4a9150', '#d6ecbc'], { len: 11, top: 20, per: 2, k: 4 }),
    'creeping-fig': trailing('heart', ['#5a9a57', '#3b7a48', '#cfe3b0'], { len: 7, top: 13, per: 2, k: 6, n: 7, sc: '#7a5c40' }),
    'english-ivy': trailing('lobed', ['#4f8759', '#2a6e4f', '#d4dfab'], { p: 'mid', len: 15, top: 30, per: 2, k: 3 }),
    /* --- trailing succulents --- */
    'string-of-pearls': { c: ['#7fb26a', '#5d9458', '#d6ecbc'], parts: [blooms('dot', '#7fb26a', [[36, 64], [44, 61], [52, 60], [60, 62], [66, 65], [40, 57], [48, 55], [56, 56], [52, 51]], { r: 3.6 }), blooms('dot', '#5d9458', [[32, 67], [47, 65], [57, 66], [69, 68], [44, 56], [61, 58]], { r: 3.2 }), vines('round', 0, { bead: 3, k: 7, per: 2, sw: 1, end: 114, step: 10 })] },
    'string-of-hearts': { c: ['#8aa594', '#6b8a80', '#d9a3b5'], parts: [fan('kerrii', 5, 70, 11, { e: 9 }), vines('kerrii', 7.5, { k: 5, per: 2, sw: 1, sc: '#9c6f8a', end: 116, step: 10, swing: 60 })] },
    'string-of-bananas': { c: ['#7fb26a', '#5a9057', '#d6ecbc'], parts: [fan('finger', 6, 72, 15, { w: 1.6 }), vines('finger', 9, { k: 6, per: 2, w: 1.8, sw: 1, end: 114, step: 10, swing: 105 })] },
    'string-of-dolphins': { c: BLUE, parts: [fan('wing', 6, 72, 14, { w: .8 }), vines('wing', 9, { k: 5, per: 2, w: .9, sw: 1, end: 112, step: 10, swing: 100 })] },
    'burros-tail': { c: ['#9cc0a4', '#6f9b84', '#dfeee2'], parts: [fan('fat', 7, 74, 15, { w: .75 }), vines('fat', 0, { rope: 7.5, per: 2, end: 113, step: 12 })] },
    'string-of-turtles': { c: ['#4f8f5a', '#33704a', '#cfe3b0'], parts: [fan('round', 6, 72, 11, { p: 'veins' }), vines('round', 7.5, { k: 6, per: 2, sw: 1, p: 'veins', sc: '#8a5c50', end: 108, step: 10, swing: 80 })] },
    'mistletoe-cactus': { c: ['#7fb26a', '#5a9057', '#f4f1dc'], parts: [fountain(9, 80, 26, { w: 1.3, curl: 70, even: true }), vines('round', 0, { bead: 0, k: 1, per: 2, sw: 2.2, end: 116, step: 10 }), { h: 'blooms', kind: 'dot', c: '#f4f1dc', r: 1.4, front: true, pts: [[13, 96], [86, 100], [25, 104], [76, 92]] }] },
    'christmas-cactus': { c: ['#559869', '#388163', '#cfe3b0'], parts: [shape('chain', { stems: [[-58, 4], [56, 4], [-28, 3], [30, 3], [0, 3]], flower: '#e4577f', flower2: '#f29bb3' })] },
    'easter-cactus': { c: ['#5a9a5e', '#3a7c50', '#cfe3b0'], parts: [shape('chain', { stems: [[-46, 3], [44, 3], [-20, 3], [22, 3], [0, 3]], bend: 12, flower: '#e0452f', flower2: '#f08a4a' })] },
    /* --- hoyas --- */
    'hoya-carnosa': { c: DEEP, parts: [fan('fat', 5, 62, 32, { w: .8, st: .25 }), vines('fat', 13, { k: 4, w: .85, sc: '#7a6a4a' }), blooms('umbel', '#f3c1cf', [[66, 44]], { r: 7, c2: '#d9577a' })] },
    'hoya-krimson-queen': { c: ['#4f8f5a', '#33704a', '#f4dfd6'], parts: [fan('fat', 5, 62, 32, { w: .8, st: .25, p: 'edge' }), vines('fat', 13, { k: 4, w: .85, p: 'edge', sc: '#b9789a' })] },
    'hoya-kerrii': { c: ['#5fa257', '#3f8249', '#cfe3b0'], parts: [fan('kerrii', 2, 20, 38, { e: 30, w: 1.05 })] },
    'hoya-pubicalyx': { c: ['#3f7d52', '#2a6044', '#dfe6d8'], parts: [fan('lance', 5, 62, 34, { w: 1.5, st: .2, p: 'dots' }), vines('lance', 15, { k: 4, w: 1.5, p: 'dots', sc: '#6a5a4a' }), blooms('umbel', '#a8476a', [[67, 44]], { r: 6, c2: '#e9a3b8' })] },
    /* --- aroids --- */
    monstera: stalked('split', ['#3f9560', '#226647', '#cfe3b0'], 5, 54, { st: .42, nod: 14 }),
    'peace-lily': { c: DEEP, parts: [fan('oval', 7, 58, 42, { e: 30, w: .7, p: 'mid', st: .2 }), blooms('spathe', '#fbf9ef', [[41, 20, -8], [61, 27, 10]], { r: 5, stem: [50, 66], c2: '#e9dc9a' })] },
    'philodendron-birkin': stalked('oval', ['#3f8552', '#2a6544', '#eef2d6'], 6, 42, { p: 'melon', pw: .5, st: .32, w: .95, sp: 56 }),
    'pink-princess': stalked('heart', ['#3d5c48', '#2c4638', '#ee9fbd'], 5, 46, { p: 'splash', st: .45, sc: '#8a4a5c' }),
    'philodendron-xanadu': stalked('deep', ['#4a9655', '#2f7545', '#cfe3b0'], 7, 50, { st: .3, sp: 66, w: .62 }),
    'tree-philodendron': { c: ['#458f52', '#2a6c42', '#cfe3b0'], parts: [trunk(12, { w: 6, style: 'cane' }), fan('deep', 5, 64, 54, { st: .4, at: [50, 58], w: .95, nod: 18, e: 46 })] },
    'philodendron-prince-of-orange': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [fan('paddle', 6, 62, 44, { st: .3, e: 36 }), fan('paddle', 3, 22, 36, { st: .2, c: ['#f0994a', '#e07a3a', '#f6c38a'] })] },
    'philodendron-gloriosum': stalked('heart', ['#3f8552', '#2a6544', '#f1f4e4'], 4, 50, { p: 'veins', st: .36, sp: 60, nod: 24 }),
    anthurium: { c: DEEP, parts: [fan('heart', 5, 58, 44, { st: .42, nod: 14, w: .85 }), blooms('spathe', '#d93a3a', [[40, 22, -14], [63, 18, 12], [52, 34, 4, .8]], { r: 5, stem: [50, 66], c2: '#f2d66b' })] },
    'anthurium-clarinervium': stalked('heart', ['#2f5f47', '#234a39', '#f1f4e4'], 4, 50, { p: 'veins', st: .4, sp: 54, nod: 20 }),
    'dumb-cane': { c: ['#4a9050', '#2f7042', '#f1ecc0'], parts: [trunk(16, { w: 4, c: '#7fa55f', c2: '#5d8a4a', style: 'cane' }), fan('paddle', 6, 68, 40, { p: 'center', at: [50, 54], e: 34, w: .85 })] },
    'zz-plant': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [bush('oval', 4, 30, 54, 12, { k: 4, w: .8, sw: 2.4, open: 60, fall: .12 })] },
    'zz-raven': { c: ['#3a4a40', '#263430', '#6c8f5a'], parts: [bush('oval', 4, 30, 54, 12, { k: 4, w: .8, sw: 2.4, open: 60, fall: .12 })] },
    'chinese-evergreen': stalked('oval', ['#4f8f5c', '#34704a', '#d5e6cf'], 7, 42, { p: 'center', st: .24, sp: 60, w: .8 }),
    'aglaonema-red': stalked('oval', ['#4f8f5c', '#34704a', '#e7748a'], 7, 42, { p: 'center', st: .24, sp: 60, w: .8, sc: '#e9a3b0' }),
    'alocasia-polly': stalked('arrow', ['#2f5f47', '#234a39', '#f1f4e4'], 4, 56, { p: 'veins', st: .38, sp: 46, nod: 20, w: 1.1 }),
    'alocasia-zebrina': stalked('arrow', ['#4f9a58', '#337a48', '#cfe3b0'], 4, 58, { st: .56, sp: 40, nod: 26, sc: '#c9b77a', sw: 2.6 }),
    'alocasia-frydek': stalked('arrow', ['#3f7d4a', '#2c6340', '#f1f4e4'], 4, 56, { p: 'veins', st: .36, sp: 48, nod: 30, w: 1.3 }),
    'upright-elephant-ear': stalked('heart', ['#5aa85e', '#3a8a4c', '#cfe3b0'], 3, 60, { st: .5, sp: 30, nod: -6, sw: 3, p: 'mid' }),
    'elephant-ear': stalked('heart', ['#4f9a58', '#337a48', '#cfe3b0'], 4, 58, { st: .56, sp: 44, nod: 96, sw: 2.4, p: 'mid' }),
    caladium: stalked('heart', ['#4f9a58', '#3a8249', '#ef8fa8'], 5, 48, { p: 'center', p2: 'veins', st: .46, sp: 54, nod: 24 }),
    /* --- canes --- */
    'corn-plant': { c: ['#4a9050', '#2f7042', '#d8d76a'], parts: [trunk(26, { w: 7, style: 'cane' }), fountain(9, 86, 36, { w: 4, curl: 46, at: [50, 44], stripe: true })] },
    'dragon-tree': { c: ['#4f8a55', '#356c47', '#b5524a'], parts: [trunk(40, { w: 2.2, style: 'fork', f: 12 }), fountain(9, 96, 22, { w: 1.3, curl: 26, at: [38, 29], even: true }), fountain(9, 96, 20, { w: 1.3, curl: 26, at: [62, 38], even: true })] },
    'dracaena-janet-craig': { c: ['#2f6e45', '#225539', '#b9d6a2'], parts: [trunk(10, { w: 5, style: 'cane' }), fountain(11, 82, 44, { w: 4.2, curl: 40, at: [50, 60] })] },
    'dracaena-lemon-lime': { c: ['#a9cf4f', '#5a9a50', '#f3f1c0'], parts: [trunk(12, { w: 5, style: 'cane' }), fountain(11, 82, 42, { w: 4.2, curl: 40, at: [50, 58], stripe: true })] },
    'lucky-bamboo': { c: ['#6fae5a', '#559a4c', '#3f7d45'], parts: [columns([[41, 36, 5.5], [50, 52, 5.5], [59, 28, 5.5]], { rings: 9 }), fan('lance', 3, 52, 16, { at: [41, 34], w: 1.3, c: ['#4a9050', '#3a7d45', '#cfe3b0'] }), fan('lance', 3, 52, 17, { at: [50, 18], w: 1.3, c: ['#4a9050', '#3a7d45', '#cfe3b0'] }), fan('lance', 3, 52, 15, { at: [59, 42], w: 1.3, c: ['#4a9050', '#3a7d45', '#cfe3b0'] })] },
    'song-of-india': { c: ['#4f8f50', '#3a7a45', '#e3dc6a'], parts: [bush('lance', 3, 26, 50, 17, { k: 4, w: 1.4, p: 'edge', open: 62, sw: 2, sc: '#8a6a4a', fall: .15 })] },
    'ti-plant': { c: ['#a8426a', '#7a2f55', '#e98aa8'], parts: [trunk(18, { w: 3.4, style: 'cane' }), fan('lance', 9, 78, 44, { at: [50, 52], w: 1.7, p: 'mid', e: 34 })] },
    'spineless-yucca': { c: ['#5a9a5c', '#3a7a4a', '#cfe3b0'], parts: [trunk(30, { w: 8, style: 'cane' }), fan('sword', 9, 84, 30, { at: [50, 40], w: .8, e: 27 }), fan('sword', 5, 60, 18, { at: [56, 56], w: .8, lean: 62 })] },
    'ponytail-palm': { c: ['#5aa25c', '#3f8a4c', '#cfe3b0'], parts: [trunk(30, { style: 'bulb' }), fountain(13, 100, 36, { w: 1.3, curl: 120, at: [50, 39], even: true })] },
    'cast-iron-plant': stalked('paddle', ['#2f6e45', '#225539', '#b9d6a2'], 6, 60, { st: .3, sp: 34, w: .62, p: 'mid', nod: 6, e: .8 }),
    'bird-of-paradise': stalked('paddle', ['#519659', '#347446', '#cfe3b0'], 5, 64, { st: .46, sp: 30, w: .78, p: 'mid', nod: 8, sw: 2.2 }),
    /* --- snake plants, aloe and friends --- */
    'snake-plant': { c: ['#4f8058', '#2a5540', '#b7c58a'], parts: [fan('sword', 5, 30, 60, { p: 'bands', e: 42, w: 1.3 })] },
    'snake-plant-laurentii': { c: ['#4f8058', '#2f5f45', '#e3cc5a', '#9db87a'], parts: [fan('sword', 5, 30, 60, { p: 'edge', p2: 'bands', e: 42, w: 1.4, in: .6 })] },
    'cylindrical-snake-plant': { c: ['#5f9774', '#3b6c5c', '#b7c9a8'], parts: [fan('finger', 6, 34, 62, { p: 'bands', e: 46, w: .9 })] },
    'aloe-vera': { c: ['#6fa67c', '#458a63', '#e3efd6'], parts: [fan('aloe', 8, 62, 48, { e: 34, w: 1.2 })] },
    'zebra-haworthia': { c: ['#3f7a50', '#2a5f42', '#f1f4e4'], parts: [fan('sword', 9, 72, 34, { e: 24, w: 1.3, p: 'bands' })] },
    'spider-plant': { c: ['#7fb054', '#4f8f45', '#f0f2c8'], parts: [fountain(13, 96, 44, { w: 2.6, curl: 86, stripe: true }), shape('baby')] },
    /* --- trees --- */
    'fiddle-leaf-fig': { c: ['#4c944b', '#296738', '#cfe3b0'], parts: [along('fiddle', 5, 40, 26, { p: 'mid', a0: 74, a1: 40, lo: .3 })] },
    'rubber-plant': { c: ['#2f5f48', '#243f36', '#c96a5a'], parts: [along('paddle', 6, 42, 25, { p: 'mid', a0: 70, a1: 36, lo: .22, w: .9 })] },
    'ficus-audrey': { c: ['#5a9a58', '#3a7a48', '#e3efc6'], parts: [along('oval', 6, 42, 23, { p: 'mid', a0: 72, a1: 40, lo: .3, w: 1.05, tc: '#b9a98a' })] },
    'weeping-fig': { c: ['#4f9a58', '#2f7a48', '#cfe3b0'], parts: [trunk(30, { w: 2.6, c: '#a8967a' }), cloud('oval', 30, [50, 30], 26, 20, 15, { w: .7, up: .1, droop: 24 })] },
    'ginseng-ficus': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(26, { style: 'roots', c: '#b09a80', c2: '#8a7660' }), cloud('fat', 24, [50, 32], 27, 15, 14, { w: .85, up: .3 })] },
    'ficus-alii': { c: ['#3f8552', '#2a6544', '#b9d6a2'], parts: [trunk(34, { w: 2.6 }), cloud('lance', 17, [50, 30], 22, 16, 24, { w: 1.2, up: .1, droop: 34 })] },
    'umbrella-tree': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [trunk(34, { w: 2.4, style: 'fork', f: 14 }), fan('oval', 7, 150, 17, { at: [36, 33], w: .6, e: 17 }), fan('oval', 7, 150, 16, { at: [64, 41], w: .6, e: 16 }), fan('oval', 7, 150, 15, { at: [51, 20], w: .6, e: 15 })] },
    'money-tree': { c: ['#56a25a', '#34804a', '#cfe3b0'], parts: [trunk(34, { style: 'braid', w: 3.2 }), fan('oval', 5, 76, 26, { at: [34, 36], w: .62, e: 20, lean: -52 }), fan('oval', 5, 76, 26, { at: [66, 36], w: .62, e: 20, lean: 52 }), fan('oval', 5, 78, 28, { at: [50, 30], w: .62, e: 22 })] },
    croton: { c: ['#e0a13a', '#3f7d45', '#d9482f'], parts: [trunk(14, { w: 2.6 }), fan('oval', 9, 84, 38, { at: [50, 56], w: .8, p: 'veins', e: 30 }), fan('oval', 3, 26, 30, { at: [50, 54], w: .8, p: 'veins', c: ['#d9482f', '#e0a13a', '#f2d66b'] })] },
    'norfolk-island-pine': { c: ['#3f8a55', '#2a6c45', '#cfe3b0'], parts: [shape('tiers')] },
    'jade-plant': { c: ['#77a866', '#478651', '#b46d62'], parts: [trunk(26, { w: 4.4, style: 'fork', f: 11, c: '#9a8468' }), cloud('fat', 7, [39, 34], 10, 9, 16, { w: 1, up: .4 }), cloud('fat', 7, [62, 40], 10, 9, 16, { w: 1, up: .4 }), cloud('fat', 5, [50, 24], 8, 6, 15, { w: 1, up: .6 })] },
    'gollum-jade': { c: ['#7fb06a', '#56944f', '#d9604a'], parts: [trunk(22, { w: 4.4, style: 'fork', f: 10, c: '#9a8468' }), fan('finger', 7, 80, 20, { at: [40, 40], w: 1.5, e: 16, lean: -14 }), fan('finger', 7, 80, 19, { at: [60, 46], w: 1.5, e: 15, lean: 16 }), blooms('dot', '#d9604a', [[40, 20], [29, 26], [52, 28], [61, 27], [72, 35], [50, 40]], { r: 1.7 })] },
    'meyer-lemon': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(34, { w: 2.8 }), cloud('oval', 28, [50, 30], 26, 19, 16, { w: .75, up: .3 }), blooms('fruit', '#f2cf3a', [[36, 38, -20], [62, 42, 18], [52, 22, 10]], { r: 4.2, long: 1.3 })] },
    hibiscus: { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(26, { w: 2.6, style: 'fork', f: 12 }), cloud('scallop', 22, [50, 34], 27, 19, 17, { w: .8, up: .3 }), blooms('five', '#e0453f', [[60, 24]], { r: 9, c2: '#f2d66b' }), blooms('five', '#e0453f', [[35, 40]], { r: 6.5, c2: '#f2d66b' })] },
    bougainvillea: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [bush('oval', 5, 62, 50, 10, { k: 3, w: .8, sc: '#7a5c40', fall: .1 }), blooms('umbel', '#d83f8f', [[50, 20], [28, 32], [72, 32], [16, 52], [84, 52], [40, 40], [62, 44]], { r: 6.5, c2: '#ee7fb5' })] },
    /* --- prayer plants --- */
    calathea: stalked('oval', ['#5b9a78', '#34715b', '#cfe3b0'], 6, 46, { p: 'bands', st: .36, sp: 56 }),
    'calathea-orbifolia': stalked('round', ['#7fb08a', '#5a9670', '#e6efe0'], 5, 46, { p: 'bands', st: .42, sp: 56, w: 1.1 }),
    'calathea-medallion': stalked('round', ['#2f6e4c', '#25573f', '#a9d09a', '#e6efe0'], 5, 46, { p: 'center', p2: 'veins', st: .42, sp: 56, w: 1.05, sc: '#8a4a5c' }),
    'rattlesnake-plant': stalked('ribbon', ['#8fbd6a', '#6ea258', '#2f6a45'], 7, 54, { p: 'dots', st: .26, sp: 44, w: 1.3 }),
    'prayer-plant': stalked('oval', ['#6aa65a', '#4a8a4c', '#d94f5f'], 7, 44, { p: 'veins', st: .3, sp: 72, w: 1.05, nod: 20 }),
    'stromanthe-triostar': stalked('lance', ['#5a9a68', '#d9708f', '#f6ead8'], 7, 54, { p: 'splash', st: .3, sp: 48, w: 1.9 }),
    'never-never-plant': stalked('oval', ['#a9cf8a', '#8fba76', '#2f6e45'], 7, 44, { p: 'veins', st: .36, sp: 56, w: .8 }),
    /* --- ferns --- */
    'boston-fern': { c: ['#6aa84a', '#3f8545', '#cfe3b0'], parts: [fronds(9, 92, 44, { m: 9, pl: 6.5, pw: 2.4, arch: 1.5, fall: .1, sweep: 78 })] },
    'kimberly-queen-fern': { c: ['#5a9a50', '#2f7346', '#cfe3b0'], parts: [fronds(8, 44, 56, { m: 10, pl: 6, pw: 2.2, arch: .5, sweep: 74 })] },
    'maidenhair-fern': { c: ['#9fd07a', '#7ab860', '#cfe3b0'], parts: [fronds(7, 80, 42, { m: 5, pl: 9, pw: 3.6, pin: 'dot', rc: '#3a3230', rw: 1, arch: 1.2 })] },
    'button-fern': { c: ['#3f8a55', '#2a6c45', '#cfe3b0'], parts: [fronds(7, 84, 44, { m: 7, pl: 5, pw: 2.6, pin: 'dot', rc: '#5a4030', rw: 1.1, arch: 1.3, even: true })] },
    'birds-nest-fern': { c: ['#9cc254', '#74a445', '#55803a'], parts: [fan('ribbon', 9, 62, 56, { p: 'mid', e: 38, w: 1.25 })] },
    'staghorn-fern': { c: ['#8db088', '#638e74', '#a58a62'], parts: [shape('staghorn')] },
    'blue-star-fern': stalked('deep', ['#7fa89c', '#557f76', '#d5e6df'], 6, 54, { st: .34, sp: 62, w: .62, sc: '#7a6a5a' }),
    'rabbits-foot-fern': { c: ['#6aa857', '#3a8248', '#cfe3b0'], parts: [fronds(7, 84, 42, { m: 6, pl: 10, pw: 1.4, arch: 1.2, sweep: 50, rc: '#5a4a3a' }), { h: 'shape', id: 'feet', front: true }] },
    'asparagus-fern': { c: ['#7fba5a', '#5a9c4a', '#cfe3b0'], parts: [fronds(9, 96, 46, { m: 12, pl: 5, pw: 1.1, arch: 1.4, sweep: 64, fall: .1, even: true })] },
    /* --- palms --- */
    'areca-palm': palm(['#6fb055', '#4a924a', '#cfe3b0'], 9, 64, 60, { m: 9, pl: 12, rc: '#c9b85a', sweep: 46 }),
    'parlor-palm': palm(['#4f9a55', '#327a47', '#cfe3b0'], 6, 62, 50, { m: 6, pl: 12, pw: 2.8, sweep: 52 }),
    'kentia-palm': palm(['#3f8a50', '#27663f', '#cfe3b0'], 5, 54, 56, { m: 6, pl: 16, pw: 3, arch: 1.5, sweep: 36 }),
    'majesty-palm': palm(['#5aa257', '#3a8249', '#cfe3b0'], 7, 40, 58, { m: 11, pl: 12, pw: 1.8, arch: .8, sweep: 44 }),
    'lady-palm': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(34, { w: 2, style: 'fork', f: 14, c: '#7a6a4a' }), fan('lance', 7, 76, 22, { at: [36, 34], w: 1.3, e: 20, lean: -22 }), fan('lance', 7, 76, 22, { at: [64, 41], w: 1.3, e: 20, lean: 26 }), fan('lance', 7, 76, 20, { at: [50, 22], w: 1.3, e: 18 })] },
    'sago-palm': { c: ['#3f7d4a', '#2a6240', '#cfe3b0'], parts: [fronds(9, 84, 46, { m: 12, pl: 7.5, pw: 1.5, arch: .7, sweep: 68, fall: .06, even: true, at: [50, 58] }), { h: 'blooms', kind: 'dot', c: '#8a6a4a', r: 9, pts: [[50, 64]] }] },
    /* --- peperomias and small leafy plants --- */
    peperomia: { c: ['#58965d', '#2c644d', '#f1ecc0'], parts: [fan('fat', 7, 70, 40, { st: .4, e: 32, p: 'edge', w: .95, nod: 12, sc: '#a8524a' })] },
    'watermelon-peperomia': stalked('round', ['#4f9468', '#34785a', '#dfeadc'], 7, 44, { p: 'melon', st: .5, sp: 68, sc: '#b5524a', nod: 26, w: 1.02 }),
    'baby-rubber-plant': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [bush('fat', 4, 40, 36, 16, { k: 2, sw: 2.4, open: 62 })] },
    'ripple-peperomia': { c: ['#3a6a4c', '#27503c', '#8fb38a'], parts: [fan('heart', 9, 84, 27, { p: 'melon', st: .34, e: 25, sc: '#a8524a', w: .9, nod: 14 }), blooms('dot', '#e9e2b8', [[44, 30], [56, 26], [50, 36]], { r: 1.3, stem: [50, 60], sc: '#e9e2b8', sw: 1.8 })] },
    'raindrop-peperomia': stalked('heart', ['#4a9a58', '#2f7a48', '#cfe3b0'], 6, 44, { st: .48, sp: 62, w: .82, nod: 24, p: 'mid' }),
    'chinese-money-plant': { c: ['#5aa85e', '#3a8a4c', '#d6ecbc'], parts: [trunk(12, { w: 2.6, c: '#7a6a4a' }), fan('round', 9, 100, 38, { st: .6, at: [50, 58], e: 34, sw: 1.2, nod: 10 }), blooms('dot', '#d6ecbc', [], {})] },
    'aluminum-plant': herb('oval', ['#4a8a5c', '#356e4c', '#e3ebe2'], { p: 'splash', len: 15, n: 5, ht: 38 }),
    'friendship-plant': herb('oval', ['#6a8a4c', '#5a5a3c', '#3a4a30'], { p: 'veins', len: 15, n: 5, ht: 30, w: 1.1, sp: 58 }),
    'polka-dot-plant': herb('oval', ['#ea9bb5', '#4f8f55', '#f6d3de'], { p: 'dots', len: 14, n: 5, ht: 36, sp: 50 }),
    'nerve-plant': herb('oval', ['#3f8552', '#2c6a45', '#f4f6ea'], { p: 'veins', len: 15, n: 5, ht: 24, w: 1.1, sp: 66 }),
    'purple-waffle-plant': herb('scallop', ['#6a5a8a', '#4a7a55', '#3a3a5c'], { p: 'veins', len: 14, n: 5, ht: 30, sp: 60 }),
    'purple-shamrock': { c: ['#7a4a8f', '#5a3572', '#a878b8'], parts: [...[[-58, 30], [-30, 40], [0, 46], [28, 41], [56, 31]].map(([a, L], i) => ({ h: 'clover', a, L, i })), blooms('five', '#f6e3ee', [[38, 22], [63, 26]], { r: 3, stem: [50, 66], sc: '#8a6a8f', sw: 1 })] },
    /* --- flowering houseplants --- */
    'african-violet': { c: ['#4a8a55', '#356e4a', '#cfe3b0'], parts: [fan('round', 9, 88, 28, { st: .3, e: 26, w: 1.05, sc: '#7a8a5a' }), blooms('five', '#7a55c9', [[42, 46], [56, 42], [50, 52], [62, 52]], { r: 5 })] },
    kalanchoe: { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('scallop', 9, 86, 30, { st: .2, e: 27, w: .95 }), blooms('umbel', '#ef5a3a', [[40, 34], [58, 30], [50, 42]], { r: 7.5, c2: '#f79a4a', stem: [50, 62] })] },
    cyclamen: { c: ['#3f7d55', '#2c6345', '#cfdcd0'], parts: [fan('heart', 9, 88, 33, { st: .3, e: 30, p: 'center', w: .9 }), blooms('up', '#e6569a', [[40, 24, -12], [52, 16, 4], [63, 26, 14]], { r: 5, stem: [50, 62], sc: '#9a5a6a' })] },
    poinsettia: { c: DEEP, parts: [bush('oval', 5, 62, 34, 15, { k: 1, w: .9, fall: .1, tip: false, sc: '#5a7a4a' }), blooms('star', '#d8342f', [[50, 28]], { r: 9.5, c3: '#b8282a', c2: '#f2d66b' }), blooms('star', '#d8342f', [[29, 42, 20], [71, 42, -20]], { r: 6, c3: '#b8282a', c2: '#f2d66b' })] },
    amaryllis: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [fountain(4, 34, 44, { w: 3.6, curl: 30 }), { h: 'blooms', kind: 'trumpet', c: '#d8342f', c2: '#f6e3a0', r: 7.5, sw: 3, sc: '#5a9a50', stem: [50, 66], pts: [[50, 26, 0, 0.01]] }, blooms('trumpet', '#d8342f', [[49, 27, -62], [51, 27, 62]], { r: 7.5, c2: '#f6e3a0' }), blooms('trumpet', '#e24a3f', [[50, 26, 0]], { r: 6.5, c2: '#f6e3a0' })] },
    phalaenopsis: { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('paddle', 4, 76, 30, { w: .72, e: 30, p: 'mid' }), { h: 'spike', c: '#f3c6dc', c2: '#c9408a' }] },
    'dendrobium-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [bush('lance', 3, 20, 56, 15, { k: 4, w: 1.4, open: 66, sw: 3, sc: '#8aa85a', fall: .14, tip: false }), blooms('five', '#b86ac9', [[40, 16], [51, 10], [61, 20], [45, 28], [57, 32]], { r: 4.4, c2: '#f6e3f0' })] },
    guzmania: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [fountain(11, 84, 40, { w: 3.6, curl: 60 }), fan('lance', 7, 58, 34, { at: [50, 50], w: 1.4, e: 22, c: ['#e0452f', '#c9342a', '#f2a03a'] })] },
    'urn-plant': { c: ['#8fb0a0', '#6a9484', '#e6efe8'], parts: [fan('sword', 8, 70, 46, { e: 36, w: 1.9, p: 'bands' }), fan('aloe', 7, 54, 24, { at: [50, 44], w: 1.3, e: 16, c: ['#ee8fb0', '#e0709a', '#7a8ad9'] })] },
    'air-plant': { c: ['#9cbfa8', '#78a08a', '#e6efe8'], parts: [shape('airplant', { tip: '#d95a7a', tip2: '#c9456a' })] },
    /* --- begonias --- */
    'rex-begonia': stalked('wing', ['#5a3f5f', '#3f5a4a', '#c9c3d6'], 6, 44, { p: 'center', st: .34, sp: 70, w: 1.4, sc: '#a85a6a', nod: 20 }),
    'angel-wing-begonia': { c: ['#4a8a55', '#a8485a', '#f1f4e4'], parts: [bush('wing', 3, 26, 44, 20, { k: 2, w: 1.1, sw: 2.2, sc: '#9a8a5a', open: 70, fall: .14 }), blooms('umbel', '#f08aa0', [[31, 40], [70, 44]], { r: 5.5, c2: '#f6b8c5' })] },
    'polka-dot-begonia': { c: ['#3f6a4a', '#34553f', '#f4f6ea'], parts: [bush('wing', 3, 26, 44, 22, { k: 2, w: 1.15, p: 'dots', sw: 2.2, sc: '#a8524a', open: 70, fall: .14 })] },
    /* --- succulents and cacti --- */
    succulent: { c: ['#8eb689', '#577f67', '#e9a3a0'], parts: [rosette({ r: 26 })] },
    echeveria: { c: ['#9cc0b0', '#78a394', '#e9879a'], parts: [rosette({ r: 27, tips: true })] },
    'hens-and-chicks': { c: ['#7fae7a', '#5a9060', '#a8485a'], parts: [rosette({ r: 20, tips: true, at: [47, 66] }), rosette({ r: 9, tips: true, at: [72, 67] }), rosette({ r: 7, tips: true, at: [27, 67] })] },
    'panda-plant': { c: ['#a9bfae', '#8aa594', '#7a4a3a'], parts: [fan('fat', 7, 70, 34, { e: 26, w: .8 }), blooms('dot', '#7a4a3a', [[50, 36], [38, 40], [62, 40], [29, 50], [71, 50]], { r: 1.6 })] },
    'african-milk-tree': { c: ['#4f8f5a', '#3a7a4c', '#7fb86a'], parts: [columns([[38, 34, 7, -6], [62, 40, 7, 6], [50, 60, 8]], { rib: true, leafy: true })] },
    'pencil-cactus': { c: ['#6fae5a', '#4f9048', '#cfe3b0'], parts: [shape('pencil')] },
    'bunny-ears-cactus': { c: ['#6aa85e', '#4f9050', '#f2e3a0'], parts: [shape('bunny')] },
    'golden-barrel-cactus': { c: ['#6aa85e', '#4f9050', '#f2d66b'], parts: [shape('barrel')] },
    'moon-cactus': { c: ['#5aa257', '#3f8a4c', '#cfe3b0'], parts: [shape('moon', { top: '#ef4f5f', top2: '#f6808a' })] },
    'pincushion-cactus': { c: ['#7fb06a', '#5f9a58', '#f6ecc0'], parts: [columns([[32, 20, 9, -16], [68, 24, 9, 14], [42, 32, 9, -5], [58, 36, 9, 5], [50, 26, 9]], { spines: true })] },
    'fairy-castle-cactus': { c: ['#4f9058', '#3a7a4a', '#cfe3b0'], parts: [columns([[33, 24, 7], [67, 30, 7], [41, 42, 7], [59, 50, 7], [50, 34, 7], [26, 12, 6], [74, 14, 6]], { rib: true })] },
    'living-stones': { c: ['#b5ab96', '#9cab8f', '#7a6f60'], parts: [shape('stones', { flower: '#f6f1e0' })] },
    /* --- herbs --- */
    basil: herb('oval', ['#7cb352', '#55903b', '#d6ecbc'], { len: 17, n: 5, ht: 40, w: 1.1, p: 'mid', sp: 40 }),
    mint: herb('scallop', ['#5fae5a', '#3f8f4c', '#d6ecbc'], { len: 14, n: 5, ht: 44, k: 3, w: .8, sp: 38, sc: '#7a5a6a' }),
    rosemary: { c: ['#6a9a7a', '#4a7c62', '#cfe3b0'], parts: [fronds(7, 42, 54, { m: 12, pl: 5.5, pw: 1.3, arch: .15, sweep: 40, rc: '#8a7658', even: true, fall: .2 })] },
    thyme: { c: ['#7fa86a', '#5f8f58', '#cfe3b0'], parts: [fronds(9, 88, 32, { m: 6, pl: 3.6, pw: 1.8, pin: 'dot', arch: .6, rc: '#8a7658', rw: .9, even: true, fall: .15 })] },
    parsley: stalked('deep', ['#4fa550', '#35853f', '#cfe3b0'], 9, 46, { st: .56, sp: 70, w: 1.2, sw: 1.2, nod: 8 }),
    chives: { c: ['#5aa257', '#3f8a4c', '#cfe3b0'], parts: [fountain(13, 30, 58, { w: 1.2, curl: 16 }), blooms('umbel', '#b88ad9', [[42, 14], [60, 20]], { r: 5.5, c2: '#9a6ac9' })] },
    cilantro: stalked('scallop', ['#6fb85a', '#4f9a4c', '#d6ecbc'], 9, 46, { st: .62, sp: 72, w: 1.15, sw: 1.1, nod: 8 }),
    oregano: herb('round', ['#6aa85e', '#4a8a4f', '#cfe3b0'], { len: 10, n: 7, ht: 32, k: 3, sp: 70, sc: '#7a5a6a', fall: .1 }),
    sage: herb('oval', ['#9ab59c', '#7a9a84', '#e6efe0'], { len: 20, n: 5, ht: 36, w: .7, p: 'mid', sp: 50 }),
    dill: { c: ['#7fb85a', '#5a9c4a', '#f2d66b'], parts: [fronds(6, 46, 52, { m: 9, pl: 8, pw: .9, arch: .5, sweep: 34, even: true }), blooms('umbel', '#f2d66b', [[50, 12], [34, 22], [66, 24]], { r: 6, c2: '#e9c84a', stem: [50, 60], sc: '#7fb85a', sw: 1 })] },
    'lemon-balm': herb('scallop', ['#8fc85a', '#6aa84c', '#e2efb4'], { len: 16, n: 5, ht: 36, w: .95, sp: 50 }),
    /* --- patio --- */
    geranium: { c: ['#5aa257', '#3f8a4c', '#2f6a40'], parts: [fan('scallop', 9, 90, 34, { st: .4, e: 30, w: 1.1, p: 'center' }), blooms('umbel', '#e0453f', [[38, 22], [62, 18]], { r: 9, c2: '#f06a5a', stem: [50, 60] })] },
    lavender: { c: ['#8faf9a', '#6f957f', '#cfe3d6'], parts: [fronds(7, 40, 40, { m: 8, pl: 5, pw: 1.2, arch: .1, sweep: 36, even: true, fall: .12 }), blooms('spike', '#8a6ac9', [[30, 30, -30], [39, 20, -18], [50, 14, 0], [61, 20, 18], [70, 30, 30]], { r: 3.6, c2: '#a88ae0', stem: [50, 62], sc: '#8faf9a', sw: 1 })] },
    petunia: { c: ['#5aa257', '#3f8a4c', '#cfe3b0'], parts: [herb('oval', null, { len: 12, n: 7, ht: 30, sp: 84, fall: 0 }).parts[0], blooms('five', '#b04ac0', [[32, 44], [50, 30], [68, 44]], { r: 8, c2: '#f6e3a0' }), blooms('five', '#e070c9', [[40, 56], [61, 56], [20, 60], [80, 60]], { r: 6, c2: '#f6e3a0' })] },
    fuchsia: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [bush('oval', 5, 76, 44, 12, { k: 3, w: .85, sc: '#8a5a5a', fall: .1 }), blooms('bell', '#e6457a', [[22, 44], [36, 26], [64, 26], [78, 44], [50, 40]], { r: 4.6, c2: '#7a4ab8' })] },
    'cherry-tomato': { c: ['#4f9a50', '#35803f', '#cfe3b0'], parts: [shape('stake'), along('deep', 6, 46, 20, { a0: 76, a1: 50, lo: .2, tc: '#5a9a4a', tw: 2.2, w: 1.1 }), blooms('fruit', '#e0392f', [[38, 48], [43, 55], [35, 57], [63, 38], [67, 46]], { r: 3.8 })] },
    strawberry: { c: ['#4f9a50', '#35803f', '#cfe3b0'], parts: [...[[-62, 30], [-32, 38], [0, 42], [30, 38], [60, 30]].map(([a, L], i) => ({ h: 'clover', a, L, i, big: true })), blooms('five', '#fbf9ef', [[50, 24]], { r: 4.4, stem: [50, 62] }), { h: 'blooms', kind: 'fruit', c: '#e0392f', r: 4.4, front: true, pts: [[24, 80, 0], [78, 84, 0, .9]], long: .85 }, { h: 'shape', id: 'runners', front: true }] },
    /* --- 1.24: 89 more kinds --- */
    'philodendron-lemon-lime': trailing('heart', ['#c3dd55', '#a3c446', '#e6f0a0'], { per: 2, k: 4 }),
    'philodendron-silver-sword': stalked('arrow', ['#9db8a8', '#7a9a8c', '#e0ebe4'], 5, 52, { st: .4, sp: 44, w: .8, p: 'mid', nod: 12 }),
    'monstera-thai-constellation': stalked('split', ['#3f9560', '#226647', '#f3efcf'], 5, 54, { st: .42, nod: 14, p: 'splash' }),
    'pink-syngonium': stalked('arrow', ['#eaa5b5', '#d9869c', '#f6d5dc'], 6, 46, { p: 'mid', st: .42, sp: 58, sc: '#9ab07a' }),
    'alocasia-black-velvet': stalked('heart', ['#2c3a34', '#1f2b27', '#e6ece4'], 4, 44, { p: 'veins', st: .34, sp: 54, nod: 28, w: 1.05, sc: '#8a9a7a' }),
    'alocasia-dragon-scale': stalked('heart', ['#6f9a80', '#3d6a55', '#2a4a3c'], 4, 48, { p: 'veins', pw: 1.6, st: .36, sp: 50, nod: 26, w: .95 }),
    'banana-plant': { c: ['#6ab55a', '#4a964c', '#8a4a4a'], parts: [trunk(12, { w: 7, c: '#8fb56a', c2: '#6f9a52', style: 'cane' }), fan('paddle', 5, 58, 50, { at: [50, 56], st: .25, w: .7, p: 'splash', nod: 26, e: 42 })] },
    'calla-lily': { c: ['#3c8552', '#245f3f', '#e6efe0'], parts: [fan('arrow', 5, 50, 44, { st: .4, w: .9, e: 36, p: 'dots' }), blooms('spathe', '#fbf9ef', [[40, 20, -10], [58, 15, 6], [66, 28, 16, .85]], { r: 5.5, stem: [50, 66], c2: '#f2c83a' })] },
    'hindu-rope-hoya': { c: DEEP, parts: [fan('fat', 5, 60, 20, { w: .9 }), vines('fat', 0, { rope: 6, per: 2, end: 112, step: 14 }), blooms('umbel', '#f3c1cf', [[70, 58]], { r: 5, c2: '#d9577a' })] },
    'hoya-linearis': { c: ['#8fb58a', '#6a9670', '#f4f1dc'], parts: [fountain(7, 84, 18, { w: 1.1, curl: 90, even: true }), vines('needle', 11, { k: 9, per: 2, sw: 1, w: 3, end: 116, step: 8, swing: 70 }), { h: 'blooms', kind: 'dot', c: '#f4f1dc', r: 1.8, front: true, pts: [[14, 108], [84, 104]] }] },
    'string-of-nickels': { c: ['#8fae8a', '#6f9474', '#dfe8d2'], parts: [fan('round', 7, 76, 12, {}), vines('round', 8, { k: 7, per: 2, sw: .9, end: 114, step: 9, swing: 90, w: 1.1 })] },
    'lipstick-plant': { c: DEEP, parts: [fan('oval', 5, 64, 24, { w: .6, st: .2 }), vines('oval', 10, { k: 5, per: 2, w: .6 }), { h: 'blooms', kind: 'up', c: '#d8342f', r: 3.2, front: true, pts: [[14, 106, 180], [86, 100, 180], [27, 94, 180]] }] },
    'goldfish-plant': { c: ['#2f6e45', '#225539', '#b9d6a2'], parts: [bush('fat', 5, 76, 40, 9, { k: 4, w: .9, sc: '#6a4a3a', fall: .1, open: 64 }), blooms('fruit', '#f08a2a', [[30, 44, 30], [42, 28, -20], [60, 30, 20], [72, 46, -30], [52, 46, 0]], { r: 2.6, long: 1.5 })] },
    gloxinia: { c: ['#4a8a55', '#356e4a', '#cfe3b0'], parts: [fan('oval', 7, 84, 30, { st: .15, e: 28, w: 1.05, p: 'mid' }), blooms('trumpet', '#7a3fb0', [[38, 46, -20], [52, 40, 0], [64, 46, 20]], { r: 6, c2: '#f6f0ff' })] },
    'cape-primrose': { c: ['#5a9a58', '#3a7a48', '#cfe3b0'], parts: [fan('ribbon', 7, 80, 34, { e: 30, w: 1.3, p: 'veins' }), blooms('five', '#6a5ac9', [[36, 24], [50, 16], [64, 26]], { r: 5, c2: '#f6f0c0', stem: [50, 60], sc: '#7a6a5a', sw: 1 })] },
    'shrimp-plant': { c: G, parts: [bush('oval', 5, 60, 42, 11, { k: 2, w: .8, fall: .1, tip: false }), blooms('spike', '#e0704a', [[17, 49, -110], [30, 33, -60], [50, 26, 0], [70, 33, 60], [83, 49, 110]], { r: 3.6, c2: '#f2a55a' })] },
    'zebra-plant': { c: ['#2f6e45', '#225539', '#f1f4e4'], parts: [bush('oval', 1, 0, 34, 26, { k: 2, w: .85, p: 'veins', pw: 1.6, open: 66, sw: 2.6, sc: '#5a4a3a', tip: false }), blooms('spike', '#f2c83a', [[50, 34, 0]], { r: 5, c2: '#e9a82a' })] },
    jasmine: { c: G, parts: [shape('stake'), along('lance', 8, 50, 13, { bare: true, a0: 80, a1: 50, lo: .1, w: 1.6, taper: .05 }), blooms('five', '#fbf9ef', [[38, 30], [60, 22], [44, 48], [62, 44], [52, 12]], { r: 3.4, c2: '#f2d66b' }), vines('lance', 9, { k: 3, w: 1.5, end: 98 })] },
    gardenia: { c: DEEP, parts: [trunk(18, { w: 2.4, style: 'fork', f: 10 }), cloud('oval', 20, [50, 38], 26, 18, 16, { w: .75, up: .3, p: 'mid' }), blooms('star', '#fbf9ef', [[40, 30], [62, 38]], { r: 5, c3: '#f1ecd8', c2: '#f2e6a0' })] },
    azalea: { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [trunk(14, { w: 2.4, style: 'fork', f: 9 }), cloud('oval', 18, [50, 42], 26, 15, 12, { w: .7, up: .3 }), blooms('five', '#e6569a', [[34, 36], [48, 28], [62, 32], [70, 44], [42, 44], [56, 42], [28, 48]], { r: 5.5, c2: '#f6b8d0' })] },
    'gerbera-daisy': { c: G, parts: [fan('lobed', 7, 84, 30, { e: 28, w: .7, st: .1 }), { h: 'daisy', pts: [[38, 26], [62, 20]], c: '#f08a2a', c2: '#5a3a2a', r: 10, n: 14, stem: [50, 62] }] },
    clivia: { c: ['#2f6e45', '#225539', '#b9d6a2'], parts: [fountain(8, 60, 44, { w: 4.4, curl: 50 }), blooms('umbel', '#f08a2a', [[50, 24]], { r: 9, c2: '#f2c83a', stem: [50, 62], sw: 2.4 })] },
    hyacinth: { c: G, parts: [fan('lance', 5, 34, 38, { w: 1.5, e: 30 }), blooms('umbel', '#7a6ad9', [[50, 44], [50, 35], [50, 26], [50, 18, 0, .8]], { r: 6, c2: '#a898ea' })] },
    paperwhite: { c: ['#5a9a5c', '#3a7a4a', '#cfe3b0'], parts: [fountain(6, 22, 52, { w: 2.4, curl: 14 }), blooms('five', '#fbf9ef', [[40, 16], [52, 10], [62, 18], [48, 22]], { r: 3.6, c2: '#f2c83a', stem: [50, 60], sc: '#5a9a5c', sw: 1.2 })] },
    'easter-lily': { c: DEEP, parts: [bush('lance', 1, 0, 48, 16, { k: 5, w: 1.3, open: 70, sw: 2.2, tip: false }), blooms('trumpet', '#fbf9ef', [[50, 22, -70], [50, 22, 70], [50, 20, 0]], { r: 7, c2: '#f2c83a' })] },
    neoregelia: { c: ['#4a9453', '#2f7545', '#f1ecc0'], parts: [fan('sword', 11, 84, 40, { e: 38, w: 1.5, p: 'mid' }), fan('sword', 7, 70, 20, { w: 1.6, e: 18, c: ['#e0452f', '#c9342a', '#f2a03a'] })] },
    'flaming-sword': { c: ['#4f8f5a', '#2f5f45', '#5a3a4a'], parts: [fan('ribbon', 9, 74, 42, { p: 'bands', e: 34, w: 1.1 }), blooms('spathe', '#e0452f', [[50, 36]], { r: 9, c2: '#f2a03a', stem: [50, 66], sc: '#c9342a', sw: 2 })] },
    'oncidium-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [fan('lance', 5, 50, 34, { w: 1.3, e: 28 }), blooms('dot', '#8aa85a', [[50, 65]], { r: 4.5 }), blooms('dot', '#f2c83a', [[62, 14], [70, 18], [76, 24], [80, 32], [66, 24], [72, 30], [58, 20]], { r: 2.4, stem: [50, 64], sw: .9, sc: '#7a9a5a' }), blooms('dot', '#a8522a', [[62, 14], [70, 18], [76, 24], [80, 32], [66, 24], [72, 30], [58, 20]], { r: .9 })] },
    'cattleya-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [columns([[42, 22, 5, -8], [58, 24, 5, 8]], {}), fan('paddle', 1, 0, 26, { at: [39, 47], w: .6, lean: -14 }), fan('paddle', 1, 0, 26, { at: [61, 45], w: .6, lean: 14 }), blooms('star', '#c98ad9', [[50, 24]], { r: 7.5, c3: '#b06ac9', c2: '#f2c83a' }), blooms('dot', '#8a3aa8', [[50, 28]], { r: 3.2 })] },
    'orchid-cactus': { c: ['#5a9a5e', '#3a7c50', '#cfe3b0'], parts: [fan('ribbon', 7, 80, 46, { e: 40, w: .9, p: 'mid', nod: 30 }), blooms('star', '#fbf9ef', [[74, 40, 30]], { r: 7, c3: '#f1ecd8', c2: '#f2d66b' })] },
    'fishbone-cactus': { c: ['#5fa262', '#3f8552', '#cfe3b0'], parts: [fan('zig', 5, 70, 30, { e: 26 }), vines('zig', 24, { k: 2, w: .9, end: 90, swing: 10 })] },
    'elephant-bush': { c: ['#7fb06a', '#56944f', '#8a3a3a'], parts: [bush('round', 5, 56, 46, 7, { k: 4, sc: '#8a3a3a', sw: 2, open: 70, fall: .15 })] },
    'ghost-plant': { c: ['#c3c9c6', '#a8b0b4', '#e3bfc6'], parts: [rosette({ r: 21, at: [36, 64] }), rosette({ r: 17, at: [66, 62] }), rosette({ r: 13, tips: true, at: [52, 67] })] },
    aeonium: { c: ['#5a2f3f', '#3f2230', '#7fae5a'], parts: [trunk(30, { w: 2.6, style: 'fork', f: 13, c: '#9a8468' }), rosette({ r: 15, at: [37, 40] }), rosette({ r: 13, at: [63, 46] }), blooms('dot', '#7fae5a', [[37, 36], [63, 42]], { r: 2.2 })] },
    'haworthia-cooperi': { c: ['#8fc09a', '#6aa57f', '#d9f0e0'], parts: [fan('fat', 9, 76, 32, { e: 25, w: .95, p: 'center' })] },
    agave: { c: ['#6f9a94', '#4f7f7a', '#e6dc9a'], parts: [fan('aloe', 9, 76, 46, { e: 36, w: 1.5, p: 'edge', in: .72 })] },
    'desert-rose': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [trunk(24, { style: 'bulb', c: '#b5a48c' }), fan('oval', 5, 60, 16, { at: [50, 44], w: .6, e: 14 }), blooms('five', '#e6457a', [[36, 32], [50, 26], [64, 32]], { r: 6, c2: '#fbe6ee' })] },
    'mother-of-thousands': { c: ['#6f9a84', '#4f7f6a', '#8a5a7a'], parts: [along('aloe', 6, 36, 26, { a0: 78, a1: 40, lo: .15, w: 1.5, tc: '#8a8a6a', p: 'dots' })] },
    'paddle-plant': { c: ['#9cbf8a', '#7fa874', '#d9604a'], parts: [fan('round', 5, 62, 38, { e: 30, w: .9, p: 'edge', in: .84 })] },
    'crown-of-thorns': { c: G, parts: [columns([[40, 30, 4, -12], [60, 34, 4, 10], [50, 40, 4]], { spines: true, c: ['#8a7a62', '#7a6a55', '#5a4a3a'] }), fan('oval', 4, 60, 10, { at: [34, 39], w: .8 }), fan('oval', 4, 60, 10, { at: [66, 35], w: .8 }), fan('oval', 4, 60, 10, { at: [50, 28], w: .8 }), blooms('dot', '#e0392f', [[31, 29], [36, 27], [68, 25], [63, 23], [47, 17], [53, 16]], { r: 2.6 })] },
    'old-man-cactus': { c: ['#8fae8a', '#7a9a78', '#f4f4ee'], parts: [columns([[50, 50, 15]], {}), fountain(11, 150, 20, { w: .8, curl: 60, at: [50, 26], even: true, c: ['#f4f4ee', '#e6e6dc', '#ffffff'] }), fountain(9, 150, 20, { w: .8, curl: 50, at: [50, 38], even: true, c: ['#f4f4ee', '#e6e6dc', '#ffffff'] })] },
    'bishops-cap-cactus': { c: ['#8fb5a0', '#6a9a84', '#f4f4ee'], parts: [shape('cap', { flower: '#f2d66b' })] },
    'crocodile-fern': { c: ['#7fb86a', '#5fa052', '#2f6a45'], parts: [fan('ribbon', 7, 56, 54, { e: 40, w: 1.2, p: 'bands' })] },
    'lemon-button-fern': { c: ['#a8d05a', '#86b548', '#cfe3b0'], parts: [fronds(9, 70, 40, { m: 9, pl: 3.4, pw: 2.6, pin: 'dot', arch: .8, even: true, fall: .1 })] },
    'holly-fern': { c: ['#2f7346', '#225a38', '#cfe3b0'], parts: [fronds(6, 70, 50, { m: 6, pl: 11, pw: 4.2, arch: 1, sweep: 60, fall: .15 })] },
    'foxtail-fern': { c: ['#6fb55a', '#4f9a48', '#cfe3b0'], parts: [fronds(7, 56, 54, { m: 14, pl: 5, pw: 1.6, arch: .3, sweep: 70, even: true, fall: .2 })] },
    'plumosa-fern': { c: ['#5fa55a', '#3f8a4a', '#cfe3b0'], parts: [fronds(6, 76, 48, { m: 8, pl: 11, pw: .8, arch: .9, sweep: 66, rw: .8, rc: '#5a7a4a' })] },
    'ribbon-fern': stalked('deep', ['#4f9050', '#3a7a45', '#e6efd0'], 7, 50, { st: .5, sp: 64, w: .9, p: 'center', sc: '#5a4030', sw: 1 }),
    'bamboo-palm': { c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [columns([[40, 34, 3], [52, 40, 3], [62, 28, 3]], { rings: 8, c: ['#7fae5a', '#6a9a4c', '#4a7a3a'] }), fronds(4, 70, 26, { at: [40, 34], m: 5, pl: 9, pw: 2 }), fronds(4, 70, 24, { at: [52, 28], m: 5, pl: 9, pw: 2 }), fronds(4, 70, 24, { at: [62, 40], m: 5, pl: 9, pw: 2 })] },
    'cat-palm': palm(['#3f8f4f', '#2a7040', '#cfe3b0'], 10, 78, 54, { m: 10, pl: 9, pw: 1.6, arch: 1.3, sweep: 40 }),
    'pygmy-date-palm': { c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [trunk(22, { w: 6, style: 'cane', c: '#8a6a4a' }), fronds(9, 104, 40, { at: [50, 47], m: 10, pl: 7, pw: 1.3, arch: 1.2, sweep: 50, fall: .05, even: true })] },
    'fishtail-palm': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [bush('tri', 3, 34, 56, 13, { k: 3, open: 70, sw: 1.6, fall: .1, w: .9 })] },
    'dracaena-warneckii': { c: ['#5a8f6a', '#3a6f52', '#eef2e2'], parts: [trunk(12, { w: 5, style: 'cane' }), fountain(13, 70, 40, { w: 3.8, curl: 36, at: [50, 58], stripe: true })] },
    'gold-dust-dracaena': { c: ['#4a9050', '#2f7042', '#f2e08a'], parts: [bush('oval', 4, 44, 48, 13, { k: 2, w: .75, p: 'dots', sw: 1.2, sc: '#6a7a4a', open: 50, fall: .1 })] },
    'false-aralia': { c: ['#3a5a48', '#2a4438', '#8a5a4a'], parts: [trunk(36, { w: 1.8, style: 'fork', f: 13, c: '#6a5a4a' }), fan('aloe', 7, 130, 18, { at: [37, 32], w: .7, e: 18 }), fan('aloe', 7, 130, 17, { at: [63, 40], w: .7, e: 17 }), fan('aloe', 7, 130, 16, { at: [50, 22], w: .7, e: 16 })] },
    'ming-aralia': { c: ['#5a9a58', '#3a7a48', '#cfe3b0'], parts: [trunk(28, { w: 3.4, style: 'fork', f: 10, c: '#9a8a70' }), cloud('deep', 16, [50, 32], 24, 17, 15, { w: .9, up: .3 })] },
    'japanese-aralia': stalked('lobed', ['#3c8552', '#245f3f', '#b9d6a2'], 5, 52, { st: .45, sp: 58, w: 1.25, nod: 16, p: 'mid' }),
    'coffee-plant': { c: ['#2f7a45', '#22603a', '#b9d6a2'], parts: [along('ribbon', 8, 46, 20, { a0: 76, a1: 44, lo: .12, w: 1.3, p: 'mid', tc: '#6a5a4a', tw: 1.8 }), blooms('fruit', '#d8342f', [[46, 46], [54, 42], [47, 34]], { r: 2.2 })] },
    avocado: { c: ['#4f9a50', '#35803f', '#cfe3b0'], parts: [blooms('dot', '#8a5a3a', [[50, 66]], { r: 7 }), along('oval', 5, 43, 24, { a0: 100, a1: 60, lo: .5, w: .8, p: 'mid', tc: '#7a8a5a', tw: 1.8 })] },
    coleus: herb('scallop', ['#b8324a', '#8a2440', '#a9cf4f'], { p: 'edge', len: 17, n: 5, ht: 36, w: 1.05, sp: 52 }),
    'baby-tears': { c: ['#7fc05a', '#5fa54a', '#cfe3b0'], parts: [cloud('round', 40, [50, 62], 34, 9, 6, { up: .8 }), vines('round', 5, { k: 5, per: 2, sw: .6, end: 92, step: 8, swing: 80 })] },
    'purple-passion': herb('lobed', ['#5a7a4a', '#4a6a40', '#8a4ab0'], { p: 'edge', len: 20, n: 5, ht: 36, w: .8, sp: 54 }),
    bloodleaf: herb('kerrii', ['#b02a4a', '#8a2040', '#f08aa8'], { p: 'mid', len: 15, n: 5, ht: 40, sp: 46, sc: '#c9405a', w: 1.1 }),
    'turtle-vine': { c: ['#7fae5a', '#5f9a4c', '#b07a9a'], parts: [cloud('oval', 26, [50, 60], 30, 9, 8, { up: .6, w: .9 }), vines('oval', 6, { k: 7, per: 2, sw: .8, sc: '#9a5a7a', end: 108, step: 10, w: .9, swing: 60 })] },
    'purple-heart': { c: ['#7a4a8f', '#5f3a78', '#f0a8c8'], parts: [bush('lance', 5, 64, 44, 17, { k: 2, w: 1.5, sw: 2.2, open: 44, fall: .1, sc: '#6a3a78' }), blooms('five', '#f0a8c8', [[50, 24], [26, 46]], { r: 2.8, c2: '#f6e3a0' })] },
    'oyster-plant': { c: ['#4f8f5a', '#7a3f8a', '#8a4a9a'], parts: [fan('sword', 9, 64, 42, { e: 34, w: 1.3, p: 'edge', in: .55 })] },
    'peperomia-hope': { c: ['#7fb57a', '#5f9a62', '#d6ecbc'], parts: [fan('round', 5, 66, 14, { st: .2 }), vines('round', 10, { k: 5, per: 2, sw: 1.3, end: 106, step: 12, swing: 70, sc: '#8aa06a' })] },
    'peperomia-rosso': { c: ['#2f5f45', '#a8323a', '#8fb38a'], parts: [fan('lance', 11, 80, 32, { st: .3, e: 28, w: 1.9, p: 'melon', sc: '#a8524a', nod: 10 }), blooms('dot', '#e9e2b8', [[46, 24], [56, 20]], { r: 1.3, stem: [50, 58], sc: '#e9e2b8', sw: 1.8 })] },
    'parallel-peperomia': { c: ['#2f6e4c', '#25573f', '#cfe3c0'], parts: [bush('lance', 4, 40, 46, 15, { k: 2, w: 2, p: 'melon', pw: .7, sc: '#a8524a', sw: 1.6, open: 60, fall: .1 })] },
    'pinstripe-calathea': stalked('oval', ['#2a5a44', '#1f4a38', '#f0a8c0'], 6, 46, { p: 'veins', pw: .7, st: .38, sp: 54, w: .95, sc: '#6a4a5a' }),
    'calathea-zebrina': stalked('oval', ['#8fc06a', '#74aa58', '#2f6a40'], 6, 50, { p: 'bands', st: .34, sp: 58, w: .9 }),
    'calathea-white-fusion': stalked('oval', ['#5a9a68', '#3f7d52', '#f6f4ea'], 7, 42, { p: 'splash', st: .36, sp: 60, w: .85, sc: '#b08ab0' }),
    'calathea-rufibarba': stalked('ribbon', ['#3f7d52', '#2c6443', '#7a3a4a'], 8, 54, { st: .36, sp: 42, w: .9, p: 'mid', sc: '#7a3a4a', sw: 1.8 }),
    'lemon-lime-maranta': stalked('oval', ['#5f9a4c', '#447f42', '#d9ea6a'], 7, 44, { p: 'center', p2: 'veins', st: .3, sp: 72, w: 1.05, nod: 20 }),
    'wax-begonia': { c: ['#5a9a50', '#3f7d45', '#2f6a3c'], parts: [fan('round', 7, 74, 28, { st: .1, e: 25, w: 1.05, p: 'mid' }), blooms('five', '#f08aa0', [[36, 38], [50, 30], [64, 36], [44, 46], [58, 46]], { r: 3.6, c2: '#f2d66b' })] },
    'eyelash-begonia': stalked('wing', ['#6fae5a', '#5a4a3a', '#3a2a2a'], 7, 34, { p: 'dots', st: .4, sp: 72, w: 1.3, sc: '#a85a6a', nod: 20 }),
    'rieger-begonia': { c: DEEP, parts: [fan('wing', 7, 80, 28, { st: .2, e: 26, w: 1.2 }), { h: 'rose', pts: [[38, 38], [52, 30], [64, 38], [48, 46]], c: '#f08a2a', c2: '#d96a1a', r: 5.5 }] },
    'bay-laurel': { c: ['#3f7d4a', '#2c6340', '#b9d6a2'], parts: [trunk(30, { w: 2.4, c: '#7a6a55' }), cloud('lance', 26, [50, 28], 20, 18, 14, { w: 1.6, up: .5 })] },
    lemongrass: { c: ['#8fbf5a', '#6fa54a', '#e6efb0'], parts: [fountain(15, 44, 58, { w: 1.6, curl: 50 })] },
    'green-onions': { c: ['#5aa257', '#3f8a4c', '#f4f4e6'], parts: [fountain(7, 24, 58, { w: 2, curl: 14 }), columns([[44, 12, 3.4, -6], [50, 14, 3.6], [56, 12, 3.4, 6]], { c: ['#f4f4e6', '#e6ead6', '#ffffff'] })] },
    'miniature-rose': { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [bush('oval', 5, 50, 44, 9, { k: 3, w: .8, sc: '#5a7a4a', fall: .1, tip: false }), { h: 'rose', pts: [[19.7, 42.5], [32.3, 30], [50, 24], [67.7, 30], [80.3, 42.5]], c: '#e0456a', c2: '#b82a4a', r: 5 }] },
    calamondin: { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(30, { w: 2.6 }), cloud('oval', 30, [50, 32], 25, 19, 13, { w: .7, up: .3 }), blooms('fruit', '#f08a1a', [[34, 36], [44, 24], [58, 40], [66, 28], [50, 34], [40, 46]], { r: 3 })] },
    'fig-tree': { c: G, parts: [trunk(30, { w: 3, style: 'fork', f: 12, c: '#a89a88' }), fan('lobed', 3, 60, 24, { at: [38, 38], w: 1.2 }), fan('lobed', 3, 60, 24, { at: [62, 45], w: 1.2 }), fan('lobed', 2, 30, 20, { at: [50, 32], w: 1.2 }), blooms('fruit', '#6a3a6a', [[44, 46], [60, 54]], { r: 3, long: .85 })] },
    'olive-tree': { c: ['#8fa88a', '#6a8a72', '#dfe8d2'], parts: [trunk(32, { w: 2.8, c: '#8a7a66' }), cloud('lance', 34, [50, 28], 24, 18, 12, { w: 1.1, up: .3 }), blooms('fruit', '#3a3a3a', [[40, 34], [60, 30]], { r: 1.8, long: .8 })] },
    hydrangea: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [bush('scallop', 5, 64, 34, 16, { k: 1, w: 1, fall: .1, tip: false, sc: '#5a7a4a' }), blooms('umbel', '#7a9ae0', [[36, 34], [62, 30]], { r: 13, c2: '#a8b8f0' }), blooms('umbel', '#c98ad9', [[50, 46]], { r: 10, c2: '#e0b0ea' })] },
    impatiens: { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [bush('oval', 7, 80, 28, 11, { k: 2, fall: 0, w: .9 }), blooms('five', '#f0607a', [[30, 46], [44, 34], [58, 32], [72, 46]], { r: 5.5, c2: '#fbf9ef' }), blooms('five', '#f6a0b0', [[50, 46], [38, 56], [62, 56]], { r: 4.5, c2: '#fbf9ef' })] },
    marigold: { c: G, parts: [fronds(7, 80, 30, { m: 6, pl: 6, pw: 1.6, arch: .5, sweep: 50, even: true }), { h: 'rose', pts: [[36, 30], [52, 22], [66, 32]], c: '#f08a1a', c2: '#f2c83a', r: 6.5, stem: [50, 62] }] },
    chrysanthemum: { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [bush('lobed', 5, 60, 34, 13, { k: 1, w: .9, fall: .1, tip: false }), { h: 'daisy', pts: [[32, 40], [46, 28], [60, 26], [72, 40], [52, 42]], c: '#f2c83a', c2: '#e0a02a', r: 7, n: 16 }] },
    'chili-pepper': { c: G, parts: [bush('oval', 5, 56, 42, 13, { k: 2, w: .7, fall: .1, sc: '#5a8a4a' }), blooms('fruit', '#e0392f', [[30, 52, 80], [44, 42, 95], [60, 40, 85], [70, 54, 100]], { r: 2.2, long: 2.6 }), blooms('fruit', '#f2a03a', [[52, 52, 90]], { r: 2.2, long: 2.6 })] },
  // 1.25:start (750 more kinds, 1,000 in all). One line per kind, built from the "1.25 recipes" above:
    // tuft / grass / ferny / ros / clump / tree / climber / posts make the plant, plus(...) adds flowers or fruit.
    /* --- More pothos and satin vines --- */
    'jade-pothos': trailing('heart', ['#3f8f4f', '#2a7040', '#b9d6a2'], { per: 2, k: 5 }),
    'pearls-and-jade-pothos': trailing('heart', ['#5c9a55', '#3e7b4a', '#f3edd4'], { p: 'edge', len: 9, top: 26, k: 5 }),
    'global-green-pothos': trailing('heart', ['#6fb35a', '#2f7a45', '#2f7a45'], { p: 'edge', w: 1.05 }),
    'glacier-pothos': trailing('heart', ['#6a9a70', '#4a7f5c', '#e8efe4'], { p: 'dots', len: 9, top: 26, k: 5 }),
    'snow-queen-pothos': trailing('heart', ['#e9ecd8', '#cfd9b8', '#5c9a55'], { p: 'splash' }),
    'jessenia-pothos': trailing('heart', ['#5fa052', '#3b7746', '#b5d44a'], { p: 'center', w: 1.05 }),
    'baltic-blue-pothos': climber('split', ['#3f6f6a', '#2a5650', '#cfe2dc'], 6, 20, { w: .8 }),
    'dragon-tail-pothos': climber('deep', ['#4a9453', '#2f7545', '#cfe3b0'], 6, 22, { w: .8, a0: 76 }),
    'shangri-la-pothos': trailing('wing', ['#4f9a55', '#2f7545', '#cfe3b0'], { w: .55, len: 10, per: 2, k: 4 }),
    'satin-pothos-exotica': trailing('heart', ['#9fb5a6', '#5f8f7c', '#e3ebe4'], { p: 'splash', w: 1.2, len: 13 }),
    'silvery-ann-pothos': trailing('heart', ['#5f8f7c', '#3d6c5f', '#dfe8e0'], { p: 'edge', len: 10 }),
    'sterling-silver-scindapsus': trailing('lance', ['#a9bdb0', '#86a094', '#3d6c5f'], { w: 2.2, p: 'mid', len: 14, k: 3 }),
    'dark-form-scindapsus': trailing('lance', ['#2c3f36', '#1f2e28', '#6c8f7a'], { w: 2.2, p: 'mid', len: 14, k: 3 }),
    /* --- More philodendrons --- */
    'philodendron-white-knight': climber('heart', ['#3f8552', '#2a6544', '#f4f1e2'], 6, 22, { p: 'splash', tc: '#7a3f4a' }),
    'philodendron-white-wizard': climber('heart', ['#4f9a58', '#f1eedd', '#f4f1e2'], 5, 25, { w: 1.1 }),
    'philodendron-white-princess': stalked('lance', ['#3f8552', '#2a6544', '#f6e8ea'], 6, 44, { p: 'splash', w: 2, st: .36, sc: '#e9a3b0' }),
    'philodendron-red-emerald': climber('arrow', ['#3f7d4a', '#2c6340', '#a8485a'], 6, 24, { p: 'mid', w: .9 }),
    'philodendron-painted-lady': climber('heart', ['#c9d95a', '#a3c446', '#5a9a50'], 6, 22, { p: 'dots' }),
    'philodendron-pink-congo': { c: ['#3f7d4a', '#2c6340', '#cfe3b0'], parts: [fan('paddle', 6, 62, 44, { st: .3, e: 36 }), fan('paddle', 3, 22, 36, { st: .2, c: ['#ee8fb0', '#e0709a', '#f6c3d4'] })] },
    'philodendron-rojo-congo': { c: ['#3f6a4a', '#2c5540', '#cfe3b0'], parts: [fan('paddle', 6, 62, 44, { st: .3, e: 36, sc: '#8a2f3a' }), fan('paddle', 3, 22, 36, { st: .2, c: ['#8a2f3a', '#6a2530', '#c96a6a'] })] },
    'philodendron-green-congo': stalked('paddle', ['#3f8a50', '#27663f', '#b9d6a2'], 7, 46, { st: .3, sp: 60, p: 'mid' }),
    'philodendron-imperial-red': stalked('paddle', ['#6a3f45', '#3f6a4a', '#c98a8a'], 7, 44, { st: .28, sp: 64, w: 1.1 }),
    'philodendron-imperial-green': stalked('paddle', ['#4a9a55', '#2f7a45', '#cfe3b0'], 7, 44, { st: .28, sp: 64, w: 1.1 }),
    'philodendron-black-cardinal': stalked('paddle', ['#3a2f33', '#2a2226', '#7a4a52'], 6, 44, { st: .3, sp: 60, w: 1.1, sc: '#5a2f3a' }),
    'philodendron-moonlight': stalked('lance', ['#c9e05a', '#9fc846', '#e9f2b0'], 7, 44, { st: .3, sp: 58, w: 2.2 }),
    'philodendron-ring-of-fire': stalked('zig', ['#4a8a50', '#e07a3a', '#f6d9a0'], 6, 50, { st: .3, sp: 54, w: 1.2, p: 'splash' }),
    'philodendron-florida-ghost': climber('deep', ['#e6eed8', '#5a9a58', '#cfe3b0'], 6, 24, { tc: '#a8524a', w: 1.1 }),
    'philodendron-florida-green': climber('deep', ['#4a9453', '#2f7545', '#cfe3b0'], 6, 24, { tc: '#a8524a', w: 1.1 }),
    'philodendron-florida-beauty': climber('deep', ['#3f8552', '#2a6544', '#f1ecc0'], 6, 24, { tc: '#a8524a', w: 1.1, p: 'splash' }),
    'oak-leaf-philodendron': climber('lobed', ['#4a9453', '#2f7545', '#cfe3b0'], 6, 25, { w: 1.1 }),
    'hairy-philodendron': climber('lobed', ['#3f8552', '#2a6544', '#cfe3b0'], 5, 26, { tc: '#c2453a', tw: 3.2, bare: false }),
    'philodendron-mayoi': climber('deep', ['#5aa257', '#3a8249', '#cfe3b0'], 7, 22, { w: 1.4, a0: 78 }),
    'philodendron-tortum': stalked('deep', ['#3f8a50', '#27663f', '#cfe3b0'], 5, 52, { st: .5, sp: 60, w: .55, nod: 10 }),
    'horsehead-philodendron': climber('fiddle', ['#4a9453', '#2f7545', '#cfe3b0'], 6, 26, { w: .7 }),
    'philodendron-burle-marx': herb('arrow', ['#4f9a58', '#337a48', '#cfe3b0'], { len: 19, n: 6, ht: 42, k: 1, w: .7, sp: 56 }),
    'philodendron-paraiso-verde': climber('arrow', ['#b5d44a', '#5a9a50', '#3f7d45'], 6, 28, { w: .75, p: 'dots' }),
    'philodendron-jose-buono': climber('paddle', ['#4f9a58', '#337a48', '#f1ecc0'], 5, 30, { w: .8, p: 'splash' }),
    'philodendron-melanochrysum': climber('lance', ['#2f4a3c', '#22382f', '#e3dca0'], 5, 30, { w: 2.2, p: 'veins', a0: 150, a1: 160, h: 56, topLeaf: false }),
    'philodendron-verrucosum': climber('heart', ['#2f5f47', '#234a39', '#b5d44a'], 5, 27, { p: 'veins', tc: '#a8524a' }),
    'philodendron-el-choco-red': stalked('heart', ['#2f5f47', '#7a3f45', '#e6ece4'], 4, 48, { p: 'veins', st: .36, sp: 56, nod: 22 }),
    'philodendron-glorious': climber('heart', ['#2f5f47', '#234a39', '#f1f4e4'], 5, 30, { p: 'veins', w: .8 }),
    'philodendron-splendid': climber('heart', ['#3a6a48', '#2a5240', '#d6e6a0'], 5, 31, { p: 'veins', w: 1 }),
    'philodendron-mamei': stalked('heart', ['#4f9a58', '#337a48', '#d5e3d6'], 5, 46, { p: 'splash', st: .34, sp: 62, nod: 24 }),
    'philodendron-plowmanii': stalked('heart', ['#5aa257', '#3a8249', '#e3efc6'], 4, 50, { p: 'melon', st: .3, sp: 60, nod: 26, w: 1.1 }),
    'philodendron-pastazanum': stalked('heart', ['#4a9453', '#2f7545', '#e3efc6'], 4, 52, { p: 'veins', st: .4, sp: 58, nod: 30, w: 1.15 }),
    'philodendron-mcdowell': stalked('heart', ['#3f8552', '#2a6544', '#f1f4e4'], 5, 54, { p: 'veins', st: .44, sp: 62, nod: 28, w: 1.2 }),
    'pigskin-philodendron': climber('heart', ['#5fa257', '#3f8249', '#cfe3b0'], 5, 26, { w: 1.15 }),
    'philodendron-billietiae': stalked('arrow', ['#4a9453', '#2f7545', '#cfe3b0'], 5, 58, { st: .46, sp: 46, w: .6, sc: '#f08a2a', sw: 2 }),
    'philodendron-atabapoense': climber('arrow', ['#3f8552', '#7a3f45', '#cfe3b0'], 6, 30, { w: .6 }),
    'philodendron-brandtianum': trailing('heart', ['#7a9a84', '#4a7a5c', '#dfe8e0'], { p: 'splash', len: 10, per: 2 }),
    'philodendron-grazielae': trailing('kerrii', ['#4a9453', '#2f7545', '#cfe3b0'], { len: 9, top: 20, per: 2, k: 5 }),
    'philodendron-rio': trailing('heart', ['#3f8a50', '#2c6c43', '#e3ebe2'], { p: 'center', per: 2 }),
    'philodendron-cream-splash': trailing('heart', ['#3f8a50', '#c9dc55', '#f3efcf'], { p: 'center' }),
    'philodendron-lupinum': trailing('heart', ['#3a5a48', '#2a463a', '#a8524a'], { p: 'veins', len: 10 }),
    'philodendron-golden-goddess': climber('lance', ['#d6e05a', '#b5cc46', '#eef2b0'], 6, 28, { w: 2 }),
    'philodendron-gigas': climber('lance', ['#3a5a40', '#2a463a', '#e9efe2'], 4, 34, { w: 2.4, p: 'mid', a0: 146, a1: 158, h: 58, topLeaf: false }),
    'philodendron-shangri-la': stalked('deep', ['#5aa257', '#3a8249', '#cfe3b0'], 9, 40, { st: .3, sp: 78, w: .8 }),
    'philodendron-hope': stalked('deep', ['#4a9655', '#2f7545', '#cfe3b0'], 7, 48, { st: .4, sp: 70, w: 1, nod: 20 }),
    'philodendron-super-atom': stalked('scallop', ['#3f8a50', '#27663f', '#cfe3b0'], 9, 34, { st: .25, sp: 80, w: 1.1 }),
    /* --- Monsteras and climbing relatives --- */
    'monstera-albo': { c: ['#3f9560', '#f4f1e2', '#f4f1e2'], parts: [fan('split', 5, 52, 54, { st: .42, nod: 14, e: 45 })] },
    'monstera-aurea': stalked('split', ['#3f9560', '#226647', '#e9d95a'], 5, 54, { st: .42, nod: 14, p: 'dots' }),
    'monstera-peru': climber('oval', ['#2f6e45', '#225539', '#8fb38a'], 7, 21, { p: 'veins', w: .9 }),
    'silver-monstera': trailing('lance', ['#9db8a8', '#6f9a84', '#2f6a45'], { w: 2.2, p: 'veins', len: 13 }),
    'shingle-plant': { c: ['#7fa894', '#2f6a45', '#dfe8e0'], parts: [columns([[50, 54, 9]], { c: ['#9a7a5a', '#8a6a4a', '#7a5a40'] }), along('heart', 9, 50, 13, { bare: true, a0: 30, a1: 24, lo: .05, taper: 0, p: 'center' })] },
    'monstera-standleyana': climber('lance', ['#3f8552', '#2a6544', '#f4f1e2'], 7, 24, { w: 1.8, p: 'dots', a0: 40, a1: 20 }),
    'monstera-pinnatipartita': climber('deep', ['#3f9560', '#226647', '#cfe3b0'], 5, 30, { w: 1.3 }),
    'monstera-obliqua': trailing('holey', ['#6fb35a', '#4a964c', '#cfe3b0'], { len: 16, top: 30, k: 3, w: 1.3, sc: '#5a9a4a' }),
    'monstera-esqueleto': climber('holey', ['#7fbf5a', '#5aa24c', '#cfe3b0'], 5, 32, { w: 1.2 }),
    'monstera-burle-marx-flame': stalked('deep', ['#2f7a48', '#1f5f3a', '#cfe3b0'], 4, 54, { st: .4, sp: 50, w: 1.2, nod: 8 }),
    'dragon-tail-rhaphidophora': climber('deep', ['#3f8a50', '#27663f', '#cfe3b0'], 5, 30, { w: .9, a0: 80 }),
    'shingling-rhaphidophora': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [columns([[50, 54, 9]], { c: ['#9a7a5a', '#8a6a4a', '#7a5a40'] }), along('oval', 9, 50, 14, { bare: true, a0: 34, a1: 26, lo: .05, taper: 0, w: 1.1 })] },
    'silver-amydrium': climber('split', ['#8fa8a0', '#6a8a82', '#dfe8e4'], 6, 22, { w: .9 }),
    /* --- More arrowhead plants --- */
    'white-butterfly-syngonium': stalked('arrow', ['#a9c98a', '#4f8f52', '#f1f4e4'], 7, 44, { p: 'center', st: .42, sp: 62 }),
    'syngonium-albo': stalked('arrow', ['#4f8f52', '#f4f1e2', '#f4f1e2'], 6, 46, { st: .42, sp: 58 }),
    'syngonium-mojito': stalked('arrow', ['#8fc06a', '#5a9a50', '#2f6a40'], 6, 46, { p: 'dots', st: .42, sp: 58 }),
    'syngonium-three-kings': stalked('arrow', ['#4f8f52', '#a9c98a', '#f1f4e4'], 6, 46, { p: 'splash', st: .42, sp: 58 }),
    'syngonium-pink-splash': stalked('arrow', ['#4f8f52', '#3a7545', '#ee9fbd'], 6, 46, { p: 'splash', st: .42, sp: 58 }),
    'syngonium-maria-allusion': stalked('arrow', ['#7a8a5a', '#5a7a4a', '#d98a8a'], 7, 42, { p: 'veins', st: .4, sp: 62 }),
    'syngonium-berry-allusion': stalked('arrow', ['#a9c98a', '#7fa86a', '#e07a9a'], 7, 42, { p: 'veins', st: .4, sp: 62 }),
    'syngonium-batik': stalked('arrow', ['#3f7d4a', '#2c6340', '#f1f4e4'], 6, 46, { p: 'veins', pw: .6, st: .42, sp: 58, w: 1.1 }),
    'velvet-syngonium': stalked('arrow', ['#2f5f47', '#234a39', '#e6ece4'], 6, 44, { p: 'mid', st: .4, sp: 56, w: .8 }),
    'red-arrow-syngonium': trailing('arrow', ['#3a4a3c', '#7a2f3a', '#a8485a'], { w: .7, len: 12 }),
    'syngonium-confetti': stalked('arrow', ['#9fcf7a', '#7fb46a', '#e98aa8'], 6, 46, { p: 'dots', st: .42, sp: 58 }),
    /* --- More anthuriums --- */
    'crystal-anthurium': stalked('heart', ['#3a6a4c', '#2a5240', '#f1f4e4'], 4, 52, { p: 'veins', st: .42, sp: 50, nod: 24, w: .95 }),
    'anthurium-magnificum': stalked('heart', ['#2f5f47', '#234a39', '#dfe8c8'], 3, 58, { p: 'veins', st: .44, sp: 40, nod: 22, w: 1.1, sw: 2.4 }),
    'queen-anthurium': stalked('lance', ['#2c4a3c', '#1f3a30', '#e6ece4'], 3, 66, { p: 'veins', st: .6, sp: 26, nod: 158, w: 2.4, e: 1 }),
    'king-anthurium': stalked('ribbon', ['#4a9453', '#2f7545', '#2f6a40'], 3, 64, { p: 'bands', st: .62, sp: 30, nod: 160, w: 1.9, e: 1 }),
    'anthurium-regale': stalked('heart', ['#3f7d4a', '#2c6340', '#f1f4e4'], 3, 60, { p: 'veins', pw: 1.5, st: .4, sp: 36, nod: 20, w: 1 }),
    'anthurium-forgetii': stalked('oval', ['#3a6a4c', '#2a5240', '#e6ece4'], 4, 50, { p: 'veins', st: .44, sp: 50, nod: 24, w: 1.2 }),
    'anthurium-fingers': stalked('deep', ['#4a9453', '#2f7545', '#cfe3b0'], 5, 54, { st: .48, sp: 56, w: 1.3, nod: 20 }),
    'birds-nest-anthurium': tuft('ribbon', ['#3f8a50', '#27663f', '#b9d6a2'], 9, 60, 50, { p: 'mid', e: 40, w: 1.4 }),
    'strap-leaf-anthurium': { c: DEEP, parts: [vines('sword', 30, { k: 2, w: .9, end: 100, swing: 6, p: 'mid' }), fan('sword', 3, 40, 22, { w: .9 })] },
    'pigtail-anthurium': { c: DEEP, parts: [fan('lance', 7, 60, 40, { st: .3, w: 1.8, e: 32, p: 'mid' }), blooms('spathe', '#e0452f', [[38, 26, -10], [62, 22, 10]], { r: 4.4, stem: [50, 66], c2: '#f08a2a' })] },
    'white-anthurium': { c: DEEP, parts: [fan('heart', 5, 58, 44, { st: .42, nod: 14, w: .85 }), blooms('spathe', '#fbf9ef', [[40, 22, -14], [63, 18, 12]], { r: 5, stem: [50, 66], c2: '#f2d66b' })] },
    'pink-anthurium': { c: DEEP, parts: [fan('heart', 5, 58, 44, { st: .42, nod: 14, w: .85 }), blooms('spathe', '#f08aa8', [[38, 24, -12], [60, 16, 8], [66, 32, 16, .8]], { r: 5, stem: [50, 66], c2: '#f6e3a0' })] },
    'anthurium-luxurians': stalked('heart', ['#2f4a3c', '#22382f', '#5a7a5c'], 4, 46, { p: 'melon', pw: 1.3, st: .36, sp: 56, nod: 24, w: 1.05 }),
    'anthurium-ace-of-spades': stalked('heart', ['#3a2f33', '#2a2226', '#c9a3a0'], 4, 50, { p: 'veins', st: .42, sp: 52, nod: 24 }),
    /* --- Other aroids --- */
    'peace-lily-sensation': { c: DEEP, parts: [fan('oval', 6, 44, 58, { e: 44, w: .8, p: 'veins', st: .25 }), blooms('spathe', '#fbf9ef', [[50, 20, 4]], { r: 6, stem: [50, 66], c2: '#e9dc9a' })] },
    'peace-lily-domino': { c: ['#3c8552', '#245f3f', '#f4f1e2'], parts: [fan('oval', 7, 58, 42, { e: 30, w: .7, p: 'dots', st: .2 }), blooms('spathe', '#fbf9ef', [[41, 20, -8], [61, 27, 10]], { r: 5, stem: [50, 66], c2: '#e9dc9a' })] },
    'zenzi-zz-plant': { c: ['#2f7a48', '#1f5f3a', '#cfe3b0'], parts: [bush('fat', 4, 26, 36, 10, { k: 5, w: 1.1, sw: 3, open: 56, fall: .1 })] },
    'homalomena-emerald-gem': stalked('heart', ['#3f8a50', '#27663f', '#b9d6a2'], 8, 40, { st: .4, sp: 70, w: .9, nod: 18 }),
    'homalomena-selby': stalked('oval', ['#5a9a58', '#2f6a45', '#c9dc8a'], 8, 38, { p: 'splash', st: .36, sp: 70 }),
    'dumb-cane-camille': { c: ['#eef0c8', '#3f8a50', '#3f8a50'], parts: [trunk(12, { w: 4, c: '#7fa55f', c2: '#5d8a4a', style: 'cane' }), fan('paddle', 6, 68, 38, { p: 'edge', at: [50, 58], e: 32, w: .85, in: .8 })] },
    'dumb-cane-tropic-snow': { c: ['#3f8a50', '#27663f', '#e6efc6'], parts: [trunk(22, { w: 5, c: '#7fa55f', c2: '#5d8a4a', style: 'cane' }), fan('paddle', 7, 70, 42, { p: 'splash', at: [50, 48], e: 36, w: .9 })] },
    'dumb-cane-reflector': { c: ['#2f6e45', '#225539', '#c9e05a'], parts: [trunk(14, { w: 4, c: '#7fa55f', c2: '#5d8a4a', style: 'cane' }), fan('paddle', 6, 68, 40, { p: 'dots', at: [50, 56], e: 34, w: .85 })] },
    'dumb-cane-sterling': { c: ['#2f6e45', '#225539', '#f1f4e4'], parts: [trunk(14, { w: 4, c: '#7fa55f', c2: '#5d8a4a', style: 'cane' }), fan('paddle', 6, 68, 40, { p: 'veins', at: [50, 56], e: 34, w: .8 })] },
    'voodoo-lily': { c: G, parts: [trunk(34, { w: 3.4, c: '#8a9a7a', c2: '#5a4a4a', style: 'cane' }), fan('deep', 7, 100, 26, { at: [50, 34], w: .9, e: 24 })] },
    /* --- More alocasias, taros and caladiums --- */
    'alocasia-silver-dragon': stalked('heart', ['#b9cfc4', '#9ab5a8', '#3d6a55'], 4, 46, { p: 'veins', pw: 1.5, st: .36, sp: 50, nod: 26, w: .95 }),
    'alocasia-red-secret': stalked('oval', ['#8a5a5f', '#6a3f4a', '#3a2a30'], 4, 44, { p: 'veins', pw: 1.5, st: .36, sp: 50, nod: 26, w: 1.2 }),
    'alocasia-maharani': stalked('heart', ['#7f9a90', '#5f7f76', '#d6e2dc'], 5, 40, { p: 'veins', st: .34, sp: 56, nod: 26, w: .9 }),
    'alocasia-melo': stalked('heart', ['#6f8f80', '#4f7566', '#2f4a40'], 4, 40, { p: 'melon', pw: 1.3, st: .3, sp: 56, nod: 28, w: 1.05 }),
    'alocasia-nebula': stalked('arrow', ['#9fb0b0', '#7f9494', '#4a5a5c'], 4, 48, { p: 'veins', st: .36, sp: 46, nod: 24, w: 1.2 }),
    'alocasia-azlanii': stalked('arrow', ['#3a2f3a', '#2a2230', '#d95a8a'], 4, 44, { p: 'veins', st: .36, sp: 46, nod: 24, w: 1.2 }),
    'alocasia-sanderiana': stalked('zig', ['#2f5f47', '#234a39', '#f1f4e4'], 4, 58, { p: 'mid', st: .36, sp: 44, nod: 22, w: 1.3 }),
    'alocasia-lauterbachiana': stalked('zig', ['#3f6a4a', '#6a3f55', '#8a5a6a'], 6, 60, { st: .3, sp: 36, nod: 6, w: .8, sc: '#6a4a55' }),
    'alocasia-stingray': { c: ['#5aa85e', '#3a8a4c', '#cfe3b0'], parts: [fan('heart', 4, 44, 56, { st: .56, e: 48, nod: 40, sw: 2.6 }), blooms('dot', '#3a8a4c', [], {}), fan('needle', 4, 44, 66, { st: .5, e: 56, nod: 40, w: 1.4 })] },
    'alocasia-portodora': stalked('scallop', ['#4f9a58', '#337a48', '#cfe3b0'], 4, 62, { st: .5, sp: 34, nod: -4, sw: 3, w: 1.2, sc: '#7a4a5a' }),
    'alocasia-wentii': stalked('heart', ['#3f7d4a', '#7a4a5a', '#cfe3b0'], 5, 52, { st: .46, sp: 50, nod: 30, sw: 2.2, p: 'mid' }),
    'alocasia-regal-shields': stalked('heart', ['#3a4f40', '#2a3a30', '#8a5a6a'], 4, 58, { st: .46, sp: 40, nod: 10, sw: 2.6, p: 'veins', w: 1.1 }),
    'alocasia-sarian': stalked('arrow', ['#3f8552', '#2a6544', '#f1f4e4'], 4, 62, { p: 'veins', st: .5, sp: 40, nod: 14, w: 1, sc: '#b9b08a', sw: 2.4 }),
    'alocasia-jacklyn': stalked('lobed', ['#5aa257', '#2f5f45', '#2f5f45'], 4, 54, { p: 'veins', st: .44, sp: 46, nod: 18, sc: '#8a7a5a', sw: 2 }),
    'alocasia-pink-dragon': stalked('arrow', ['#2f5f47', '#234a39', '#e6ece4'], 4, 58, { p: 'veins', st: .5, sp: 40, nod: 18, sc: '#e98aa8', sw: 2.6 }),
    'alocasia-bambino': stalked('arrow', ['#2f5f47', '#234a39', '#f1f4e4'], 6, 40, { p: 'mid', st: .36, sp: 50, nod: 18, w: .7 }),
    'alocasia-tiny-dancers': stalked('kerrii', ['#5aa85e', '#3a8a4c', '#cfe3b0'], 7, 52, { st: .78, sp: 46, nod: 0, sw: 1.3, w: .7 }),
    'buddhas-hand-alocasia': stalked('heart', ['#4a9a55', '#2f7a45', '#cfe3b0'], 7, 44, { st: .5, sp: 54, nod: 8, w: .8, p: 'mid' }),
    'black-magic-taro': stalked('heart', ['#3a2f3a', '#2a2230', '#5a4a5c'], 4, 58, { st: .56, sp: 44, nod: 96, sw: 2.4, sc: '#3a2a35' }),
    'mojito-taro': stalked('heart', ['#7fbf5a', '#5aa24c', '#2a2230'], 4, 58, { st: .56, sp: 44, nod: 96, sw: 2.4, p: 'dots' }),
    'mickey-mouse-taro': stalked('arrow', ['#3f8552', '#2a6544', '#f4f1e2'], 4, 54, { st: .5, sp: 44, nod: 60, p: 'splash', w: 1.2 }),
    'angel-wings-caladium': stalked('arrow', ['#3f8552', '#2a6544', '#f4f1e2'], 5, 52, { st: .44, sp: 48, nod: 26, p: 'veins', pw: 1.8, w: 1.1 }),
    'white-christmas-caladium': stalked('heart', ['#f1f4ea', '#e3ead8', '#3f8a50', '#3f8a50'], 5, 48, { p: 'edge', p2: 'veins', st: .46, sp: 54, nod: 24 }),
    'red-flash-caladium': stalked('heart', ['#4f8f52', '#3a7545', '#d8342f', '#f6b8c5'], 5, 50, { p: 'center', p2: 'dots', st: .46, sp: 54, nod: 24 }),
    'miss-muffet-caladium': stalked('heart', ['#c9e08a', '#a9cc6a', '#c2456a'], 6, 38, { p: 'dots', st: .4, sp: 60, nod: 24 }),
    'strap-leaf-caladium': stalked('arrow', ['#ee8fb0', '#e0709a', '#f6d5dc', '#4f9a58'], 7, 40, { p: 'edge', st: .4, sp: 62, nod: 20, w: .8, in: .8, c: 1 }),
    /* --- More Chinese evergreens --- */
    'aglaonema-silver-bay': stalked('oval', ['#3f8552', '#2a6544', '#c9d9cc'], 8, 42, { p: 'center', st: .22, sp: 62, w: .95 }),
    'aglaonema-maria': stalked('lance', ['#2f6e45', '#225539', '#a9c9a8'], 8, 42, { p: 'bands', st: .22, sp: 60, w: 2 }),
    'aglaonema-silver-queen': stalked('lance', ['#b9cdb8', '#9ab89a', '#2f6e45'], 8, 44, { p: 'dots', st: .22, sp: 56, w: 1.7 }),
    'aglaonema-cutlass': stalked('sword', ['#b9cdb8', '#9ab89a', '#2f6e45'], 9, 46, { p: 'mid', st: .16, sp: 60, w: 1 }),
    'aglaonema-pink-dalmatian': stalked('oval', ['#3f8552', '#2a6544', '#f08aa8'], 7, 42, { p: 'dots', st: .24, sp: 60, w: .9 }),
    'aglaonema-lady-valentine': stalked('oval', ['#f29ab5', '#e07a9a', '#3f8552'], 7, 42, { p: 'dots', st: .24, sp: 60, w: .9 }),
    'aglaonema-creta': stalked('oval', ['#5a9a50', '#3a7a45', '#d8455a', '#d8455a'], 7, 42, { p: 'edge', p2: 'mid', st: .24, sp: 60, w: .85, in: .78, c: 1 }),
    'aglaonema-tricolor': stalked('oval', ['#3f8552', '#a9cf8a', '#f1f4e4'], 7, 40, { p: 'splash', st: .24, sp: 60, w: .85 }),
    'aglaonema-snow-white': stalked('oval', ['#eef0e0', '#dfe6cc', '#3f8552'], 7, 42, { p: 'dots', st: .24, sp: 60, w: .9 }),
    'aglaonema-wishes': stalked('oval', ['#3a6a48', '#2a5240', '#f08aa8'], 7, 42, { p: 'veins', st: .24, sp: 60, w: .9 }),
    'aglaonema-red-zircon': stalked('oval', ['#e0607a', '#3f8552', '#f6b8c5'], 7, 42, { p: 'splash', st: .24, sp: 60, w: .9 }),
    'aglaonema-spring-snow': stalked('oval', ['#3f8552', '#2a6544', '#f1f4e4'], 8, 42, { p: 'splash', st: .22, sp: 62, w: .8 }),
    'aglaonema-chocolate': stalked('oval', ['#3a3a33', '#2a2a26', '#e07a9a'], 7, 42, { p: 'veins', st: .24, sp: 60, w: .9 }),
    'aglaonema-golden-madonna': stalked('oval', ['#e6dc6a', '#c9c84a', '#3f8552'], 7, 42, { p: 'dots', st: .24, sp: 60, w: .85 }),
    'aglaonema-stripes': stalked('oval', ['#2f6e45', '#225539', '#e6ece4'], 7, 44, { p: 'bands', st: .24, sp: 58, w: .9 }),
    'aglaonema-key-lime': stalked('oval', ['#a9cf4f', '#3f8552', '#e2efb4'], 7, 42, { p: 'center', st: .24, sp: 60, w: .9 }),
    /* --- More calatheas and prayer plants --- */
    'calathea-makoyana': stalked('oval', ['#b9d9a0', '#9fc88a', '#2f6e45'], 6, 44, { p: 'dots', st: .4, sp: 58, w: 1.1, sc: '#a8524a' }),
    'calathea-dottie': stalked('round', ['#2a3a33', '#1f2d28', '#e0558a', '#e0558a'], 5, 44, { p: 'center', p2: 'mid', st: .42, sp: 56, w: 1.05, sc: '#8a4a5c' }),
    'calathea-rosy': stalked('round', ['#f08aa8', '#e0709a', '#2f6e4c'], 5, 44, { p: 'edge', st: .42, sp: 56, w: 1.05, sc: '#8a4a5c', in: .78, c: 1 }),
    'calathea-corona': stalked('round', ['#c9dcc0', '#b0cca8', '#2f6e4c'], 5, 44, { p: 'edge', st: .42, sp: 56, w: 1.05, in: .8, c: 1 }),
    'calathea-illustris': stalked('round', ['#5a9a68', '#3a7a55', '#f6c3d4'], 5, 44, { p: 'veins', st: .42, sp: 56, w: 1.05, sc: '#8a4a5c' }),
    'calathea-network': stalked('oval', ['#9fcf6a', '#7fb858', '#2f6e45'], 7, 44, { p: 'bands', st: .4, sp: 52, w: .85 }),
    'jungle-velvet-calathea': stalked('oval', ['#2f5f47', '#234a39', '#8fc06a'], 6, 48, { p: 'veins', pw: 1.4, st: .4, sp: 54, w: .95, sc: '#7a3f55' }),
    'calathea-beauty-star': stalked('lance', ['#2f6e4c', '#25573f', '#f6c3d4'], 7, 50, { p: 'veins', st: .34, sp: 48, w: 1.9 }),
    'calathea-freddie': stalked('oval', ['#a9d08a', '#8fc076', '#2f6e45'], 8, 40, { p: 'veins', st: .36, sp: 60, w: .75 }),
    'calathea-vittata': stalked('oval', ['#5aa257', '#3a8249', '#f1f4e4'], 8, 40, { p: 'bands', st: .36, sp: 60, w: .75 }),
    'calathea-maui-queen': stalked('oval', ['#2f6e4c', '#25573f', '#d6e6a0'], 7, 42, { p: 'center', st: .36, sp: 58, w: .8 }),
    'calathea-white-star': stalked('oval', ['#e6efe0', '#d0e0cc', '#2f6e45'], 6, 50, { p: 'veins', st: .36, sp: 50, w: .9, sc: '#c98aa0' }),
    'calathea-misto': stalked('oval', ['#2f6e4c', '#25573f', '#a9d09a'], 7, 40, { p: 'center', st: .36, sp: 60, w: .7 }),
    'calathea-flamestar': stalked('round', ['#2f6e4c', '#25573f', '#d6e66a', '#e6efe0'], 5, 46, { p: 'center', p2: 'bands', st: .42, sp: 56, w: 1 }),
    'calathea-leopardina': stalked('oval', ['#b9d98a', '#9fc876', '#2f6e45'], 8, 40, { p: 'dots', st: .36, sp: 60, w: .7 }),
    'eternal-flame-calathea': plus(stalked('oval', ['#2f5f47', '#5a3f4a', '#8fb38a'], 7, 40, { p: 'veins', st: .34, sp: 62, w: .8 }), flS('up', '#f08a1a', [[42, 22, -8], [58, 18, 8]], 5, { sc: '#7a3f4a' })),
    'calathea-fusion-yellow': stalked('oval', ['#e6e08a', '#3f8552', '#f4f1c8'], 6, 44, { p: 'splash', st: .36, sp: 56 }),
    'cigar-calathea': stalked('paddle', ['#5aa257', '#3a8249', '#cfe3b0'], 4, 62, { p: 'veins', st: .5, sp: 34, w: .9, nod: 6, sw: 2.4 }),
    'stromanthe-magic-star': stalked('lance', ['#2f6e4c', '#25573f', '#f1f4e4'], 7, 54, { p: 'dots', st: .3, sp: 48, w: 1.9, sc: '#8a4a5c' }),
    'ctenanthe-amagris': stalked('oval', ['#b9cdb8', '#9ab89a', '#2f6e45'], 8, 38, { p: 'veins', st: .36, sp: 62, w: .8 }),
    'golden-mosaic-ctenanthe': stalked('oval', ['#4f9a58', '#337a48', '#e9d95a'], 7, 46, { p: 'splash', st: .44, sp: 54, w: .8 }),
    'grey-star-ctenanthe': stalked('lance', ['#a9bdb0', '#86a094', '#2f5f47'], 7, 54, { p: 'veins', st: .34, sp: 46, w: 1.9, sc: '#7a3f55' }),
    'rabbits-foot-prayer-plant': stalked('oval', ['#7fb86a', '#5fa052', '#3a5a30'], 7, 42, { p: 'dots', st: .3, sp: 72, w: 1.05, nod: 20 }),
    'black-prayer-plant': stalked('oval', ['#3a4a40', '#2a3a33', '#c9d9cc'], 7, 42, { p: 'veins', st: .3, sp: 72, w: 1.05, nod: 20 }),
    'variegated-prayer-plant': stalked('oval', ['#6aa65a', '#4a8a4c', '#f4f1e2'], 7, 42, { p: 'splash', st: .3, sp: 72, w: 1.05, nod: 20 }),
    'calathea-silver-plate': stalked('oval', ['#c9d9cc', '#b0c8b8', '#2f6e4c'], 6, 40, { p: 'edge', st: .38, sp: 58, w: .95, in: .8, c: 1, sc: '#7a3f55' }),
    /* --- More hoyas and dischidias --- */
    'hoya-australis': plus(trailing('round', ['#5aa257', '#3a8249', '#cfe3b0'], { len: 12, sc: '#7a6a4a' }), fl('umbel', '#fbf9ef', [[66, 44]], 6, { c2: '#c9455a' })),
    'hoya-lisa': trailing('oval', ['#5aa257', '#3a8249', '#f1ecc0'], { p: 'center', len: 13, sc: '#c98a9a' }),
    'miniature-wax-plant': plus(trailing('lance', ['#4f9a58', '#337a48', '#cfe3b0'], { w: 2, len: 8, per: 2, k: 6, top: 18 }), { h: 'blooms', kind: 'umbel', c: '#fbf9ef', c2: '#b8457a', r: 4.4, front: true, pts: [[16, 104], [84, 98]] }),
    'hoya-obovata': trailing('round', ['#3f8552', '#2a6544', '#e3ebe4'], { p: 'dots', len: 14, w: 1.1, sc: '#7a6a4a' }),
    'hoya-kerrii-variegata': { c: ['#5fa257', '#3f8249', '#f3edc4'], parts: [fan('kerrii', 2, 20, 38, { e: 30, w: 1.05, p: 'edge' })] },
    'hoya-krimson-princess': { c: ['#4f8f5a', '#33704a', '#f4dfd6'], parts: [fan('fat', 5, 62, 32, { w: .8, st: .25, p: 'center' }), vines('fat', 13, { k: 4, w: .85, p: 'center', sc: '#d98aa0' })] },
    'hoya-chelsea': trailing('kerrii', DEEP, { len: 12, p: 'mid', sc: '#7a6a4a', w: 1.1 }),
    'hoya-krinkle-8': trailing('scallop', DEEP, { len: 12, sc: '#7a6a4a', w: .8 }),
    'hoya-wayetii': trailing('lance', ['#4f8f5a', '#7a3f45', '#cfe3b0'], { w: 1.5, len: 15, per: 2, p: 'edge', sc: '#7a6a4a' }),
    'hoya-kentiana': trailing('needle', ['#4f8f5a', '#7a3f45', '#cfe3b0'], { w: 4, len: 18, per: 2, k: 5, sc: '#7a6a4a' }),
    'hoya-macrophylla': trailing('oval', ['#3f8552', '#2a6544', '#f1ecc0'], { p: 'melon', len: 16, k: 3, w: .95, sc: '#7a6a4a' }),
    'hoya-latifolia': trailing('heart', ['#3f8552', '#2a6544', '#cfe3b0'], { p: 'melon', len: 18, k: 3, w: 1.1, sc: '#7a6a4a' }),
    'hoya-callistophylla': trailing('lance', ['#8fc06a', '#6fa858', '#2f5f45'], { p: 'veins', len: 17, k: 3, w: 2.2, sc: '#7a6a4a' }),
    'fishtail-hoya': { c: ['#5aa257', '#3a8249', '#2f6a40'], parts: [bush('tri', 3, 40, 34, 13, { k: 3, p: 'veins', open: 80, sw: 1.2, tip: false }), vines('tri', 12, { k: 5, p: 'veins', swing: 80 })] },
    'hoya-curtisii': trailing('tri', ['#6f9a84', '#4a7a66', '#dfe8e0'], { p: 'dots', len: 7, top: 14, per: 2, k: 7, n: 7 }),
    'hoya-mathilde': plus(trailing('round', ['#4f8f5a', '#33704a', '#dfe8e0'], { p: 'dots', len: 9, per: 2, k: 5 }), fl('umbel', '#fbf9ef', [[66, 46]], 5, { c2: '#e0709a' })),
    'hoya-krohniana': trailing('heart', ['#4f8f5a', '#33704a', '#e6eee8'], { p: 'splash', len: 8, per: 2, k: 6, top: 18 }),
    'hoya-lacunosa': plus(trailing('oval', ['#3f7d4a', '#2c6340', '#cfe3b0'], { len: 9, per: 2, k: 6, w: .8, top: 20 }), fl('umbel', '#fbf9ef', [[34, 46]], 4.4, { c2: '#f2d66b' })),
    'hoya-burtoniae': trailing('fat', ['#6a8a5c', '#8a5a4a', '#cfe3b0'], { len: 9, per: 2, k: 6, w: .9, top: 20, sc: '#8a5a4a' }),
    'hoya-sunrise': trailing('oval', ['#a8524a', '#5a8a50', '#e9a38a'], { len: 11, per: 2, k: 5, w: .7, p: 'mid', sc: '#8a4a3a' }),
    'hoya-rebecca': plus(trailing('oval', ['#7a8a5c', '#8a5a5a', '#cfe3b0'], { len: 10, per: 2, k: 5, w: .8, p: 'veins' }), fl('umbel', '#f08aa8', [[66, 46]], 4.6, { c2: '#f2d66b' })),
    'hoya-serpens': trailing('round', ['#3f7d4a', '#2c6340', '#cfe3b0'], { len: 5.5, top: 12, per: 2, k: 8, n: 7 }),
    'hoya-retusa': { c: ['#5aa257', '#3a8249', '#fbf9ef'], parts: [fountain(9, 84, 22, { w: 1, curl: 60, even: true }), vines('needle', 12, { k: 8, per: 2, sw: .9, w: 2.4, end: 112, step: 10, swing: 110 }), { h: 'blooms', kind: 'star', c: '#fbf9ef', c2: '#c9455a', r: 2.6, front: true, pts: [[20, 96], [82, 104]] }] },
    'shooting-star-hoya': { c: DEEP, parts: [bush('lance', 3, 30, 46, 20, { k: 2, w: 1.5, open: 64, sw: 1.8, sc: '#6a7a4a' }), { h: 'blooms', kind: 'up', c: '#fbf9ef', c2: '#f2c83a', r: 2.6, pts: [[62, 44, 150], [68, 40, 110], [66, 48, 190], [58, 40, 60]] }, blooms('dot', '#f2c83a', [[64, 43]], { r: 2.2 })] },
    'hoya-imperialis': plus(trailing('lance', ['#4f9a58', '#337a48', '#cfe3b0'], { w: 1.6, len: 18, k: 3, sc: '#7a6a4a' }), fl('five', '#a8323f', [[64, 44], [72, 54]], 5.5, { c2: '#fbf9ef' })),
    'hoya-pachyclada': { c: ['#7fae7a', '#5a9060', '#c96a6a'], parts: [bush('fat', 3, 40, 34, 17, { k: 2, w: 1.1, open: 70, sw: 3, p: 'edge', in: .86, sc: '#9a8a6a' })] },
    'hoya-memoria': plus(trailing('lance', ['#4f8f5a', '#33704a', '#dfe8e0'], { w: 1.6, p: 'dots', len: 11, per: 2, k: 5 }), fl('umbel', '#e0709a', [[34, 46]], 4.4, { c2: '#f6c3d4' })),
    'string-bean-hoya': trailing('finger', ['#4f8f5a', '#33704a', '#cfe3b0'], { w: 1.2, len: 17, per: 2, k: 4, sc: '#7a6a4a' }),
    'hoya-cumingiana': { c: ['#5aa257', '#3a8249', '#f2d66b'], parts: [bush('round', 4, 60, 46, 7, { k: 6, open: 80, sw: 1.2, fall: .1, tip: false }), fl('umbel', '#f2d66b', [[30, 40]], 4, { c2: '#a8323f' })] },
    'hoya-fitchii': trailing('oval', ['#6fb35a', '#4a964c', '#2f6a40'], { p: 'veins', len: 14, k: 4, w: .8, sc: '#7a6a4a' }),
    'hoya-finlaysonii': trailing('lance', ['#9fcf7a', '#7fb46a', '#2f5f45'], { p: 'veins', pw: 1.5, len: 18, k: 3, w: 2.4, sc: '#7a6a4a' }),
    'hoya-caudata': trailing('oval', ['#5a6a52', '#7a4a4a', '#dfe8e0'], { p: 'splash', len: 14, k: 4, w: .9, sc: '#7a4a4a' }),
    'hoya-royal-hawaiian-purple': plus(trailing('lance', ['#3f7d52', '#2a6044', '#dfe6d8'], { w: 1.5, p: 'dots', len: 15, sc: '#6a5a4a' }), fl('umbel', '#5a2f4a', [[67, 44]], 6.5, { c2: '#e9a3b8' })),
    'hoya-splash': trailing('lance', ['#3f7d52', '#2a6044', '#eef2ea'], { w: 1.6, p: 'splash', len: 15, per: 2, sc: '#6a5a4a' }),
    'million-hearts': trailing('kerrii', ['#5aa257', '#3a8249', '#cfe3b0'], { len: 5, top: 12, per: 2, k: 9, n: 7 }),
    'watermelon-dischidia': trailing('oval', ['#5a9a68', '#3a7a55', '#dfeadc'], { p: 'melon', len: 9, per: 2, k: 6, top: 18 }),
    /* --- More peperomias --- */
    'variegated-baby-rubber-plant': { c: ['#4f9a58', '#337a48', '#f1ecc0'], parts: [bush('fat', 4, 40, 36, 16, { k: 2, sw: 2.4, open: 62, p: 'edge' })] },
    'red-edge-peperomia': { c: ['#3f8552', '#2a6544', '#a8323f'], parts: [bush('fat', 4, 44, 36, 18, { k: 2, sw: 2.4, open: 60, p: 'edge', w: .8, in: .86, sc: '#8a3a3a' })] },
    'peperomia-ginny': { c: ['#7fae7a', '#5a9060', '#ee8fa8', '#f1ecc0'], parts: [bush('fat', 4, 44, 36, 18, { k: 2, sw: 2.4, open: 60, p: 'edge', p2: 'mid', w: .8, sc: '#c96a7a' })] },
    'happy-bean': { c: ['#8fc85a', '#6aa84c', '#3f7d45'], parts: [bush('finger', 5, 40, 40, 13, { k: 4, w: 1.5, open: 40, sw: 1.8, fall: .15 })] },
    'ruby-glow-peperomia': { c: ['#6a9a5c', '#a8323f', '#c96a6a'], parts: [bush('fat', 5, 44, 38, 11, { k: 3, w: .7, open: 44, sw: 2, sc: '#a8323f', fall: .15 })] },
    'prayer-pepper': { c: ['#8fbf6a', '#6fa858', '#3f7d45'], parts: [trunk(10, { w: 3.4, c: '#9a8a6a' }), fan('wing', 9, 80, 26, { at: [50, 60], w: .5, e: 22, p: 'mid' })] },
    'columnar-peperomia': { c: ['#7fb06a', '#5f9a58', '#cfe3b0'], parts: [columns([[36, 22, 6, -18], [44, 30, 6, -6], [52, 34, 6, 4], [61, 26, 6, 14]], { rings: 3.2, c: ['#7fb06a', '#6aa05c', '#4f8a48'] })] },
    'trailing-jade': trailing('round', ['#5aa85e', '#3a8a4c', '#d6ecbc'], { len: 6.5, top: 14, per: 2, k: 7, n: 7 }),
    'red-log-peperomia': { c: ['#5a8a5c', '#a8424a', '#cfe3b0'], parts: [bush('round', 5, 40, 42, 7, { k: 5, open: 76, sw: 2, sc: '#a8424a', fall: .15 })] },
    'felted-peperomia': herb('heart', ['#a9bdb0', '#8aa594', '#e6eee8'], { len: 17, n: 4, ht: 34, k: 1, sp: 50 }),
    'cupid-peperomia': trailing('heart', ['#6fb35a', '#4a964c', '#f1ecc0'], { p: 'edge', len: 9, per: 2, k: 5, sc: '#c98a9a' }),
    'cypress-peperomia': trailing('oval', ['#5aa257', '#3a8249', '#cfe3b0'], { len: 8, per: 2, k: 6, w: .8, sc: '#a8524a', top: 20 }),
    'ruby-cascade-peperomia': trailing('round', ['#4f8f5a', '#7a2f45', '#cfe3b0'], { len: 6, top: 13, per: 2, k: 8, n: 7, sc: '#a8324a' }),
    'beetle-peperomia': trailing('oval', ['#3f7d4a', '#2c6340', '#a9d09a'], { p: 'two', len: 9, per: 2, k: 6, sc: '#a8524a', top: 20 }),
    'pixie-lime-peperomia': herb('oval', ['#b5d44a', '#8fc04c', '#e2efb4'], { len: 13, n: 6, ht: 30, k: 2, sp: 56, p: 'mid' }),
    'frost-peperomia': { c: ['#b9cdc4', '#9ab8a8', '#3a6a4c'], parts: [fan('heart', 9, 84, 27, { p: 'melon', st: .34, e: 25, sc: '#c98a8a', w: .9, nod: 14 })] },
    'red-ripple-peperomia': { c: ['#7a2f3f', '#5a2230', '#3a1a24'], parts: [fan('heart', 9, 84, 27, { p: 'melon', st: .34, e: 25, sc: '#c96a7a', w: .9, nod: 14 }), blooms('dot', '#e9e2b8', [[44, 30], [56, 26]], { r: 1.3, stem: [50, 60], sc: '#e9e2b8', sw: 1.8 })] },
    'peperomia-piccolo-banda': stalked('round', ['#b9cfb0', '#9ab89a', '#5a2f45'], 8, 38, { p: 'melon', pw: 1.2, st: .42, sp: 72, sc: '#c96a7a', nod: 22 }),
    'peperomia-rana-verde': stalked('round', ['#4a9a55', '#2f7a45', '#2a5f3a'], 8, 36, { p: 'melon', st: .4, sp: 74, sc: '#8fb86a', nod: 22 }),
    'ivy-leaf-peperomia': { c: ['#a9bdb0', '#86a094', '#3a5a4c'], parts: [fan('heart', 9, 84, 30, { p: 'veins', st: .4, e: 27, sc: '#c98a8a', nod: 16 })] },
    'peperomia-napoli-nights': { c: ['#8f9aa0', '#6f7f8a', '#3a3f4c'], parts: [fan('heart', 8, 80, 31, { p: 'veins', st: .4, e: 28, sc: '#7a5a6a', nod: 16, w: .85 })] },
    'taco-leaf-peperomia': { c: ['#8fc85a', '#6aa84c', '#3f7d45'], parts: [bush('wing', 5, 40, 40, 12, { k: 4, w: .45, open: 44, sw: 1.8, fall: .15 })] },
    'peperomia-quadrifolia': trailing('round', ['#6fae6a', '#4f9258', '#cfe3b0'], { len: 8, top: 16, per: 2, k: 5, w: 1.1, p: 'mid' }),
    'raindrop-peperomia-variegata': stalked('heart', ['#4a9a58', '#2f7a48', '#f1ecc0'], 6, 44, { st: .48, sp: 62, w: .82, nod: 24, p: 'edge' }),
    /* --- More begonias --- */
    'iron-cross-begonia': stalked('wing', ['#6fae5a', '#4f9048', '#5a2f2a', '#5a2f2a'], 6, 42, { p: 'center', st: .34, sp: 70, w: 1.4, sc: '#a85a6a', nod: 20 }),
    'escargot-begonia': { c: ['#8fa894', '#3f5a4a', '#c9d6cc'], parts: [fan('round', 6, 70, 40, { p: 'melon', pw: 1.6, st: .34, e: 34, w: 1.1, sc: '#a85a6a', nod: 22 })] },
    'fireworks-begonia': stalked('wing', ['#c9c3d6', '#a8a0c0', '#5a2f5f', '#3a2a40'], 6, 44, { p: 'edge', p2: 'veins', st: .34, sp: 70, w: 1.4, sc: '#a85a6a', nod: 20, in: .8 }),
    'jurassic-begonia': stalked('wing', ['#3f6a4a', '#2c5540', '#e0558a', '#c9d6cc'], 6, 44, { p: 'center', p2: 'dots', st: .34, sp: 70, w: 1.4, sc: '#a85a6a', nod: 20 }),
    'red-kiss-begonia': stalked('round', ['#c2343f', '#a82a35', '#2a2226'], 6, 40, { p: 'edge', st: .34, sp: 70, w: 1.1, sc: '#8a3a4a', nod: 20, in: .5 }),
    'beefsteak-begonia': plus(stalked('round', ['#3f6a4a', '#7a2f3a', '#cfe3b0'], 8, 38, { st: .4, sp: 78, w: 1.15, sc: '#a85a6a', nod: 24 }), flS('umbel', '#f6b8c5', S2, 5, { c2: '#fbe6ee', sc: '#c98a9a' })),
    'palm-leaf-begonia': { c: G, parts: [trunk(34, { w: 2.2, c: '#a85a5a' }), fan('lance', 11, 150, 24, { at: [50, 34], w: .9, e: 22 }), fan('lance', 9, 140, 18, { at: [44, 50], w: .9, e: 16 })] },
    'dragon-wing-begonia': plus({ c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [bush('wing', 4, 46, 44, 20, { k: 2, w: 1, sw: 2.2, sc: '#a85a5a', open: 70, fall: .14 })] }, fl('bell', '#e0392f', [[24, 46], [38, 30], [64, 30], [78, 46]], 4.2, { c2: '#e0392f' })),
    'tuberous-begonia': plus(herb('wing', ['#3f8a50', '#2c6c43', '#cfe3b0'], { len: 17, n: 5, ht: 30, k: 1, sp: 64 }), rose('#f08a1a', '#f2c83a', [[34, 36], [52, 26], [68, 38]], 8)),
    'bonfire-begonia': plus(trailing('wing', ['#3f8a50', '#2c6c43', '#cfe3b0'], { w: .5, len: 12, per: 2, k: 4, sc: '#a85a5a' }), { h: 'blooms', kind: 'trumpet', c: '#f0552a', c2: '#f2c83a', r: 3.6, front: true, pts: [[16, 98, 180], [30, 88, 180], [72, 92, 180], [86, 102, 180]] }),
    'gryphon-begonia': stalked('lobed', ['#4a6a5a', '#3a5548', '#c9d6cc'], 6, 50, { p: 'veins', st: .42, sp: 62, w: 1.25, sc: '#a8424a', nod: 16 }),
    'lucerna-begonia': plus({ c: ['#4a7a55', '#a8485a', '#f1f4e4'], parts: [bush('wing', 3, 22, 45, 20, { k: 3, w: .9, p: 'dots', sw: 2.4, sc: '#9a8a5a', open: 70, fall: .12 })] }, fl('umbel', '#f06a8a', [[28, 44], [72, 40]], 6.5, { c2: '#f6b8c5' })),
    'begonia-sophie-cecile': { c: ['#3f6a4a', '#34553f', '#f4f6ea'], parts: [bush('deep', 3, 26, 46, 22, { k: 2, w: 1.1, p: 'dots', sw: 2.2, sc: '#a8524a', open: 70, fall: .14 })] },
    'begonia-tiger-kitten': stalked('wing', ['#6a5a3a', '#4a3f2a', '#c9d95a'], 9, 30, { p: 'splash', st: .34, sp: 80, w: 1.3, nod: 20 }),
    'begonia-black-fang': stalked('lobed', ['#2f2a2f', '#221f24', '#8fb86a'], 8, 34, { p: 'mid', st: .36, sp: 76, w: 1.2, sc: '#a85a6a', nod: 20 }),
    'sun-changing-begonia': stalked('round', ['#5a4a3a', '#3f3a2a', '#9fcf5a'], 7, 36, { p: 'veins', pw: 1.8, st: .36, sp: 74, w: 1.2, nod: 22 }),
    'peacock-begonia': stalked('wing', ['#3a5a8a', '#2a4a7a', '#7a9ad0'], 6, 40, { p: 'mid', st: .36, sp: 66, w: 1.3, sc: '#8a4a5c', nod: 20 }),
    'begonia-exotica': stalked('wing', ['#3f5a4a', '#2c4638', '#f04a9a'], 6, 46, { p: 'veins', pw: 2, st: .36, sp: 62, w: 1.3, nod: 16 }),
    'butterfly-begonia': { c: ['#5aa257', '#3a8249', '#d8342f'], parts: [bush('lance', 4, 40, 46, 17, { k: 3, w: 1.3, p: 'dots', open: 60, sw: 1.4, sc: '#a8524a' })] },
    'fern-leaf-begonia': plus(ferny(['#3f8a50', '#2c6c43', '#cfe3b0'], 7, 84, 44, { m: 9, pl: 5, pw: 2.2, arch: 1.2, sweep: 70, rc: '#a8524a', even: true }), fl('bell', '#f6b8c5', [[20, 50], [80, 52]], 3, { c2: '#f6b8c5' })),
    'strawberry-begonia': { c: ['#5a8a5c', '#3f6a4a', '#dfe8e0'], parts: [fan('scallop', 9, 86, 28, { p: 'veins', st: .4, e: 25, w: 1.1, sc: '#a8524a' }), { h: 'shape', id: 'runners', front: true }, { h: 'blooms', kind: 'dot', c: '#5a8a5c', r: 3, front: true, pts: [[24, 80], [78, 83]] }] },
    'angel-wing-begonia-benigo': { c: ['#3f6a4a', '#34553f', '#f6a3c0'], parts: [bush('wing', 3, 26, 44, 22, { k: 2, w: 1.15, p: 'dots', sw: 2.2, sc: '#a8524a', open: 70, fall: .14 })] },
    'maple-leaf-begonia': { c: ['#4f8f52', '#3a7545', '#cfe3b0'], parts: [trunk(12, { style: 'bulb', c: '#a89a7a' }), bush('lobed', 4, 50, 40, 12, { k: 3, w: 1, open: 64, sw: 1.2, sc: '#a8524a', at: [50, 58] }), fl('five', '#fbf9ef', [[34, 30], [62, 24]], 3.4)] },
    /* --- More small leafy houseplants --- */
    'silver-sparkle-pilea': trailing('round', ['#a9c4c0', '#86a8a4', '#dfeeea'], { len: 5, top: 17, per: 2, k: 9, n: 7, sc: '#a8524a' }),
    'baby-tears-pilea': trailing('scallop', ['#6fbf5a', '#4fa24c', '#d6ecbc'], { len: 6, top: 12, per: 2, k: 8, n: 7 }),
    'artillery-plant': ferny(['#7fc85a', '#5aa84c', '#d6ecbc'], 9, 80, 34, { m: 10, pl: 3, pw: 1.8, pin: 'dot', arch: .8, even: true, fall: .1, rc: '#7fae5a' }),
    'creeping-charlie-pilea': trailing('scallop', ['#5fae5a', '#3f8f4c', '#d6ecbc'], { p: 'veins', len: 9, top: 18, per: 2, k: 5 }),
    'silver-tree-pilea': herb('oval', ['#5a4a3a', '#3f3a2a', '#d6dcd6'], { p: 'mid', pw: 3.4, len: 17, n: 5, ht: 32, sp: 54 }),
    'red-nerve-plant': herb('oval', ['#3f6a4a', '#2c5540', '#e0456a'], { p: 'veins', len: 15, n: 5, ht: 24, w: 1.1, sp: 66 }),
    'pink-nerve-plant': herb('oval', ['#f29ab5', '#e07a9a', '#3f8552'], { p: 'veins', len: 13, n: 5, ht: 22, w: 1.1, sp: 66 }),
    'white-polka-dot-plant': herb('oval', ['#f1f4ea', '#4f8f55', '#4f8f55'], { p: 'dots', len: 14, n: 5, ht: 36, sp: 50 }),
    'red-polka-dot-plant': herb('oval', ['#d8455a', '#4f8f55', '#f6b8c5'], { p: 'dots', len: 14, n: 5, ht: 36, sp: 50 }),
    'iron-cross-shamrock': { c: ['#5aa85e', '#3a8a4c', '#5a2f3a'], parts: [...[[-56, 30], [-28, 40], [0, 44], [28, 40], [56, 30]].map(([a, L], i) => ({ h: 'clover', a, L, i })), blooms('dot', '#5a2f3a', [[50, 26], [29, 36], [71, 36]], { r: 2.2 }), flS('five', '#f06a8a', [[40, 16]], 3, { sw: 1 })] },
    'green-shamrock': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [...[[-58, 30], [-30, 40], [0, 46], [28, 41], [56, 31]].map(([a, L], i) => ({ h: 'clover', a, L, i })), flS('five', '#fbf9ef', [[38, 22], [63, 26]], 3, { sc: '#6a9a5a', sw: 1 })] },
    'tradescantia-tricolor': { c: ['#7fae6a', '#e9a3c0', '#f4f1e2'], parts: [fan('oval', 5, 64, 26, { p: 'two', w: .8, st: .15 }), vines('oval', 11, { k: 5, p: 'two', pw: 1.1, w: .8, per: 2 })] },
    'small-leaf-spiderwort': trailing('oval', ['#4fa85a', '#35883f', '#cfe3b0'], { len: 9, top: 20, per: 2, k: 6, w: .8 }),
    'white-velvet': plus(herb('oval', ['#c3cfc6', '#a8b8ac', '#e6eee8'], { len: 15, n: 4, ht: 32, k: 3, sp: 50, w: 1, sc: '#9a8a9a' }), fl('five', '#c95ab0', [[36, 34], [62, 30]], 3)),
    'tradescantia-lisa': trailing('oval', ['#f1eedd', '#a9cf8a', '#e9a3c0'], { p: 'two', len: 9, top: 20, per: 2, k: 6, w: .8 }),
    'basket-plant': { c: ['#5aa257', '#3a8249', '#8a5a7a'], parts: [fan('lance', 9, 80, 34, { w: 2, e: 28 }), { h: 'shape', id: 'runners', front: true }, { h: 'blooms', kind: 'star', c: '#5aa257', c3: '#3a8249', c2: '#8a5a7a', r: 3.4, front: true, pts: [[24, 80], [78, 83]] }] },
    'pink-panther-callisia': trailing('round', ['#f29ab5', '#8fc07a', '#f6dbe4'], { len: 5.5, top: 18, per: 2, k: 8, n: 7, sc: '#b9789a' }),
    'tahitian-bridal-veil': plus(trailing('lance', ['#3f7d4a', '#6a3f5a', '#cfe3b0'], { w: 1.6, len: 6, top: 14, per: 2, k: 8, n: 7 }), { h: 'blooms', kind: 'dot', c: '#fbf9ef', r: 1.3, front: true, pts: [[14, 92], [22, 104], [30, 86], [72, 90], [80, 102], [88, 94]] }, fl('dot', '#fbf9ef', [[36, 52], [50, 46], [64, 52]], 1.3)),
    'teddy-bear-vine': trailing('oval', ['#8a6a4a', '#6a8a5a', '#c9a88a'], { len: 8, top: 18, per: 2, k: 6, w: .9, sc: '#7a4a5a' }),
    'seersucker-plant': herb('round', ['#3a4a3c', '#5a2f4a', '#9fb5a6'], { p: 'bands', len: 17, n: 4, ht: 26, k: 1, sp: 60 }),
    'jewel-orchid': plus(herb('oval', ['#3a2a2f', '#2a2024', '#e08a6a'], { p: 'melon', pw: 1.1, len: 17, n: 4, ht: 24, k: 1, sp: 62, sc: '#7a4a4a' }), flS('spike', '#fbf9ef', [[50, 20]], 3.6, { c2: '#f2d66b', sc: '#9a7a6a' })),
    'lightning-jewel-orchid': herb('oval', ['#2f6e45', '#225539', '#e9d95a'], { p: 'veins', pw: .7, len: 17, n: 4, ht: 20, k: 1, sp: 66, w: 1.2 }),
    'peacock-spikemoss': ferny(['#5a9aa8', '#3f8a7a', '#cfe3e6'], 9, 100, 30, { m: 9, pl: 5, pw: 2.6, arch: 1.6, sweep: 60, even: true, fall: .05 }),
    'frosty-fern': ferny(['#5aa257', '#f1f4e4', '#f1f4e4'], 11, 96, 26, { m: 8, pl: 4.4, pw: 2.4, arch: 1.2, sweep: 56, even: true, fall: .05 }),
    'resurrection-plant': ferny(['#6a9a50', '#4a7a40', '#a88a5a'], 11, 110, 26, { m: 8, pl: 4, pw: 2.2, arch: 2.4, sweep: 50, even: true, fall: 0 }),
    'trailing-watermelon-begonia': trailing('oval', ['#6a8a6a', '#3a4a40', '#b9cdb8'], { p: 'center', len: 9, top: 20, per: 2, k: 5, sc: '#a85a6a' }),
    'flame-violet': plus({ c: ['#6a5a3a', '#4a4a30', '#c9d9a0'], parts: [fan('oval', 7, 84, 28, { p: 'center', p2: 'veins', st: .2, e: 26, w: 1.1 }), { h: 'shape', id: 'runners', front: true }] }, fl('five', '#f0452a', [[40, 44], [58, 40]], 4, { c2: '#f2c83a' })),
    'mona-lavender-plectranthus': plus(herb('scallop', ['#3f6a4a', '#4a3a5a', '#cfe3b0'], { len: 15, n: 5, ht: 30, sp: 60 }), fl('spike', '#9a7ad9', [[32, 28, -24], [50, 18], [68, 28, 24]], 4, { c2: '#c9b8ea' })),
    'silver-spurflower': herb('scallop', ['#b9c9c0', '#9ab0a4', '#e6eee8'], { len: 18, n: 5, ht: 38, sp: 50, sc: '#9a8aa0' }),
    'vicks-plant': herb('scallop', ['#8fbf8a', '#6fa474', '#e6eee0'], { len: 12, n: 6, ht: 34, k: 3, sp: 58 }),
    'fire-flash-spider-plant': stalked('lance', ['#3f8a50', '#27663f', '#b9d6a2'], 8, 46, { p: 'mid', st: .36, sp: 62, w: 2, sc: '#f08a2a', sw: 2.6, nod: 14 }),
    'curly-spider-plant': { c: ['#7fb054', '#4f8f45', '#f0f2c8'], parts: [fountain(13, 110, 30, { w: 2.6, curl: 190, stripe: true, even: true }), shape('baby')] },
    'reverse-spider-plant': { c: ['#f0f2c8', '#e3e8b0', '#4f8f45'], parts: [fountain(13, 96, 44, { w: 2.8, curl: 86, stripe: true }), shape('baby')] },
    'green-spider-plant': { c: ['#4f9a4a', '#35803f', '#35803f'], parts: [fountain(15, 96, 44, { w: 2.6, curl: 86 }), shape('baby')] },
    'sensitive-plant': plus(ferny(['#5aa257', '#3a8249', '#cfe3b0'], 6, 76, 34, { m: 9, pl: 5, pw: 1.6, arch: .4, sweep: 62, even: true, rc: '#8a5a5a' }), fl('dot', '#f08ac0', [[36, 34], [60, 28]], 3.6)),
    'persian-shield': herb('lance', ['#8a5ab0', '#5a3f7a', '#3a4a3c'], { p: 'veins', len: 22, n: 4, ht: 34, k: 1, w: 1.9, sp: 54 }),
    'chenille-plant': plus(herb('oval', G, { len: 16, n: 4, ht: 40, k: 2, sp: 50 }), { h: 'vines', l: 'round', len: 0, rope: 4.2, per: 1, end: 100, front: true, c: ['#f06a8a', '#c2343f', '#c2343f'] }),
    copperleaf: herb('oval', ['#c2553a', '#8a4a3a', '#e9a35a'], { p: 'splash', len: 20, n: 5, ht: 40, k: 2, sp: 50, w: 1.1 }),
    'umbrella-papyrus': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [trunk(38, { w: 1.4, c: '#5aa257', x: 40 }), trunk(46, { w: 1.4, c: '#3a8249' }), trunk(32, { w: 1.4, c: '#5aa257', x: 61 }), fountain(11, 120, 17, { w: .9, curl: 20, at: [40, 30], even: true }), fountain(11, 120, 18, { w: .9, curl: 20, at: [50, 22], even: true }), fountain(11, 120, 16, { w: .9, curl: 20, at: [61, 36], even: true })] },
    'black-mondo-grass': grass(['#3a333a', '#2a2630', '#5a4a5c'], 15, 96, 34, { w: 1.5, curl: 70 }),
    'birds-nest-snake-plant': tuft('sword', ['#4f8058', '#2a5540', '#b7c58a'], 9, 74, 34, { p: 'bands', e: 28, w: 2.2 }),
    'golden-hahnii-snake-plant': tuft('sword', ['#4f8058', '#2f5f45', '#e3cc5a', '#9db87a'], 9, 74, 34, { p: 'edge', p2: 'bands', e: 28, w: 2.2, in: .55 }),
    'moonshine-snake-plant': tuft('sword', ['#b9cdbc', '#9fb8a4', '#4f8058'], 5, 30, 56, { p: 'edge', e: 42, w: 1.7, in: .88 }),
    'black-coral-snake-plant': tuft('sword', ['#2f4a3c', '#1f3a30', '#6a8a70'], 6, 30, 62, { p: 'bands', e: 46, w: 1.2 }),
    'black-gold-snake-plant': tuft('sword', ['#2f4a3c', '#1f3a30', '#e3cc5a'], 5, 30, 60, { p: 'edge', e: 44, w: 1.4, in: .62 }),
    'bantels-sensation-snake-plant': tuft('sword', ['#e9eee0', '#4f8058', '#4f8058'], 7, 26, 60, { p: 'mid', e: 46, w: .9 }),
    'whale-fin-snake-plant': tuft('paddle', ['#4f8058', '#2a5540', '#9db87a'], 1, 0, 60, { p: 'dots', w: .85 }),
    'fernwood-snake-plant': tuft('needle', ['#4f8058', '#2a5540', '#b7c58a'], 11, 34, 56, { w: 2.6, e: 44 }),
    'starfish-snake-plant': tuft('finger', ['#6f9a84', '#4a7a66', '#c9d9cc'], 5, 76, 36, { p: 'bands', e: 34, w: 2 }),
    'samurai-snake-plant': { c: ['#4f8f6a', '#3a7a5a', '#a8524a'], parts: [along('tri', 8, 30, 20, { bare: true, a0: 62, a1: 40, lo: .05, taper: 0, w: .8, p: 'edge', in: .82 })] },
    'star-sansevieria': tuft('zig', ['#8a6a4a', '#6a5a3a', '#c9a87a'], 7, 84, 40, { p: 'mid', e: 36, w: 1 }),
    'cleopatra-snake-plant': tuft('sword', ['#6a8a6a', '#3a5a45', '#a8524a'], 9, 80, 30, { p: 'veins', e: 26, w: 2.2 }),
    'ceylon-bowstring-hemp': tuft('sword', ['#3f6a4c', '#2a5540', '#9fb5a0'], 7, 36, 58, { p: 'bands', e: 44, w: 1.1 }),
    'twisted-sister-snake-plant': { c: ['#4f8058', '#2f5f45', '#e3cc5a', '#9db87a'], parts: [fan('sword', 6, 60, 40, { p: 'edge', p2: 'bands', e: 34, w: 1.8, in: .6, nod: 28 })] },
    /* --- More canes, dracaenas and yuccas --- */
    'tricolor-dragon-tree': { c: ['#e9a3b0', '#f1ecc0', '#4f8a55'], parts: [trunk(40, { w: 2.2, style: 'fork', f: 12 }), fountain(9, 96, 22, { w: 1.4, curl: 26, at: [38, 29], even: true, stripe: true }), fountain(9, 96, 20, { w: 1.4, curl: 26, at: [62, 38], even: true, stripe: true })] },
    'limelight-dracaena': { c: ['#c9e04a', '#a9cc3c', '#e6f0a0'], parts: [trunk(12, { w: 5, style: 'cane' }), fountain(11, 82, 42, { w: 4.2, curl: 40, at: [50, 58] })] },
    'dracaena-compacta': { c: ['#2f6e45', '#225539', '#b9d6a2'], parts: [trunk(22, { w: 4, style: 'cane' }), fan('lance', 13, 100, 20, { at: [50, 48], w: 1.6, e: 18 }), fan('lance', 7, 60, 16, { at: [50, 40], w: 1.6 })] },
    'dracaena-white-jewel': { c: ['#3f8a50', '#27663f', '#f4f1e2'], parts: [trunk(10, { w: 5, style: 'cane' }), fountain(11, 82, 42, { w: 4.2, curl: 40, at: [50, 60], stripe: true })] },
    'dracaena-hawaiian-sunshine': { c: ['#2f6e45', '#225539', '#a9cf4f'], parts: [trunk(18, { w: 5, style: 'cane' }), fountain(11, 82, 40, { w: 4.6, curl: 40, at: [50, 52], stripe: true })] },
    'dracaena-rikki': { c: ['#3f8a50', '#27663f', '#c9dc8a'], parts: [trunk(20, { w: 3.4, style: 'cane' }), fountain(15, 100, 38, { w: 1.9, curl: 50, at: [50, 50], stripe: true, even: true })] },
    'dracaena-tornado': { c: ['#2f6e45', '#a9cf4f', '#a9cf4f'], parts: [fan('lance', 9, 80, 40, { w: 2.2, e: 34, nod: 34, p: 'edge', in: .6 })] },
    'dragon-blood-tree': { c: ['#6f9a8a', '#4f7f72', '#cfe2dc'], parts: [trunk(28, { w: 6, c: '#a89a8a' }), fan('sword', 13, 100, 30, { at: [50, 42], w: .8, e: 28 })] },
    'song-of-jamaica': { c: ['#3f7d4a', '#2c6340', '#a9cf6a'], parts: [bush('lance', 3, 26, 50, 17, { k: 4, w: 1.4, p: 'mid', open: 62, sw: 2, sc: '#8a6a4a', fall: .15 })] },
    'florida-beauty-dracaena': herb('oval', ['#f1ecc0', '#4f8f50', '#4f8f50'], { p: 'dots', len: 16, n: 4, ht: 46, k: 3, sp: 34, sc: '#6a8a4a' }),
    'cabbage-tree': { c: ['#5a9a5c', '#3a7a4a', '#cfe3b0'], parts: [trunk(18, { w: 4, c: '#9a8a70' }), fountain(17, 110, 40, { w: 1.6, curl: 30, at: [50, 52], even: true })] },
    'red-star-cordyline': grass(['#8a3f4a', '#6a2f3a', '#a85a6a'], 17, 100, 46, { w: 1.7, curl: 30, even: true }),
    'kiwi-ti-plant': { c: ['#8fc06a', '#f1ecc0', '#e0709a'], parts: [trunk(14, { w: 3.4, style: 'cane' }), fan('lance', 9, 78, 42, { at: [50, 56], w: 1.9, p: 'edge', e: 32, in: .8 })] },
    'florica-ti-plant': { c: ['#f06a9a', '#7a3f5a', '#f6b8d0'], parts: [trunk(18, { w: 3.4, style: 'cane' }), fan('lance', 9, 78, 44, { at: [50, 52], w: 2, p: 'two', e: 34 })] },
    'adams-needle': plus(tuft('sword', ['#5a9a6a', '#3a7a55', '#e6efd6'], 13, 96, 36, { w: .8, e: 32 }), flS('bell', '#fbf9ef', [[44, 20], [56, 20], [50, 12], [47, 30], [54, 30]], 3, { c2: '#f4f1dc', sc: '#7a9a6a', sw: 1.8 })),
    'color-guard-yucca': tuft('sword', ['#5a9a6a', '#3a7a55', '#f2e06a'], 13, 96, 38, { w: 1, e: 34, p: 'mid' }),
    'beaked-yucca': { c: ['#8fb0b0', '#6f9494', '#dfecec'], parts: [trunk(24, { w: 6, c: '#b0a48a' }), fountain(25, 150, 26, { w: 1, curl: 6, at: [50, 44], even: true })] },
    'screw-pine': grass(['#5aa257', '#3a8249', '#f4f1e2'], 15, 100, 46, { w: 2.6, curl: 60, stripe: true }),
    'variegated-cast-iron-plant': stalked('paddle', ['#2f6e45', '#225539', '#f4f1e2'], 6, 60, { st: .3, sp: 34, w: .62, p: 'two', nod: 6, e: .8 }),
    'milky-way-cast-iron-plant': stalked('paddle', ['#2f6e45', '#225539', '#f4f1e2'], 7, 54, { st: .3, sp: 38, w: .55, p: 'dots', nod: 6, e: .8 }),
    'desert-spoon': grass(['#8fa8a8', '#6f8f90', '#dfecec'], 27, 110, 40, { w: 1, curl: 8, even: true }),
    /* --- More ferns --- */
    'macho-fern': ferny(['#5aa24a', '#35803f', '#cfe3b0'], 9, 86, 52, { m: 10, pl: 9, pw: 2.8, arch: 1.5, fall: .1, sweep: 78 }),
    'tiger-fern': ferny(['#6aa84a', '#d6dc6a', '#cfe3b0'], 9, 92, 44, { m: 9, pl: 6.5, pw: 2.4, arch: 1.5, fall: .1, sweep: 78 }),
    'fluffy-ruffles-fern': ferny(['#5aa24a', '#3f8545', '#cfe3b0'], 11, 80, 32, { m: 9, pl: 5, pw: 3.6, arch: 1, fall: .1, sweep: 80, even: true }),
    'cotton-candy-fern': ferny(['#8fd06a', '#6ab850', '#cfe3b0'], 11, 96, 36, { m: 12, pl: 6, pw: 1, arch: 1.6, fall: .05, sweep: 70 }),
    'emina-dragon-tail-fern': ferny(['#3f8a45', '#2a6f3a', '#cfe3b0'], 9, 50, 44, { m: 12, pl: 3.6, pw: 3, arch: .3, fall: .2, sweep: 86, even: true }),
    'fishtail-fern': ferny(['#4f9a4a', '#35803f', '#cfe3b0'], 7, 86, 50, { m: 8, pl: 9, pw: 3.4, arch: 1.5, fall: .1, sweep: 66 }),
    'delta-maidenhair-fern': ferny(['#8fd06a', '#6ab850', '#cfe3b0'], 9, 86, 40, { m: 6, pl: 8, pw: 3, pin: 'dot', rc: '#3a3230', rw: .9, arch: 1.4 }),
    'silver-dollar-maidenhair': ferny(['#7fb86a', '#5fa052', '#cfe3b0'], 6, 78, 46, { m: 4, pl: 11, pw: 5, pin: 'dot', rc: '#3a3230', rw: 1.1, arch: 1.3 }),
    'rosy-maidenhair': ferny(['#c98a6a', '#6aa857', '#e9c3a8'], 7, 80, 40, { m: 8, pl: 6, pw: 2.2, arch: .9, sweep: 64, rc: '#3a3230', rw: 1 }),
    'crispy-wave-fern': tuft('zig', ['#7fbf4a', '#5fa23c', '#3f7d35'], 9, 56, 52, { p: 'mid', e: 40, w: 1.5 }),
    'victoria-birds-nest-fern': tuft('ribbon', ['#7fbf4a', '#5fa23c', '#3f7d35'], 13, 76, 46, { p: 'mid', e: 34, w: .8 }),
    'leslie-birds-nest-fern': { c: ['#7fbf4a', '#5fa23c', '#3f7d35'], parts: [fan('ribbon', 9, 62, 40, { p: 'mid', e: 30, w: 1.1 }), blooms('umbel', '#7fbf4a', [[28, 38], [38, 28], [50, 24], [62, 28], [72, 38]], { r: 6, c2: '#5fa23c' })] },
    'hurricane-fern': { c: ['#5aa24a', '#35803f', '#2f6a35'], parts: [fan('ribbon', 11, 70, 46, { p: 'mid', e: 36, w: 1.05, nod: 36 })] },
    'mother-fern': ferny(['#5aa24a', '#35803f', '#cfe3b0'], 7, 80, 48, { m: 9, pl: 10, pw: 1.3, arch: 1.2, sweep: 54, rc: '#3a5a35' }),
    'harts-tongue-fern': tuft('ribbon', ['#4f9a4a', '#35803f', '#2f6a35'], 9, 64, 44, { p: 'mid', e: 34, w: .75, nod: 14 }),
    'giant-staghorn-fern': { c: ['#8db088', '#638e74', '#a58a62'], parts: [blooms('dot', '#9cc08a', [[50, 44]], { r: 22 }), blooms('dot', '#8ab078', [[50, 46]], { r: 15 }), { h: 'vines', l: 'deep', len: 26, k: 2, w: .5, end: 104, swing: 8, front: true }] },
    'kangaroo-paw-fern': stalked('deep', ['#3f8f45', '#2a703a', '#cfe3b0'], 8, 48, { st: .36, sp: 72, w: .9, sc: '#5a4030', sw: 1.1, nod: 12 }),
    'silver-lace-fern': stalked('deep', ['#4f9050', '#3a7a45', '#f1f4e4'], 9, 44, { st: .5, sp: 72, w: .7, p: 'center', sc: '#5a4030', sw: .9 }),
    'tricolor-brake-fern': ferny(['#7a4a4a', '#3f8f45', '#c98a8a'], 7, 76, 44, { m: 7, pl: 10, pw: 2.6, arch: 1, sweep: 56, rc: '#7a3a3a' }),
    'squirrels-foot-fern': { c: ['#6aa857', '#3a8248', '#cfe3b0'], parts: [fronds(9, 90, 34, { m: 6, pl: 8, pw: 1.2, arch: 1.2, sweep: 50, rc: '#5a4a3a' }), { h: 'shape', id: 'feet', front: true }] },
    'white-rabbits-foot-fern': { c: ['#3f8f45', '#2a703a', '#cfe3b0'], parts: [fronds(6, 80, 44, { m: 7, pl: 11, pw: 1.8, arch: 1, sweep: 46, rc: '#5a4a3a' }), { h: 'vines', l: 'round', len: 0, rope: 4, per: 1, end: 84, front: true, c: ['#f4f1e2', '#e0dccc', '#f4f1e2'] }] },
    'heart-fern': stalked('heart', ['#3f8a45', '#2a6f3a', '#cfe3b0'], 9, 40, { st: .62, sp: 70, w: .7, sc: '#2a2226', sw: 1, nod: 10 }),
    'autumn-fern': ferny(['#c9743a', '#5aa24a', '#e9b08a'], 8, 76, 46, { m: 8, pl: 9, pw: 2.4, arch: 1, sweep: 60 }),
    'japanese-painted-fern': ferny(['#a9bdc0', '#7a94a0', '#e6eef0'], 8, 80, 44, { m: 8, pl: 9, pw: 2.4, arch: 1.1, sweep: 60, rc: '#7a3f5a' }),
    'ostrich-fern': ferny(['#6fbf4a', '#4fa23c', '#cfe3b0'], 9, 40, 58, { m: 12, pl: 8, pw: 2, arch: .4, sweep: 70, fall: .1 }),
    'silver-lady-fern': { c: ['#5aa24a', '#35803f', '#cfe3b0'], parts: [trunk(10, { w: 6, c: '#5a4030' }), fronds(11, 96, 42, { m: 12, pl: 7, pw: 1.6, arch: .9, sweep: 76, fall: .05, even: true, at: [50, 60] })] },
    'australian-tree-fern': { c: ['#5aa24a', '#35803f', '#cfe3b0'], parts: [trunk(30, { w: 5, c: '#6a4a35' }), fronds(9, 100, 36, { m: 8, pl: 9, pw: 1.4, arch: 1.4, sweep: 60, fall: .05, at: [50, 40] })] },
    'korean-rock-fern': ferny(['#2f7346', '#225a38', '#cfe3b0'], 9, 80, 38, { m: 9, pl: 6, pw: 2, arch: .8, sweep: 56, rc: '#3a3230' }),
    'mahogany-fern': ferny(['#8a4a3a', '#3f8f45', '#c98a7a'], 7, 76, 46, { m: 9, pl: 6, pw: 3.2, arch: 1, sweep: 80, even: true, rc: '#6a3a2a' }),
    'green-cliff-brake': ferny(['#4f9a4a', '#35803f', '#cfe3b0'], 7, 70, 44, { m: 7, pl: 5, pw: 3, pin: 'dot', rc: '#2a2226', rw: 1.1, arch: .7 }),
    'ming-fern': { c: ['#6fbf5a', '#4fa24c', '#cfe3b0'], parts: [trunk(36, { w: 1.6, style: 'fork', f: 12, c: '#b0a48a' }), blooms('umbel', '#6fbf5a', [[36, 28], [48, 22], [62, 34], [56, 44], [40, 42]], { r: 8, c2: '#4fa24c' })] },
    'tassel-fern': { c: ['#6fbf5a', '#4fa24c', '#8fd06a'], parts: [fountain(7, 80, 16, { w: 2.4, curl: 60, even: true }), vines('round', 0, { rope: 5.5, per: 2, end: 114, step: 12 })] },
    'et-fern': stalked('split', ['#5aa24a', '#35803f', '#cfe3b0'], 11, 26, { st: .5, sp: 80, w: 1.1, sw: .8, nod: 6 }),
    /* --- More palms and cycads --- */
    'chinese-fan-palm': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [trunk(36, { w: 1.4, style: 'fork', f: 16, c: '#5aa257' }), fan('needle', 15, 100, 24, { at: [34, 36], w: 3 }), fan('needle', 15, 100, 24, { at: [66, 42], w: 3 }), fan('needle', 15, 100, 24, { at: [50, 28], w: 3 })] },
    'european-fan-palm': { c: ['#7fa894', '#5a8a76', '#dfe8e0'], parts: [trunk(16, { w: 7, c: '#8a6a4a', style: 'cane' }), fan('needle', 17, 110, 26, { at: [36, 40], w: 2.6 }), fan('needle', 17, 110, 26, { at: [64, 40], w: 2.6 }), fan('needle', 17, 110, 28, { at: [50, 30], w: 2.6 })] },
    'windmill-palm': { c: ['#3f8a50', '#27663f', '#cfe3b0'], parts: [trunk(34, { w: 6, c: '#6a4a35' }), fan('needle', 19, 150, 22, { at: [50, 30], w: 2.8 })] },
    'ruffled-fan-palm': stalked('round', ['#4fa85a', '#35883f', '#2f7040'], 5, 56, { p: 'melon', pw: .7, st: .56, sp: 50, w: 1.2, nod: 10, sw: 1.6 }),
    'mascarene-bottle-palm': { c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [trunk(24, { style: 'bulb', c: '#b0a48a' }), fronds(5, 80, 32, { m: 8, pl: 9, pw: 1.8, at: [50, 44], sweep: 44 })] },
    'christmas-palm': plus({ c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [trunk(30, { w: 4, style: 'cane', c: '#b0a48a' }), fronds(7, 96, 30, { m: 9, pl: 9, pw: 1.8, at: [50, 40], sweep: 44 })] }, fl('dot', '#d8342f', [[45, 42], [49, 44], [53, 42], [47, 46], [51, 47]], 1.7)),
    'canary-island-date-palm': { c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [trunk(18, { w: 11, c: '#8a6a4a', style: 'cane' }), fronds(11, 110, 42, { m: 13, pl: 7, pw: 1.4, arch: .9, at: [50, 50], sweep: 40, fall: .05 })] },
    'coconut-palm': { c: ['#6fb055', '#4a924a', '#cfe3b0'], parts: [fronds(5, 40, 50, { m: 10, pl: 11, pw: 1.8, arch: .8, sweep: 40, at: [50, 62] }), blooms('fruit', '#8a6a4a', [[50, 66]], { r: 9, long: 1.25 })] },
    'metallic-palm': { c: ['#3a6a5a', '#2a5548', '#8fb0a4'], parts: [trunk(26, { w: 2, c: '#5a7a5a' }), fan('wing', 6, 80, 30, { at: [50, 42], w: 1.2, p: 'bands', e: 26 })] },
    'sealing-wax-palm': { c: ['#4f9a55', '#327a47', '#cfe3b0'], parts: [columns([[42, 30, 3], [50, 36, 3], [58, 26, 3]], { c: ['#d8342f', '#c22a2a', '#a82222'] }), fronds(4, 60, 30, { at: [42, 38], m: 7, pl: 8, pw: 1.6, sweep: 44 }), fronds(4, 60, 30, { at: [50, 32], m: 7, pl: 8, pw: 1.6, sweep: 44 }), fronds(4, 60, 28, { at: [58, 42], m: 7, pl: 8, pw: 1.6, sweep: 44 })] },
    'triangle-palm': { c: ['#8faf9a', '#6f957f', '#dfe8e0'], parts: [trunk(14, { w: 9, c: '#8a7a6a' }), fronds(7, 56, 44, { m: 12, pl: 9, pw: 1.4, arch: .5, at: [50, 54], sweep: 36, fall: .05 })] },
    'bismarck-palm': { c: ['#a9bdc0', '#86a0a4', '#e6eef0'], parts: [fan('needle', 21, 110, 34, { at: [36, 44], w: 2.4 }), fan('needle', 21, 110, 34, { at: [64, 44], w: 2.4 }), fan('needle', 21, 110, 36, { at: [50, 38], w: 2.4 })] },
    'cardboard-palm': ferny(['#6a9a60', '#4a7a4a', '#cfe3b0'], 7, 80, 46, { m: 7, pl: 9, pw: 5.4, arch: .6, sweep: 70, even: true, rc: '#8a7a5a', rw: 2 }),
    coontie: ferny(['#3f7d4a', '#2a6240', '#cfe3b0'], 9, 84, 40, { m: 11, pl: 7, pw: 2.2, arch: .6, sweep: 64, even: true, rc: '#6a5a3a' }),
    'queen-sago': { c: ['#3f7d4a', '#2a6240', '#cfe3b0'], parts: [trunk(18, { w: 8, c: '#7a5a40', style: 'cane' }), fronds(9, 100, 40, { m: 12, pl: 8, pw: 1.6, arch: .9, sweep: 66, fall: .05, even: true, at: [50, 50] })] },
    'travelers-palm': { c: ['#519659', '#347446', '#cfe3b0'], parts: [fan('paddle', 7, 78, 60, { st: .5, w: .62, p: 'mid', e: 54, sw: 2.4 })] },
    'giant-bird-of-paradise': { c: ['#519659', '#347446', '#cfe3b0'], parts: [trunk(8, { w: 7, c: '#6f9a5a' }), fan('paddle', 5, 40, 62, { st: .5, w: .95, p: 'veins', e: 52, nod: 14, sw: 2.6 })] },
    /* --- More figs and indoor trees --- */
    'tineke-rubber-plant': { c: ['#5a8a5c', '#3f6a4a', '#f1ecc0'], parts: [along('paddle', 6, 42, 25, { p: 'edge', a0: 70, a1: 36, lo: .22, w: .9, tc: '#b9789a' })] },
    'ruby-rubber-plant': { c: ['#5a7a5c', '#e98aa0', '#f6c3cc'], parts: [along('paddle', 6, 42, 25, { p: 'edge', a0: 70, a1: 36, lo: .22, w: .9, tc: '#c2455a' })] },
    'black-prince-rubber-plant': { c: ['#3a2f33', '#2a2226', '#a8323f'], parts: [along('paddle', 7, 44, 24, { p: 'mid', a0: 70, a1: 36, lo: .2, w: .9, tc: '#5a3a3a' })] },
    'ficus-shivereana': { c: ['#c9dc8a', '#a9c96a', '#3f7d45'], parts: [along('paddle', 6, 42, 25, { p: 'dots', a0: 70, a1: 36, lo: .22, w: .9, tc: '#e9a38a' })] },
    'variegated-weeping-fig': { c: ['#f1f4e4', '#5a9a58', '#cfe3b0'], parts: [trunk(30, { w: 2.6, c: '#a8967a' }), cloud('oval', 30, [50, 30], 26, 20, 15, { w: .7, up: .1, droop: 24 })] },
    'bambino-fiddle-leaf-fig': { c: ['#4c944b', '#296738', '#cfe3b0'], parts: [along('fiddle', 8, 34, 17, { p: 'mid', a0: 60, a1: 30, lo: .15, w: 1.1 })] },
    'triangle-ficus': { c: ['#5a9a58', '#3a7a48', '#f1ecc0'], parts: [trunk(28, { w: 2, style: 'fork', f: 12, c: '#a8967a' }), cloud('tri', 20, [50, 32], 26, 18, 13, { up: 1.6, p: 'edge' })] },
    'ficus-yellow-gem': { c: ['#5a9a58', '#c9dc5a', '#e6f0a0'], parts: [along('oval', 6, 42, 24, { p: 'center', a0: 72, a1: 40, lo: .3, w: 1.05, tc: '#a8967a' })] },
    'ficus-umbellata': { c: ['#6fb35a', '#4a964c', '#cfe3b0'], parts: [along('heart', 5, 38, 27, { p: 'veins', a0: 76, a1: 44, lo: .3, w: 1, tc: '#a8967a' })] },
    'rock-fig': { c: ['#5aa257', '#3a8249', '#e0607a'], parts: [trunk(22, { style: 'bulb', c: '#b0a48a' }), fan('heart', 7, 96, 28, { at: [50, 48], st: .4, p: 'veins', sc: '#c98a8a', e: 24 })] },
    'mistletoe-fig': plus(tree('tri', ['#3f8a50', '#27663f', '#cfe3b0'], 26, 22, { up: 1.6, len: 12, ts: 'fork', f: 10 }), fl('dot', '#e9c84a', [[36, 34], [50, 26], [62, 36], [44, 42]], 1.8)),
    'ficus-amstel-king': tree('lance', ['#3f8552', '#2a6544', '#b9d6a2'], 34, 19, { rx: 22, ry: 16, len: 26, w: 1.7, up: .1, droop: 34 }),
    'african-fig': plus({ c: DEEP, parts: [along('paddle', 8, 44, 20, { a0: 64, a1: 30, lo: .16, w: .7, tc: '#6a5a4a' })] }, fl('dot', '#c9c84a', [[44, 40], [57, 32], [45, 24]], 2.2)),
    'oak-leaf-creeping-fig': trailing('lobed', ['#5a9a57', '#3b7a48', '#cfe3b0'], { len: 6, top: 15, per: 2, k: 7, n: 7, sc: '#7a5c40' }),
    'variegated-creeping-fig': trailing('heart', ['#5a9a57', '#3b7a48', '#f4f1e2'], { p: 'edge', len: 7, top: 15, per: 2, k: 6, n: 7, sc: '#7a5c40' }),
    'sacred-fig': tree('heart', ['#5aa257', '#3a8249', '#cfe3b0'], 30, 16, { len: 17, w: .8, droop: 40, up: .1, tc: '#b0a48a' }),
    'dwarf-umbrella-tree-gold-capella': { c: ['#4a9453', '#e6dc6a', '#f1ecc0'], parts: [trunk(34, { w: 2.4, style: 'fork', f: 14 }), fan('oval', 7, 150, 17, { at: [36, 33], w: .6, e: 17, p: 'splash' }), fan('oval', 7, 150, 16, { at: [64, 41], w: .6, e: 16, p: 'splash' }), fan('oval', 7, 150, 15, { at: [51, 20], w: .6, e: 15, p: 'splash' })] },
    'octopus-tree-amate': { c: DEEP, parts: [trunk(26, { w: 3 }), fan('paddle', 8, 160, 28, { at: [50, 40], w: .6, e: 28, st: .1 }), fan('paddle', 6, 120, 20, { at: [50, 54], w: .6, e: 18 })] },
    'balfour-aralia': tree('round', ['#3f8a50', '#27663f', '#f1f4e4'], 30, 16, { len: 13, w: 1.1, tw: 2.2, p: 'edge', up: .4, tc: '#8a7a5a' }),
    'fabian-aralia': { c: ['#3a5a48', '#5a3f4a', '#cfe3b0'], parts: [trunk(34, { w: 7, c: '#8a7a62' }), cloud('round', 14, [50, 32], 20, 14, 12, { w: 1.1, up: .5 })] },
    'china-doll': tree('oval', ['#3f8f4f', '#2a7040', '#cfe3b0'], 22, 40, { rx: 28, ry: 20, len: 9, w: .7, up: .2, tw: 2, lift: 10 }),
    'coral-berry': plus(tree('lance', DEEP, 26, 20, { len: 15, w: 1.7, rx: 24, ry: 14, up: .2 }), fl('dot', '#d8342f', [[38, 46], [42, 49], [46, 47], [56, 48], [60, 50], [52, 51]], 2)),
    'autograph-tree': { c: ['#4a8a55', '#356e4a', '#cfe3b0'], parts: [bush('fat', 3, 30, 46, 17, { k: 3, w: 1.1, open: 56, sw: 2.6, sc: '#8a7a5a', fall: .1 })] },
    'silk-oak': { c: ['#6a9a6a', '#4a7a55', '#cfe3b0'], parts: [trunk(40, { w: 2.2 }), fronds(8, 120, 22, { at: [50, 36], m: 8, pl: 6, pw: 1.2, sweep: 50 }), fronds(6, 100, 20, { at: [50, 22], m: 8, pl: 6, pw: 1.2, sweep: 50 })] },
    'buddhist-pine': { c: ['#3f7d4a', '#2a6240', '#8fc06a'], parts: [bush('needle', 3, 18, 54, 12, { k: 7, w: 3, open: 50, sw: 2, sc: '#7a6a4a', fall: .1 })] },
    'lemon-cypress': { c: ['#c3dd55', '#a3c446', '#e6f0a0'], parts: [trunk(8, { w: 2.4 }), cloud('needle', 46, [50, 40], 12, 26, 9, { w: 3, up: 3 })] },
    'silver-dollar-eucalyptus': { c: ['#a9c4c0', '#86a8a4', '#dfeeea'], parts: [bush('round', 4, 30, 54, 8, { k: 6, open: 80, sw: 1.4, sc: '#a89a8a', fall: .1, tip: false })] },
    'cider-gum': { c: ['#8fb5b0', '#6f9a96', '#dfeeea'], parts: [bush('round', 5, 44, 50, 5.5, { k: 8, open: 80, sw: 1.2, sc: '#c98a8a', fall: .1, tip: false })] },
    'tea-plant': plus(herb('oval', DEEP, { len: 14, n: 5, ht: 44, k: 3, sp: 40, w: .7, sc: '#7a5c40' }), fl('five', '#fbf9ef', [[36, 40], [60, 34]], 3.4, { c2: '#f2c83a' })),
    camellia: plus(tree('oval', DEEP, 22, 22, { len: 15, w: .8, ts: 'fork', f: 10, up: .3, p: 'mid' }), rose('#e0456a', '#f08aa0', [[38, 32], [62, 42]], 7)),
    'dwarf-pomegranate': plus(tree('lance', ['#4fa85a', '#35883f', '#cfe3b0'], 24, 30, { len: 10, w: 1.3, ts: 'fork', f: 10 }), fl('fruit', '#d8452f', [[36, 44], [62, 46]], 4.4), fl('trumpet', '#f0552a', [[50, 26]], 3)),
    'japanese-maple': tree('lobed', ['#c2453a', '#a8323f', '#e98a6a'], 28, 26, { len: 13, w: 1, ts: 'fork', f: 12, tc: '#6a5a4a' }),
    'juniper-bonsai': { c: ['#5a9a6a', '#3a7a55', '#8fc09a'], parts: [trunk(22, { w: 4, style: 'fork', f: 16, c: '#8a6a4a' }), blooms('umbel', '#5a9a6a', [[30, 46], [40, 42]], { r: 9, c2: '#3a7a55' }), blooms('umbel', '#5a9a6a', [[62, 30], [72, 34], [54, 26]], { r: 8, c2: '#3a7a55' })] },
    'chinese-elm-bonsai': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [trunk(28, { w: 4.6, style: 'fork', f: 14, c: '#8a7a6a' }), cloud('scallop', 16, [34, 36], 13, 7, 7, { up: .6 }), cloud('scallop', 16, [64, 42], 13, 7, 7, { up: .6 }), cloud('scallop', 12, [50, 26], 10, 6, 7, { up: .6 })] },
    'fukien-tea-tree': plus({ c: DEEP, parts: [trunk(26, { w: 4, style: 'fork', f: 12, c: '#b0a48a' }), cloud('fat', 14, [36, 38], 12, 8, 8, { up: .6 }), cloud('fat', 14, [63, 42], 12, 8, 8, { up: .6 }), cloud('fat', 10, [50, 28], 9, 6, 8, { up: .6 })] }, fl('dot', '#fbf9ef', [[32, 34], [44, 26], [58, 30], [68, 40]], 1.5)),
    'snow-rose': plus(tree('oval', ['#3f8a50', '#27663f', '#f1f4e4'], 22, 34, { len: 7, w: .8, ts: 'fork', f: 10, rx: 24, ry: 14 }), fl('five', '#fbf9ef', [[30, 40], [42, 30], [56, 28], [68, 38], [50, 42]], 2.4)),
    /* --- More crotons --- */
    'petra-croton': { c: ['#3f7d45', '#e0a13a', '#d9482f'], parts: [trunk(14, { w: 2.6 }), fan('oval', 9, 84, 40, { at: [50, 56], w: .9, p: 'veins', pw: 1.6, e: 32 })] },
    'mammy-croton': { c: ['#d9482f', '#3f7d45', '#f2c83a'], parts: [trunk(12, { w: 2.6 }), fan('ribbon', 11, 90, 36, { at: [50, 58], w: .8, p: 'mid', e: 30, nod: 30 })] },
    'gold-dust-croton': herb('oval', ['#3f8a50', '#2c6c43', '#f2d63a'], { p: 'dots', len: 16, n: 5, ht: 42, k: 2, sp: 46, w: .9, sc: '#7a6a4a' }),
    'zanzibar-croton': grass(['#e0a13a', '#3f7d45', '#d9482f'], 19, 100, 40, { w: 1.5, curl: 60 }),
    'oakleaf-croton': { c: ['#8a3a2f', '#3f7d45', '#f2c83a'], parts: [trunk(14, { w: 2.6 }), fan('lobed', 9, 84, 38, { at: [50, 56], p: 'veins', e: 30 })] },
    'magnificent-croton': { c: ['#3f7d45', '#2c6340', '#f08a6a'], parts: [trunk(14, { w: 2.6 }), fan('oval', 9, 84, 40, { at: [50, 56], w: .9, p: 'dots', e: 32 }), fan('oval', 3, 26, 30, { at: [50, 54], w: .9, p: 'dots', c: ['#f2c83a', '#e0a13a', '#d9482f'] })] },
    'banana-croton': herb('lance', ['#3f8a50', '#2c6c43', '#f2d63a'], { p: 'mid', pw: 2.6, len: 17, n: 5, ht: 40, k: 2, sp: 46, w: 1.5 }),
    'sunny-star-croton': { c: ['#f2d63a', '#3f8a50', '#3f8a50'], parts: [trunk(14, { w: 2.6 }), fan('lance', 11, 90, 36, { at: [50, 56], w: 1.6, p: 'splash', e: 28 })] },
    /* --- More flowering houseplants --- */
    'pink-african-violet': { c: ['#4a8a55', '#356e4a', '#cfe3b0'], parts: [fan('round', 9, 88, 28, { st: .3, e: 26, w: 1.05, sc: '#7a8a5a' }), blooms('five', '#f08ab0', [[42, 46], [56, 42], [50, 52], [62, 52]], { r: 5 })] },
    'white-african-violet': { c: ['#4a8a55', '#356e4a', '#cfe3b0'], parts: [fan('round', 9, 88, 28, { st: .3, e: 26, w: 1.05, sc: '#7a8a5a' }), blooms('five', '#fbf9ef', [[40, 46], [54, 42], [48, 52], [62, 50]], { r: 5 })] },
    'trailing-african-violet': plus(trailing('round', ['#4a8a55', '#356e4a', '#cfe3b0'], { len: 9, top: 20, per: 2, k: 4 }), fl('five', '#9a6ad9', [[36, 50], [50, 44], [64, 50]], 4), { h: 'blooms', kind: 'five', c: '#9a6ad9', r: 3.4, front: true, pts: [[14, 92], [86, 96]] }),
    calandiva: { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('scallop', 9, 86, 30, { st: .2, e: 27, w: .95 }), { h: 'rose', pts: [[38, 34], [48, 26], [60, 30], [52, 40], [42, 44], [64, 42]], c: '#f08aa8', c2: '#f6c3d4', r: 4.6 }] },
    'german-violet': plus(herb('oval', DEEP, { len: 9, n: 7, ht: 26, k: 3, sp: 70, fall: 0 }), fl('five', '#7a6ad9', P7, 3.6, { c2: '#f2c83a' })),
    'florists-cineraria': plus(tuft('scallop', G, 7, 86, 26, { st: .3, w: 1.2 }), daisy('#5a55d9', '#fbf9ef', [[36, 34], [50, 26], [64, 34], [43, 44], [58, 44]], 6.5, { n: 12 })),
    'pocketbook-plant': plus(tuft('scallop', LIME, 7, 86, 26, { st: .2, w: 1.2 }), fl('fruit', '#f2c83a', [[36, 34], [48, 26], [62, 30], [54, 40], [42, 42]], 5, { long: 1.2 }), fl('dot', '#c2453a', [[36, 35], [48, 27], [62, 31], [54, 41], [42, 43]], 1.3)),
    primrose: plus(tuft('ribbon', ['#5aa85e', '#3a8a4c', '#2f7040'], 9, 90, 28, { p: 'veins', w: 1.6 }), fl('five', '#f2d63a', [[40, 42], [52, 36], [62, 44]], 5, { c2: '#f08a2a' })),
    'fairy-primrose': plus(tuft('scallop', G, 9, 90, 24, { st: .3, w: 1.1 }), flS('umbel', '#e98ad0', S3, 6, { c2: '#f6c3ea', sc: '#8aa86a', sw: 1 })),
    crossandra: plus(herb('lance', DEEP, { len: 18, n: 5, ht: 34, k: 1, w: 1.9, sp: 56 }), fl('five', '#f08a3a', [[38, 28], [50, 20], [62, 28]], 5, { c2: '#f2c83a' })),
    'yellow-clivia': { c: ['#2f6e45', '#225539', '#b9d6a2'], parts: [fountain(8, 60, 44, { w: 4.4, curl: 50 }), blooms('umbel', '#f6e08a', [[50, 24]], { r: 9, c2: '#f2c83a', stem: [50, 62], sw: 2.4 })] },
    'rose-grape': { c: DEEP, parts: [bush('oval', 3, 40, 42, 22, { k: 1, w: 1, p: 'veins', open: 66, sw: 2.4 }), { h: 'blooms', kind: 'spike', c: '#f08ab0', c2: '#e0559a', r: 6, pts: [[26, 62, 180], [76, 60, 180]] }] },
    'bat-flower': plus(tuft('paddle', DEEP, 5, 60, 44, { p: 'veins', w: .9, st: .25 }), flS('star', '#3a2a3a', [[50, 24]], 6.5, { c3: '#2a1f2a', c2: '#6a5a6a' }), { h: 'fountain', n: 9, sp: 150, len: 16, w: .5, curl: 90, at: [50, 26], even: true, c: ['#3a2a3a', '#2a1f2a', '#3a2a3a'] }),
    'guppy-plant': plus(trailing('fat', ['#2f6e45', '#225539', '#b9d6a2'], { len: 7, top: 16, per: 2, k: 6, w: .9, sc: '#6a4a3a' }), { h: 'blooms', kind: 'fruit', c: '#f2a02a', r: 2.4, long: 1.5, front: true, pts: [[14, 92, 30], [24, 104, -20], [78, 98, 20], [88, 90, -30]] }),
    'black-pagoda-lipstick-plant': trailing('lance', ['#3a5a48', '#5a3f4a', '#b9d6a2'], { p: 'bands', w: 1.8, len: 12, per: 2, k: 5 }),
    'curly-lipstick-plant': { c: DEEP, parts: [fan('kerrii', 5, 64, 18, { w: .7 }), vines('kerrii', 0, { rope: 6.5, per: 2, end: 108, step: 14 }), { h: 'blooms', kind: 'up', c: '#d8342f', r: 3, front: true, pts: [[14, 110, 180], [86, 106, 180]] }] },
    columnea: plus(trailing('oval', ['#3f6a4a', '#5a3f4a', '#cfe3b0'], { len: 6, top: 14, per: 2, k: 7, w: .9 }), { h: 'blooms', kind: 'trumpet', c: '#e0452f', c2: '#f2c83a', r: 3.4, front: true, pts: [[12, 96, 200], [26, 84, 180], [76, 88, 180], [90, 100, 160]] }),
    stephanotis: plus(climber('oval', DEEP, 7, 16, { w: .9, a0: 76 }), fl('star', '#fbf9ef', [[38, 30], [60, 22], [44, 48], [62, 44]], 3, { c3: '#f1ecd8', c2: '#f2e6a0' })),
    'arabian-jasmine': plus(herb('oval', DEEP, { len: 13, n: 5, ht: 42, k: 3, sp: 46, w: .9 }), { h: 'rose', pts: [[34, 36], [50, 24], [66, 34]], c: '#fbf9ef', c2: '#f4f1dc', r: 4.6 }),
    'peace-lily-picasso': { c: ['#3c8552', '#f4f1e2', '#f4f1e2'], parts: [fan('oval', 7, 58, 42, { e: 30, w: .7, st: .2 }), blooms('spathe', '#fbf9ef', [[61, 24, 10]], { r: 5, stem: [50, 66], c2: '#e9dc9a' })] },
    'flamingo-lily-black': { c: DEEP, parts: [fan('heart', 5, 58, 44, { st: .42, nod: 14, w: .85 }), blooms('spathe', '#3a1f2a', [[40, 22, -14], [63, 18, 12]], { r: 5, stem: [50, 66], c2: '#c9a86a' })] },
    /* --- Orchids --- */
    'lady-slipper-orchid': { c: ['#4f8f52', '#2f6a45', '#c9dc8a'], parts: [fan('lance', 5, 80, 26, { w: 2.2, p: 'dots', e: 24 }), blooms('up', '#8a4a5a', [[50, 26, 90], [50, 26, -90]], { r: 5, stem: [50, 64], sc: '#7a4a4a', sw: 1.6 }), blooms('spathe', '#c9dc8a', [[50, 26]], { r: 4.4, c2: '#8a4a5a' }), blooms('fruit', '#c9a84a', [[50, 31]], { r: 4, long: .8 })] },
    'cymbidium-orchid': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [fountain(11, 60, 50, { w: 1.9, curl: 60 }), blooms('star', '#e9dc6a', [[38, 16], [44, 26], [40, 36], [58, 12], [62, 22], [58, 32]], { r: 3.6, c3: '#d6c84a', c2: '#a8323f', stem: [50, 62], sc: '#6a9a5a' })] },
    'pansy-orchid': { c: ['#7fbf6a', '#5fa052', '#cfe3b0'], parts: [fountain(9, 56, 40, { w: 2.2, curl: 40 }), blooms('five', '#c2456a', [[36, 22], [56, 14], [68, 26]], { r: 6.5, c2: '#fbf9ef', stem: [50, 60], sc: '#6a9a5a' })] },
    'vanda-orchid': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [bush('finger', 1, 0, 44, 20, { k: 5, w: 1.8, open: 78, sw: 3, tip: false }), blooms('five', '#6a5ad9', [[64, 18], [72, 28], [60, 30]], { r: 5.5, c2: '#c9b8ea' }), { h: 'vines', l: 'round', len: 0, k: 1, bead: 0, sw: 1.6, sc: '#b0b8a8', per: 2, end: 96, front: true }] },
    'zygopetalum-orchid': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [fountain(8, 50, 44, { w: 2.6, curl: 40 }), blooms('star', '#6a4a3a', [[40, 20], [58, 14]], { r: 4.4, c3: '#8fae5a', c2: '#8fae5a', stem: [50, 62] }), blooms('dot', '#9a5ad9', [[40, 25], [58, 19]], { r: 3 })] },
    'spider-orchid': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [fan('lance', 4, 50, 36, { w: 1.5 }), blooms('dot', '#8aa85a', [[50, 65]], { r: 4.5 }), { h: 'fountain', n: 6, sp: 150, len: 14, w: .7, curl: 10, at: [62, 20], even: true, c: ['#d6dc6a', '#c9c84a', '#6a3a2a'] }, { h: 'fountain', n: 6, sp: 150, len: 13, w: .7, curl: 10, at: [74, 32], even: true, c: ['#d6dc6a', '#c9c84a', '#6a3a2a'] }, blooms('dot', '#6a3a2a', [[62, 20], [74, 32]], { r: 1.6, stem: [50, 64], sw: 1, sc: '#7a9a5a' })] },
    'masdevallia-orchid': { c: ['#4fa85a', '#35883f', '#cfe3b0'], parts: [fan('paddle', 7, 60, 30, { w: .55, st: .2 }), blooms('tri', '#f0552a', [], {}), blooms('up', '#f0552a', [[36, 22, 180], [62, 16, 180]], { r: 5, stem: [50, 62], sc: '#6a9a5a', sw: 1 }), blooms('trumpet', '#f0552a', [[36, 22], [62, 16]], { r: 3.4, c2: '#f2c83a' })] },
    'nobile-dendrobium-pink': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [columns([[40, 46, 4, -6], [52, 52, 4], [62, 40, 4, 8]], { rings: 8, c: ['#8fae5a', '#7a9a4c', '#5a7a3a'] }), blooms('five', '#f08ad0', [[32, 40], [36, 28], [44, 18], [56, 22], [58, 34], [68, 30], [70, 42]], { r: 4.4, c2: '#7a2f6a' })] },
    'dendrobium-phalaenopsis': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [bush('lance', 2, 14, 40, 15, { k: 3, w: 1.4, open: 66, sw: 3, sc: '#8aa85a', tip: false }), { h: 'spike', c: '#c95ab0', c2: '#7a2f6a' }] },
    'pink-rock-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [bush('lance', 5, 40, 30, 14, { k: 1, w: 1.5, open: 40, sw: 3.4, sc: '#8a7a5a' }), blooms('five', '#f0a3d0', [[30, 26], [38, 16], [50, 10], [60, 16], [70, 26]], { r: 3, c2: '#c2456a', stem: [50, 40], sw: .9 })] },
    'sharry-baby-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [fan('lance', 5, 50, 34, { w: 1.3, e: 28 }), blooms('dot', '#8aa85a', [[50, 65]], { r: 4.5 }), blooms('dot', '#7a2f3a', [[62, 14], [70, 18], [76, 24], [80, 32], [66, 24], [72, 30], [58, 20]], { r: 2.4, stem: [50, 64], sw: .9, sc: '#7a9a5a' }), blooms('dot', '#f6e3ee', [[62, 16], [70, 20], [76, 26], [66, 26]], { r: 1.1 })] },
    'twinkle-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [fan('lance', 6, 56, 26, { w: 1.2 }), blooms('dot', '#f6c3d4', [[30, 30], [34, 22], [40, 16], [48, 12], [56, 12], [62, 16], [68, 22], [72, 30], [44, 24], [58, 24], [50, 20]], { r: 1.9 }), blooms('dot', '#f2c83a', [[40, 16], [56, 12], [68, 22]], { r: .8 })] },
    'butterfly-orchid': { c: ['#4f8f52', '#7a3f3a', '#cfe3b0'], parts: [fan('paddle', 3, 50, 30, { w: .7, p: 'dots' }), blooms('five', '#f2a02a', [[60, 20]], { r: 7, c2: '#8a3a2a', stem: [50, 64], sw: 1 }), { h: 'fountain', n: 3, sp: 30, len: 14, w: .5, curl: 0, at: [60, 16], even: true, c: ['#8a3a2a', '#8a3a2a', '#8a3a2a'] }] },
    'reed-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [bush('fat', 3, 20, 44, 9, { k: 5, w: 1, open: 70, sw: 2, tip: false }), blooms('umbel', '#f0552a', [[42, 16], [58, 20]], { r: 6.5, c2: '#f2c83a' })] },
    'clamshell-orchid': { c: ['#5a9a50', '#3a7a45', '#cfe3b0'], parts: [fan('lance', 4, 44, 36, { w: 1.5 }), blooms('fruit', '#8fae5a', [[50, 64]], { r: 5 }), blooms('fruit', '#3a1f3a', [[60, 18], [70, 28]], { r: 3.4, stem: [50, 62], sw: 1 }), { h: 'fountain', n: 5, sp: 60, len: 12, w: .7, curl: 30, at: [60, 21], even: true, c: ['#c9dc6a', '#b5c84a', '#c9dc6a'] }] },
    'vanilla-orchid': plus(climber('fat', ['#5aa257', '#3a8249', '#cfe3b0'], 9, 15, { w: .8, a0: 80, a1: 70, bare: false, tc: '#6a9a5a', tw: 2.2, h: 50 }), fl('trumpet', '#e6e08a', [[62, 30, 40]], 3.4, { c2: '#f2c83a' })),
    'chinese-ground-orchid': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fan('lance', 5, 40, 44, { w: 2, p: 'melon', pw: .7 }), blooms('trumpet', '#c95ab0', [[40, 20, -30], [52, 12], [62, 22, 30]], { r: 4, c2: '#f6e3ee', stem: [50, 60], sw: 1 })] },
    'nuns-orchid': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fan('lance', 5, 50, 48, { w: 2.6, p: 'melon', pw: .7 }), blooms('trumpet', '#8a4a3a', [[46, 10, -20], [56, 18, 30], [44, 24, -40]], { r: 4.4, c2: '#fbf9ef', stem: [50, 60], sw: 1.6 })] },
    'lady-of-the-night-orchid': { c: ['#5a9a6a', '#3a7a55', '#cfe3b0'], parts: [fan('finger', 7, 60, 36, { w: 1 }), blooms('heart', '#fbf9ef', [], {}), blooms('spathe', '#fbf9ef', [[40, 28, 180], [62, 22, 180]], { r: 3.6, c2: '#e6efd6', stem: [50, 60], sw: .9 }), { h: 'fountain', n: 5, sp: 110, len: 10, w: .6, curl: 0, at: [40, 26], even: true, c: ['#e6efd6', '#d6e6c0', '#e6efd6'] }, { h: 'fountain', n: 5, sp: 110, len: 10, w: .6, curl: 0, at: [62, 20], even: true, c: ['#e6efd6', '#d6e6c0', '#e6efd6'] }] },
    'coconut-orchid': plus(grass(['#5aa257', '#3a8249', '#cfe3b0'], 15, 96, 38, { w: 1.1, curl: 80 }), fl('star', '#a8323f', [[36, 58], [50, 54], [64, 58]], 3.4, { c3: '#c2453a', c2: '#f2e6a0' })),
    'monkey-face-orchid': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fan('paddle', 7, 56, 34, { w: .5, st: .2 }), { h: 'blooms', kind: 'star', c: '#c9a87a', c3: '#b08a5a', c2: '#6a3a2a', r: 5, front: true, pts: [[24, 86, 180], [80, 90, 180]] }] },
    'mini-moth-orchid': { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('paddle', 4, 76, 22, { w: .72, e: 22, p: 'mid' }), blooms('five', '#fbf9ef', [[40, 24], [52, 16], [64, 24]], { r: 4.4, c2: '#f2c83a', stem: [50, 60], sw: 1.1, sc: '#7a9a5a' })] },
    'yellow-moth-orchid': { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('paddle', 4, 76, 30, { w: .72, e: 30, p: 'mid' }), { h: 'spike', c: '#f2d63a', c2: '#c2453a' }] },
    'white-moth-orchid': { c: ['#3f8a50', '#2c6c43', '#cfe3b0'], parts: [fan('paddle', 4, 76, 30, { w: .72, e: 30, p: 'mid' }), { h: 'spike', c: '#fbf9ef', c2: '#f2c83a' }] },
    /* --- More bromeliads --- */
    'yellow-guzmania': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [fountain(11, 84, 40, { w: 3.6, curl: 60 }), fan('lance', 7, 58, 34, { at: [50, 50], w: 1.4, e: 22, c: ['#f2d63a', '#e0b82a', '#f6e68a'] })] },
    'cone-headed-guzmania': { c: ['#4a9453', '#2f7545', '#cfe3b0'], parts: [fountain(13, 90, 40, { w: 3, curl: 60 }), blooms('spike', '#e0452f', [[50, 30]], { r: 8, c2: '#f2c83a', stem: [50, 62], sc: '#c9342a', sw: 2.4 })] },
    'fireball-neoregelia': clump(['#c2343f', '#a82a35', '#e0707a'], [[34, 15, 64], [64, 16, 62], [50, 12, 68]]),
    'tricolor-blushing-bromeliad': { c: ['#4a9453', '#2f7545', '#f1ecc0'], parts: [fan('sword', 11, 84, 40, { e: 38, w: 1.5, p: 'two' }), fan('sword', 7, 70, 18, { w: 1.6, e: 16, c: ['#f06a8a', '#e0456a', '#f6c3d4'] })] },
    'queens-tears': { c: ['#5a9a6a', '#3a7a55', '#cfe3b0'], parts: [fountain(15, 80, 46, { w: 1.6, curl: 70 }), { h: 'blooms', kind: 'spike', c: '#f08aa8', c2: '#3a5ad9', r: 4, front: true, pts: [[20, 84, 180], [82, 90, 180]] }] },
    'flaming-torch': plus(tuft('ribbon', ['#5aa257', '#3a8249', '#cfe3b0'], 7, 60, 44, { w: 1.2, e: 36 }), flS('spike', '#f0452a', [[50, 26]], 7.5, { c2: '#7a4ad9', sc: '#e98a9a', sw: 2.2 })),
    'pink-earth-star': tuft('zig', ['#f08aa8', '#e0709a', '#5a7a5a'], 11, 100, 30, { p: 'mid', pw: 3, w: 1.1, e: 28 }),
    'zebra-earth-star': tuft('zig', ['#6a4a4a', '#4a3a3a', '#e6e0d6'], 9, 100, 32, { p: 'bands', w: 1.2, e: 30 }),
    'black-mystic-earth-star': tuft('zig', ['#2f2a2f', '#221f24', '#c9c3c9'], 9, 100, 32, { p: 'bands', w: 1.1, e: 30 }),
    'pineapple-plant': { c: ['#6f9a84', '#4f7f6a', '#cfe3b0'], parts: [fountain(15, 96, 44, { w: 1.9, curl: 50 }), blooms('fruit', '#e0a13a', [[50, 34]], { r: 8, long: .8, stem: [50, 62], sw: 3, sc: '#6f9a6a' }), fan('aloe', 5, 60, 12, { at: [50, 25], w: 1.4, c: ['#5a9a6a', '#3a7a55', '#cfe3b0'] })] },
    'variegated-pineapple': { c: ['#6f9a84', '#4f7f6a', '#f6e3d6'], parts: [fountain(15, 96, 44, { w: 2.2, curl: 50, stripe: true }), blooms('fruit', '#e9708a', [[50, 34]], { r: 7, long: .8, stem: [50, 62], sw: 3, sc: '#e9a3a8' }), fan('aloe', 5, 60, 12, { at: [50, 26], w: 1.4, c: ['#e98a9a', '#d9707a', '#f6c3cc'] })] },
    'king-of-bromeliads': tuft('ribbon', ['#9fcf6a', '#7fb858', '#2f5f45'], 11, 80, 48, { p: 'bands', w: 1.5, e: 42 }),
    'lobster-claw-bromeliad': plus(tuft('ribbon', ['#5aa257', '#3a8249', '#cfe3b0'], 9, 76, 34, { w: 1.1, e: 30 }), flS('spathe', '#f2c83a', [[50, 30]], 7, { c2: '#e0452f', sc: '#e0452f', sw: 2 })),
    'matchstick-bromeliad': plus(tuft('ribbon', ['#5aa257', '#3a8249', '#cfe3b0'], 9, 70, 40, { w: 1.2, e: 34 }), flS('spike', '#f08ab0', [[50, 24]], 6, { c2: '#5a5ad9', sc: '#e98aa8', sw: 2 })),
    'blue-tango-bromeliad': plus(tuft('ribbon', ['#4a9453', '#2f7545', '#cfe3b0'], 9, 74, 44, { w: 1.2, e: 38 }), flS('umbel', '#5a6ad9', [[50, 22]], 9, { c2: '#f06a9a', sc: '#f06a9a', sw: 2.4 })),
    'sawblade-dyckia': tuft('aloe', ['#5a9a5c', '#3a7a4a', '#cfe3b0'], 15, 100, 30, { w: 1.3, e: 28 }),
    'cherry-coke-dyckia': tuft('aloe', ['#6a2f3a', '#4a222c', '#c9a3a8'], 15, 100, 32, { w: 1, e: 30 }),
    'imperial-bromeliad': tuft('ribbon', ['#6a8a70', '#8a4a5a', '#cfe3d6'], 13, 96, 46, { w: 1.8, e: 44, p: 'mid' }),
    /* --- Air plants --- */
    xerographica: grass(['#b9cdc4', '#9ab8a8', '#e6eee8'], 15, 110, 34, { w: 3.6, curl: 170, at: [50, 62], even: true }),
    'medusas-head-air-plant': { c: ['#a9c4b8', '#86a898', '#e6eee8'], parts: [blooms('fruit', '#a9c4b8', [[50, 62]], { r: 8, long: .8 }), fountain(9, 100, 34, { w: 1.9, curl: 110, at: [50, 58], even: true })] },
    'bulbous-air-plant': { c: ['#4f9a58', '#337a48', '#cfe3b0'], parts: [blooms('fruit', '#5a9a6a', [[50, 62]], { r: 7, long: .9 }), fountain(7, 110, 30, { w: 1.1, curl: 140, at: [50, 58], even: true })] },
    'stricta-air-plant': { c: ['#8fb5a0', '#6a9a84', '#e6efe8'], parts: [fountain(17, 100, 30, { w: 1.4, curl: 40, at: [50, 66], even: true }), blooms('spike', '#f08ab0', [[50, 40]], { r: 5.5, c2: '#7a6ad9' })] },
    'spanish-moss': { c: ['#a9bdb0', '#86a094', '#c9d6cc'], parts: [fountain(9, 100, 14, { w: 1, curl: 90, even: true }), vines('needle', 6, { k: 10, per: 2, sw: 1.4, w: 2.4, end: 118, step: 6, swing: 120 })] },
    'pink-quill': plus(grass(['#4f9a58', '#337a48', '#8a4a5a'], 17, 96, 36, { w: 1.3, curl: 60 }), { h: 'blooms', kind: 'fruit', c: '#f08ab0', r: 6, long: .5, pts: [[50, 30]], stem: [50, 62], sw: 1.6 }, fl('five', '#6a4ad9', [[56, 26]], 2.6)),
    'snowball-air-plant': grass(['#dfe8e2', '#c9d6cc', '#ffffff'], 25, 150, 26, { w: .9, curl: 20, at: [50, 58], even: true }),
    'juncea-air-plant': grass(['#7fa88a', '#5a8a6c', '#cfe3d6'], 19, 40, 54, { w: .8, curl: 10, even: true }),
    'peach-air-plant': { c: ['#b9cdc0', '#9ab8a4', '#e6eee8'], parts: [fountain(13, 100, 34, { w: 2.6, curl: 70, at: [50, 66] }), fountain(7, 60, 22, { w: 2.2, curl: 40, at: [50, 62], c: ['#f6b08a', '#f09a7a', '#f6c3a8'] })] },
    'shirley-temple-air-plant': grass(['#b9cdbc', '#9fb8a4', '#e6eee8'], 11, 120, 30, { w: 3, curl: 260, at: [50, 60], even: true }),
    'brachycaulos-air-plant': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fountain(15, 110, 32, { w: 2, curl: 70, at: [50, 66] }), fountain(7, 70, 18, { w: 1.9, curl: 40, at: [50, 62], c: ['#e0455a', '#c2343f', '#f08a9a'] })] },
    'aeranthos-air-plant': { c: ['#7fa894', '#5a8a76', '#dfe8e0'], parts: [fountain(15, 80, 30, { w: 1.5, curl: 30, at: [50, 66], even: true }), blooms('spike', '#e0458a', [[56, 34, 20]], { r: 5, c2: '#3a3ab0' })] },
    /* --- Carnivorous plants --- */
    'venus-flytrap': { c: ['#6fbf5a', '#4fa24c', '#e0556a'], parts: [blooms('trap', '#6fbf5a', [[24, 52, -60], [36, 40, -30], [50, 34, 0], [64, 40, 30], [76, 52, 60]], { r: 5.5, c2: '#e0556a', stem: [50, 66], sc: '#5aa24c', sw: 2.4 })] },
    'red-dragon-flytrap': { c: ['#a8323f', '#8a2a35', '#5a1f2a'], parts: [blooms('trap', '#a8323f', [[24, 52, -60], [36, 40, -30], [50, 34, 0], [64, 40, 30], [76, 52, 60]], { r: 5.5, c2: '#5a1f2a', stem: [50, 66], sc: '#8a2a35', sw: 2.4 })] },
    'cape-sundew': plus(grass(['#7fbf5a', '#5aa24c', '#e0556a'], 13, 100, 34, { w: 1.3, curl: 50, even: true }), fl('dot', '#e0556a', [[22, 52], [28, 42], [36, 34], [44, 30], [56, 30], [64, 34], [72, 42], [78, 52]], 1.5)),
    'spoon-leaved-sundew': plus(tuft('fat', ['#c2553a', '#a8423a', '#f0a38a'], 13, 100, 20, { w: .6 }), flS('five', '#f6c3d4', [[50, 30]], 2.6, { sw: .8, sc: '#a8524a' })),
    'forked-sundew': { c: ['#7fbf5a', '#c2553a', '#e0556a'], parts: [trunk(26, { w: 1, style: 'fork', f: 8, c: '#7fbf5a', x: 40 }), trunk(34, { w: 1, style: 'fork', f: 9, c: '#7fbf5a' }), trunk(28, { w: 1, style: 'fork', f: 8, c: '#7fbf5a', x: 60 }), blooms('dot', '#e0556a', [[32, 42], [48, 50], [41, 34], [59, 42], [52, 42], [68, 50]], { r: 1.6 })] },
    'purple-pitcher-plant': { c: G, parts: [blooms('pitcher', '#7a3f5a', [[32, 67, -52], [43, 67, -20], [57, 67, 12], [69, 67, 46]], { r: 7.5, c2: '#3a1f2a', c3: '#8fae5a' })] },
    'yellow-trumpet-pitcher': { c: G, parts: [blooms('pitcher', '#c9dc5a', [[38, 67, -14], [50, 67, 0, 1.25], [62, 67, 14]], { r: 9, c2: '#7a3f3a', c3: '#e6e06a' })] },
    'white-trumpet-pitcher': { c: G, parts: [blooms('pitcher', '#6fae5a', [[36, 67, -16], [50, 67, 2, 1.25], [63, 67, 16]], { r: 9, c2: '#a8323f', c3: '#f6e3ea' })] },
    'cobra-lily': { c: G, parts: [blooms('pitcher', '#8fbf5a', [[38, 67, -14], [52, 67, 2, 1.15], [64, 67, 18, .8]], { r: 7.5, c2: '#6fa04a', c3: '#8fbf5a' }), blooms('dot', '#8fbf5a', [[32.6, 44], [53, 40], [69.6, 49]], { r: 5.5 }), { h: 'blooms', kind: 'up', c: '#a8323f', r: 3.4, pts: [[36, 46, 170], [57, 43, 170], [72, 51, 160, .8]] }] },
    'monkey-cups': { c: ['#5aa257', '#3a8249', '#c2453a'], parts: [fan('lance', 7, 76, 32, { w: 2, p: 'mid' }), { h: 'blooms', kind: 'pitcher', c: '#c2553a', c2: '#7a2f2a', c3: '#8fae5a', r: 6, front: true, pts: [[14, 114], [86, 116]] }, { h: 'vines', l: 'round', len: 0, k: 1, bead: 0, sw: 1.1, end: 96, front: true }] },
    'bloody-mary-nepenthes': { c: ['#5a8a57', '#3a6a49', '#c2453a'], parts: [fan('lance', 7, 76, 30, { w: 1.9, p: 'mid' }), { h: 'blooms', kind: 'pitcher', c: '#a8222f', c2: '#5a141c', c3: '#a8222f', r: 5.6, front: true, pts: [[14, 112], [86, 114]] }, { h: 'vines', l: 'round', len: 0, k: 1, bead: 0, sw: 1.1, end: 94, front: true }] },
    'mexican-butterwort': plus(ros(['#b5dc6a', '#9fcc58', '#e6f0b0'], 24), flS('five', '#c95ab0', [[50, 26]], 4.4, { c2: '#fbf9ef', sw: .9, sc: '#8fae5a' })),
    'bunny-ears-bladderwort': plus(herb('round', ['#6fbf5a', '#4fa24c', '#cfe3b0'], { len: 3.4, n: 9, ht: 12, k: 3, sp: 84, fall: 0 }), flS('up', '#e6e0f6', [[32, 40], [42, 30], [52, 26], [62, 32], [70, 42]], 2.6, { sw: .7, sc: '#8fae8a' })),
    'albany-pitcher-plant': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fan('oval', 7, 80, 18, { w: 1 }), { h: 'blooms', kind: 'pitcher', c: '#8a3a3a', c2: '#3a1f1f', c3: '#6a8a4a', r: 6, pts: [[34, 68, -24, .8], [50, 69, 0], [66, 68, 24, .8]] }] },
    /* --- More echeverias and rosette succulents --- */
    'echeveria-lola': ros(['#d6d9dc', '#c3c9d0', '#e9a3b8'], 26, { tips: true }),
    'perle-von-nurnberg': ros(['#b9a3c4', '#9a86ac', '#e98ab0'], 27),
    'black-prince-echeveria': ros(['#3a2f33', '#2a2226', '#7fae5a'], 26, { tips: true }),
    'lipstick-echeveria': ros(['#9fcf6a', '#7fb858', '#d8342f'], 27, { tips: true }),
    'chenille-plant-echeveria': { c: ['#8fb58a', '#6a9a70', '#c2453a'], parts: [trunk(12, { w: 3, c: '#9a8468' }), rosette({ r: 22, tips: true, at: [50, 56] })] },
    'mexican-firecracker': plus(ros(['#7fae7a', '#5a9060', '#e6eee0'], 23, { tips: true }), flS('bell', '#e0452f', [[36, 26], [62, 20]], 3, { c2: '#f2c83a', sc: '#c98a7a', sw: 1 })),
    'ghost-echeveria': ros(['#cfd6d9', '#b8c0c9', '#e6dce6'], 28),
    'topsy-turvy-echeveria': tuft('finger', ['#a9c4c0', '#86a8a4', '#dfeeea'], 13, 116, 25, { w: 1.5, p: 'mid' }),
    'painted-lady-echeveria': clump(['#a9cfb8', '#86b89c', '#e0552a'], [[36, 16, 66], [62, 18, 64], [50, 12, 68]], { tips: true }),
    'blue-rose-echeveria': clump(['#8fb8c4', '#6a9aac', '#e98a9a'], [[42, 22, 64], [72, 11, 67], [24, 9, 68]]),
    'afterglow-echeveria': ros(['#c9a3d0', '#e98ab0', '#f6c3d4'], 28),
    'woolly-rose': ros(['#8fbf7a', '#6fa460', '#a8423a'], 24, { tips: true }),
    'painted-echeveria': tuft('fat', ['#7fae7a', '#5a9060', '#a8323f'], 11, 96, 28, { p: 'two', w: .9 }),
    'raindrops-echeveria': plus(ros(['#8fc0a4', '#6aa584', '#e98a9a'], 26), fl('dot', '#b9e0c9', [[38, 50], [50, 44], [62, 50], [44, 58], [56, 58]], 1.8)),
    'neon-breakers-echeveria': tuft('scallop', ['#b08ac4', '#f06a9a', '#f6a3c0'], 13, 100, 27, { w: .9, p: 'edge', in: .8 }),
    'echeveria-cubic-frost': tuft('fat', ['#c9b8dc', '#b0a0cc', '#e6dcf0'], 13, 100, 24, { w: 1.1, p: 'mid' }),
    moonstones: { c: ['#c9d0dc', '#b0b8cc', '#e9c3d0'], parts: [blooms('fruit', '#c9d0dc', [[36, 60], [50, 62], [64, 60], [42, 50], [58, 50], [50, 42]], { r: 7, long: .85 })] },
    'little-jewel': tuft('finger', ['#8fb0b8', '#6f949c', '#c9a3c4'], 11, 110, 22, { w: 1.6, p: 'edge', in: .7 }),
    'fred-ives': ros(['#c9a3a8', '#9aa8b8', '#f0b08a'], 28),
    'debbie-graptoveria': ros(['#c9a3c9', '#b08ab8', '#f6c3d4'], 24),
    opalina: ros(['#c9dcd6', '#a9c4c9', '#f6c3d4'], 25, { tips: true }),
    'california-sunset': clump(['#f0a36a', '#e0855a', '#f6c3a0'], [[36, 17, 64], [63, 19, 62], [50, 13, 68]]),
    'bronze-graptosedum': clump(['#a8524a', '#8a423f', '#c98a7a'], [[34, 15, 64], [62, 17, 62], [48, 13, 68], [76, 9, 68]]),
    'mountain-rose': plus(clump(['#8fc88a', '#6aac6a', '#e6f0d6'], [[38, 15, 62], [62, 14, 64]]), fl('dot', '#6aac6a', [[38, 52], [62, 54]], 5), fl('dot', '#8fc88a', [[38, 52], [62, 54]], 3)),
    'cobweb-houseleek': plus(clump(['#7fae7a', '#5a9060', '#a8485a'], [[40, 17, 66], [66, 12, 67], [24, 9, 68]], { tips: true }), fl('dot', '#f4f4ee', [[40, 54], [66, 58], [24, 62]], 3)),
    'ruby-heart-sempervivum': clump(['#7fa88a', '#a8323f', '#c96a7a'], [[44, 20, 66], [70, 10, 67], [24, 9, 67]], { tips: true }),
    'black-sempervivum': clump(['#4a2f3a', '#7fae5a', '#3a2230'], [[46, 20, 66], [72, 10, 67], [24, 10, 67]], { tips: true }),
    'chinese-dunce-cap': { c: ['#a9c4b8', '#86a898', '#dfeee6'], parts: [rosette({ r: 17, at: [34, 66] }), rosette({ r: 14, at: [68, 66] }), columns([[50, 34, 9]], { rings: 3.4 })] },
    'giant-chalk-dudleya': tuft('lance', ['#dfe6e6', '#c9d6d9', '#ffffff'], 15, 100, 34, { w: 1.9 }),
    /* --- Sedums --- */
    'jelly-bean-plant': { c: ['#7fbf5a', '#5fa04c', '#d8452f'], parts: [bush('finger', 5, 50, 34, 7, { k: 5, w: 2.6, open: 62, sw: 1.6, p: 'edge', in: .7, fall: .2 })] },
    'pink-jelly-bean': { c: ['#f0a3b0', '#e98a9a', '#c9dcb8'], parts: [bush('finger', 5, 50, 34, 7, { k: 5, w: 2.6, open: 62, sw: 1.6, fall: .2 })] },
    'golden-sedum': clump(['#e6c84a', '#f09a3a', '#f6e08a'], [[36, 16, 62], [62, 18, 60], [50, 13, 68]], { tips: false }),
    'baby-burros-tail': { c: ['#a9cfb0', '#86b890', '#dfeee2'], parts: [fan('round', 7, 74, 11, {}), vines('round', 0, { rope: 5.4, per: 2, end: 112, step: 10 })] },
    'angelina-stonecrop': { c: ['#d6dc4a', '#b5c83c', '#f0a33a'], parts: [fountain(11, 96, 20, { w: 2, curl: 50, even: true }), vines('needle', 5, { k: 9, per: 2, sw: 1.2, w: 3.6, end: 100, step: 8, swing: 70 })] },
    'dragons-blood-sedum': trailing('scallop', ['#a8323f', '#7a2a35', '#5a8a50'], { len: 6, top: 14, per: 2, k: 7, n: 7 }),
    'tokyo-sun-sedum': trailing('round', ['#e6e04a', '#c9c83c', '#f6f0a0'], { len: 3.6, top: 12, per: 2, k: 10, n: 9 }),
    'little-missy-sedum': trailing('kerrii', ['#7fb86a', '#f6c3d4', '#f4f1e2'], { p: 'edge', len: 5, top: 12, per: 2, k: 9, n: 7 }),
    'autumn-joy-sedum': plus(herb('scallop', ['#8fbf8a', '#6fa474', '#dfeee0'], { len: 12, n: 5, ht: 36, k: 3, sp: 40, w: 1.1 }), fl('umbel', '#e0709a', [[30, 30], [42, 24], [56, 22], [68, 30]], 7, { c2: '#c2456a' })),
    'ruby-necklace': plus({ c: ['#8a5a8a', '#6a9a5a', '#c98ac4'], parts: [fan('finger', 6, 72, 13, { w: 1.8 }), vines('finger', 7, { k: 7, per: 2, w: 2, sw: 1, sc: '#a8327a', end: 112, step: 10, swing: 100 })] }, fl('five', '#f2d63a', [[50, 44]], 3)),
    /* --- Jades and other crassulas --- */
    'sunset-jade': { c: ['#e6c84a', '#8fb85a', '#d9482f'], parts: [trunk(26, { w: 4.4, style: 'fork', f: 11, c: '#9a8468' }), cloud('fat', 7, [39, 34], 10, 9, 16, { w: 1, up: .4, p: 'edge', in: .82 }), cloud('fat', 7, [62, 40], 10, 9, 16, { w: 1, up: .4, p: 'edge', in: .82 }), cloud('fat', 5, [50, 24], 8, 6, 15, { w: 1, up: .6, p: 'edge', in: .82 })] },
    'variegated-jade': { c: ['#8fbf7a', '#f1ecc0', '#f6c3cc'], parts: [trunk(26, { w: 4.4, style: 'fork', f: 11, c: '#9a8468' }), cloud('fat', 7, [39, 34], 10, 9, 16, { w: 1, up: .4 }), cloud('fat', 7, [62, 40], 10, 9, 16, { w: 1, up: .4 }), cloud('fat', 5, [50, 24], 8, 6, 15, { w: 1, up: .6 })] },
    'mini-jade': { c: ['#6fa85e', '#478651', '#b46d62'], parts: [trunk(16, { w: 3.6, style: 'fork', f: 9, c: '#9a8468' }), cloud('fat', 12, [40, 44], 11, 8, 9, { w: 1, up: .4 }), cloud('fat', 12, [60, 48], 11, 8, 9, { w: 1, up: .4 })] },
    'silver-dollar-jade': tree('round', ['#a9bdc0', '#8aa5a8', '#a8485a'], 22, 13, { ts: 'fork', f: 10, tw: 4.4, tc: '#9a8468', len: 14, w: 1.05, rx: 22, ry: 13, up: .4, p: 'edge', lift: 8 }),
    'ripple-jade': tree('wing', ['#8fb0a8', '#6f948c', '#a8485a'], 22, 16, { ts: 'fork', f: 10, tw: 4, tc: '#9a8468', len: 14, w: .6, rx: 22, ry: 13, up: .4, p: 'edge', lift: 8 }),
    'string-of-buttons': { c: ['#8fb8a0', '#6a9a84', '#e0708a'], parts: [bush('tri', 5, 44, 44, 7, { k: 6, open: 90, sw: 1.2, p: 'edge', in: .8, fall: .15, tip: false })] },
    'babys-necklace': { c: ['#8fb8a0', '#d95a6a', '#e9a3a8'], parts: [bush('round', 5, 50, 42, 5, { k: 7, open: 90, sw: 1.1, fall: .15, tip: false })] },
    'campfire-crassula': tuft('lance', ['#e0452f', '#f08a2a', '#b5d44a'], 15, 100, 28, { w: 1.7, nod: 12 }),
    'watch-chain': posts(['#5aa257', '#4a9450', '#2f6a40'], [[30, 22, 3.4, -30], [38, 34, 3.4, -14], [46, 42, 3.4, -4], [54, 44, 3.4, 4], [62, 36, 3.4, 14], [70, 24, 3.4, 30]], { rings: 2 }),
    'buddhas-temple': posts(['#9ab8a0', '#86a48c', '#5a7a66'], [[38, 26, 11, -8], [62, 22, 11, 8], [50, 40, 12]], { rings: 2.6 }),
    'miniature-pine-tree': { c: ['#5aa257', '#3a8249', '#8a6a4a'], parts: [bush('finger', 3, 24, 52, 9, { k: 7, w: 1.4, open: 62, sw: 2.2, sc: '#8a6a4a', fall: .12 })] },
    'propeller-plant': plus({ c: ['#a9bdb8', '#86a09c', '#dfe8e6'], parts: [along('wing', 8, 34, 22, { bare: true, a0: 80, a1: 60, lo: .05, taper: 0, w: .6 })] }, fl('umbel', '#e0392f', [[50, 20]], 8, { c2: '#f0552a' })),
    'calico-kitten': trailing('kerrii', ['#8fbf7a', '#f08ab0', '#f4f1e2'], { p: 'edge', len: 6, top: 14, per: 2, k: 8, n: 7, sc: '#c96a8a' }),
    'jade-necklace': posts(['#8fb8a0', '#7aa48c', '#d95a6a'], [[32, 20, 6, -36], [42, 30, 6, -12], [52, 36, 6, 4], [62, 28, 6, 18], [70, 18, 6, 40]], { rings: 3 }),
    /* --- Kalanchoes --- */
    'felt-bush': { c: ['#a9b5a0', '#8a9a84', '#8a6a4a'], parts: [trunk(16, { w: 3.4, c: '#9a8468' }), fan('arrow', 5, 96, 36, { at: [50, 56], st: .25, w: 1.1, p: 'edge', in: .86, e: 32 })] },
    'chandelier-plant': plus({ c: ['#8a9a94', '#6a7a76', '#4a3a4a'], parts: [bush('finger', 3, 22, 50, 14, { k: 5, w: 1, open: 70, sw: 2, p: 'dots', tip: false, fall: .1 })] }, fl('bell', '#f0704a', [[44, 14], [50, 12], [56, 14]], 3, { c2: '#f0704a' })),
    'lavender-scallops': herb('scallop', ['#a9b8c4', '#8a9cac', '#e98ab0'], { len: 13, n: 5, ht: 36, k: 3, sp: 44, p: 'edge', in: .82, sc: '#9a8aa0' }),
    'penwiper-plant': tuft('round', ['#a9c4b0', '#86a890', '#6a3a5a'], 7, 76, 36, { p: 'dots', w: 1, e: 30 }),
    'flower-dust-plant': plus(herb('scallop', ['#c9cfd6', '#b0b8c4', '#e6eef0'], { len: 10, n: 7, ht: 26, k: 2, sp: 70 }), fl('five', '#e070c0', [[32, 34], [44, 26], [58, 26], [68, 34]], 3.4, { c2: '#f2d66b' })),
    'copper-spoons': { c: ['#b0703a', '#8a5a3a', '#a9b5a0'], parts: [bush('fat', 3, 30, 44, 16, { k: 2, w: 1.1, open: 50, sw: 2.6, sc: '#9a8468' })] },
    'pies-from-heaven': herb('tri', ['#c9cfc6', '#b0b8ac', '#6a4a3a'], { p: 'dots', len: 11, n: 5, ht: 30, k: 3, sp: 44, open: 80 }),
    'donkey-ears': tuft('lance', ['#a9c4a8', '#86a888', '#6a4a4a'], 7, 84, 50, { w: 2.6, p: 'dots', e: 44 }),
    'cathedral-bells': plus(herb('scallop', ['#6fae5a', '#4f9048', '#a8323f'], { len: 16, n: 3, ht: 46, k: 2, sp: 30, p: 'edge', in: .88, sc: '#7a8a5a' }), fl('bell', '#c98a8a', [[40, 14], [50, 10], [60, 14]], 3.4, { c2: '#e9c3a8' })),
    'coral-bells-kalanchoe': plus(trailing('round', ['#5aa257', '#3a8249', '#cfe3b0'], { len: 5.5, top: 14, per: 2, k: 7, n: 7 }), { h: 'blooms', kind: 'bell', c: '#f06a6a', c2: '#f06a6a', r: 3, front: true, pts: [[14, 96], [24, 108], [78, 104], [88, 94]] }),
    'silver-teaspoons': { c: ['#dfe6e0', '#c9d6cc', '#ffffff'], parts: [bush('fat', 3, 30, 44, 15, { k: 3, w: 1, open: 50, sw: 2.4, sc: '#b0a898' })] },
    /* --- Aloes, haworthias and gasterias --- */
    'lace-aloe': tuft('aloe', ['#3f7d4a', '#2a6240', '#f1f4e4'], 11, 130, 27, { w: 1.1, p: 'dots' }),
    'tiger-tooth-aloe': { c: ['#7fbf5a', '#5fa04c', '#f1f4e4'], parts: [along('aloe', 9, 40, 13, { bare: true, a0: 80, a1: 60, lo: .05, taper: 0, w: 1.5, x: 42 }), along('aloe', 7, 30, 13, { bare: true, a0: 80, a1: 60, lo: .05, taper: 0, w: 1.5, x: 62 })] },
    'christmas-carol-aloe': tuft('aloe', ['#3f7d4a', '#2a6240', '#d8342f'], 9, 80, 34, { w: 1.6, p: 'edge', in: .74 }),
    'tiger-aloe': tuft('sword', ['#3f6a4a', '#2c5540', '#f1f4e4'], 9, 64, 34, { w: 2.1, p: 'bands', e: 30 }),
    'short-leaved-aloe': tuft('aloe', ['#8fb0b0', '#6f9494', '#f0b08a'], 13, 100, 26, { w: 2.2 }),
    'spiral-aloe': { c: ['#7fa894', '#5a8a76', '#5a3a2a'], parts: [fan('sword', 15, 120, 28, { w: 1.7, lean: 14 }), fan('sword', 11, 96, 21, { w: 1.7, lean: -14 }), fan('sword', 7, 64, 13, { w: 1.7, lean: 16 })] },
    'torch-aloe': plus({ c: ['#6fa67c', '#458a63', '#e3efd6'], parts: [trunk(16, { w: 4, c: '#9a8468' }), fan('aloe', 11, 100, 34, { at: [50, 54], w: .9, e: 30 })] }, flS('spike', '#f0552a', [[50, 16]], 5, { c2: '#f08a2a', sc: '#8a9a6a', sw: 1.6 })),
    'coral-aloe': tuft('lance', ['#a9c4c0', '#86a8a4', '#f08a7a'], 9, 80, 42, { w: 2.6, p: 'edge', in: .86 }),
    'fan-aloe': { c: ['#8fb0b0', '#6f9494', '#f0a38a'], parts: [trunk(26, { w: 5, style: 'fork', f: 12, c: '#b0a48a' }), fan('finger', 9, 50, 22, { at: [38, 42], w: 1.6, lean: -10 }), fan('finger', 9, 50, 22, { at: [62, 48], w: 1.6, lean: 12 })] },
    'blue-elf-aloe': plus(tuft('aloe', ['#8fb0b8', '#6f949c', '#dfeef0'], 11, 60, 40, { w: .9 }), flS('spike', '#f0704a', [[40, 14], [60, 18]], 4, { c2: '#f09a6a', sc: '#a8846a', sw: 1.2 })),
    'pink-blush-aloe': tuft('aloe', ['#5a8a6a', '#3f6a55', '#f08aa0', '#f6c3cc'], 9, 80, 32, { w: 1.6, p: 'edge', p2: 'dots', in: .76 }),
    'snowflake-aloe': tuft('aloe', ['#7a9a8a', '#5a7a6c', '#ffffff'], 11, 90, 28, { w: 1.5, p: 'dots' }),
    'soap-aloe': tuft('aloe', ['#5a8a5c', '#3f6a4a', '#e6efd6'], 9, 86, 40, { w: 1.9, p: 'dots' }),
    'fairy-washboard': tuft('sword', ['#3f7d4a', '#2a6240', '#6aa878'], 11, 104, 28, { w: 2.1, p: 'bands' }),
    'cathedral-window-haworthia': tuft('fat', ['#9fd08a', '#7ab86a', '#e6f6d6'], 13, 100, 24, { w: 1.1, p: 'center' }),
    'star-window-plant': tuft('fat', ['#7fbf6a', '#5fa052', '#d9f0c9'], 11, 110, 22, { w: 1.2, p: 'veins' }),
    'horses-teeth': posts(['#5a8a5c', '#4a7a50', '#c9dcc0'], [[26, 12, 8, -40], [36, 16, 8, -20], [46, 18, 8, -6], [56, 18, 8, 6], [66, 16, 8, 20], [76, 12, 8, 40]], { rings: 30 }),
    'zebra-wart': { c: ['#3f6a4a', '#2c5540', '#f1f4e4'], parts: [along('sword', 11, 44, 11, { bare: true, a0: 70, a1: 50, lo: .05, taper: 0, p: 'bands', w: 1.9, x: 44 }), along('sword', 8, 30, 11, { bare: true, a0: 70, a1: 50, lo: .05, taper: 0, p: 'bands', w: 1.9, x: 62 })] },
    'pearl-plant': tuft('aloe', ['#3f6a4a', '#2c5540', '#ffffff'], 11, 80, 34, { w: 1.6, p: 'dots' }),
    'little-warty': tuft('finger', ['#5a8a5c', '#3f6a4a', '#d6e6c0'], 7, 60, 34, { w: 2.6, p: 'dots' }),
    'ox-tongue': { c: ['#3f6a4a', '#2c5540', '#e6efd6'], parts: [fan('ribbon', 6, 80, 40, { w: 1, p: 'dots', e: 38 })] },
    /* --- Agaves, aeoniums and other succulents --- */
    'queen-victoria-agave': tuft('sword', ['#2f5f47', '#234a39', '#f1f4e4'], 15, 104, 28, { w: 1.9, p: 'edge', in: .78 }),
    'foxtail-agave': { c: ['#a9cfb0', '#86b890', '#dfeee2'], parts: [trunk(10, { w: 5, c: '#b0a48a' }), fan('lance', 13, 100, 36, { at: [50, 60], w: 2.2, e: 32 })] },
    'artichoke-agave': ros(['#8fa8b0', '#6f8c94', '#5a2f2a'], 28, { tips: true }),
    'blue-glow-agave': tuft('sword', ['#6f9aa8', '#4f7f8c', '#e0552a'], 17, 100, 38, { w: 1.2, p: 'edge', in: .8 }),
    'butterfly-agave': tuft('aloe', ['#a9bdc0', '#86a0a4', '#a8423a'], 11, 96, 30, { w: 2.6 }),
    'thread-agave': { c: ['#3f7d4a', '#2a6240', '#f4f4ee'], parts: [fan('sword', 15, 100, 36, { w: .9, p: 'mid' }), fountain(9, 150, 22, { w: .5, curl: 120, at: [50, 50], even: true, c: ['#f4f4ee', '#e6e6dc', '#f4f4ee'] })] },
    'blue-agave': tuft('sword', ['#7fa8b8', '#5f8a9c', '#dfeef0'], 15, 96, 50, { w: .9 }),
    'squid-agave': grass(['#8fbf7a', '#6fa460', '#cfe3b0'], 15, 100, 40, { w: 2.6, curl: 110 }),
    'green-aeonium': { c: ['#7fbf5a', '#5fa04c', '#cfe3b0'], parts: [trunk(30, { w: 2.6, style: 'fork', f: 13, c: '#9a8468' }), rosette({ r: 15, at: [37, 40] }), rosette({ r: 13, at: [63, 46] })] },
    'kiwi-aeonium': { c: ['#d6e06a', '#8fbf5a', '#e0455a'], parts: [trunk(18, { w: 2.2, style: 'fork', f: 12, c: '#9a8468' }), rosette({ r: 15, tips: true, at: [38, 48] }), rosette({ r: 14, tips: true, at: [62, 54] })] },
    'sunburst-aeonium': { c: ['#f1ecc0', '#7fbf5a', '#f08aa0'], parts: [trunk(26, { w: 3, c: '#9a8468' }), rosette({ r: 22, tips: true, at: [50, 44] })] },
    'dinner-plate-aeonium': { c: ['#8fc86a', '#6fb04c', '#cfe3b0'], parts: [blooms('fruit', '#6fb04c', [[50, 62]], { r: 9, long: 3 }), blooms('fruit', '#8fc86a', [[50, 61]], { r: 6.5, long: 3 }), blooms('fruit', '#6fb04c', [[50, 60]], { r: 4, long: 3 }), blooms('fruit', '#a9dc8a', [[50, 59.4]], { r: 2, long: 2.6 })] },
    'blue-chalksticks': tuft('finger', ['#8fb8c4', '#6a9aac', '#dfeef0'], 11, 112, 30, { w: 1.2 }),
    'string-of-watermelons': { c: ['#7fb26a', '#5d9458', '#3a6a3a'], parts: [fan('fat', 6, 72, 11, { p: 'mid' }), vines('fat', 6.5, { k: 7, per: 2, sw: 1, p: 'mid', w: 1.2, end: 114, step: 10, swing: 100 })] },
    'string-of-tears': { c: ['#8fb8a0', '#6a9a84', '#dfeee6'], parts: [fan('wing', 7, 74, 10, { w: 1 }), vines('wing', 6, { k: 8, per: 2, sw: 1, w: 1, end: 110, step: 12, swing: 20 })] },
    'angel-wings-senecio': tuft('paddle', ['#e6eeee', '#d0dcdc', '#ffffff'], 7, 76, 42, { w: 1.2, st: .1 }),
    'pickle-plant': plus(posts(['#5a7a8a', '#4a6a7a', '#a9c4c9'], [[38, 40, 5, -8], [50, 50, 5], [61, 34, 5, 10]], { rib: true }), fl('dot', '#e0392f', [[35, 24], [50, 14], [65, 30]], 2.4)),
    'cocoon-plant': { c: ['#eef2f2', '#dfe6e6', '#ffffff'], parts: [bush('finger', 5, 40, 42, 10, { k: 5, w: 2.6, open: 50, sw: 1.8, sc: '#c9d0d0', fall: .15 })] },
    'trailing-jade-senecio': trailing('fat', ['#7fb06a', '#56944f', '#a8527a'], { len: 11, top: 22, per: 2, k: 5, w: 1, sc: '#8a6a7a' }),
    'rainbow-bush': { c: ['#a9cf8a', '#f1ecc0', '#e98aa0'], parts: [bush('round', 5, 56, 46, 7, { k: 4, sc: '#c2455a', sw: 2, open: 70, fall: .15, p: 'edge' })] },
    'bears-paw': { c: ['#8fbf7a', '#6fa460', '#a8323f'], parts: [bush('fat', 4, 40, 36, 14, { k: 2, w: 1.2, open: 56, sw: 2.6 }), blooms('dot', '#a8323f', [[31, 26], [35, 24], [50, 18], [54, 19], [66, 25], [70, 27], [42, 34], [60, 34]], { r: 1.2 })] },
    'pigs-ear': plus(tuft('round', ['#c9d6d6', '#b0c0c0', '#c2343f'], 7, 76, 38, { w: 1.05, p: 'edge', in: .9, e: 30 }), flS('bell', '#f0704a', [[50, 14]], 4, { c2: '#f0704a', sc: '#a89a9a' })),
    'plover-eggs': tuft('fat', ['#a9c4b0', '#86a890', '#6a3a5a'], 9, 80, 26, { w: 1.1, p: 'dots' }),
    'crinkle-leaf-plant': tuft('tri', ['#8fc86a', '#6fb04c', '#cfe3b0'], 11, 86, 26, { w: 1 }),
    'split-rock': plus({ c: ['#a8a89a', '#8a8a7a', '#6a6a5c'], parts: [blooms('fruit', '#a8a89a', [[42, 58, -20], [58, 58, 20]], { r: 11, long: .8 }), blooms('dot', '#6a6a5c', [[38, 54], [42, 62], [46, 52], [56, 54], [60, 62], [62, 52]], { r: .9 })] }, daisy('#f2a02a', '#f2d63a', [[50, 46]], 7)),
    'baby-toes': plus(posts(['#a9cfb0', '#9ac4a0', '#dfeee2'], [[28, 14, 6, -34], [36, 20, 6, -18], [44, 24, 6, -6], [52, 25, 6, 4], [60, 22, 6, 14], [68, 17, 6, 26], [75, 12, 6, 40]], {}), daisy('#fbf9ef', '#f2d63a', [[50, 30]], 6)),
    'tiger-jaws': plus(tuft('aloe', ['#5a9a5c', '#3a7a4a', '#f1f4e4'], 9, 100, 22, { w: 3, p: 'dots' }), daisy('#f2d63a', '#f08a2a', [[50, 40]], 7)),
    'concrete-leaf': clump(['#a9b0a8', '#8a948a', '#e6e0d0'], [[38, 15, 66], [62, 14, 66]], { tips: true }),
    'pink-ice-plant': plus(trailing('tri', ['#a9c4c0', '#86a8a4', '#e98ab0'], { len: 5, top: 14, per: 2, k: 8, n: 7, sc: '#c2457a' }), fl('five', '#f06ab0', [[36, 50], [50, 44], [64, 50]], 3.6, { c2: '#f2d66b' })),
    'ice-plant': plus({ c: ['#6fae5a', '#4f9048', '#cfe3b0'], parts: [fan('finger', 7, 74, 13, { w: 1.6 }), vines('finger', 6, { k: 7, per: 2, w: 1.8, sw: 1, end: 104, step: 8, swing: 90 })] }, daisy('#e0459a', '#f6e3a0', [[34, 54], [50, 48], [66, 54]], 5.5, { n: 16 })),
    'baby-sun-rose': plus(trailing('heart', ['#5fae5a', '#3f8f4c', '#d6ecbc'], { len: 7, top: 16, per: 2, k: 6, n: 7 }), { h: 'blooms', kind: 'five', c: '#e0456a', c2: '#f2d66b', r: 2.6, front: true, pts: [[14, 92], [26, 104], [76, 98], [88, 90]] }),
    'madagascar-palm': { c: ['#4f9a58', '#337a48', '#cfe3b0'], parts: [columns([[50, 40, 9]], { spines: true, c: ['#b0b0a4', '#9a9a8e', '#7a7a70'] }), fountain(13, 110, 24, { w: 1.7, curl: 40, at: [50, 30], even: true })] },
    'starfish-flower': plus(posts(['#6fa86a', '#5a9458', '#3f7d45'], [[36, 26, 6, -10], [46, 32, 6, -3], [56, 30, 6, 4], [66, 22, 6, 12]], { rib: true }), { h: 'blooms', kind: 'star', c: '#e6c88a', c3: '#d6b06a', c2: '#a8423a', r: 6.5, front: true, pts: [[22, 84]] }),
    'lifesaver-plant': plus(posts(['#5a9a5c', '#4a8a50', '#a8423a'], [[30, 16, 5, -40], [40, 22, 5, -16], [50, 24, 5, 0], [60, 22, 5, 16], [70, 16, 5, 40]], { spines: true }), { h: 'blooms', kind: 'star', c: '#f1ecc0', c3: '#e6dc9a', c2: '#a8323f', r: 4.4, front: true, pts: [[24, 80]] }, { h: 'blooms', kind: 'dot', c: '#a8323f', r: 3.4, front: true, pts: [[24, 80]] }, { h: 'blooms', kind: 'dot', c: '#5a1f24', r: 1.4, front: true, pts: [[24, 80]] }),
    'silver-squill': { c: ['#a9bdb0', '#86a094', '#3f6a4a'], parts: [blooms('fruit', '#8a5a7a', [[38, 66], [50, 67], [62, 66]], { r: 5, long: .8 }), fan('lance', 9, 80, 30, { w: 1.9, p: 'dots' })] },
    'frizzle-sizzle': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [blooms('fruit', '#8fae6a', [[50, 66]], { r: 6, long: .9 }), fountain(15, 110, 26, { w: 1, curl: 420, even: true, at: [50, 62] })] },
    'climbing-onion': { c: ['#7fbf5a', '#5aa24c', '#cfe3b0'], parts: [blooms('dot', '#8fbf6a', [[50, 62]], { r: 10 }), blooms('dot', '#a8cf8a', [[47, 59]], { r: 4 }), shape('stake'), along('needle', 14, 56, 9, { bare: true, a0: 80, a1: 60, lo: .15, taper: 0, w: 3 })] },
    'buddha-belly-plant': plus({ c: G, parts: [trunk(26, { style: 'bulb', c: '#b0a898' }), fan('lobed', 5, 96, 26, { at: [50, 42], st: .4, e: 22 })] }, flS('umbel', '#e0392f', [[50, 14]], 5.5, { c2: '#f0552a', stem: [50, 42], sc: '#e0392f' })),
    'elephants-foot': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [shape('stake'), along('heart', 8, 44, 10, { bare: true, a0: 80, a1: 60, lo: .3, taper: 0 }), blooms('dot', '#8a6a4a', [[50, 62]], { r: 12 }), blooms('dot', '#6a4a35', [[44, 58], [52, 54], [57, 61], [47, 65]], { r: 2 })] },
    /* --- More cacti --- */
    'old-lady-cactus': plus({ c: ['#8fae8a', '#7a9a78', '#f4f4ee'], parts: [columns([[50, 30, 30]], {}), fountain(13, 160, 16, { w: .6, curl: 30, at: [50, 50], even: true, c: ['#f4f4ee', '#e6e6dc', '#f4f4ee'] })] }, fl('dot', '#e0459a', [[36, 44], [41, 39], [47, 36.5], [53, 36.5], [59, 39], [64, 44]], 1.8)),
    'feather-cactus': { c: ['#e3e6de', '#cfd4c9', '#ffffff'], parts: [columns([[36, 18, 20], [62, 16, 18], [50, 24, 22]], {}), blooms('dot', '#b8bfb0', [[36, 54], [44, 50], [50, 56], [56, 50], [62, 56], [30, 60], [68, 60]], { r: 1.2 })] },
    'thimble-cactus': posts(['#7fb06a', '#5f9a58', '#f6f6ee'], [[26, 10, 7, -44], [34, 16, 7, -26], [42, 22, 7, -10], [50, 26, 8], [58, 22, 7, 10], [66, 16, 7, 26], [74, 10, 7, 44]], { spines: true }),
    'red-headed-irishman': plus(posts(['#5a8a5c', '#4a7a50', '#c2553a'], [[50, 46, 16]], { spines: true }), fl('dot', '#e0458a', [[43, 27], [47, 24], [53, 24], [57, 27]], 2)),
    'powder-puff-cactus': plus({ c: ['#a9c4a8', '#8fb08c', '#f4f4ee'], parts: [columns([[34, 16, 18], [64, 18, 20], [50, 26, 22]], {}), blooms('dot', '#f4f4ee', [[30, 58], [38, 56], [46, 50], [54, 50], [60, 56], [68, 54], [50, 60]], { r: 2.2 })] }, fl('five', '#f6e08a', [[50, 40]], 3)),
    'brain-cactus': { c: ['#7fb06a', '#5f9a58', '#f2e3a0'], parts: [blooms('dot', '#5f9a58', [[50, 50]], { r: 20 }), blooms('umbel', '#7fb06a', [[40, 44], [56, 42], [50, 56], [62, 54], [38, 58]], { r: 9, c2: '#6aa05c' })] },
    'rose-pincushion': plus(posts(['#5a9a5c', '#4a8a50', '#e6e6dc'], [[36, 20, 18], [62, 22, 20]], { spines: true }), fl('five', '#e0459a', [[30, 48], [36, 46], [42, 48], [56, 46], [62, 44], [68, 46]], 2.6, { c2: '#f6e08a' })),
    'peanut-cactus': plus(posts(['#7fb06a', '#6aa05c', '#f6f6ee'], [[26, 14, 6, -60], [36, 20, 6, -30], [46, 24, 6, -8], [56, 22, 6, 12], [66, 18, 6, 34], [74, 12, 6, 60]], { spines: true }), fl('star', '#f0552a', [[40, 44], [62, 46]], 4.4, { c3: '#e0392f', c2: '#f2d66b' })),
    'easter-lily-cactus': plus(posts(['#5a9a5c', '#4a8a50', '#c9b08a'], [[50, 26, 28]], { rib: true, spines: true }), { h: 'blooms', kind: 'trumpet', c: '#f6c3d4', c2: '#f2d66b', r: 7, pts: [[58, 46, 24]] }),
    'domino-cactus': plus({ c: ['#5a9a5c', '#4a8a50', '#f4f4ee'], parts: [shape('barrel')] }, { h: 'blooms', kind: 'trumpet', c: '#fbf9ef', c2: '#f2d66b', r: 6, pts: [[50, 32]] }),
    'golden-torch-cactus': posts(['#6aa85e', '#5a9850', '#f2d66b'], [[38, 40, 8], [50, 56, 9], [62, 32, 8]], { rib: true, spines: true }),
    'crown-cactus': plus(posts(['#5a9a5c', '#4a8a50', '#f4f4ee'], [[34, 14, 16], [50, 18, 18], [66, 14, 16]], { spines: true }), fl('star', '#e0392f', [[28, 58], [42, 60], [58, 60], [72, 58]], 4.4, { c3: '#f0552a', c2: '#f2d66b' })),
    'orange-snowball-cactus': plus({ c: ['#e3e6de', '#cfd4c9', '#ffffff'], parts: [columns([[36, 16, 17], [62, 18, 19], [50, 12, 14]], { spines: true })] }, fl('star', '#f08a2a', [[36, 48], [62, 46]], 4, { c3: '#f0a34a', c2: '#f2d66b' })),
    'balloon-cactus': plus({ c: ['#6f9aa0', '#5a868c', '#f2d66b'], parts: [shape('barrel')] }, fl('star', '#f2e06a', [[50, 30]], 5.5, { c3: '#f2d63a', c2: '#f08a2a' })),
    'lemon-ball-cactus': plus(posts(['#c9c86a', '#b5b45a', '#f2e6a0'], [[38, 26, 11, -4], [52, 44, 12], [64, 20, 10, 6]], { spines: true }), fl('star', '#f2e06a', [[53, 22]], 4.4, { c3: '#f2d63a', c2: '#f08a2a' })),
    'silver-ball-cactus': plus({ c: ['#dfe6e0', '#c9d6cc', '#ffffff'], parts: [columns([[50, 32, 28]], { spines: true })] }, fl('star', '#f2e06a', [[44, 36], [56, 36]], 3.6, { c3: '#f2d63a', c2: '#d8342f' })),
    'scarlet-ball-cactus': plus({ c: ['#dbe3db', '#c6d2c6', '#ffffff'], parts: [columns([[50, 28, 30]], { spines: true })] }, fl('star', '#e0452f', [[44, 40], [50, 38], [56, 40]], 3, { c3: '#f0552a', c2: '#f2d66b' })),
    'chin-cactus': plus({ c: ['#5a7a6a', '#4a6a5c', '#c9b08a'], parts: [shape('barrel')] }, fl('star', '#c2343f', [[50, 30]], 6, { c3: '#a82a35', c2: '#f2d66b' })),
    'devils-tongue-barrel': plus({ c: ['#6f9a7a', '#5a8666', '#c2343f'], parts: [shape('barrel')] }, fl('star', '#b05ac0', [[50, 30]], 5, { c3: '#9a4ab0', c2: '#f2d66b' })),
    'blue-barrel-cactus': plus({ c: ['#8fb0b8', '#7a9ca4', '#f2d66b'], parts: [shape('barrel')] }, fl('dot', '#f2e06a', [[44, 31], [50, 29], [56, 31]], 2.6)),
    'fishhook-barrel-cactus': plus(posts(['#5a9a5c', '#4a8a50', '#c2553a'], [[50, 44, 26]], { rib: true, spines: true }), fl('star', '#f08a2a', [[44, 26], [56, 26]], 4, { c3: '#f0a34a', c2: '#c2343f' })),
    'sand-dollar-cactus': { c: ['#6f9a7a', '#5a8666', '#f4f4ee'], parts: [blooms('fruit', '#5a8666', [[50, 58]], { r: 12, long: 2 }), blooms('fruit', '#6f9a7a', [[36, 58], [50, 57], [64, 58]], { r: 10.5, long: .55 }), blooms('dot', '#f4f4ee', [[36, 52], [36, 58], [36, 64], [50, 50], [50, 57], [50, 64], [64, 52], [64, 58], [64, 64]], { r: 1.4 }), blooms('star', '#f2e06a', [[50, 44]], { r: 4.4, c3: '#f2d63a', c2: '#f08a2a' })] },
    'monks-hood-cactus': posts(['#5a8a6a', '#4a7a5c', '#e0b84a'], [[50, 46, 24]], { rib: true, spines: true, rings: 9 }),
    'turks-cap-cactus': { c: ['#5a9a5c', '#4a8a50', '#e6dcc0'], parts: [shape('barrel'), columns([[50, 49, 12]], { c: ['#c2553a', '#b0453a', '#e0907a'], rings: 3 })] },
    'peruvian-old-man-cactus': { c: ['#eef2ee', '#dfe6e0', '#ffffff'], parts: [columns([[40, 38, 12, -4], [58, 50, 13, 2]], { c: ['#8fae8a', '#7a9a78', '#f4f4ee'] }), fountain(9, 170, 10, { w: 1.6, curl: 20, at: [40, 36], even: true }), fountain(9, 170, 11, { w: 1.6, curl: 20, at: [58, 24], even: true }), fountain(9, 170, 10, { w: 1.6, curl: 20, at: [58, 44], even: true })] },
    'silver-torch-cactus': plus(posts(['#dfe6e0', '#c9d6cc', '#ffffff'], [[36, 46, 7], [46, 60, 7], [56, 52, 7], [66, 38, 7]], { spines: true }), { h: 'blooms', kind: 'up', c: '#a8323f', r: 3, pts: [[50, 24, 80], [60, 30, 80]] }),
    'monkey-tail-cactus': { c: ['#eef2ee', '#dfe6e0', '#e0392f'], parts: [fountain(7, 80, 16, { w: 3.4, curl: 80, even: true }), vines('round', 0, { rope: 7, per: 2, end: 116, step: 14 }), { h: 'blooms', kind: 'up', c: '#e0392f', r: 3, front: true, pts: [[10, 92, -90], [90, 98, 90]] }] },
    'blue-torch-cactus': posts(['#6fa8c4', '#5a94b0', '#f2d66b'], [[40, 40, 9], [54, 58, 10]], { rib: true, spines: true }),
    'peruvian-apple-cactus': posts(['#5a9a7a', '#4a8a6a', '#c9b08a'], [[38, 34, 11], [54, 60, 12], [68, 24, 9]], { rib: true, spines: true }),
    'spiral-cactus': { c: ['#6fa894', '#5a9480', '#3f7d6a'], parts: [columns([[42, 44, 11, -3], [60, 58, 12, 2]], {}), blooms('fruit', '#3f7d6a', [[42, 60, 28], [42, 50, 28], [42, 40, 28], [42, 30, 28], [60, 60, 28], [60, 49, 28], [60, 38, 28], [60, 27, 28], [60, 17, 28]], { r: 1.3, long: 4.4 })] },
    'blue-candle-cactus': posts(['#7fa8b8', '#6a94a4', '#5a4a4a'], [[30, 28, 8, -14], [42, 44, 9, -4], [54, 56, 9], [66, 36, 8, 10]], { rib: true }),
    'organ-pipe-cactus': posts(['#5a8a5c', '#4a7a50', '#8a6a4a'], [[26, 30, 6, -10], [34, 44, 6, -5], [42, 54, 6], [50, 60, 6], [58, 52, 6], [66, 42, 6, 5], [74, 28, 6, 10]], { rib: true, spines: true }),
    'mexican-fence-post': posts(['#3f7d4a', '#2f6a40', '#f4f4ee'], [[36, 50, 8], [48, 62, 8], [60, 56, 8], [70, 40, 8]], { rib: true }),
    'totem-pole-cactus': { c: ['#7fb06a', '#6aa05c', '#5a8a4c'], parts: [columns([[42, 40, 10], [58, 54, 11]], {}), blooms('dot', '#6aa05c', [[38, 58], [45, 48], [39, 38], [44, 32], [55, 60], [62, 50], [55, 40], [62, 30], [56, 22]], { r: 3.2 })] },
    saguaro: { c: ['#5a9a5c', '#4a8a50', '#f4f4ee'], parts: [columns([[50, 62, 11]], { rib: true, spines: true }), columns([[28, 20, 7], [72, 26, 7]], { rib: true, c: ['#4a8a50', '#5a9a5c', '#f4f4ee'] }), blooms('fruit', '#5a9a5c', [[36, 62], [64, 56]], { r: 3.6, long: 2.6 }), blooms('dot', '#4a8a50', [[28, 61], [72, 55]], { r: 3.6 }), blooms('dot', '#5a9a5c', [[41, 62], [59, 56]], { r: 3.6 })] },
    'rainbow-hedgehog-cactus': plus(posts(['#e070a0', '#f6c3d4', '#f4f4ee'], [[50, 44, 16]], { rings: 5 }), fl('star', '#e0459a', [[50, 22]], 7, { c3: '#f06ab0', c2: '#fbf9ef' })),
    'claret-cup-cactus': plus(posts(['#5a9a6a', '#4a8a5c', '#f4f4ee'], [[30, 22, 10, -10], [42, 28, 10, -3], [54, 30, 10, 2], [66, 24, 10, 10]], { rib: true, spines: true }), fl('up', '#e0392f', [[30, 44], [43, 38], [55, 36], [68, 42]], 4, {})),
    'prickly-pear': plus({ c: ['#6aa85e', '#4f9050', '#e6dc9a'], parts: [fan('pad', 1, 0, 36, { p: 'dots' }), fan('pad', 1, 0, 24, { at: [40, 38], lean: -30, p: 'dots' }), fan('pad', 1, 0, 26, { at: [60, 36], lean: 26, p: 'dots' })] }, fl('fruit', '#e0456a', [[34, 16], [70, 14]], 3.6, { long: .8 })),
    'angel-wings-cactus': { c: ['#6aa85e', '#4f9050', '#ffffff'], parts: [shape('bunny')] },
    'cinnamon-cactus': { c: ['#7a9a7a', '#5f8466', '#a8523a'], parts: [shape('bunny')] },
    'beavertail-cactus': plus({ c: ['#8fa8a8', '#7a9494', '#5a6a6a'], parts: [fan('pad', 1, 0, 34, { p: 'dots', w: 1.1 }), fan('pad', 1, 0, 26, { at: [38, 44], lean: -40, p: 'dots', w: 1.1 }), fan('pad', 1, 0, 26, { at: [62, 44], lean: 40, p: 'dots', w: 1.1 })] }, fl('five', '#e0459a', [[50, 30]], 5.5, { c2: '#f2d66b' })),
    'purple-prickly-pear': { c: ['#a88ab8', '#8a6f9c', '#5a3a6a'], parts: [fan('pad', 1, 0, 30, { p: 'dots', w: 1.3 }), fan('pad', 1, 0, 24, { at: [38, 44], lean: -34, p: 'dots', w: 1.3 }), fan('pad', 1, 0, 24, { at: [62, 42], lean: 30, p: 'dots', w: 1.3 }), fan('pad', 1, 0, 18, { at: [54, 22], lean: 10, p: 'dots', w: 1.3 })] },
    'eves-needle-cactus': posts(['#5a9a5c', '#4a8a50', '#7fbf6a'], [[40, 36, 6, -8], [52, 56, 7], [62, 30, 6, 10]], { leafy: true, spines: true }),
    'paper-spine-cactus': { c: ['#8fa89a', '#7a9486', '#f4f1dc'], parts: [blooms('fruit', '#8fa89a', [[50, 60], [50, 44], [50, 30], [36, 56], [64, 58]], { r: 7, long: .8 }), fountain(5, 140, 12, { w: 1.3, curl: 30, at: [50, 26], even: true, c: ['#f4f1dc', '#e6e0c4', '#f4f1dc'] }), fountain(4, 120, 10, { w: 1.3, curl: 30, at: [50, 42], even: true, c: ['#f4f1dc', '#e6e0c4', '#f4f1dc'] })] },
    'dragon-bones-tree': posts(['#5a9a6a', '#4a8a5c', '#e6eee0'], [[34, 30, 7, -14], [50, 58, 8], [66, 36, 7, 12]], { rib: true, spines: true }),
    'coral-cactus': { c: ['#a9c4c0', '#86a8a4', '#e98ab0'], parts: [columns([[50, 30, 9]], { rib: true, c: ['#5a9a5c', '#4a8a50', '#f4f4ee'] }), fan('scallop', 5, 110, 32, { at: [50, 46], w: 1.3, p: 'edge', in: .88, e: 30 })] },
    'red-african-milk-tree': posts(['#8a3f4a', '#6a4a4a', '#c2556a'], [[38, 34, 7, -6], [62, 40, 7, 6], [50, 60, 8]], { rib: true, leafy: true }),
    'baseball-plant': { c: ['#8fa89a', '#7a9486', '#8a5a6a'], parts: [columns([[50, 30, 32]], { rings: 5.5 }), blooms('fruit', '#7a9486', [[50, 53]], { r: 13, long: .2 }), blooms('fruit', '#7a9486', [[40, 53], [60, 53]], { r: 13, long: .12 })] },
    'corn-cob-cactus': posts(['#7fb06a', '#6aa05c', '#a8523a'], [[36, 30, 7, -10], [48, 42, 8, -2], [60, 34, 7, 8]], { rings: 3, spines: true }),
    'medusas-head': { c: ['#6fae5a', '#4f9048', '#f2d66b'], parts: [fountain(17, 110, 28, { w: 1.7, curl: 30, even: true }), blooms('dot', '#4f9048', [[50, 64]], { r: 8 }), blooms('dot', '#f2d66b', [[47, 62], [53, 62], [50, 66]], { r: 1.2 })] },
    'zigzag-plant': { c: ['#5aa257', '#f1ecc0', '#e98aa0'], parts: [trunk(22, { w: 2, style: 'fork', f: 8, c: '#5aa257', x: 44 }), bush('oval', 3, 26, 50, 11, { k: 5, w: .9, open: 76, sw: 2, p: 'edge', sc: '#5aa257', tip: false, fall: .1 })] },
    'diamond-frost-euphorbia': plus(herb('oval', ['#6fae5a', '#4f9048', '#cfe3b0'], { len: 6, n: 7, ht: 34, k: 4, sp: 70, w: .7, fall: .1 }), fl('dot', '#fbf9ef', [[20, 44], [26, 34], [34, 26], [42, 20], [50, 16], [58, 20], [66, 26], [74, 34], [80, 44], [40, 34], [60, 34], [50, 28], [32, 42], [68, 42]], 1.5)),
    'night-blooming-cereus': plus({ c: ['#5a9a5e', '#3a7c50', '#cfe3b0'], parts: [fountain(5, 70, 20, { w: 1.6, curl: 60, even: true }), vines('round', 0, { rope: 3.4, per: 2, end: 112, step: 12 })] }, { h: 'blooms', kind: 'star', c: '#fbf9ef', c3: '#f6e6b0', c2: '#f2d66b', r: 7, pts: [[50, 44]] }),
    'dragon-fruit': { c: ['#5a9a5e', '#3a7c50', '#cfe3b0'], parts: [shape('stake'), columns([[50, 54, 5]], { rib: true }), { h: 'vines', l: 'zig', len: 26, k: 2, w: .5, end: 92, swing: 8, front: true }, blooms('fruit', '#e0457a', [[64, 34]], { r: 5.5, long: 1.2 }), blooms('up', '#7fbf5a', [[64, 30]], { r: 2 })] },
    'rat-tail-cactus': { c: ['#6fa85e', '#5a9450', '#e0457a'], parts: [fountain(7, 80, 14, { w: 2.2, curl: 80, even: true }), vines('round', 0, { rope: 4.2, per: 2, end: 118, step: 8 }), { h: 'blooms', kind: 'trumpet', c: '#e0457a', c2: '#f6c3d4', r: 3.6, front: true, pts: [[10, 90, -70], [90, 96, 70]] }] },
    'dancing-bones-cactus': plus({ c: ['#6fae5a', '#4f9048', '#f2c83a'], parts: [bush('finger', 7, 80, 40, 6, { k: 4, w: 1.6, open: 40, sw: 1.6, fall: .1 })] }, fl('dot', '#f2c83a', [[22, 46], [34, 32], [50, 26], [66, 32], [78, 46]], 1.8)),
    'coral-cactus-rhipsalis': { c: ['#7fbf6a', '#5fa052', '#f4f1dc'], parts: [bush('finger', 7, 84, 30, 5, { k: 5, w: 1.3, open: 50, sw: 1.2, fall: .1 }), vines('finger', 4, { k: 8, per: 2, sw: 1.2, w: 1.4, end: 104, step: 10, swing: 50 })] },
    'chain-cactus': { c: ['#5aa257', '#3a8249', '#cfe3b0'], parts: [fountain(7, 80, 16, { w: 2, curl: 70, even: true }), vines('tri', 7, { k: 9, per: 2, sw: 2, w: .5, end: 116, step: 10, swing: 4 })] },
    'red-mistletoe-cactus': { c: ['#a8424a', '#7a8a4a', '#c96a6a'], parts: [fan('ribbon', 5, 70, 26, { w: .8, p: 'mid' }), vines('ribbon', 20, { k: 3, w: .7, per: 2, end: 108, swing: 14, p: 'mid' })] },
    'rose-cactus': plus({ c: G, parts: [bush('oval', 3, 30, 48, 15, { k: 3, w: .9, open: 60, sw: 2.4, sc: '#8a7a5a', fall: .1 })] }, fl('five', '#f06ab0', [[36, 26], [62, 22]], 5, { c2: '#f2d66b' })),
    /* --- More herbs --- */
    'thai-basil': plus(herb('oval', ['#5fa052', '#3f8a45', '#7a4a8a'], { len: 14, n: 5, ht: 42, w: .8, p: 'mid', sp: 36, sc: '#6a3f6a' }), fl('spike', '#8a5aa8', [[42, 14, -8], [58, 16, 8]], 3, { c2: '#a87ac4' })),
    'purple-basil': herb('oval', ['#6a3f6a', '#4f2f55', '#8a5a8a'], { len: 17, n: 5, ht: 40, w: 1.1, p: 'mid', sp: 40, sc: '#4f2f55' }),
    tarragon: herb('lance', ['#6fae5a', '#4f9048', '#cfe3b0'], { len: 14, n: 7, ht: 46, k: 4, w: .5, sp: 50 }),
    marjoram: plus(herb('round', ['#8fb88a', '#6fa070', '#dfeee0'], { len: 7, n: 7, ht: 36, k: 4, sp: 60 }), fl('dot', '#f4f1e2', [[34, 26], [50, 20], [64, 26]], 2.2)),
    chamomile: plus(ferny(['#6fae5a', '#4f9048', '#cfe3b0'], 7, 70, 32, { m: 7, pl: 5, pw: 1, arch: .3, sweep: 44, even: true }), daisy('#fbf9ef', '#f2c83a', [[34, 26], [50, 16], [66, 24]], 5.5, { n: 12 })),
    catnip: plus(herb('scallop', ['#8fb89a', '#6fa07e', '#dfeee4'], { len: 13, n: 5, ht: 42, k: 3, w: .95, sp: 40 }), fl('spike', '#e6dcf0', [[42, 14, -6], [58, 18, 8]], 2.6, { c2: '#c9b8dc' })),
    'cat-grass': grass(['#7fcf5a', '#5fb04c', '#cfe3b0'], 21, 50, 40, { w: .9, curl: 20 }),
    stevia: herb('lance', ['#6fb85a', '#4f9a4c', '#d6ecbc'], { len: 12, n: 5, ht: 44, k: 4, w: .9, sp: 34, p: 'mid' }),
    'lemon-verbena': herb('lance', ['#8fc86a', '#6fae52', '#e6f0c9'], { len: 18, n: 3, ht: 50, k: 3, w: .7, sp: 28, sc: '#8a7a5a' }),
    /* --- Vegetables and fruit --- */
    lettuce: tuft('scallop', ['#a9dc7a', '#8fc85e', '#e6f6c9'], 9, 110, 34, { w: 1.4, p: 'mid', e: 30 }),
    spinach: tuft('paddle', ['#3f8f4c', '#2a7040', '#cfe3b0'], 9, 100, 36, { w: 1, st: .3, p: 'mid' }),
    kale: tuft('scallop', ['#5a8a7a', '#3f6f62', '#b9d6c9'], 9, 90, 44, { w: .9, st: .3, p: 'mid', e: 40 }),
    beet: { c: ['#3f8f4c', '#2a7040', '#a8325a'], parts: [fan('paddle', 6, 64, 40, { st: .4, w: .8, p: 'mid', sc: '#a8325a', sw: 2 }), blooms('fruit', '#8a2a4a', [[50, 65]], { r: 7, long: .8 })] },
    'swiss-chard': stalked('paddle', ['#3f8f4c', '#2a7040', '#e0392f'], 7, 54, { st: .45, sp: 50, w: .9, p: 'mid', sc: '#e0392f', sw: 2.6, nod: 8 }),
    arugula: tuft('deep', ['#5fae5a', '#3f8f4c', '#cfe3b0'], 11, 100, 36, { w: .7, st: .2 }),
    radish: { c: G, parts: [fan('paddle', 6, 70, 36, { st: .35, w: .9, p: 'mid' }), blooms('fruit', '#e0456a', [[40, 64], [50, 65], [60, 64]], { r: 4.4, long: .9 })] },
    carrot: plus(ferny(['#5fae5a', '#3f8f4c', '#cfe3b0'], 9, 70, 44, { m: 9, pl: 6, pw: 1.4, arch: .3, sweep: 40, even: true }), fl('fruit', '#f08a2a', [[44, 65], [56, 65]], 3.6, { long: .8 })),
    'bell-pepper': { c: G, parts: [bush('oval', 5, 50, 46, 15, { k: 2, w: .8, fall: .1, sc: '#5a8a4a' }), blooms('fruit', '#e0392f', [[36, 46], [62, 40]], { r: 6, long: 1.15 }), blooms('fruit', '#f2c83a', [[50, 54]], { r: 5.5, long: 1.15 })] },
    'jalapeno-pepper': { c: G, parts: [bush('oval', 5, 54, 44, 14, { k: 2, w: .7, fall: .1, sc: '#5a8a4a' }), blooms('fruit', '#1f5a2a', [[34, 50, 90], [48, 44, 95], [70, 54, 100]], { r: 2.8, long: 2.4 }), blooms('fruit', '#c2342f', [[62, 42, 85]], { r: 2.8, long: 2.4 })] },
    eggplant: { c: ['#6f9a6a', '#4f7f52', '#cfe3b0'], parts: [bush('lobed', 4, 50, 46, 18, { k: 2, w: .9, fall: .1, sc: '#6a5a7a' }), blooms('fruit', '#4a2a5a', [[36, 50, 100], [62, 46, 80]], { r: 4.4, long: 2.2 }), blooms('five', '#b08ad0', [[50, 22]], { r: 3.4, c2: '#f2d66b' })] },
    cucumber: plus(climber('lobed', G, 6, 18, { w: 1.1 }), fl('five', '#f2d63a', [[40, 30]], 3.4, { c2: '#f08a2a' }), fl('fruit', '#3f8a45', [[62, 46, 95]], 3.4, { long: 3 })),
    zucchini: plus(stalked('lobed', ['#4f9a58', '#337a48', '#b9d6c0'], 5, 50, { st: .45, sp: 64, w: 1.2, p: 'splash', nod: 20, sw: 2.6 }), { h: 'blooms', kind: 'fruit', c: '#2f6a3a', r: 3.8, long: 3.4, pts: [[40, 60, 70]] }, fl('trumpet', '#f2c83a', [[60, 52, 30]], 5, { c2: '#f08a2a' })),
    'bush-beans': plus(herb('heart', G, { len: 15, n: 4, ht: 44, k: 2, sp: 44, w: .9 }), fl('fruit', '#c9dc5a', [[34, 50, 96], [44, 56, 88], [60, 50, 94], [68, 56, 84]], 1.8, { long: 5 })),
    'snap-peas': plus(climber('oval', ['#6fbf6a', '#4fa052', '#d6ecbc'], 8, 15, { w: 1.1 }), fl('five', '#fbf9ef', [[38, 22], [62, 34]], 4, { c2: '#e6dcf0' }), fl('fruit', '#a9dc5a', [[36, 46, 100], [64, 52, 84]], 2.4, { long: 3.6 })),
    garlic: { c: ['#7fae8a', '#5f9070', '#dfeee4'], parts: [fountain(7, 40, 50, { w: 1.8, curl: 30 }), blooms('fruit', '#f4f1e2', [[50, 64]], { r: 6, long: .9 })] },
    ginger: { c: G, parts: [along('lance', 9, 52, 18, { a0: 70, a1: 50, lo: .1, w: .6, x: 42 }), along('lance', 8, 44, 17, { a0: 70, a1: 50, lo: .1, w: .6, x: 60 }), blooms('fruit', '#d6b88a', [[44, 65], [54, 66], [62, 64]], { r: 3.6, long: 1.4 })] },
    microgreens: { c: ['#8fd06a', '#6fb852', '#e6f6c9'], parts: [bush('heart', 11, 76, 16, 5, { k: 1, w: 1.2, sw: .8, sc: '#e6f0d6', open: 80 })] },
    blueberry: plus({ c: ['#5a9a6a', '#3f7f55', '#cfe3b0'], parts: [bush('oval', 5, 56, 48, 10, { k: 4, w: .9, fall: .1, sc: '#8a6a5a' })] }, fl('dot', '#3f4f8a', [[30, 44], [34, 48], [28, 50], [60, 34], [65, 38], [58, 40], [48, 52], [52, 56]], 2.4)),
    /* --- More patio and garden plants --- */
    'key-lime-tree': plus(tree('oval', ['#3f8a50', '#27663f', '#cfe3b0'], 34, 26, { tw: 2.8, len: 15, w: .8 }), fl('fruit', '#8fc83a', [[36, 38], [62, 42], [52, 24]], 3.6, {})),
    pansy: plus(herb('scallop', G, { len: 9, n: 7, ht: 22, k: 2, sp: 90 }), fl('five', '#6a3fa8', [[34, 40], [66, 40]], 8, { c2: '#f2c83a' }), fl('five', '#f2c83a', [[50, 26]], 8, { c2: '#4a2a6a' })),
    snapdragon: plus(herb('lance', G, { len: 11, n: 5, ht: 34, k: 4, w: .7, sp: 30 }), flS('spike', '#f06a8a', [[38, 24, -6], [50, 18], [62, 24, 6]], 4, { c2: '#f2c83a' })),
    zinnia: plus(herb('oval', G, { len: 13, n: 5, ht: 38, k: 3, sp: 40, w: .8 }), rose('#f0552a', '#f2a03a', [[36, 26], [62, 20]], 7.5, { stem: [50, 62] }), daisy('#e0459a', '#f2c83a', [[50, 36]], 7, { n: 14 })),
    sunflower: { c: G, parts: [along('heart', 6, 50, 18, { a0: 80, a1: 60, lo: .15, tw: 2.4, tc: '#5a8a4a' }), { h: 'daisy', c: '#f2c83a', c2: '#5a3a2a', pts: [[50, 15]], r: 12, n: 16 }] },
    nasturtium: plus(trailing('round', ['#6fbf6a', '#4fa052', '#e6f6c9'], { len: 9, top: 20, per: 2, k: 5, n: 7, p: 'veins' }), fl('five', '#f0702a', [[36, 46], [64, 44]], 5.5, { c2: '#c2342f' }), fl('five', '#f2c83a', [[50, 36]], 5, { c2: '#c2342f' })),
    'sweet-alyssum': plus(trailing('oval', G, { len: 4, top: 10, per: 2, k: 8, n: 7 }), fl('umbel', '#fbf9ef', [[28, 54], [40, 48], [52, 46], [64, 48], [74, 54]], 6.5, { c2: '#e6dcf0' })),
    lantana: plus(herb('scallop', ['#4f9a50', '#35803f', '#cfe3b0'], { len: 12, n: 5, ht: 36, k: 3, sp: 60, w: .9 }), fl('umbel', '#f2c83a', [[30, 30], [50, 20], [70, 30]], 7, { c2: '#f0552a' }), fl('umbel', '#f06a9a', [[40, 42], [60, 42]], 6, { c2: '#f2c83a' })),
    'million-bells': plus(trailing('oval', G, { len: 5, top: 12, per: 2, k: 7, n: 7 }), fl('five', '#f08a2a', [[30, 52], [50, 44], [70, 52]], 5, { c2: '#c2342f' }), { h: 'blooms', kind: 'five', c: '#e0456a', c2: '#f2c83a', r: 4, front: true, pts: [[16, 84], [28, 96], [74, 92], [86, 82]] }),
    dahlia: plus(herb('deep', ['#3f8a50', '#27663f', '#cfe3b0'], { len: 15, n: 5, ht: 38, k: 2, sp: 44 }), rose('#c2345a', '#e0708a', [[36, 24], [64, 20]], 9.5, { stem: [50, 62] })),
    tulip: plus(tuft('lance', ['#7fae8a', '#5f9070', '#dfeee4'], 5, 60, 40, { w: 1.2 }), flS('up', '#e0392f', [[36, 20], [50, 12], [64, 22]], 6.5, { sc: '#6fa070', sw: 1.6 })),
    'trumpet-daffodil': plus(grass(['#6fae7a', '#4f9060', '#dfeee4'], 9, 44, 44, { w: 1.6, curl: 14 }), daisy('#f6e04a', '#f08a2a', [[38, 22], [62, 16]], 8, { n: 6, stem: [50, 62] })),
    crocus: plus(grass(['#5fa26a', '#3f8250', '#f4f4ee'], 11, 60, 30, { w: .9, curl: 20 }), fl('up', '#8a5ac4', [[38, 44], [50, 38], [62, 44]], 6.5, { c2: '#f08a2a' })),
    'lily-of-the-valley': plus(tuft('paddle', ['#4f9a58', '#337a48', '#cfe3b0'], 4, 50, 48, { w: .9, p: 'mid' }), flS('bell', '#fbf9ef', [[40, 30], [44, 22], [50, 16], [58, 26], [62, 34]], 2.8, { c2: '#fbf9ef', sc: '#6fae5a', sw: 1 })),
    hosta: tuft('heart', ['#4a8a5c', '#3a7a4c', '#f1ecc0'], 9, 110, 38, { w: 1, st: .25, p: 'edge', in: .8, e: 32 }),
    'coral-bells': plus(tuft('scallop', ['#8a3f5a', '#6a2f4a', '#c98a9a'], 9, 110, 30, { w: 1.2, st: .3, p: 'veins', e: 26 }), flS('dot', '#f0a3b0', [[40, 20], [43, 14], [46, 9], [58, 22], [60, 15], [62, 10]], 1.5, { sc: '#a8527a', sw: .8 })),
    peony: plus(herb('deep', ['#3f8a50', '#27663f', '#a8323f'], { len: 16, n: 5, ht: 40, k: 2, sp: 50, sc: '#8a3f4a' }), rose('#f6a3c0', '#f6d6e0', [[38, 26], [64, 22]], 10, { stem: [50, 62] })),
    daylily: plus(grass(['#6fae5a', '#4f9048', '#cfe3b0'], 13, 80, 42, { w: 1.6, curl: 60 }), flS('trumpet', '#f08a2a', [[36, 26, -20], [62, 22, 16]], 7, { c2: '#f2d63a', sc: '#6fae5a', sw: 1.4 })),
    'bearded-iris': plus(tuft('sword', ['#7fae9a', '#5f9080', '#dfeee4'], 7, 44, 48, { w: .9 }), flS('five', '#6a4ac4', [[50, 16]], 9, { c2: '#f2c83a', sc: '#6fa070', sw: 1.8 }), fl('five', '#9a7ae0', [[50, 14]], 5, { c2: '#f2c83a' })),
    'morning-glory': plus(climber('heart', G, 7, 13, {}), fl('trumpet', '#4a6ae0', [[38, 22, -20], [62, 36, 20], [44, 48, -10]], 6.5, { c2: '#fbf9ef' })),
    mandevilla: plus(climber('oval', DEEP, 8, 13, { w: .8, p: 'mid' }), fl('five', '#e0355a', [[40, 20], [62, 34], [42, 46]], 6.5, { c2: '#f2c83a' })),
    'fountain-grass': plus(grass(['#8a5a6a', '#6a4a5a', '#c9a3b0'], 19, 110, 44, { w: .8, curl: 80 }), flS('spike', '#e6c3c9', [[28, 20, -34], [42, 12, -14], [58, 12, 14], [72, 20, 34]], 3.4, { c2: '#d6a8b0', sc: '#a87a8a', sw: .8 })),
  // 1.25:end
  };
  /* Kinds matched only by family (scanner): borrow the look of a typical member. */
  const GROUP_ART = { vine: 'heartleaf-philodendron', aroid: 'peace-lily', alocasia: 'alocasia-zebrina', prayer: 'calathea', fern: 'boston-fern', palm: 'parlor-palm', cane: 'dracaena-janet-craig', ficus: 'weeping-fig', hoya: 'hoya-carnosa', peperomia: 'baby-rubber-plant', small: 'aluminum-plant', flowering: 'african-violet', bromeliad: 'guzmania', begonia: 'angel-wing-begonia', succulent: 'succulent', trailsucc: 'string-of-pearls', cactus: 'pincushion-cactus', herb: 'basil', patio: 'geranium',
    orchid: 'phalaenopsis', airplant: 'air-plant', carnivorous: 'venus-flytrap', veg: 'lettuce' };

  /* Three leaflets on a thin stalk (shamrock, strawberry). */
  PART.clover = (s, e) => {
    const cols = e.cols(s.c), a = (s.a + e.tilt) * (e.muted ? 1.4 : 1), L = s.L, x = OX + L * sin(a), y = OY - L * cos(a), k = s.big ? 15 : 13;
    return line(OX, OY, x, y, cols[1], 1.2) + [-118, 0, 118].map((r, j) => leaf(x, y, a + r, k, s.big ? 'scallop' : 'tri', cols, s.i + j, { w: s.big ? .85 : 1 })).join('');
  };
  /* Moth orchid: one arching spike with a row of blooms. */
  PART.spike = (s, e) => {
    const c = e.col(s.c), c2 = e.col(s.c2), sag = e.muted ? 8 : 0;
    const pts = [[58, 22 + sag * .3], [68, 22 + sag * .6], [77, 28 + sag]];
    return `<path d="M50 66Q46 30 56 ${24 + sag * .3}Q68 ${16 + sag * .5} 80 ${30 + sag}" stroke="${e.col('#7a9a5a')}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` + pts.map(([x, y], i) => `<g transform="translate(${x} ${n1(y)}) scale(${1 - i * .12})"><ellipse cx="-5" rx="5" ry="4" fill="${c}"/><ellipse cx="5" rx="5" ry="4" fill="${c}"/><ellipse cy="-4.5" rx="3" ry="4.4" fill="${c}"/><ellipse cx="-2.6" cy="4" rx="2.4" ry="3.6" fill="${c}"/><ellipse cx="2.6" cy="4" rx="2.4" ry="3.6" fill="${c}"/><circle r="2" fill="${c2}"/></g>`).join('');
  };
  const shapeBase = PART.shape;
  PART.shape = (s, e) => {
    if (s.id === 'runners') return `<path d="M30 69Q22 72 24 78M70 69Q78 72 78 81" stroke="${e.col('#5a9a4a')}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    if (s.id === 'cap') { // bishop's cap: a smooth five-ribbed globe with white flecks and one flower on top
      const c = e.cols(s.c), sag = e.muted ? 2 : 0;
      let o = `<ellipse cx="50" cy="${52 + sag}" rx="23" ry="${19 - sag}" fill="${c[1]}"/>`;
      [[-15, 6, 15], [0, 8.5, 19], [15, 6, 15]].forEach(([x, rx, ry]) => { o += `<ellipse cx="${50 + x}" cy="${52 + sag}" rx="${rx}" ry="${ry - sag}" fill="${c[0]}"/>`; });
      [[36, 46], [34, 56], [39, 62], [50, 40], [47, 50], [53, 58], [50, 66], [64, 46], [66, 56], [61, 62], [42, 38], [58, 38]].forEach(([x, y]) => { o += `<circle cx="${x}" cy="${y + sag}" r=".9" fill="${c[2]}"/>`; });
      return o + PART.blooms({ kind: 'star', c: s.flower, c3: s.flower, c2: '#e0a02a', r: 3.6, pts: [[50, 34 + sag]] }, e);
    }
    return shapeBase(s, e);
  };
  /* Flower heads with many thin petals (gerbera, chrysanthemum). */
  const flowerStem = (s, e, x, y) => s.stem ? `<path d="M${s.stem[0]} ${s.stem[1]}Q${n1((s.stem[0] + x) / 2)} ${n1((s.stem[1] + y) / 2 - 4)} ${x} ${y}" stroke="${e.col('#3d7a4d')}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` : '';
  PART.daisy = (s, e) => {
    const c = e.col(s.c), c2 = e.col(s.c2), R = s.r, n = s.n || 14, drop = e.muted ? 2 : 0;
    return s.pts.map(([x, y]) => flowerStem(s, e, x, y + drop) + `<g transform="translate(${x} ${y + drop})">` + Array.from({ length: n }, (_, i) => `<ellipse cy="${n1(-R * .6)}" rx="${n1(R * .15)}" ry="${n1(R * .42)}" fill="${c}" transform="rotate(${n1(i * 360 / n)})"/>`).join('') + `<circle r="${n1(R * .28)}" fill="${c2}"/></g>`).join('');
  };
  /* Double flowers seen from the front: rings of petals (rose, double begonia, marigold). */
  PART.rose = (s, e) => {
    const c = e.col(s.c), c2 = e.col(s.c2), R = s.r, drop = e.muted ? 2 : 0;
    return s.pts.map(([x, y]) => flowerStem(s, e, x, y + drop) + `<g transform="translate(${x} ${y + drop})"><circle r="${R}" fill="${c}"/><circle cx="${n1(R * .12)}" cy="${n1(-R * .08)}" r="${n1(R * .68)}" fill="${c2}"/><circle cx="${n1(-R * .08)}" cy="${n1(R * .06)}" r="${n1(R * .4)}" fill="${c}"/><circle r="${n1(R * .16)}" fill="${c2}"/></g>`).join('');
  };

  function draw(spec, opts) {
    const muted = !!opts.muted;
    const col = c => c ? (muted ? mute(c) : c) : '';
    const base = spec.c.map(col);
    const e = { muted, tilt: opts.tilt || 0, col, cols: c => c ? c.map(col) : base };
    let back = '', front = '';
    spec.parts.forEach(p => {
      if (p.h === 'blooms' && !p.pts.length) return;
      const s = p.h2 != null ? { ...p, h: p.h2 } : p.ht != null ? { ...p, h: p.ht } : p; // trunk/along/bush keep their height in `h`
      const out = PART[p.h](s, e);
      if (p.front) front += out; else back += out;
    });
    return { back, front };
  }
  const cache = new Map();
  const has = key => Object.prototype.hasOwnProperty.call(ART, key);
  function plantArt(key, opts = {}) {
    if (!has(key)) return null;
    const spec = ART[key];
    const id = key + '|' + (opts.muted ? 1 : 0) + '|' + (opts.tilt || 0);
    if (!cache.has(id)) { if (cache.size > 1200) cache.clear(); cache.set(id, draw(spec, opts)); }
    return cache.get(id);
  }
  plantArt.has = has;
  plantArt.keys = () => Object.keys(ART);
  plantArt.forGroup = g => GROUP_ART[g] || null;
  return plantArt;
})();

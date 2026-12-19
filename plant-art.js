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
    'chili-pepper': { c: G, parts: [bush('oval', 5, 56, 42, 13, { k: 2, w: .7, fall: .1, sc: '#5a8a4a' }), blooms('fruit', '#e0392f', [[30, 52, 80], [44, 42, 95], [60, 40, 85], [70, 54, 100]], { r: 2.2, long: 2.6 }), blooms('fruit', '#f2a03a', [[52, 52, 90]], { r: 2.2, long: 2.6 })] }
  };
  /* Kinds matched only by family (scanner): borrow the look of a typical member. */
  const GROUP_ART = { vine: 'heartleaf-philodendron', aroid: 'peace-lily', alocasia: 'alocasia-zebrina', prayer: 'calathea', fern: 'boston-fern', palm: 'parlor-palm', cane: 'dracaena-janet-craig', ficus: 'weeping-fig', hoya: 'hoya-carnosa', peperomia: 'baby-rubber-plant', small: 'aluminum-plant', flowering: 'african-violet', bromeliad: 'guzmania', begonia: 'angel-wing-begonia', succulent: 'succulent', trailsucc: 'string-of-pearls', cactus: 'pincushion-cactus', herb: 'basil', patio: 'geranium' };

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
    if (!cache.has(id)) { if (cache.size > 400) cache.clear(); cache.set(id, draw(spec, opts)); }
    return cache.get(id);
  }
  plantArt.has = has;
  plantArt.keys = () => Object.keys(ART);
  plantArt.forGroup = g => GROUP_ART[g] || null;
  return plantArt;
})();

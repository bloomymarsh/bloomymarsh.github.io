/**
 * hall.js — draws the Home section's museum hall (item 1 in the brief):
 * walls in one-point-ish perspective, frames on every wall (items 9, 10, 12),
 * a window onto a botanical garden with butterflies passing by, the doorway
 * visitors use and the hanging wayfinding sign (item 6).
 */
import { svgEl, makePen, wall, gothicPts, ellipsePts, motion } from './sketch.js';
import { drawTrace } from './traced.js';
import { drawFrame, drawArt } from './art.js';

// Screen-space corners of every wall [TL, TR, BR, BL] in the 1000 × 650 viewBox.
export const WALLS = {
  front: [[0, 300], [272, 292], [272, 583], [0, 590]],
  left: [[272, 292], [655, 348], [655, 470], [272, 583]],
  back: [[655, 348], [848, 343], [848, 463], [655, 470]],
  right: [[848, 343], [1000, 283], [1000, 556], [848, 463]],
};
// Local "wall units" per wall (keeps circles round in perspective).
const SIZE = { left: [600, 300], back: [193, 122], right: [330, 300] };

export function drawHall(svg) {
  const art = svg.querySelector('#hall-ink');
  const pen = makePen(art, { seed: 11, amp: 1.0, step: 8 });

  /* ---- architecture ---- */
  // paper behind the walls and floor (filled on phones only, where the hall
  // slides up over the title: the title stays visible above the ceiling line)
  svgEl('path', {
    class: 'hall-fill',
    d: 'M-6 300L272 292L655 348L848 343L1006 281L1006 640L-6 640Z',
  }, art);
  pen.shape([[-6, 300], [272, 292], [655, 348], [848, 343], [1006, 281]]);
  pen.shape([[-6, 590], [272, 583], [655, 470], [848, 463], [1006, 557]]);
  pen.line(272, 292, 272, 583);
  pen.line(655, 348, 655, 470);
  pen.line(848, 343, 848, 463);

  const L = wall(WALLS.left, ...SIZE.left);
  const B = wall(WALLS.back, ...SIZE.back);
  const R = wall(WALLS.right, ...SIZE.right);
  const lp = makePen(art, { map: L, seed: 21, amp: 0.8, step: 7 });
  const bp = makePen(art, { map: B, seed: 31, amp: 0.6, step: 5 });
  const rp = makePen(art, { map: R, seed: 41, amp: 0.8, step: 7 });

  /* ---- a window onto the botanical garden, on the left wall ---- */
  drawWindow(svg, art, L);

  /* ---- item 9: round + tall frames on the left wall ---- */
  for (const [cy, kind] of [[100, 'portrait'], [206, 'still']]) {
    const p = lp.with(art);
    drawArt(p, kind, drawFrame(p, 'oval', 372, cy - 48, 76, 96));
  }
  {
    const p = lp.with(art);
    const win = drawFrame(p, 'double', 476, 56, 104, 176);
    drawArt(p, 'tree', win);
  }

  /* ---- items 10/11: back wall — doorway and a small curated group ---- */
  bp.shape(gothicPts(10, 30, 42, 92), { closed: true, fill: '#e7e5de' });
  // the doorway's opening: visitors inside the corridor beyond it are only
  // seen through it (js/visitors.js)
  svgEl('g', { id: 'corridor' }, art); // in front of the grey, behind the hall's ink
  const doorClip = svgEl('clipPath', { id: 'door-clip' }, svg);
  svgEl('path', { d: makePen(doorClip, { map: B, seed: 33, amp: 0 }).d(gothicPts(10.8, 30.8, 40.4, 91.4), { closed: true, amp: 0 }) }, doorClip);
  {
    let p = bp.with(art);
    drawArt(p, 'house', drawFrame(p, 'double', 66, 24, 46, 36));
    p = bp.with(art);
    drawArt(p, 'hills', drawFrame(p, 'double', 120, 30, 42, 30));
    p = bp.with(art);
    drawArt(p, 'cathedral', drawFrame(p, 'gothic', 168, 18, 20, 50));
    p = bp.with(art);
    drawArt(p, 'sea', drawFrame(p, 'double', 92, 66, 34, 24));
  }

  /* ---- item 12: right wall, filled salon-style ---- */
  {
    let p = rp.with(art);
    drawArt(p, 'cathedral', drawFrame(p, 'gothic', 24, 44, 74, 170));
    // a woman in a hijab: links to the article about Marsha's work on the
    // digital divide in Indonesia; on hover an orange wash is scribbled in
    const link = svgEl('a', {
      class: 'portrait-link',
      href: 'https://www.tc.columbia.edu/articles/2025/june/addressing-the-digital-divide-in-indonesia/',
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': 'Portrait of a woman in a hijab: read “Addressing the digital divide in Indonesia” on the Teachers College website (opens in a new tab)',
    }, art);
    p = rp.with(link);
    const win = drawFrame(p, 'ornate', 132, 64, 92, 116);
    scribbleFill(p, link, win, 'portrait-wash', 'url(#crayon-orange)');
    drawArt(p, 'hijab', win);
    p = rp.with(art);
    drawArt(p, 'squiggle', drawFrame(p, 'scallop', 136, 200, 84, 56));
    p = rp.with(art);
    drawArt(p, 'vase', drawFrame(p, 'oval', 252, 70, 60, 84));
    p = rp.with(art);
    drawArt(p, 'trex', drawFrame(p, 'double', 246, 176, 72, 62));
  }

  /* ---- item 6: hanging wayfinding sign ---- */
  // the illustrated sign, redrawn from its trace (tools/art/sign.png,
  // 288 × 382): its board sits at (648, 189) in hall units; the pole is
  // carried up to the ceiling.
  const sign = svgEl('g', { class: 'sign' }, art);
  const k = 207 / 288;
  drawTrace(sign, 'sign', { seed: 61, map: (x, y) => [644.4 + x * k, 58 + y * k] });
  const sp = makePen(sign, { seed: 62, amp: 0.4, step: 6 });
  sp.line(732.6, 44, 732.6, 64);
  sp.line(748.8, 44, 748.8, 64);
}

/* ------------------------------------------------------------------ */
/* Hover wash: a crayon fill revealed by a scribble                     */
/* ------------------------------------------------------------------ */

let maskN = 0;
/** A crayon fill over a frame's window, shown when `host` is hovered or focused. */
function scribbleFill(pen, host, win, cls, fill) {
  const id = `wash-${++maskN}`;
  const local = (x, y) => [win.x + x * win.w, win.y + y * win.h];
  const mask = svgEl('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1000, height: 650 }, host);
  const zig = [];
  for (let i = 0; i <= 11; i++) zig.push(local(i % 2 ? 1.1 : -0.1, -0.05 + i * 0.1));
  svgEl('path', { d: pen.d(zig, { amp: 1.5, step: 6 }), class: 'scribble', pathLength: '1' }, mask);
  pen.shape([local(0, 0), local(1, 0), local(1, 1), local(0, 1)], { closed: true, cls: `crayon ${cls}`, fill, attrs: { mask: `url(#${id})` } });
}

/* ------------------------------------------------------------------ */
/* The window onto the botanical garden                                 */
/* ------------------------------------------------------------------ */

let garden = null; // { map, layer } for the butterflies

function drawWindow(svg, art, L) {
  const g = svgEl('g', { class: 'garden-window' }, art);
  const p = makePen(g, { map: L, seed: 71, amp: 0.8, step: 7 });
  // the casement: a deep frame, the glass split into three panes under a
  // transom, and a sill
  const X0 = 26, Y0 = 34, W = 330, H = 200;
  p.rect(X0, Y0, W, H, { fill: '#f7f6f1' });
  const fr = 9;
  const win = { x: X0 + fr, y: Y0 + fr, w: W - 2 * fr, h: H - 2 * fr };
  const mp = makePen(g, { map: (u, v) => L(win.x + u * win.w, win.y + v * win.h), seed: 72, amp: 0.5, step: 5 });
  const box = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const clipId = 'garden-clip';
  const clip = svgEl('clipPath', { id: clipId }, g);
  svgEl('path', { d: mp.d(box, { closed: true, amp: 0 }) }, clip);
  const view = svgEl('g', { 'clip-path': `url(#${clipId})` }, g);
  const vp = mp.with(view);
  const thin = { cls: 'ink thin' };

  // The view, in ink only (traced from a garden painting): mountains far
  // off, tall cypresses, a rose arch, flower beds round a lawn, a curved
  // pond with lily pads and a stone rim, a flower bowl, hydrangeas, tulips
  vp.shape(box, { closed: true, fill: '#fbfaf6', cls: 'crayon' });
  const line = (pts, o = thin) => vp.shape(pts, o);
  const bumps = (u0, u1, v, h, n, closeTo) => {
    const pts = [];
    for (let i = 0; i <= n * 4; i++) {
      const t = i / (n * 4), u = u0 + (u1 - u0) * t;
      pts.push([u, v - h * Math.abs(Math.sin(t * n * Math.PI)) * (0.7 + 0.3 * Math.sin(i * 1.7))]);
    }
    return closeTo === undefined ? pts : pts.concat([[u1, closeTo], [u0, closeTo]]);
  };
  const paper = { fill: '#fbfaf6', cls: 'ink thin' };

  // mountains
  line([[0.1, 0.08], [0.19, 0.03], [0.3, 0.1], [0.42, 0.19], [0.56, 0.3]]);
  line([[0.44, 0.27], [0.55, 0.19], [0.64, 0.2], [0.72, 0.16], [0.8, 0.22]]);
  line([[0.2, 0.12], [0.24, 0.17], [0.27, 0.15]], { cls: 'ink faint' });

  // big trees in the corners: a leafy one on the left, an autumn one on the right
  const canopy = (cx, cy, rx, ry, lobes) => {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, r = 0.86 + 0.14 * Math.abs(Math.sin(a * lobes));
      pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    vp.shape(pts, { closed: true, ...paper });
  };
  line([[0.06, 0.4], [0.07, 0.2]]);
  canopy(0.05, 0.13, 0.15, 0.2, 6);
  canopy(0.14, 0.24, 0.07, 0.09, 4);
  line([[0.84, 0.42], [0.85, 0.24], [0.82, 0.16]]);
  line([[0.85, 0.28], [0.9, 0.2]]);
  canopy(0.9, 0.12, 0.17, 0.2, 7);
  canopy(0.74, 0.24, 0.08, 0.1, 4);

  // cypresses
  const cypress = (u, top, base, w) => {
    const pts = [[u - w, base]];
    for (let k = 1; k <= 6; k++) { const t = k / 7; pts.push([u - w * (1 - t) - (k % 2) * 0.006, base - (base - top) * t]); }
    pts.push([u, top]);
    for (let k = 6; k >= 1; k--) { const t = k / 7; pts.push([u + w * (1 - t) + (k % 2) * 0.006, base - (base - top) * t]); }
    pts.push([u + w, base]);
    vp.shape(pts, { closed: true, ...paper });
  };
  cypress(0.17, 0.14, 0.4, 0.025);
  cypress(0.37, 0.13, 0.38, 0.022);
  cypress(0.46, 0.17, 0.37, 0.02);
  cypress(0.56, 0.2, 0.38, 0.02);
  cypress(0.6, 0.16, 0.38, 0.022);
  cypress(0.63, 0.1, 0.39, 0.025);

  // round shrubs and the rose arch along the back of the lawn
  vp.shape(bumps(0, 1, 0.38, 0.06, 9, 0.45), { closed: true, ...paper });
  for (const [cx, w] of [[0.27, 0.05], [0.33, 0.05]]) {
    const outer = ellipsePts(cx, 0.4, w, 0.1, 14, Math.PI, Math.PI * 2);
    const inner = ellipsePts(cx, 0.405, w * 0.6, 0.07, 12, Math.PI, Math.PI * 2);
    vp.shape([[cx - w, 0.44]].concat(outer, [[cx + w, 0.44]]), paper);
    line([[cx - w * 0.6, 0.44]].concat(inner, [[cx + w * 0.6, 0.44]]));
    for (let k = 0; k < 6; k++) { const q = outer[2 + k * 2] || outer.at(-1); vp.shape(ellipsePts(q[0], q[1] + 0.008, 0.006, 0.009, 7), { closed: true, cls: 'ink thin' }); }
  }

  // the lawn's edge and the flower beds
  line([[0, 0.47], [0.3, 0.45], [0.7, 0.45], [1, 0.47]]);
  line(bumps(0.58, 1, 0.48, 0.05, 6));
  line(bumps(0, 0.16, 0.5, 0.06, 3));
  for (let k = 0; k < 12; k++) {
    const u = 0.6 + k * 0.034, v = 0.47 - (k % 3) * 0.012;
    vp.shape(ellipsePts(u, v, 0.006, 0.01, 7), { closed: true, cls: 'ink thin' });
  }

  // the pond, its stone rim curving off to the right, and lily pads
  const pond = [[0.22, 0.6], [0.32, 0.53], [0.55, 0.51], [0.72, 0.53], [0.83, 0.58], [0.88, 0.64], [0.82, 0.72], [0.68, 0.78], [0.48, 0.8], [0.32, 0.77], [0.23, 0.7]];
  vp.shape(pond, { closed: true, cls: 'ink' });
  const rim = [[0.2, 0.6], [0.3, 0.5], [0.55, 0.48], [0.75, 0.5], [0.88, 0.55], [1, 0.56]];
  line(rim);
  line([[0.88, 0.64], [0.95, 0.6], [1, 0.6]]);
  line([[0.84, 0.74], [0.95, 0.68], [1, 0.67]]);
  line([[0.2, 0.71], [0.31, 0.81], [0.5, 0.84], [0.7, 0.82], [0.86, 0.75]]);
  for (const [u, v, r] of [[0.4, 0.58, 0.018], [0.46, 0.6, 0.014], [0.52, 0.57, 0.016], [0.43, 0.64, 0.015], [0.62, 0.66, 0.02], [0.72, 0.7, 0.018], [0.56, 0.72, 0.014]]) {
    const pad = ellipsePts(u, v, r, r * 0.45, 12, 0.4, Math.PI * 2 - 0.1);
    vp.shape(pad.concat([[u, v]]), { closed: true, cls: 'ink thin' });
  }
  line([[0.65, 0.6], [0.72, 0.62]], { cls: 'ink faint' });
  line([[0.5, 0.75], [0.6, 0.74]], { cls: 'ink faint' });

  // a stone bowl of flowers beside the pond
  vp.shape([[0.13, 0.56], [0.33, 0.56], [0.31, 0.63], [0.15, 0.63]], { closed: true, ...paper });
  vp.shape(ellipsePts(0.23, 0.56, 0.1, 0.016, 16), { closed: true, ...paper });
  line(bumps(0.14, 0.32, 0.55, 0.045, 5));

  // hydrangeas on the left and tulips in front
  for (const [u, v] of [[0.03, 0.58], [0.08, 0.62], [0.03, 0.67], [0.11, 0.69], [0.06, 0.73]]) {
    vp.shape(bumps(u - 0.035, u + 0.035, v, 0.03, 3).concat(ellipsePts(u, v, 0.035, 0.02, 8, 0, Math.PI)), { closed: true, ...paper });
  }
  for (let k = 0; k < 11; k++) {
    const u = 0.02 + k * 0.026 + (k % 2) * 0.006, v = 0.8 + (k % 3) * 0.035;
    line([[u, 1], [u + 0.004, v + 0.02]]);
    vp.shape([[u - 0.009, v], [u - 0.005, v + 0.025], [u + 0.013, v + 0.025], [u + 0.017, v], [u + 0.008, v + 0.01], [u + 0.004, v - 0.004], [u, v + 0.01]], { closed: true, ...paper });
  }
  // grasses in the corner
  for (let k = 0; k < 7; k++) line([[0.9 + k * 0.014, 1], [0.88 + k * 0.02, 0.8 + (k % 3) * 0.04]]);

  // butterflies fly through here
  garden = { map: (u, v) => L(win.x + u * win.w, win.y + v * win.h), layer: svgEl('g', { class: 'butterflies' }, view) };

  // the awning outside, seen from below: a striped canvas hood with a
  // scalloped valance, held out on two arms from the wall
  const AW = 0.15;
  const sc = [[1.02, 0]];
  for (let k = 0; k <= 12; k++) {
    const u = 1.02 - k * 0.085;
    sc.push([u, AW], [u - 0.0425, AW + 0.045]);
  }
  sc.push([-0.02, AW], [-0.02, 0]);
  vp.shape(sc, { closed: true, fill: '#fbfaf6', cls: 'crayon' });
  vp.shape(sc, { closed: true });
  for (let k = 0; k <= 12; k++) {
    const u = 1.02 - k * 0.085;
    vp.shape([[0.5 + (u - 0.5) * 0.82, 0], [u, AW]], thin);
    if (k % 2 === 0 && k < 12) {
      // every other stripe is shaded with a few strokes
      for (let j = 1; j <= 3; j++) {
        const t = j / 4;
        vp.shape([[0.5 + (u - t * 0.085 - 0.5) * 0.82, 0.01], [u - t * 0.085, AW - 0.006]], { cls: 'ink faint' });
      }
    }
  }
  vp.shape([[-0.02, AW], [1.02, AW]], thin);
  // the arms that hold it out
  vp.shape([[0.02, 0.36], [0.1, AW + 0.03]], thin);
  vp.shape([[0.98, 0.36], [0.9, AW + 0.03]], thin);

  // glazing bars over the view: solid muntins, a transom and two mullions
  const bw = 7 / win.w, bh = 7 / win.h;
  const solid = { closed: true, fill: '#f7f6f1' };
  mp.shape([[0, 0.3 - bh / 2], [1, 0.3 - bh / 2], [1, 0.3 + bh / 2], [0, 0.3 + bh / 2]], solid);
  for (const u of [1 / 3, 2 / 3]) {
    mp.shape([[u - bw / 2, 0], [u + bw / 2, 0], [u + bw / 2, 0.3 - bh / 2], [u - bw / 2, 0.3 - bh / 2]], solid);
    mp.shape([[u - bw / 2, 0.3 + bh / 2], [u + bw / 2, 0.3 + bh / 2], [u + bw / 2, 1], [u - bw / 2, 1]], solid);
  }
  mp.shape(box, { closed: true });
  // reflections on the glass
  mp.shape([[0.05, 0.25], [0.12, 0.08]], { cls: 'ink faint' });
  mp.shape([[0.42, 0.24], [0.48, 0.1]], { cls: 'ink faint' });
  // the sill
  p.shape([[X0 - 8, Y0 + H], [X0 + W + 8, Y0 + H], [X0 + W + 8, Y0 + H + 8], [X0 - 8, Y0 + H + 8]], { closed: true, fill: '#f7f6f1' });
}

/* ------------------------------------------------------------------ */
/* Butterflies: now and then one flutters past outside the window       */
/* ------------------------------------------------------------------ */

const WING_PAPER = '#fbfaf6'; // the view is ink only

export function startButterflies(observeEl) {
  if (!garden || motion.reduced) return;
  const { map, layer } = garden;
  const flock = [];
  let raf = 0, next = performance.now() + 1500, visible = false;

  function spawn(now) {
    const fromLeft = Math.random() < 0.5;
    const el = svgEl('g', { class: 'butterfly' }, layer);
    const colour = WING_PAPER;
    const wings = svgEl('g', {}, el);
    for (const side of [-1, 1]) {
      const w = svgEl('g', { class: 'wing' }, wings);
      svgEl('path', { d: `M0 0C${side * 3} -6 ${side * 9} -7 ${side * 8} -1C${side * 7} 1 ${side * 3} 1 0 0Z`, fill: colour, class: 'ink thin' }, w);
      svgEl('path', { d: `M0 0C${side * 5} 1 ${side * 6} 5 ${side * 3} 6C${side * 1} 6 0 3 0 0Z`, fill: colour, class: 'ink thin' }, w);
    }
    svgEl('path', { d: 'M0 -3L0 4M0 -3L-1.5 -6M0 -3L1.5 -6', class: 'ink thin', fill: 'none' }, el);
    flock.push({
      el, wings: [...wings.children], t0: now, dur: 9000 + Math.random() * 5000,
      u0: fromLeft ? -0.08 : 1.08, u1: fromLeft ? 1.08 : -0.08,
      v: 0.25 + Math.random() * 0.45, bob: 0.04 + Math.random() * 0.05, ph: Math.random() * 6.28,
      flap: 9 + Math.random() * 5, dir: fromLeft ? 1 : -1,
    });
  }

  function frame(now) {
    raf = 0;
    if (!visible) return;
    if (now > next && flock.length < 2) { spawn(now); next = now + 6000 + Math.random() * 9000; }
    for (let i = flock.length - 1; i >= 0; i--) {
      const b = flock[i];
      const t = (now - b.t0) / b.dur;
      if (t >= 1) { b.el.remove(); flock.splice(i, 1); continue; }
      // a wandering, bobbing flight with the odd loop
      const u = b.u0 + (b.u1 - b.u0) * t + 0.03 * Math.sin(t * 17 + b.ph);
      const v = b.v + b.bob * Math.sin(t * 9 + b.ph) + 0.03 * Math.sin(t * 31);
      const [x, y] = map(u, v);
      const [x2] = map(u + 0.01, v);
      const s = Math.max(0.35, Math.abs(x2 - x) / 2.6);
      b.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s * b.dir).toFixed(3)} ${s.toFixed(3)}) rotate(${(Math.sin(t * 13 + b.ph) * 12).toFixed(1)})`);
      const f = 0.25 + 0.75 * Math.abs(Math.cos((now / 1000) * b.flap));
      b.wings.forEach((w) => w.setAttribute('transform', `scale(${f.toFixed(2)} 1)`));
    }
    raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting && !document.hidden;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  });
  io.observe(observeEl);
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  });
}

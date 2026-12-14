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
  const crayon = (fill) => ({ cls: 'crayon', fill });

  // sky and a couple of clouds
  vp.shape(box, { closed: true, fill: '#fbfaf6', cls: 'crayon' });
  vp.shape([[0, 0], [1, 0], [1, 0.56], [0, 0.56]], { closed: true, ...crayon('url(#crayon-sky)') });
  const cloud = (cx, cy, s) => vp.shape([[cx - s, cy], [cx - s * 0.7, cy - s * 0.22], [cx - s * 0.3, cy - s * 0.3], [cx, cy - s * 0.42], [cx + s * 0.4, cy - s * 0.3], [cx + s * 0.8, cy - s * 0.12], [cx + s, cy]], thin);
  cloud(0.2, 0.16, 0.08);
  cloud(0.72, 0.12, 0.06);

  // far tree line
  const trees = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40; trees.push([u, 0.5 - 0.035 * Math.abs(Math.sin(u * 23)) - 0.02 * Math.sin(u * 7)]); }
  vp.shape(trees.concat([[1, 0.6], [0, 0.6]]), { closed: true, ...crayon('url(#crayon-green-soft)') });
  vp.shape(trees, thin);

  // the glasshouse in the distance: a domed palm house with two wings
  const gx = 0.6, gy = 0.56;
  vp.shape([[gx - 0.2, gy], [gx - 0.2, gy - 0.07], [gx + 0.2, gy - 0.07], [gx + 0.2, gy]], { closed: true, fill: '#fbfaf6', cls: 'ink thin' });
  vp.shape([[gx - 0.2, gy - 0.07], [gx - 0.13, gy - 0.12], [gx - 0.06, gy - 0.07]], thin);
  vp.shape([[gx + 0.06, gy - 0.07], [gx + 0.13, gy - 0.12], [gx + 0.2, gy - 0.07]], thin);
  vp.shape([[gx - 0.06, gy], [gx - 0.06, gy - 0.12], [gx + 0.06, gy - 0.12], [gx + 0.06, gy]], { closed: true, fill: '#fbfaf6', cls: 'ink thin' });
  const dome = ellipsePts(gx, gy - 0.12, 0.06, 0.1, 18, Math.PI, Math.PI * 2);
  vp.shape(dome.concat([[gx + 0.06, gy - 0.12]]), { fill: '#fbfaf6', cls: 'ink thin' });
  vp.shape([[gx, gy - 0.22], [gx, gy - 0.25]], thin);
  for (let k = -3; k <= 3; k++) {
    if (k) vp.shape([[gx + k * 0.055, gy], [gx + k * 0.055, gy - 0.07]], thin);
    vp.shape([[gx + k * 0.017, gy - 0.12], [gx + k * 0.012, gy - 0.12 - 0.1 * Math.sqrt(1 - (k / 3.6) ** 2)]], thin);
  }

  // lawn and a path to an arbour gate in the hedge
  vp.shape([[0, 0.58], [1, 0.56], [1, 1], [0, 1]], { closed: true, ...crayon('url(#crayon-green-soft)') });
  vp.shape([[0, 0.58], [1, 0.56]], thin);
  vp.shape([[0.0, 0.6], [0.14, 0.6], [0.14, 0.7], [0.0, 0.7]], { closed: true, ...crayon('url(#crayon-green-dark)') });
  vp.shape([[0.36, 0.6], [0.5, 0.6], [0.5, 0.7], [0.36, 0.7]], { closed: true, ...crayon('url(#crayon-green-dark)') });
  vp.shape([[0, 0.6], [0.14, 0.6], [0.14, 0.7]], thin);
  vp.shape([[0.36, 0.7], [0.36, 0.6], [0.5, 0.6], [0.5, 0.7]], thin);
  const arch = ellipsePts(0.25, 0.6, 0.11, 0.12, 16, Math.PI, Math.PI * 2);
  vp.shape([[0.14, 0.7]].concat(arch, [[0.36, 0.7]]), { cls: 'ink' });
  const archIn = ellipsePts(0.25, 0.61, 0.08, 0.09, 14, Math.PI, Math.PI * 2);
  vp.shape([[0.17, 0.7]].concat(archIn, [[0.33, 0.7]]), thin);
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 9); vp.shape([[0.25 + Math.cos(a) * 0.095, 0.605 + Math.sin(a) * 0.105], [0.25 + Math.cos(a + 0.12) * 0.1, 0.6 + Math.sin(a + 0.12) * 0.11]], thin); }
  vp.shape([[0.2, 1], [0.235, 0.7]], thin);
  vp.shape([[0.42, 1], [0.27, 0.7]], thin);

  // tropical planting in front: a palm, monstera and banana leaves, birds
  // of paradise and hibiscus
  vp.shape([[0.9, 1], [0.88, 0.7], [0.86, 0.42], [0.85, 0.3]], { cls: 'ink' });
  for (const [a, l] of [[-2.7, 0.13], [-2.2, 0.15], [-1.6, 0.1], [-0.9, 0.15], [-0.4, 0.13]]) {
    const tip = [0.85 + Math.cos(a) * l, 0.3 + Math.sin(a) * l * 1.6 + 0.08];
    vp.shape([[0.85, 0.3], [0.85 + Math.cos(a) * l * 0.5, 0.3 + Math.sin(a) * l * 0.8 - 0.01], tip], thin);
    for (let t = 0.3; t < 1; t += 0.2) {
      const q = [0.85 + Math.cos(a) * l * t, 0.3 + Math.sin(a) * l * 1.6 * t + 0.08 * t * t];
      vp.shape([q, [q[0] + Math.cos(a + 0.9) * 0.02, q[1] + 0.03]], thin);
    }
  }
  const leaf = (cx, cy, rx, ry, rot, fill) => {
    const pts = ellipsePts(0, 0, rx, ry, 18).map(([x, y]) => [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    vp.shape(pts, { closed: true, fill, cls: 'ink thin' });
    vp.shape([[cx - Math.cos(rot) * rx, cy - Math.sin(rot) * rx], [cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx]], thin);
  };
  leaf(0.06, 0.86, 0.09, 0.05, -0.5, 'url(#crayon-green-dark)');
  leaf(0.13, 0.8, 0.08, 0.045, -1.1, 'url(#crayon-green-dark)');
  leaf(0.02, 0.74, 0.1, 0.035, -0.9, 'url(#crayon-green-dark)');
  leaf(0.74, 0.9, 0.08, 0.05, 0.4, 'url(#crayon-green-dark)');
  leaf(0.97, 0.84, 0.09, 0.04, 2.4, 'url(#crayon-green-dark)');
  // birds of paradise
  for (const [bx, by] of [[0.66, 0.78], [0.7, 0.74]]) {
    vp.shape([[bx, 1], [bx - 0.005, by]], thin);
    vp.shape([[bx - 0.005, by], [bx + 0.05, by - 0.01], [bx + 0.02, by + 0.02]], { closed: true, fill: 'url(#crayon-pink)', cls: 'ink thin' });
    vp.shape([[bx + 0.01, by - 0.005], [bx + 0.025, by - 0.06], [bx + 0.03, by - 0.01]], { closed: true, fill: 'url(#crayon-yellow)', cls: 'ink thin' });
  }
  // hibiscus
  for (const [hx, hy] of [[0.08, 0.66], [0.17, 0.92], [0.78, 0.84]]) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      vp.shape(ellipsePts(hx + Math.cos(a) * 0.016, hy + Math.sin(a) * 0.026, 0.016, 0.024, 10), { closed: true, fill: 'url(#crayon-pink)', cls: 'ink thin' });
    }
    vp.shape([[hx, hy], [hx + 0.02, hy - 0.04]], thin);
  }

  // butterflies fly through here
  garden = { map: (u, v) => L(win.x + u * win.w, win.y + v * win.h), layer: svgEl('g', { class: 'butterflies' }, view) };

  // glazing bars over the view
  const bars = { cls: 'ink' };
  mp.shape([[0, 0.3], [1, 0.3]], bars);
  mp.shape([[1 / 3, 0], [1 / 3, 1]], bars);
  mp.shape([[2 / 3, 0], [2 / 3, 1]], bars);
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

const WING_COLOURS = ['#f6d77a', '#a9d3ef', '#f2b8c6', '#fbfaf6'];

export function startButterflies(observeEl) {
  if (!garden || motion.reduced) return;
  const { map, layer } = garden;
  const flock = [];
  let raf = 0, next = performance.now() + 1500, visible = false;

  function spawn(now) {
    const fromLeft = Math.random() < 0.5;
    const el = svgEl('g', { class: 'butterfly' }, layer);
    const colour = WING_COLOURS[Math.floor(Math.random() * WING_COLOURS.length)];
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

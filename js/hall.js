/**
 * hall.js — draws the Home section's museum hall (item 1 in the brief):
 * walls in one-point-ish perspective, frames on every wall (items 9, 10, 12),
 * the hand-drawn world map (item 8), the doorway visitors use and the
 * hanging wayfinding sign (item 6).
 */
import { svgEl, makePen, wall, gothicPts } from './sketch.js';
import { drawTrace } from './traced.js';
import { drawFrame, drawArt } from './art.js';
import { WORLD } from './data/world.js';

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

  /* ---- item 8: world map on the left wall ---- */
  drawMap(svg, art, L);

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
    p = rp.with(art);
    drawArt(p, 'portrait', drawFrame(p, 'ornate', 132, 64, 92, 116));
    p = rp.with(art);
    drawArt(p, 'squiggle', drawFrame(p, 'scallop', 136, 200, 84, 56));
    p = rp.with(art);
    drawArt(p, 'vase', drawFrame(p, 'oval', 252, 70, 60, 84));
    p = rp.with(art);
    drawArt(p, 'hills', drawFrame(p, 'double', 246, 176, 72, 62));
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
/* Item 8 — the hand-drawn world map                                    */
/* ------------------------------------------------------------------ */

function drawMap(svg, art, L) {
  const g = svgEl('g', {
    id: 'world-map',
    class: 'world-map',
    tabindex: '0',
    role: 'img',
    'aria-label': 'Hand-drawn world map. Hover or focus to colour it in.',
    'aria-describedby': 'map-bubble',
  }, art);
  const p = makePen(g, { map: L, seed: 71, amp: 0.8, step: 7 });
  const win = drawFrame(p, 'double', 20, 40, 340, 196);
  const mp = makePen(g, { map: (x, y) => L(win.x + (x / 1000) * win.w, win.y + (y / 500) * win.h), seed: 72, amp: 0.55, step: 4 });

  // colour layer, revealed by a scribble mask on hover / focus
  const maskId = 'map-reveal';
  const mask = svgEl('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1000, height: 650 }, g);
  const scribble = [];
  for (let i = 0; i <= 15; i++) {
    const yy = -10 + i * 36;
    scribble.push(i % 2 ? [1030, yy] : [-30, yy + 10]);
  }
  svgEl('path', {
    d: mp.d(scribble, { amp: 6, step: 40 }),
    class: 'scribble',
    pathLength: '1',
  }, mask);

  // everything stays inside the map's paper (islands north of 80°N don't
  // spill over the frame)
  const clipId = 'map-clip';
  const clip = svgEl('clipPath', { id: clipId }, g);
  svgEl('path', { d: mp.d([[0, 0], [1000, 0], [1000, 500], [0, 500]], { closed: true, amp: 0 }) }, clip);

  const colour = svgEl('g', { class: 'map-colour', mask: `url(#${maskId})`, 'clip-path': `url(#${clipId})` }, g);
  svgEl('path', { d: mp.d([[0, 0], [1000, 0], [1000, 500], [0, 500]], { closed: true, amp: 0.3 }), fill: 'url(#crayon-blue)', class: 'crayon' }, colour);

  const outlines = svgEl('g', { class: 'map-lines', 'clip-path': `url(#${clipId})` }, g);
  for (const ring of WORLD) {
    const pts = [];
    for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
    // a coastline that crosses the date line jumps from one side of the map
    // to the other: split it there, so no line runs across the map
    const chains = [];
    let cur = [];
    pts.forEach((q, i) => {
      const prev = pts[(i - 1 + pts.length) % pts.length];
      if (cur.length && Math.abs(q[0] - prev[0]) > 500) { chains.push(cur); cur = []; }
      cur.push(q);
    });
    if (chains.length && Math.abs(pts[0][0] - pts.at(-1)[0]) <= 500) chains[0] = cur.concat(chains[0]); else chains.push(cur);
    const whole = chains.length === 1;
    for (const c of chains) {
      svgEl('path', { d: mp.d(c, { closed: true }), fill: 'url(#crayon-green)', class: 'crayon' }, colour);
      svgEl('path', { d: mp.d(c, { closed: whole }), class: 'ink thin', fill: 'none' }, outlines);
    }
  }
  // equator & a tiny compass rose
  const cx = 70, cy = 410;
  mp.shape([[cx, cy - 46], [cx + 10, cy], [cx, cy + 46], [cx - 10, cy]], { closed: true, cls: 'ink thin', parent: outlines });
  mp.shape([[cx - 46, cy], [cx + 46, cy]], { cls: 'ink thin', parent: outlines });
}

/**
 * hall.js — draws the Home section's museum hall (item 1 in the brief):
 * walls in one-point-ish perspective, frames on every wall (items 9, 10, 12),
 * the hand-drawn world map (item 8), the doorway visitors use and the
 * hanging wayfinding sign (item 6).
 */
import { svgEl, makePen, wall, rectPts, ellipsePts, gothicPts } from './sketch.js';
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

  // picture rails and skirting boards, faint
  const faint = { cls: 'ink faint' };
  lp.line(0, 18, 600, 18, faint); lp.line(0, 284, 600, 284, faint);
  bp.line(0, 8, 193, 8, faint); bp.line(0, 116, 193, 116, faint);
  rp.line(0, 18, 330, 18, faint); rp.line(0, 284, 330, 284, faint);
  pen.line(0, 312, 272, 305, faint); pen.line(0, 576, 272, 570, faint);

  // floorboards converging towards the back of the hall
  const vp = [760, 400];
  for (const bx of [-140, 120, 380, 640, 900, 1160]) {
    const t0 = (476 - vp[1]) / (650 - vp[1]);
    pen.line(vp[0] + (bx - vp[0]) * t0, 476, bx, 650, faint);
  }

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
  bp.shape(gothicPts(15, 37, 32, 85), { closed: true, cls: 'ink faint' });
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
  const sign = svgEl('g', { class: 'sign' }, art);
  const sp = makePen(sign, { seed: 61, amp: 0.7, step: 6 });
  sp.line(735, -4, 735, 186);
  sp.line(750, -4, 750, 186);
  sp.rect(648, 189, 198, 80, { fill: '#fbfaf6' });
  sp.shape([[651, 272], [849, 272], [849, 192]], { cls: 'ink faint' });
  // little floor plan with "you are here"
  sp.rect(660, 199, 72, 60, { fill: '#fbfaf6' });
  sp.shape([[660, 222], [690, 226], [702, 210], [732, 214]], { cls: 'ink faint' });
  sp.shape([[680, 199], [684, 236], [672, 259]], { cls: 'ink faint' });
  sp.shape([[700, 259], [708, 236], [732, 240]], { cls: 'ink faint' });
  sp.shape(rectPts(706, 244, 12, 10), { closed: true, cls: 'ink faint' });
  sp.shape(ellipsePts(690, 226, 3.4, 3.4, 10), { closed: true, cls: 'pin', fill: '#f08a24' });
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

  const colour = svgEl('g', { class: 'map-colour', mask: `url(#${maskId})` }, g);
  svgEl('path', { d: mp.d([[0, 0], [1000, 0], [1000, 500], [0, 500]], { closed: true, amp: 0.3 }), fill: 'url(#crayon-blue)', class: 'crayon' }, colour);

  const outlines = svgEl('g', { class: 'map-lines' }, g);
  for (const ring of WORLD) {
    const pts = [];
    for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
    const d = mp.d(pts, { closed: true });
    svgEl('path', { d, fill: 'url(#crayon-green)', class: 'crayon' }, colour);
    svgEl('path', { d, class: 'ink thin', fill: 'none' }, outlines);
  }
  // equator & a tiny compass rose
  mp.shape([[0, 289], [1000, 289]], { cls: 'ink faint dash', parent: outlines });
  const cx = 70, cy = 410;
  mp.shape([[cx, cy - 46], [cx + 10, cy], [cx, cy + 46], [cx - 10, cy]], { closed: true, cls: 'ink thin', parent: outlines });
  mp.shape([[cx - 46, cy], [cx + 46, cy]], { cls: 'ink thin', parent: outlines });
}

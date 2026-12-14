/**
 * traced.js — redraws the hand-drawn artwork (sign, table, game frame,
 * museum labels, book spines) from its centre-line traces
 * (js/data/traces.js, made by tools/trace-art.py) with the museum's own pen:
 * the same wobble, line weight and "boil" as every other line on the site.
 * Lines only: nothing is filled.
 *
 * Markup: <svg data-trace="frame" viewBox="0 0 929 613"></svg>
 */
import { svgEl, makePen } from './sketch.js';
import { TRACES } from './data/traces.js';

const pairs = (p) => {
  const out = [];
  for (let i = 0; i < p.length; i += 2) out.push([p[i], p[i + 1]]);
  return out;
};

/**
 * Book spines: one clean line on each of the four sides. The traced edges
 * (often doubled by a neighbouring book in the source drawing, or missing at
 * the bottom) are dropped, stripes that stop just short of an edge are run
 * out to it, and the outline is drawn once with the pen.
 */
function tidyBook(t) {
  const { w, h } = t;
  const bx = Math.max(4, w * 0.14), by = Math.max(4, h * 0.02);
  const len = (pts) => pts.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
  // cut away every part of a stroke that runs inside a band along an edge;
  // the cut lands exactly on the band's inner line (k: 0 = x, 1 = y)
  const cut = (pieces, k, lo, hi) => pieces.flatMap((pts) => {
    const inBand = (q) => q[k] < lo || q[k] > hi;
    const out = [];
    let run = inBand(pts[0]) ? null : [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], q = pts[i];
      if (inBand(a) !== inBand(q)) {
        const edge = (inBand(a) ? a : q)[k] < lo ? lo : hi;
        const f = (edge - a[k]) / (q[k] - a[k]);
        const x = [a[0] + (q[0] - a[0]) * f, a[1] + (q[1] - a[1]) * f];
        if (run) { run.push(x); out.push(run); run = null; } else run = [x];
      }
      if (!inBand(q)) run?.push(q);
    }
    if (run) out.push(run);
    return out;
  });
  let pieces = t.p.map(pairs);
  pieces = cut(pieces, 0, bx, w - bx);
  pieces = cut(pieces, 1, by, h - by);
  const keep = [];
  for (const pts of pieces) {
    if (pts.length < 2 || len(pts) < 4) continue;
    // stripes cut at a side run on to the outline; uprights cut at the top
    // or bottom do too
    // (a stroke that meets the cut at a steep angle loses that last bit)
    let ok = true;
    for (const e of [pts.length - 1, 0]) {
      const q = pts[e], r = pts[e === 0 ? 1 : pts.length - 2];
      if (!q || !r) { ok = false; break; }
      const flat = Math.abs(q[0] - r[0]) >= Math.abs(q[1] - r[1]);
      const side = Math.abs(q[0] - bx) < 0.01 ? 0.8 : Math.abs(q[0] - (w - bx)) < 0.01 ? w - 0.8 : null;
      const end = Math.abs(q[1] - by) < 0.01 ? 0.8 : Math.abs(q[1] - (h - by)) < 0.01 ? h - 0.8 : null;
      if (side !== null) { if (flat) pts[e] = [side, q[1]]; else pts.splice(e, 1); }
      else if (end !== null) { if (!flat) pts[e] = [q[0], end]; else pts.splice(e, 1); }
    }
    if (!ok || pts.length < 2 || len(pts) < 4) continue;
    // a long straight upright close to a side doubles the outline: drop it
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    const xMid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const upright = Math.max(...xs) - Math.min(...xs) < Math.max(3, w * 0.06) && Math.max(...ys) - Math.min(...ys) > h * 0.1;
    if (upright && (xMid < w * 0.3 || xMid > w * 0.7)) continue;
    keep.push(pts);
  }
  return keep;
}

/** Draw a trace into an SVG group; `map` projects artwork pixels if needed. */
export function drawTrace(parent, name, { map = null, seed = 1, amp = 0.75, step = 6 } = {}) {
  const t = TRACES[name];
  if (!t) return;
  const pen = makePen(parent, { map, seed, amp, step });
  const book = name.startsWith('book-');
  const paths = book ? tidyBook(t) : t.p.map(pairs);
  if (book) pen.shape([[0.8, 0.8], [t.w - 0.8, 0.8], [t.w - 0.8, t.h - 0.8], [0.8, t.h - 0.8]], { closed: true });
  for (const pts of paths) {
    const a = pts[0], b = pts[pts.length - 1];
    const closed = pts.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
    pen.shape(closed ? pts.slice(0, -1) : pts, { closed });
  }
}

/** Fill every <svg data-trace> in `root` (once). */
export function hydrateTraces(root = document) {
  root.querySelectorAll('svg[data-trace]').forEach((svg, i) => {
    if (svg.dataset.drawn) return;
    svg.dataset.drawn = '1';
    const g = svgEl('g', { class: 'boil' }, svg);
    drawTrace(g, svg.dataset.trace, { seed: 101 + i * 17 });
  });
}

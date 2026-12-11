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

/** Draw a trace into an SVG group; `map` projects artwork pixels if needed. */
export function drawTrace(parent, name, { map = null, seed = 1, amp = 0.75, step = 6 } = {}) {
  const t = TRACES[name];
  if (!t) return;
  const pen = makePen(parent, { map, seed, amp, step });
  for (const p of t.p) {
    const pts = pairs(p);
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

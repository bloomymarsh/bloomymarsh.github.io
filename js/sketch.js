/**
 * sketch.js — the hand-drawn line engine shared by every illustration.
 *
 * Shapes are described as plain point lists in a local coordinate system,
 * optionally projected (e.g. onto a wall in perspective), then resampled and
 * nudged sideways with smooth, seeded noise. The result is a slightly wobbly,
 * organic stroke with a constant line weight (see `.ink` in museum.css).
 */
export const NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/** Small, fast, seeded PRNG (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Projective map of the unit square onto a quad [TL, TR, BR, BL]. */
export function quadMap([p0, p1, p2, p3]) {
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w];
  };
}

/** A wall: local coordinates in "wall units" (w × h) mapped onto a screen quad. */
export function wall(quad, w, h) {
  const m = quadMap(quad);
  return (x, y) => m(x / w, y / h);
}

/* ---------------- shape primitives (local space) ---------------- */

export const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function ellipsePts(cx, cy, rx, ry, n = 40, a0 = 0, a1 = Math.PI * 2) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** Spiral used for scroll ornaments. dir = ±1 sets the turning direction. */
export function spiralPts(cx, cy, r, turns = 1.3, dir = 1, a0 = 0, n = 36) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + dir * t * turns * Math.PI * 2;
    const rr = r * (1 - t * 0.82);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

/** Pointed (gothic) arch outline: x, y = top-left of the bounding box. */
export function gothicPts(x, y, w, h, spring = 0.45) {
  const sy = y + h * spring; // springing line
  const r = w * 0.85;
  // left arc centred at (x + r, sy) from the springing point up to the apex
  const apexA = Math.acos((w / 2 - r) / r);
  const k = (sy - y) / (r * Math.sin(apexA));
  const left = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - ((Math.PI - apexA) * i) / 10;
    left.push([x + r + Math.cos(a) * r, sy - Math.sin(a) * r * k]);
  }
  const right = left.slice(0, -1).reverse().map(([px, py]) => [x + w - (px - x), py]);
  return [[x, y + h], ...left, ...right, [x + w, y + h]];
}

/* ---------------- hand-drawn stroke ---------------- */

const f1 = (n) => Math.round(n * 10) / 10;

/**
 * Resample a polyline every `step` units and displace each sample
 * perpendicular to the line with smooth noise of amplitude `amp`.
 */
export function wobble(pts, { closed = false, amp = 0.9, step = 7, rand = Math.random } = {}) {
  const P = closed ? [...pts, pts[0]] : pts;
  const out = [];
  const ph1 = rand() * 6.28, ph2 = rand() * 6.28;
  const fa = 0.05 + rand() * 0.05, fb = 0.17 + rand() * 0.08;
  let s = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[i + 1];
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1e-6) continue;
    const n = Math.max(1, Math.round(L / step));
    const nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    for (let k = 0; k < n; k++) {
      const t = k / n, d = s + L * t;
      const off = amp * (0.62 * Math.sin(d * fa + ph1) + 0.38 * Math.sin(d * fb + ph2)) + amp * 0.3 * (rand() - 0.5);
      out.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
    s += L;
  }
  const last = P[P.length - 1];
  if (closed) {
    // a pen rarely closes perfectly: overshoot the start a little
    out.push([last[0] + (rand() - 0.5) * amp * 1.4, last[1] + (rand() - 0.5) * amp * 1.4]);
    if (out.length > 2) out.push([out[1][0] + (rand() - 0.5) * amp, out[1][1] + (rand() - 0.5) * amp]);
  } else {
    out.push([last[0], last[1]]);
  }
  return out;
}

/** Catmull-Rom → cubic Bézier path data. */
export function pathD(pts) {
  if (pts.length < 2) return '';
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}

/**
 * A pen bound to a parent <g>, a projection and a seed.
 *   const pen = makePen(g, { map, seed: 3 });
 *   pen.shape(rectPts(...), { closed: true, fill: '#fff' });
 */
export function makePen(parent, { map = null, seed = 1, amp = 0.9, step = 7, cls = 'ink' } = {}) {
  const rand = rng(seed);
  const project = (pts) => (map ? pts.map(([x, y]) => map(x, y)) : pts);
  const pen = {
    rand,
    parent,
    d(pts, o = {}) {
      return pathD(wobble(project(pts), { closed: o.closed, amp: o.amp ?? amp, step: o.step ?? step, rand }));
    },
    shape(pts, o = {}) {
      return svgEl('path', {
        d: pen.d(pts, o),
        class: o.cls ?? cls,
        fill: o.fill ?? 'none',
        ...(o.attrs || {}),
      }, o.parent || parent);
    },
    line(x0, y0, x1, y1, o = {}) {
      return pen.shape([[x0, y0], [x1, y1]], o);
    },
    rect(x, y, w, h, o = {}) {
      return pen.shape(rectPts(x, y, w, h), { closed: true, ...o });
    },
    ellipse(cx, cy, rx, ry, o = {}) {
      const a0 = rand() * Math.PI * 2;
      return pen.shape(ellipsePts(cx, cy, rx, ry, o.n ?? 40, a0, a0 + Math.PI * 2), { closed: false, ...o });
    },
    group(attrs = {}) {
      return svgEl('g', attrs, parent);
    },
    with(newParent) {
      return makePen(newParent, { map, seed: Math.floor(rand() * 1e9), amp, step, cls });
    },
  };
  return pen;
}

/** prefers-reduced-motion, live. */
export const motion = {
  query: window.matchMedia('(prefers-reduced-motion: reduce)'),
  get reduced() {
    return this.query.matches;
  },
};

/**
 * The "boil": a shared SVG displacement filter whose noise seed is cycled a
 * few times a second, so outlines shimmer like a hand-drawn animation.
 * Only runs while a boiling element is on screen and motion is allowed.
 */
export function startBoil() {
  const turbs = ['boil-noise', 'boil-noise-text'].map((id) => document.getElementById(id)).filter(Boolean);
  if (!turbs.length) return;
  const visible = new Set();
  let timer = null, seed = 1;
  const tick = () => {
    seed = (seed % 4) + 1;
    turbs.forEach((t) => t.setAttribute('seed', seed));
  };
  const update = () => {
    const on = visible.size > 0 && !motion.reduced && !document.hidden;
    if (on && !timer) timer = setInterval(tick, 190);
    if (!on && timer) { clearInterval(timer); timer = null; }
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    update();
  });
  document.querySelectorAll('.boil, .boil-text').forEach((el) => io.observe(el));
  document.addEventListener('visibilitychange', update);
  motion.query.addEventListener?.('change', update);
}

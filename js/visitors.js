/**
 * visitors.js — hand-drawn museum visitors (item 11).
 *
 * Every person is drawn from parts (legs, torso, arms, head, hair, face,
 * accessories) with the same wobbly pen as the architecture. Groups enter
 * through the doorway or from the sides, stroll along waypoint paths, stop to
 * look at the walls (and sometimes react), then leave. At most a few groups
 * are on screen at once, and nothing runs while the hall is off screen.
 */
import { svgEl, makePen, rng, ellipsePts, pathD, motion } from './sketch.js';

const H = 118; // adult height at scale 1 (feet at y = 0, facing +x)

/* ------------------------------------------------------------------ */
/* Brush drawing                                                        */
/* ------------------------------------------------------------------ */
/*
 * Figures are drawn like quick felt-tip sketchbook people: open, broken
 * contours made of tapered brush strokes (filled ribbons whose width swells
 * and thins), solid black hair, scribbled dark trousers, bold stripes, and
 * blank faces. Walking is frame-by-frame: four hand-drawn poses plus a
 * standing one, each redrawn with its own wobble, swapped in CSS.
 */

const PAPER = '#f4f3ef', DARK = '#1c1b19', LIGHT = '#e3e1da', WHITE = PAPER;
const DEG = Math.PI / 180;
const at = (p, len, ang) => [p[0] + Math.sin(ang * DEG) * len, p[1] + Math.cos(ang * DEG) * len]; // 0° = down, + = forward

/** Catmull–Rom resample through the points. */
function sample(pts, step = 2.2) {
  if (pts.length < 2) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** The part of a polyline between fractions a and b of its samples. */
function trim(pts, a, b) {
  const s = sample(pts, 1);
  return s.slice(Math.floor(a * (s.length - 1)), Math.max(Math.floor(a * (s.length - 1)) + 2, Math.ceil(b * (s.length - 1)) + 1));
}

/**
 * A pen line along pts, drawn at the same weight as the rest of the site's
 * ink whatever the figure's size (non-scaling stroke). w is kept so the
 * calls' sense of heavier and lighter marks on record.
 */
function brush(P, pts, w, o = {}) {
  const s = sample(pts, 2.2);
  if (s.length < 2) return;
  return svgEl('path', {
    d: pathD(s),
    fill: 'none',
    stroke: o.fill ?? DARK,
    'stroke-width': 1.4,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'vector-effect': 'non-scaling-stroke',
  }, P.g);
}

/** A flat fill with no outline (the brush strokes go on top). */
function fill(P, pts, color) {
  if (!color) return;
  return svgEl('path', { d: pathD(sample(pts, 4)) + 'Z', fill: color }, P.g);
}

/** Left/right edge lines of a limb running through joints with widths. */
function edges(joints, widths) {
  const L = [], R = [];
  joints.forEach((p, i) => {
    const a = joints[Math.max(0, i - 1)], b = joints[Math.min(joints.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const hw = widths[i] / 2;
    L.push([p[0] - dy * hw, p[1] + dx * hw]); // back / outer side for a limb pointing down
    R.push([p[0] + dy * hw, p[1] - dx * hw]);
  });
  return [L, R];
}

const ell = (c, rx, ry, a0, a1, step = 12, k = 1, dy = 0) => {
  const out = [];
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * DEG; out.push([c[0] + Math.cos(a) * rx * k, c[1] + dy + Math.sin(a) * ry * k]); }
  return out;
};

/** Horizontal bands across a closed outline (stripes). */
function bands(P, poly, y0, y1, gap, thick) {
  for (let y = y0; y < y1 - thick * 0.5; y += gap) {
    const yc = y + thick / 2, xs = [];
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = xs[k] + 0.6, x1 = xs[k + 1] - 0.6, tilt = (P.rand() - 0.5) * 1.6;
      if (x1 - x0 < 1) continue;
      fill(P, [[x0, y - tilt], [x1, y + tilt], [x1, y + thick + tilt], [x0, y + thick - tilt]], DARK);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Poses                                                                */
/* ------------------------------------------------------------------ */

// [thigh angle, knee bend] for the front (f) and back (b) leg, [upper arm, elbow bend] for arms
const WALK = [
  { lf: [24, 5], lb: [-22, 18], af: [-18, 12], ab: [16, 22] },
  { lf: [3, 4], lb: [12, 42], af: [-3, 12], ab: [4, 16] },
  { lf: [-22, 18], lb: [24, 5], af: [16, 22], ab: [-18, 12] },
  { lf: [12, 42], lb: [3, 4], af: [4, 16], ab: [-3, 12] },
];
const STAND = { lf: [5, 3], lb: [-4, 3], af: [4, 8], ab: [-5, 8] };

function poseFor(o, base, standing) {
  const p = { ...base };
  if (o.armF === 'hold') p.af = [24, 8];
  if (o.armB === 'hold') p.ab = [-28, 6];
  if (o.armF === 'leash') p.af = [32, 18];
  if (o.armF === 'still' || o.holds === 'cane') p.af = [10, 10];
  if (o.holds === 'flag' || o.holds === 'phone' || o.holds === 'book') p.af = [8, 70];
  if (o.armF === 'point' && standing) p.af = [150, 8];
  return p;
}

/* ------------------------------------------------------------------ */
/* A person                                                             */
/* ------------------------------------------------------------------ */

function figure(P, o, pose) {
  const h = (o.h ?? 1) * H, kid = (o.h ?? 1) < 0.7;
  const bw = kid ? 2.2 : 2.9;
  const wide = o.wide ?? 1, sw = Math.sqrt(wide);
  const ry = (kid ? 0.088 : 0.064) * h, rx = ry * 0.8;
  const thigh = (kid ? 0.2 : 0.245) * h, shin = (kid ? 0.19 : 0.235) * h, ankH = 0.026 * h;
  const torsoLen = (kid ? 0.31 : 0.33) * h;
  const bare = o.legs === 'bare';
  const legDrop = (p) => thigh * Math.cos(p[0] * DEG) + shin * Math.cos((p[0] - p[1]) * DEG);
  const hipY = -Math.max(legDrop(pose.lf), legDrop(pose.lb)) - ankH;
  const hip = [0, hipY];
  const sh = [0.022 * h + (o.lean ?? 0), hipY - torsoLen];
  const top = o.top ?? PAPER;
  const pantsDark = o.pants === DARK && !bare;
  const legFill = bare ? PAPER : (o.pants && o.pants !== DARK ? o.pants : PAPER);
  const wrists = {};

  const leg = (side) => {
    const p = side === 'f' ? pose.lf : pose.lb;
    const topP = [hip[0] + (side === 'f' ? 0.014 : -0.016) * h, hip[1]];
    const knee = at(topP, thigh, p[0]), ank = at(knee, shin, p[0] - p[1]);
    const k = bare ? 0.68 : 1;
    const [L, R] = edges([topP, knee, ank], [0.066 * h * k * sw, 0.046 * h * k, 0.034 * h * k]);
    fill(P, L.concat(R.slice().reverse()), legFill);
    if (pantsDark) {
      // scribbled dark trousers: loose strokes down the leg, paper showing between
      for (const u of [-0.27, -0.09, 0.09, 0.27]) {
        const mid = L.map((q, i) => [q[0] + (R[i][0] - q[0]) * (0.5 + u) + (P.rand() - 0.5) * 1.2, q[1] + (R[i][1] - q[1]) * (0.5 + u)]);
        const a = P.rand() * 0.12;
        brush(P, trim(mid, a, Math.min(1, a + 0.45 + P.rand() * 0.5)), bw * 0.72);
      }
    }
    brush(P, trim(L, 0.02 + P.rand() * 0.06, 0.96 + P.rand() * 0.04), bw);
    brush(P, trim(R, 0.06 + P.rand() * 0.1, 0.95 + P.rand() * 0.05), bw);
    // shoe: a chunky rounded blob, toe forward, pitched with the shin
    const rot = -(p[0] - p[1]) * 0.6;
    const c = [ank[0] + Math.cos(rot * DEG) * 0.03 * h, ank[1] + 0.006 * h + Math.sin(rot * DEG) * 0.03 * h];
    const blob = ell([0, 0], 0.048 * h * (kid ? 1.1 : 1), 0.019 * h * (kid ? 1.2 : 1), -170, 175, 18).map(([x, y]) => {
      const yy = y > 0 ? y * 0.7 : y;
      return [c[0] + x * Math.cos(rot * DEG) - yy * Math.sin(rot * DEG), c[1] + x * Math.sin(rot * DEG) + yy * Math.cos(rot * DEG)];
    });
    fill(P, blob, o.shoes ?? PAPER);
    brush(P, blob, bw * 0.95, { t0: 0.06, t1: 0.06 });
  };

  const arm = (side) => {
    const a = side === 'f' ? pose.af : pose.ab;
    const s = [sh[0] + (side === 'f' ? 0.016 : -0.034) * h * sw, sh[1] + 0.028 * h];
    const up = (kid ? 0.14 : 0.155) * h, fore = (kid ? 0.13 : 0.14) * h;
    const elbow = at(s, up, a[0]), wrist = at(elbow, fore, a[0] + a[1]);
    const [L, R] = edges([s, elbow, wrist], [0.052 * h * sw, 0.038 * h, 0.028 * h]);
    fill(P, L.concat(R.slice().reverse()), o.sleeve ?? top);
    brush(P, trim(L, 0.0, 0.97), bw);
    brush(P, trim(R, 0.25 + P.rand() * 0.15, 0.9 + P.rand() * 0.1), bw);
    // the hand: a short rounded hook closing the sleeve
    const hc = at(wrist, 0.012 * h, a[0] + a[1]);
    brush(P, [L[2], [hc[0] - 0.006 * h, hc[1] + 0.008 * h], [hc[0] + 0.01 * h, hc[1] + 0.004 * h], R[2]], bw * 0.8, { t0: 0.2, t1: 0.3 });
    wrists[side] = wrist;
  };

  const torsoPoly = () => {
    const back = [[sh[0] - 0.05 * h * sw, sh[1] - 0.004 * h], [sh[0] - 0.078 * h * sw, sh[1] + 0.05 * h], [hip[0] - 0.068 * h * sw, hip[1] - 0.13 * h], [hip[0] - 0.07 * h * sw, hip[1] + 0.03 * h]];
    const front = [[sh[0] + 0.038 * h * sw, sh[1] + 0.002 * h], [sh[0] + 0.07 * h * sw, sh[1] + 0.07 * h], [hip[0] + 0.058 * h * sw, hip[1] - 0.12 * h], [hip[0] + 0.07 * h * sw, hip[1] + 0.03 * h]];
    return { back, front };
  };

  const head = () => {
    const c = [sh[0] + 0.012 * h, sh[1] - 0.03 * h - ry * 0.95];
    const neck = [[c[0] - 0.02 * h, sh[1] + 0.006 * h], [c[0] - 0.02 * h, c[1] + ry * 0.5], [c[0] + 0.022 * h, c[1] + ry * 0.6], [c[0] + 0.024 * h, sh[1] + 0.01 * h]];
    hair(P, o.hair, c, rx, ry, 'back', bw);
    fill(P, neck, PAPER);
    brush(P, [neck[0], neck[1]], bw * 0.85, { t0: 0.3, t1: 0.3 });
    if (o.hair === 'hijab') {
      hair(P, 'hijab', c, rx, ry, 'front', bw);
      return;
    }
    const face = ell(c, rx, ry, 0, 360, 15);
    fill(P, face, PAPER);
    const bald = o.hair === 'bald';
    brush(P, ell(c, rx, ry, bald ? -175 : -55, bald ? 160 : 150, 12), bw, { t0: 0.12, t1: 0.2 });
    hair(P, o.hair, c, rx, ry, 'front', bw);
    if (o.glasses) brush(P, [[c[0] + rx * 0.25, c[1] - ry * 0.08], [c[0] + rx * 1.05, c[1] - ry * 0.12]], bw * 0.6, { t0: 0.2, t1: 0.2 });
  };

  /* draw back to front */
  if (o.bag === 'handbag') { arm('b'); handbag(P, wrists.b, h, bw); } else arm('b');
  leg('b');
  leg('f');

  const { back, front } = torsoPoly();
  const outline = back.concat(front.slice().reverse());
  // skirt / dress below the waist
  if (o.dress || o.skirt) {
    const long = o.dress === 'long';
    const hemY = hip[1] + (long ? 0.42 : 0.19) * h;
    const swing = (pose.lf[0] - pose.lb[0]) * 0.04;
    const skirt = [[hip[0] - 0.072 * h * sw, hip[1] - 0.05 * h], [hip[0] - (long ? 0.13 : 0.115) * h * sw + swing, hemY],
      [hip[0] + (long ? 0.135 : 0.12) * h * sw + swing, hemY + 0.006 * h], [hip[0] + 0.07 * h * sw, hip[1] - 0.05 * h]];
    const col = o.skirt ?? top;
    fill(P, skirt, col);
    if (o.stripes && !o.skirt) bands(P, skirt, hip[1] - 0.04 * h, hemY, 0.052 * h, 0.026 * h);
    brush(P, trim([skirt[0], skirt[1]], 0.05, 1), bw);
    brush(P, trim([skirt[3], skirt[2]], 0.1, 0.95), bw);
    brush(P, [[skirt[1][0] + 1, skirt[1][1]], [(skirt[1][0] + skirt[2][0]) / 2, hemY - 0.006 * h], [skirt[2][0] - 1, skirt[2][1]]], bw, { t0: 0.1, t1: 0.15 });
  }
  if (o.bag === 'tote') tote(P, sh, hip, h, bw);
  fill(P, outline, top);
  if (o.stripes) bands(P, outline, sh[1] + 0.045 * h, hip[1] + 0.005 * h, 0.05 * h, 0.024 * h);
  brush(P, trim(back, 0.02, 1), bw);
  brush(P, trim(front, 0.08 + P.rand() * 0.08, 0.92), bw);
  brush(P, [back[0], [sh[0] - 0.01 * h, sh[1] - 0.012 * h], [sh[0] + 0.012 * h, sh[1] - 0.006 * h]], bw, { t0: 0.2, t1: 0.3 }); // shoulder
  if (!o.dress && !o.skirt && top !== DARK) brush(P, trim([[back[3][0] + 1, back[3][1] - 0.01 * h], [front[3][0] - 1, front[3][1] - 0.012 * h]], 0.1, 0.8), bw * 0.9);
  if (o.cardigan) brush(P, trim([[sh[0] + 0.03 * h, sh[1] + 0.03 * h], [hip[0] + 0.04 * h, hip[1] - 0.06 * h], [hip[0] + 0.05 * h, hip[1]]], 0.1, 0.9), bw * 0.9);
  if (o.backpack) backpack(P, sh, h, bw, kid);
  head();
  arm('f');
  holds(P, o, wrists.f, h, bw);
}

function hair(P, kind, c, rx, ry, layer, bw) {
  const E = (a, k = 1) => [c[0] + Math.cos(a * DEG) * rx * k, c[1] + Math.sin(a * DEG) * ry * k];
  const cap = (a0, col = DARK) => {
    const pts = ell(c, rx, ry, a0, -215, 14, 1.12).concat(ell([c[0] + 0.3 * rx, c[1] + 0.32 * ry], rx, ry, -215, a0, 14, 0.72));
    fill(P, pts, col);
    if (col !== DARK) brush(P, pts, bw * 0.85, { t0: 0.05, t1: 0.05 });
  };
  const blob = (cc, r, col = DARK) => { const pts = ell(cc, r, r, 0, 340, 30); fill(P, pts, col); if (col !== DARK) brush(P, pts, bw * 0.8, { t0: 0.1, t1: 0.1 }); };
  switch (kind) {
    case 'long':
      if (layer === 'back') fill(P, [E(150, 1.1), E(210, 1.15), [c[0] - 1.2 * rx, c[1] + 1.6 * ry], [c[0] - 1.0 * rx, c[1] + 2.4 * ry], [c[0] - 0.15 * rx, c[1] + 2.1 * ry], [c[0] - 0.05 * rx, c[1] + 0.6 * ry]], DARK);
      else cap(-30);
      break;
    case 'bun':
    case 'bun-grey': {
      const col = kind === 'bun' ? DARK : PAPER;
      if (layer === 'back') blob(E(-140, 1.15), rx * 0.48, col);
      else cap(-35, col);
      break;
    }
    case 'ponytail':
      if (layer === 'back') fill(P, [E(-170, 1), [c[0] - 1.75 * rx, c[1] + 0.2 * ry], [c[0] - 1.55 * rx, c[1] + 1.4 * ry], [c[0] - 1.0 * rx, c[1] + 0.3 * ry]], DARK);
      else cap(-35);
      break;
    case 'afro':
      if (layer === 'back') {
        const pts = [];
        for (let i = 0; i <= 30; i++) { const a = (i / 30) * Math.PI * 2; const r = 1.42 + 0.1 * Math.sin(a * 9); pts.push([c[0] - 0.3 * rx + Math.cos(a) * rx * r, c[1] - 0.3 * ry + Math.sin(a) * ry * r * 0.95]); }
        fill(P, pts, DARK);
      }
      break;
    case 'bald':
      if (layer === 'front') fill(P, ell(c, rx, ry, 140, 215, 12, 1.08).concat(ell(c, rx, ry, 215, 140, 12, 0.7)), DARK);
      break;
    case 'cap':
      if (layer === 'front') { cap(-40); fill(P, [E(-25, 1.02), [c[0] + 1.8 * rx, c[1] - 0.32 * ry], [c[0] + 1.75 * rx, c[1] - 0.15 * ry], E(-8, 1.0)], DARK); }
      break;
    case 'pigtails':
      if (layer === 'back') { blob(E(160, 1.25), rx * 0.42); blob(E(130, 1.35), rx * 0.34); } else cap(-35);
      break;
    case 'bowl':
      if (layer === 'front') cap(-8);
      break;
    case 'hijab':
      if (layer === 'back') {
        fill(P, ell(c, rx, ry, -55, -225, 14, 1.24).concat([[c[0] - 1.35 * rx, c[1] + 2.6 * ry], [c[0] + 0.45 * rx, c[1] + 2.9 * ry], [c[0] + 1.25 * rx, c[1] + 1.7 * ry], [c[0] + 0.95 * rx, c[1] + 0.8 * ry]]), DARK);
      } else {
        fill(P, ell([c[0] + 0.3 * rx, c[1] + 0.12 * ry], rx * 0.66, ry * 0.8, 0, 360, 20), PAPER);
      }
      break;
    case 'short':
    default:
      if (layer === 'front') cap(-40);
  }
}

function handbag(P, w, h, bw) {
  const b = [[w[0] - 0.035 * h, w[1] + 0.02 * h], [w[0] + 0.04 * h, w[1] + 0.02 * h], [w[0] + 0.045 * h, w[1] + 0.075 * h], [w[0] - 0.04 * h, w[1] + 0.075 * h]];
  fill(P, b, DARK);
  brush(P, [[w[0] - 0.02 * h, w[1] + 0.02 * h], [w[0], w[1] - 0.005 * h], [w[0] + 0.025 * h, w[1] + 0.02 * h]], bw * 0.8, { t0: 0.2, t1: 0.2 });
}

function tote(P, sh, hip, h, bw) {
  const b = [[hip[0] - 0.13 * h, hip[1] - 0.06 * h], [hip[0] - 0.03 * h, hip[1] - 0.065 * h], [hip[0] - 0.025 * h, hip[1] + 0.06 * h], [hip[0] - 0.14 * h, hip[1] + 0.065 * h]];
  brush(P, [[sh[0] - 0.03 * h, sh[1]], [hip[0] - 0.11 * h, hip[1] - 0.06 * h]], bw * 0.8, { t0: 0.1, t1: 0.1 });
  fill(P, b, PAPER);
  brush(P, b.concat([b[0]]), bw, { t0: 0.05, t1: 0.08 });
}

function backpack(P, sh, h, bw, kid) {
  const k = kid ? 1.2 : 1;
  const b = [[sh[0] - 0.05 * h, sh[1] + 0.01 * h], [sh[0] - 0.14 * h * k, sh[1] + 0.03 * h], [sh[0] - 0.14 * h * k, sh[1] + 0.2 * h * k], [sh[0] - 0.06 * h, sh[1] + 0.21 * h * k]];
  fill(P, b, PAPER);
  brush(P, b, bw, { t0: 0.08, t1: 0.1 });
  brush(P, [[sh[0] + 0.01 * h, sh[1] + 0.005 * h], [sh[0] + 0.04 * h, sh[1] + 0.1 * h]], bw * 0.8, { t0: 0.2, t1: 0.2 });
}

function holds(P, o, w, h, bw) {
  if (!w) return;
  if (o.holds === 'cane') brush(P, [[w[0], w[1] - 0.01 * h], [w[0] + 0.06 * h, 0]], bw * 0.9, { t0: 0.05, t1: 0.1 });
  if (o.holds === 'flag') {
    brush(P, [[w[0] + 0.005 * h, w[1] + 0.03 * h], [w[0] + 0.012 * h, w[1] - 0.36 * h]], bw * 0.8, { t0: 0.1, t1: 0.05 });
    fill(P, [[w[0] + 0.012 * h, w[1] - 0.36 * h], [w[0] + 0.13 * h, w[1] - 0.31 * h], [w[0] + 0.01 * h, w[1] - 0.26 * h]], DARK);
  }
  if (o.holds === 'book') fill(P, [[w[0] - 0.01 * h, w[1] - 0.03 * h], [w[0] + 0.06 * h, w[1] - 0.045 * h], [w[0] + 0.07 * h, w[1] + 0.03 * h], [w[0], w[1] + 0.04 * h]], DARK);
  if (o.holds === 'phone') fill(P, [[w[0], w[1] - 0.04 * h], [w[0] + 0.03 * h, w[1] - 0.045 * h], [w[0] + 0.035 * h, w[1] + 0.01 * h], [w[0] + 0.005 * h, w[1] + 0.015 * h]], DARK);
  if (o.armF === 'leash' && o.leashTo) brush(P, [w, [(w[0] + o.leashTo[0]) / 2, Math.max(w[1], o.leashTo[1]) + 0.04 * h], o.leashTo], bw * 0.55, { t0: 0.05, t1: 0.05 });
}

/* ------------------------------------------------------------------ */
/* The dog, in the same brush                                           */
/* ------------------------------------------------------------------ */

function dogFrame(P, k) {
  const bw = 2.2;
  const sw = [[18, -14], [-16, 14], [18, -14], [-16, 14]][k] ?? [4, -4];
  const body = ell([-2, -13], 16, 6.5, 0, 360, 18);
  for (const [x, a] of [[-11, sw[1]], [10, sw[0]], [-15, -sw[1] * 0.6], [6, -sw[0] * 0.6]]) {
    const foot = at([x, -10], 10, a);
    brush(P, [[x, -10], foot], bw, { t0: 0.05, t1: 0.3 });
  }
  fill(P, body, PAPER);
  brush(P, trim(body.concat([body[0]]), 0.02, 0.98), bw, { t0: 0.05, t1: 0.08 });
  brush(P, [[-17, -15], [-23, -21], [-25, -27 + (k % 2) * 3]], bw, { t0: 0.05, t1: 0.3 });
  const headPts = ell([16, -19], 6.5, 5.5, 0, 360, 24);
  fill(P, headPts, PAPER);
  brush(P, trim(headPts.concat([headPts[0]]), 0.05, 0.95), bw, { t0: 0.05, t1: 0.05 });
  fill(P, [[12, -23], [9, -14], [14, -14]], DARK);
  fill(P, ell([22.5, -18], 1.6, 1.6, 0, 340, 60), DARK);
}

/* little reaction bubbles, shown while a group pauses */
function bubble(pen, kind, x, y) {
  const g = pen.group({ class: 'react', transform: `translate(${x} ${y})` });
  const P = pen.with(g);
  const k = { amp: 0.4, step: 3 };
  P.shape(ellipsePts(0, 0, 13, 11, 16), { ...k, closed: true, fill: WHITE });
  P.shape([[-5, 9], [-10, 17], [1, 10]], { ...k, fill: WHITE });
  if (kind === 'heart') P.shape([[0, 6], [-7, -1], [-5, -6], [0, -3], [5, -6], [7, -1]], { ...k, closed: true, fill: '#f2a44a', cls: 'ink accent' });
  if (kind === 'bang') { P.line(0, -7, 0, 2, k); P.shape(ellipsePts(0, 5.5, 1.2, 1.2, 6), { ...k, closed: true, fill: DARK }); }
  if (kind === 'note') { P.line(2, -7, 2, 4, k); P.shape(ellipsePts(-1, 4.5, 3, 2.2, 8), { ...k, closed: true, fill: DARK }); P.line(2, -7, 7, -4, k); }
  if (kind === 'star') P.shape([[0, -8], [2, -2], [8, -2], [3, 2], [5, 8], [0, 4], [-5, 8], [-3, 2], [-8, -2], [-2, -2]], { ...k, closed: true, fill: '#f2a44a', cls: 'ink accent' });
  return g;
}

/* ------------------------------------------------------------------ */
/* The cast                                                             */
/* ------------------------------------------------------------------ */

const CAST = {
  youngCouple: {
    speed: 1, react: 'heart',
    members: [
      { dx: 0, dy: 0, o: { hair: 'long', dress: 'short', top: DARK, legs: 'bare', bag: 'handbag', armB: 'hold' } },
      { dx: -30, dy: 4, o: { hair: 'short', stripes: true, pants: DARK, h: 1.06, armF: 'hold' } },
    ],
    hold: [[-4, -58], [-25, -61]],
  },
  olderCouple: {
    speed: 0.6, react: 'note',
    members: [
      { dx: 0, dy: 0, o: { hair: 'bald', glasses: true, cardigan: true, top: LIGHT, pants: DARK, holds: 'cane', h: 0.98, lean: 2, armF: 'still' } },
      { dx: -30, dy: 4, o: { hair: 'bun-grey', glasses: true, dress: 'long', stripes: true, bag: 'handbag', h: 0.92 } },
    ],
  },
  hijabiGirl: {
    speed: 0.9, react: 'star',
    members: [{ dx: 0, dy: 0, o: { hair: 'hijab', dress: 'long', top: WHITE, stripes: true, bag: 'tote', h: 0.95, holds: 'book' } }],
  },
  guy: {
    speed: 1.05, react: 'bang',
    members: [{ dx: 0, dy: 0, o: { hair: 'cap', backpack: true, pants: DARK, h: 1.04 } }],
  },
  threeFriends: {
    speed: 1, react: 'bang',
    members: [
      { dx: 0, dy: 0, o: { hair: 'afro', top: DARK, pants: WHITE, h: 1.0 } },
      { dx: -30, dy: 5, o: { hair: 'ponytail', skirt: DARK, legs: 'bare', stripes: true, h: 0.95, holds: 'phone' } },
      { dx: -58, dy: -2, o: { hair: 'short', pants: DARK, h: 1.03, glasses: true, bag: 'tote' } },
    ],
  },
  ladyAndDog: {
    speed: 0.55, react: 'heart', dog: true,
    members: [{ dx: 0, dy: 0, o: { hair: 'bun-grey', dress: 'long', top: DARK, cardigan: true, glasses: true, h: 0.9, armF: 'leash' } }],
  },
  kindergarten: {
    speed: 0.7, react: 'star', weight: 2,
    members: [
      { dx: 0, dy: 0, o: { hair: 'bun', glasses: true, skirt: DARK, top: WHITE, stripes: true, holds: 'flag', h: 1.0 } },
      ...[
        ['pigtails', true], ['bowl'], ['cap'], ['short'],
        ['ponytail', true], ['bowl'], ['pigtails', true], ['short'],
      ].map(([hairStyle, dress], i) => ({
        dx: -26 - Math.floor(i / 2) * 20 - (i % 2) * 6,
        dy: (i % 2 ? 6 : -1),
        o: { hair: hairStyle, h: 0.56, backpack: true, dress: dress ? 'short' : false, legs: dress ? 'bare' : undefined,
          top: WHITE, stripes: i % 3 === 1, pants: i % 4 === 1 ? DARK : WHITE, armF: i === 1 ? 'point' : undefined },
      })),
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Paths through the hall: [x, y, pauseSeconds?, faceWhilePaused?]      */
/* ------------------------------------------------------------------ */

// Visitors move round the hall the way people visit a museum: in at the
// doorway (or from either side), from one picture to the next along a wall,
// on to the next wall, then out. The stops are listed in walking order round
// the room: [x, y, face] — where to stand, and which way to face the work.
// Through the doorway runs a corridor across the hall's back: people come
// out of it from the left or the right and go off along it the same way,
// at full size, seen only through the opening (between the corridor's grey
// and the hall's ink).
const DOOR = [686, 471]; // the threshold
const ASIDE = 62; // how far along the corridor they walk out of sight
const EDGES = { left: [-130, 604], right: [1090, 596] };
const STOPS = [
  [728, 488, 1], // back wall: the house and the boat
  [790, 492, 1], // back wall: the hills and the small chapel
  [890, 512, 1], // right wall: the tall chapel window
  [930, 538, 1], // right wall: the woman in a hijab
  [975, 566, -1], // right wall: the vase and the T. rex
  [236, 600, -1], // the specimen table
  [430, 576, -1], // the garden window
  [560, 538, -1], // the oval portraits
  [610, 516, -1], // the tree
];
const MOBILE_X = [470, 975]; // phones see only this stretch of the hall

/** A visit: a run of neighbouring stops, entered and left by the nearest way. */
function makeRoute(rand, narrow) {
  const stops = narrow ? STOPS.filter(([x]) => x >= MOBILE_X[0] && x <= MOBILE_X[1]) : STOPS;
  const n = Math.min(stops.length, 2 + Math.floor(rand() * 3));
  const start = Math.floor(rand() * (stops.length - n + 1));
  let run = stops.slice(start, start + n).filter((_, i) => i === 0 || rand() > 0.2);
  if (rand() < 0.4) run = run.reverse();
  const near = ([x, y]) => {
    const ways = narrow ? { door: DOOR, right: EDGES.right } : { door: DOOR, ...EDGES };
    let best = 'door', d = Infinity;
    for (const [k, p] of Object.entries(ways)) {
      const dd = Math.hypot(p[0] - x, (p[1] - y) * 3) * (k === 'door' ? 0.8 : 1);
      if (dd < d) { d = dd; best = k; }
    }
    return best;
  };
  const side = () => [DOOR[0] + (rand() < 0.5 ? -1 : 1) * ASIDE, DOOR[1]];
  const way = (k, out) => (k === 'door' ? (out ? [[DOOR[0], DOOR[1] + 14], DOOR, side()] : [side(), DOOR, [DOOR[0] + 4, DOOR[1] + 14]]) : [EDGES[k]]);
  const pts = way(near(run[0]), false).map((p) => [...p]);
  for (const [x, y, face] of run) {
    pts.push([x + (rand() - 0.5) * 16, y + (rand() - 0.5) * 6, 2.5 + rand() * 4, face]);
  }
  pts.push(...way(near(run.at(-1)), true).map((p) => [...p]));
  return { pts };
}

const scaleAt = (y) => Math.min(0.9, Math.max(0.33, 0.34 + ((y - 466) / (610 - 466)) * 0.56));

/* ------------------------------------------------------------------ */
/* Runtime                                                              */
/* ------------------------------------------------------------------ */

export function startVisitors(svg, { observeEl }) {
  const layer = svg.querySelector('#visitors');
  const corridor = svg.querySelector('#corridor');
  const rand = rng(Date.now() % 100000);
  const groups = [];
  let deck = [];
  let last = 0, nextSpawn = 0, running = false, raf = 0, seed = 1;
  const narrow = () => window.innerWidth < 760;

  // four walking frames and a standing one; CSS shows one at a time
  const FRAME = 0.18; // seconds per walking frame
  function frames(parent, draw) {
    for (let i = 0; i < 5; i++) {
      const fg = svgEl('g', { class: i < 4 ? 'fr' : 'stand' }, parent);
      if (i < 4) fg.style.setProperty('--fd', `${-(((4 - i) % 4) * FRAME).toFixed(2)}s`);
      draw({ g: fg, rand: rng(seed++ * 7919) }, i);
    }
  }

  function build(name) {
    const def = CAST[name];
    const g = svgEl('g', { class: 'visitor-group', 'data-cast': name }, layer);
    const inner = svgEl('g', { class: 'walker' }, g);
    // draw back-most members first
    const order = [...def.members].sort((a, b) => a.dy - b.dy);
    for (const m of order) {
      const mg = svgEl('g', { transform: `translate(${m.dx} ${m.dy})`, class: 'member' }, inner);
      mg.style.setProperty('--delay', `${-(rand() * 0.72).toFixed(2)}s`);
      const o = def.dog && m.dx === 0 ? { ...m.o, leashTo: [49, -14] } : m.o;
      frames(mg, (P, i) => figure(P, o, poseFor(o, i < 4 ? WALK[i] : STAND, i === 4)));
    }
    if (def.dog) {
      const dg = svgEl('g', { transform: 'translate(34 4)', class: 'member' }, inner);
      dg.style.setProperty('--delay', '-0.1s');
      frames(dg, (P, i) => dogFrame(P, i));
    }
    const pen = makePen(inner, { seed: seed++ * 97, amp: 0.45, step: 3.5 });
    bubble(pen, def.react, 6, -128);
    return g;
  }

  function spawn(startAt = null) {
    if (!deck.length) deck = Object.keys(CAST).sort(() => rand() - 0.5);
    const active = new Set(groups.map((g) => g.name));
    const idx = deck.findIndex((n) => !active.has(n));
    if (idx < 0) return;
    const name = deck.splice(idx, 1)[0];
    const path = startAt?.path ?? makeRoute(rand, narrow());
    // the wrapper carries the doorway clip (in hall coordinates); the group
    // inside it carries the walking transform
    const wrap = svgEl('g', { class: 'visitor-wrap' }, layer);
    const el = build(name);
    wrap.appendChild(el);
    const grp = {
      name, el, wrap, path, seg: startAt?.seg ?? 0, t: startAt?.t ?? 0, pause: startAt?.pause ?? 0,
      speed: CAST[name].speed * (0.9 + rand() * 0.2), weight: CAST[name].weight ?? 1, face: 1,
    };
    groups.push(grp);
    place(grp);
  }

  function place(grp) {
    const a = grp.path.pts[grp.seg], b = grp.path.pts[grp.seg + 1] ?? a;
    const x = a[0] + (b[0] - a[0]) * grp.t, y = a[1] + (b[1] - a[1]) * grp.t;
    const s = scaleAt(y);
    if (grp.pause > 0 && a[3]) grp.face = a[3];
    else if (b[0] !== a[0]) grp.face = Math.sign(b[0] - a[0]);
    grp.y = y;
    grp.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s * grp.face).toFixed(3)} ${s.toFixed(3)})`);
    // beyond the threshold, seen only through the doorway
    const inside = y < DOOR[1] + 0.5; // in the corridor beyond the doorway
    if (inside !== grp.inside) {
      grp.inside = inside;
      if (inside) {
        grp.wrap.setAttribute('clip-path', 'url(#door-clip)');
        corridor?.appendChild(grp.wrap);
      } else {
        grp.wrap.removeAttribute('clip-path');
        layer.appendChild(grp.wrap);
      }
    }
    grp.el.classList.toggle('paused', grp.pause > 0);
  }

  function step(now) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const max = narrow() ? 2 : 4;
    const load = groups.reduce((s, g) => s + g.weight, 0);
    if (now > nextSpawn && load < max) {
      spawn();
      nextSpawn = now + 5000 + rand() * 6000;
    }
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      if (g.pause > 0) {
        g.pause -= dt;
        if (g.pause <= 0) g.t = 0;
        place(g);
        continue;
      }
      const a = g.path.pts[g.seg], b = g.path.pts[g.seg + 1];
      if (!b) { g.wrap.remove(); groups.splice(i, 1); continue; }
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s = scaleAt(a[1] + (b[1] - a[1]) * g.t);
      g.t += (dt * 30 * g.speed * s) / len;
      if (g.t >= 1) {
        g.seg++; g.t = 0;
        const p = g.path.pts[g.seg];
        if (p && p[2]) g.pause = p[2];
      }
      place(g);
    }
    // painter's order: further back first
    const sorted = groups.filter((g) => !g.inside).sort((a, b) => a.y - b.y);
    sorted.forEach((g, i) => { if (layer.children[i] !== g.wrap) layer.appendChild(g.wrap); });
  }

  const play = () => { if (!running && !motion.reduced) { running = true; last = 0; raf = requestAnimationFrame(step); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  // opening scene: two visits already under way, each paused at a picture
  for (let k = 0; k < 2; k++) {
    const path = makeRoute(rand, narrow());
    const seg = path.pts.findIndex((p) => p[2]);
    spawn({ path, seg, t: 0, pause: motion.reduced ? 1e9 : 3 + k * 3 });
  }
  groups.forEach(place);
  nextSpawn = performance.now() + 4000;

  new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop())).observe(observeEl);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  motion.query.addEventListener?.('change', () => (motion.reduced ? stop() : play()));
}

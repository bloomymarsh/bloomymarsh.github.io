/**
 * art.js — hand-drawn museum frames and the little artworks inside them.
 * Everything is drawn in a local box (x, y, w, h) through a pen from
 * sketch.js, so the same frame can be drawn flat or in perspective on a wall.
 */
import { rectPts, ellipsePts, spiralPts, gothicPts } from './sketch.js';

const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ */
/* Ornaments                                                            */
/* ------------------------------------------------------------------ */

/** Wavy crest with small scrolls, hugging a horizontal edge. dir -1 = above. */
function crest(pen, cx, yEdge, span, amp, dir) {
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const bump = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - Math.abs(2 * t - 1) * 0.35);
    pts.push([cx - span / 2 + span * t, yEdge + dir * amp * (0.25 + 0.75 * bump)]);
  }
  pen.shape(pts);
  const r = amp * 0.55;
  for (const t of [1 / 6, 0.5, 5 / 6]) {
    const sx = cx - span / 2 + span * t;
    pen.shape(spiralPts(sx, yEdge + dir * amp * 0.62, r, 1.2, t < 0.5 ? 1 : -1, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 26));
  }
  // end curls
  pen.shape(spiralPts(cx - span / 2 - r * 0.6, yEdge + dir * r * 0.6, r * 0.8, 1, -dir, 0, 20));
  pen.shape(spiralPts(cx + span / 2 + r * 0.6, yEdge + dir * r * 0.6, r * 0.8, 1, dir, Math.PI, 20));
}

/** C-shaped bracket with curled ends on a vertical edge. dir -1 = left. */
function bracket(pen, xEdge, cy, span, amp, dir) {
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const out = Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.cos(t * Math.PI * 4) ** 2);
    pts.push([xEdge + dir * amp * out, cy - span / 2 + span * t]);
  }
  pen.shape(pts);
  const r = amp * 0.42;
  pen.shape(spiralPts(xEdge + dir * r, cy - span / 2 + r * 0.4, r, 1.1, dir, Math.PI, 22));
  pen.shape(spiralPts(xEdge + dir * r, cy + span / 2 - r * 0.4, r, 1.1, -dir, Math.PI, 22));
  pen.shape(spiralPts(xEdge + dir * amp * 0.95, cy, r * 0.8, 1.2, dir, dir > 0 ? Math.PI : 0, 22));
}

/* ------------------------------------------------------------------ */
/* Frames                                                               */
/* ------------------------------------------------------------------ */

/**
 * Draw a frame of the given kind and return the inner window box
 * { x, y, w, h, shape } that the artwork should fill.
 */
export function drawFrame(pen, kind, x, y, w, h, o = {}) {
  const m = Math.min(w, h);
  const paper = o.paper ?? '#fbfaf6';
  switch (kind) {
    case 'oval': {
      const cx = x + w / 2, cy = y + h / 2;
      pen.shape(ellipsePts(cx, cy, w / 2, h / 2, 44), { closed: true, fill: '#f7f6f1' });
      pen.shape(ellipsePts(cx, cy, w / 2 - m * 0.1, h / 2 - m * 0.1, 40), { closed: true, fill: paper });
      // tiny bow on top
      pen.shape(ellipsePts(cx - m * 0.07, y - m * 0.02, m * 0.07, m * 0.04, 14), { closed: true });
      pen.shape(ellipsePts(cx + m * 0.07, y - m * 0.02, m * 0.07, m * 0.04, 14), { closed: true });
      const ix = x + m * 0.16, iy = y + m * 0.16;
      return { x: ix, y: iy, w: w - m * 0.32, h: h - m * 0.32, shape: 'oval' };
    }
    case 'gothic': {
      pen.shape(gothicPts(x, y, w, h), { closed: true, fill: '#f7f6f1' });
      const i = m * 0.1;
      pen.shape(gothicPts(x + i, y + i * 1.4, w - 2 * i, h - 2 * i), { closed: true, fill: paper });
      // finial
      pen.line(x + w / 2, y, x + w / 2, y - m * 0.1);
      pen.shape(ellipsePts(x + w / 2, y - m * 0.14, m * 0.04, m * 0.04, 12), { closed: true });
      return { x: x + i * 1.6, y: y + h * 0.42, w: w - i * 3.2, h: h * 0.5, shape: 'rect' };
    }
    case 'scallop': {
      const pts = [];
      const bumps = (x0, y0, x1, y1, n, nx, ny) => {
        for (let k = 0; k < n; k++)
          for (let s = 0; s <= 6; s++) {
            const t = (k + s / 6) / n, b = Math.sin((s / 6) * Math.PI) * m * 0.05;
            pts.push([lerp(x0, x1, t) + nx * b, lerp(y0, y1, t) + ny * b]);
          }
      };
      const nx = Math.max(3, Math.round(w / (m * 0.22))), ny = Math.max(3, Math.round(h / (m * 0.22)));
      bumps(x, y, x + w, y, nx, 0, -1);
      bumps(x + w, y, x + w, y + h, ny, 1, 0);
      bumps(x + w, y + h, x, y + h, nx, 0, 1);
      bumps(x, y + h, x, y, ny, -1, 0);
      pen.shape(pts, { closed: true, fill: '#f7f6f1', step: 4 });
      const i = m * 0.12;
      pen.rect(x + i, y + i, w - 2 * i, h - 2 * i, { fill: paper });
      return { x: x + i, y: y + i, w: w - 2 * i, h: h - 2 * i, shape: 'rect' };
    }
    case 'ornate': {
      const a = o.a ?? m * 0.06, b = o.b ?? m * 0.1, orn = o.orn ?? m * 0.14;
      pen.rect(x, y, w, h, { fill: o.frameFill ?? '#f7f6f1' });
      pen.rect(x + a, y + a, w - 2 * a, h - 2 * a);
      pen.rect(x + b, y + b, w - 2 * b, h - 2 * b, { fill: o.paper === null ? 'none' : paper });
      crest(pen, x + w / 2, y, w * 0.5, orn, -1);
      crest(pen, x + w / 2, y + h, w * 0.5, orn, 1);
      bracket(pen, x, y + h / 2, h * 0.45, orn * 0.86, -1);
      bracket(pen, x + w, y + h / 2, h * 0.45, orn * 0.86, 1);
      return { x: x + b, y: y + b, w: w - 2 * b, h: h - 2 * b, shape: 'rect' };
    }
    case 'double':
    default: {
      const a = m * 0.08, b = m * 0.13;
      pen.rect(x, y, w, h, { fill: '#f7f6f1' });
      pen.rect(x + a, y + a, w - 2 * a, h - 2 * a);
      // little corner blocks
      for (const [cx, cy] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
        const s = a * 0.55;
        pen.line(cx + (cx === x ? s : -s), cy, cx, cy + (cy === y ? s : -s), { amp: 0.3 });
      }
      pen.rect(x + b, y + b, w - 2 * b, h - 2 * b, { fill: paper });
      return { x: x + b, y: y + b, w: w - 2 * b, h: h - 2 * b, shape: 'rect' };
    }
  }
}

/* ------------------------------------------------------------------ */
/* Little artworks                                                      */
/* ------------------------------------------------------------------ */

export function drawArt(pen, kind, { x, y, w, h }) {
  const X = (t) => x + w * t, Y = (t) => y + h * t;
  const S = Math.min(w, h);
  const o = { amp: Math.max(0.35, S * 0.012), step: Math.max(3, S * 0.06) };
  switch (kind) {
    case 'hills': {
      pen.shape([[X(0.05), Y(0.75)], [X(0.3), Y(0.5)], [X(0.55), Y(0.7)], [X(0.95), Y(0.45)]], o);
      pen.shape([[X(0.05), Y(0.88)], [X(0.45), Y(0.68)], [X(0.95), Y(0.85)]], o);
      pen.shape(ellipsePts(X(0.72), Y(0.25), S * 0.1, S * 0.1, 18), { ...o, closed: true });
      pen.shape([[X(0.2), Y(0.25)], [X(0.24), Y(0.29)], [X(0.28), Y(0.24)]], o);
      break;
    }
    case 'house': {
      pen.shape(rectPts(X(0.25), Y(0.48), w * 0.5, h * 0.42), { ...o, closed: true });
      pen.shape([[X(0.18), Y(0.5)], [X(0.5), Y(0.18)], [X(0.82), Y(0.5)]], o);
      pen.shape(rectPts(X(0.44), Y(0.66), w * 0.12, h * 0.24), { ...o, closed: true });
      pen.shape(rectPts(X(0.3), Y(0.56), w * 0.1, h * 0.1), { ...o, closed: true });
      pen.shape(rectPts(X(0.62), Y(0.56), w * 0.1, h * 0.1), { ...o, closed: true });
      pen.shape([[X(0.62), Y(0.3)], [X(0.62), Y(0.18)], [X(0.7), Y(0.18)], [X(0.7), Y(0.38)]], o);
      break;
    }
    case 'portrait': {
      pen.shape(ellipsePts(X(0.5), Y(0.4), w * 0.16, h * 0.2, 22), { ...o, closed: true });
      pen.shape([[X(0.12), Y(0.98)], [X(0.22), Y(0.72)], [X(0.5), Y(0.64)], [X(0.78), Y(0.72)], [X(0.88), Y(0.98)]], o);
      pen.shape([[X(0.34), Y(0.36)], [X(0.4), Y(0.18)], [X(0.6), Y(0.17)], [X(0.67), Y(0.38)]], o);
      break;
    }
    case 'cathedral': {
      pen.shape(gothicPts(X(0.3), Y(0.1), w * 0.4, h * 0.85), { ...o, closed: true });
      pen.shape(gothicPts(X(0.08), Y(0.4), w * 0.2, h * 0.55), { ...o, closed: true });
      pen.shape(gothicPts(X(0.72), Y(0.4), w * 0.2, h * 0.55), { ...o, closed: true });
      pen.shape(ellipsePts(X(0.5), Y(0.42), S * 0.09, S * 0.09, 16), { ...o, closed: true });
      break;
    }
    case 'vase': {
      pen.shape([[X(0.4), Y(0.92)], [X(0.33), Y(0.72)], [X(0.4), Y(0.55)], [X(0.6), Y(0.55)], [X(0.67), Y(0.72)], [X(0.6), Y(0.92)]], { ...o, closed: true });
      for (const [fx, fy] of [[0.3, 0.22], [0.5, 0.15], [0.7, 0.25]]) {
        pen.shape([[X(0.5), Y(0.55)], [X(fx), Y(fy + 0.08)]], o);
        pen.shape(ellipsePts(X(fx), Y(fy), S * 0.07, S * 0.07, 14), { ...o, closed: true });
      }
      break;
    }
    case 'sea': {
      for (const yy of [0.62, 0.75, 0.88]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) pts.push([X(0.04 + i * 0.077), Y(yy + Math.sin(i * 1.6 + yy * 9) * 0.025)]);
        pen.shape(pts, o);
      }
      pen.shape([[X(0.4), Y(0.58)], [X(0.62), Y(0.58)], [X(0.57), Y(0.66)], [X(0.45), Y(0.66)]], { ...o, closed: true });
      pen.shape([[X(0.51), Y(0.58)], [X(0.51), Y(0.2)], [X(0.68), Y(0.52)], [X(0.51), Y(0.52)]], o);
      break;
    }
    case 'tree': {
      pen.shape([[X(0.47), Y(0.92)], [X(0.48), Y(0.55)], [X(0.52), Y(0.55)], [X(0.53), Y(0.92)]], o);
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const r = 1 + 0.12 * Math.sin(a * 7);
        pts.push([X(0.5) + Math.cos(a) * w * 0.3 * r, Y(0.38) + Math.sin(a) * h * 0.26 * r]);
      }
      pen.shape(pts, { ...o, closed: true });
      break;
    }
    case 'squiggle': {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        pts.push([X(0.12 + 0.76 * t + 0.08 * Math.sin(t * 25)), Y(0.5 + 0.28 * Math.sin(t * 9) * Math.cos(t * 3) + 0.08 * Math.cos(t * 25))]);
      }
      pen.shape(pts, { ...o, step: o.step * 0.6 });
      break;
    }
    case 'still': {
      pen.shape(ellipsePts(X(0.36), Y(0.66), w * 0.16, h * 0.17, 18), { ...o, closed: true });
      pen.shape(ellipsePts(X(0.62), Y(0.68), w * 0.13, h * 0.14, 18), { ...o, closed: true });
      pen.shape([[X(0.36), Y(0.49)], [X(0.4), Y(0.4)]], o);
      pen.shape([[X(0.08), Y(0.84)], [X(0.92), Y(0.84)]], o);
      break;
    }
    case 'hijab': {
      // a woman in a hijab: the face framed by the scarf, which drapes over
      // the shoulders, with a fold and a pin
      pen.shape(ellipsePts(X(0.5), Y(0.43), w * 0.13, h * 0.16, 22), { ...o, closed: true });
      pen.shape([[X(0.37), Y(0.62)], [X(0.31), Y(0.45)], [X(0.33), Y(0.24)], [X(0.5), Y(0.13)], [X(0.67), Y(0.24)], [X(0.69), Y(0.45)], [X(0.63), Y(0.62)]], o);
      pen.shape([[X(0.37), Y(0.62)], [X(0.22), Y(0.74)], [X(0.12), Y(0.98)]], o);
      pen.shape([[X(0.63), Y(0.62)], [X(0.8), Y(0.72)], [X(0.9), Y(0.98)]], o);
      pen.shape([[X(0.4), Y(0.6)], [X(0.5), Y(0.66)], [X(0.62), Y(0.6)]], o);
      pen.shape([[X(0.62), Y(0.64)], [X(0.52), Y(0.8)], [X(0.46), Y(0.98)]], o);
      pen.shape(ellipsePts(X(0.66), Y(0.6), S * 0.02, S * 0.02, 8), { ...o, closed: true });
      break;
    }
    case 'trex': {
      // a T. rex skeleton on its stand, facing left
      const P = (pts) => pts.map(([a, b]) => [X(a), Y(b)]);
      pen.shape(P([[0.06, 0.31], [0.1, 0.22], [0.2, 0.19], [0.3, 0.25], [0.31, 0.33], [0.22, 0.35], [0.08, 0.35]]), { ...o, closed: true });
      pen.shape(ellipsePts(X(0.21), Y(0.26), S * 0.025, S * 0.022, 10), { ...o, closed: true });
      pen.shape(P([[0.08, 0.38], [0.18, 0.41], [0.28, 0.38]]), o);
      const teeth = [];
      for (let i = 0; i <= 8; i++) teeth.push([0.08 + i * 0.022, i % 2 ? 0.355 : 0.372]);
      pen.shape(P(teeth), o);
      const spine = [[0.3, 0.3], [0.38, 0.37], [0.47, 0.35], [0.58, 0.33], [0.68, 0.36], [0.8, 0.42], [0.95, 0.52]];
      pen.shape(P(spine), o);
      for (let i = 0; i < 13; i++) {
        const t = 0.33 + i * 0.05, yy = t < 0.7 ? 0.35 - Math.sin((t - 0.33) * 8) * 0.012 : 0.36 + (t - 0.68) * 0.58;
        pen.shape(P([[t, yy - 0.025], [t + 0.004, yy + 0.02]]), o);
      }
      for (const [rx, ry] of [[0.42, 0.53], [0.47, 0.56], [0.52, 0.56], [0.57, 0.53]]) {
        pen.shape(P([[rx + 0.01, 0.35], [rx - 0.03, ry - 0.08], [rx, ry]]), o);
      }
      pen.shape(P([[0.6, 0.36], [0.67, 0.4], [0.7, 0.5], [0.62, 0.48]]), { ...o, closed: true });
      pen.shape(P([[0.64, 0.45], [0.57, 0.62], [0.6, 0.82], [0.52, 0.85]]), o);
      pen.shape(P([[0.68, 0.46], [0.7, 0.63], [0.67, 0.82], [0.75, 0.85]]), o);
      pen.shape(P([[0.42, 0.46], [0.45, 0.52], [0.42, 0.55]]), o);
      pen.shape(P([[0.63, 0.5], [0.63, 0.9]]), o);
      pen.shape(P([[0.48, 0.9], [0.8, 0.9]]), o);
      break;
    }
  }
}

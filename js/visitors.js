/**
 * visitors.js — hand-drawn museum visitors (item 11).
 *
 * Every person is drawn from parts (legs, torso, arms, head, hair, face,
 * accessories) with the same wobbly pen as the architecture. Groups enter
 * through the doorway or from the sides, stroll along waypoint paths, stop to
 * look at the walls (and sometimes react), then leave. At most a few groups
 * are on screen at once, and nothing runs while the hall is off screen.
 */
import { svgEl, makePen, rng, ellipsePts, motion } from './sketch.js';

const H = 118; // adult height at scale 1 (feet at y = 0, facing +x)

/* ------------------------------------------------------------------ */
/* Drawing a person                                                     */
/* ------------------------------------------------------------------ */

const DARK = '#1c1b19', GREY = '#c9c7c0', LIGHT = '#e3e1da', WHITE = '#fbfaf6';

function person(pen, o) {
  const h = (o.h ?? 1) * H;
  const g = pen.group({ class: 'body' + ((o.h ?? 1) < 0.7 ? ' kid' : '') + (o.cls ? ' ' + o.cls : '') });
  const P = pen.with(g);
  const k = { amp: 0.5, step: 4 };
  // slim, naturalistic proportions (≈7.5 heads), like quick sketchbook figures
  const hr = 0.068 * h, headY = -h + hr * 1.05, shY = -0.835 * h, hipY = -0.49 * h;
  const lean = o.lean ?? 0;
  const kid = (o.h ?? 1) < 0.7;

  const legShape = (gg, dx) => {
    const lp = P.with(gg);
    const wTop = (o.legs === 'bare' ? 0.034 : 0.05) * h, wBot = (o.legs === 'bare' ? 0.022 : 0.032) * h;
    lp.shape([[dx - wTop * 0.55, hipY], [dx - wBot * 0.5, -0.045 * h], [dx + wBot * 0.5, -0.045 * h], [dx + wTop * 0.5, hipY]],
      { ...k, closed: true, fill: o.legs === 'bare' ? WHITE : (o.pants ?? WHITE) });
    // shoe: a solid black wedge pointing forward
    lp.shape([[dx - 0.02 * h, -0.05 * h], [dx + 0.035 * h, -0.035 * h], [dx + 0.055 * h, -0.004 * h], [dx - 0.022 * h, 0]], { ...k, closed: true, fill: o.shoes ?? DARK });
  };
  const legB = svgEl('g', { class: 'leg b' }, g);
  legShape(legB, -0.01 * h);
  const armB = svgEl('g', { class: 'arm b' + (o.armB ? ' ' + o.armB : '') }, g);
  arm(P.with(armB), h, shY, -0.035 * h, o);
  const legF = svgEl('g', { class: 'leg f' }, g);
  legShape(legF, 0.012 * h);

  // torso / dress — rounded shoulders, narrow waist
  const tw = (o.wide ?? 1) * (kid ? 0.11 : 0.088) * h;
  const torso = svgEl('g', { class: 'torso' }, g);
  const T = P.with(torso);
  const top = shY;
  const fill = o.top ?? WHITE;
  let bottom;
  if (o.dress) {
    bottom = o.dress === 'long' ? -0.09 * h : -0.28 * h;
    const flare = o.dress === 'long' ? 1.7 : 1.5;
    T.shape([[-tw * 0.55 + lean, top - 0.012 * h], [-tw + lean, top + 0.03 * h], [-tw * 0.78, hipY + 0.08 * h], [-tw * flare, bottom],
      [tw * flare * 1.05, bottom], [tw * 0.8, hipY + 0.08 * h], [tw + lean, top + 0.03 * h], [tw * 0.55 + lean, top - 0.012 * h]], { ...k, closed: true, fill });
  } else {
    bottom = hipY + 0.035 * h;
    T.shape([[-tw * 0.55 + lean, top - 0.012 * h], [-tw + lean, top + 0.03 * h], [-tw * 0.82, bottom], [tw * 0.86, bottom],
      [tw + lean, top + 0.03 * h], [tw * 0.55 + lean, top - 0.012 * h]], { ...k, closed: true, fill });
    if (o.skirt) T.shape([[-tw * 0.85, hipY + 0.02 * h], [-tw * 1.35, -0.27 * h], [tw * 1.4, -0.27 * h], [tw * 0.9, hipY + 0.02 * h]], { ...k, closed: true, fill: o.skirt });
  }
  if (o.stripes) {
    const end = o.dress ? bottom - 0.02 * h : bottom - 0.01 * h;
    for (let y = top + 0.05 * h; y < end; y += 0.05 * h) {
      const f = o.dress ? 1 + ((y - top) / (bottom - top)) * (o.dress === 'long' ? 0.6 : 0.45) : 0.9;
      T.line(-tw * f + 1, y, tw * f - 1, y + 0.004 * h, { ...k, cls: 'ink stripe' });
    }
  }
  if (o.cardigan) T.line(tw * 0.3 + lean, top + 0.01 * h, tw * 0.25, bottom - 0.01 * h, k);
  if (o.backpack) T.shape([[-tw * 0.95, top + 0.02 * h], [-tw * 1.75, top + 0.05 * h], [-tw * 1.7, top + 0.22 * h], [-tw * 0.9, top + 0.23 * h]], { ...k, closed: true, fill: kid ? WHITE : DARK });

  // head on a short neck
  const head = svgEl('g', { class: 'head' }, g);
  const Hd = P.with(head);
  const cx = lean + 0.012 * h;
  Hd.shape([[cx - hr * 0.3, top + 0.004 * h], [cx - hr * 0.28, headY + hr * 0.7], [cx + hr * 0.3, headY + hr * 0.7], [cx + hr * 0.32, top + 0.004 * h]], { ...k, closed: true, fill: WHITE });
  hair(Hd, o.hair, h, headY, hr, lean, 'back');
  if (o.hair !== 'hijab') Hd.shape(ellipsePts(cx, headY, hr * 0.9, hr * 1.05, 18), { ...k, closed: true, fill: WHITE });
  hair(Hd, o.hair, h, headY, hr, lean, 'front');
  if (o.glasses) Hd.line(cx + hr * 0.2, headY - hr * 0.05, cx + hr * 0.95, headY - hr * 0.05, { ...k, cls: 'ink thin' });

  const armF = svgEl('g', { class: 'arm f' + (o.armF ? ' ' + o.armF : '') }, g);
  arm(P.with(armF), h, shY, 0.03 * h, o, true);
  accessories(P, o, h, hipY, shY);
  return g;
}

function arm(pen, h, shY, x, o, front) {
  const k = { amp: 0.45, step: 4 };
  const w0 = 0.042 * h, w1 = 0.026 * h, len = 0.31 * h;
  pen.shape([[x - w0 * 0.5, shY + 0.01 * h], [x - w1 * 0.5, shY + len], [x + w1 * 0.5, shY + len], [x + w0 * 0.5, shY + 0.01 * h]], { ...k, closed: true, fill: o.sleeve ?? o.top ?? WHITE });
  pen.shape(ellipsePts(x + 0.004 * h, shY + len + 0.014 * h, 0.014 * h, 0.018 * h, 10), { ...k, closed: true, fill: WHITE });
  if (front && o.holds === 'flag') {
    pen.line(x, shY + len, x + 0.02 * h, shY - 0.18 * h, k);
    pen.shape([[x + 0.02 * h, shY - 0.18 * h], [x + 0.14 * h, shY - 0.14 * h], [x + 0.02 * h, shY - 0.1 * h]], { ...k, closed: true, fill: DARK });
  }
  if (front && o.holds === 'cane') pen.line(x + 0.01 * h, shY + len, x + 0.07 * h, 0, k);
  if (front && o.holds === 'book') pen.shape([[x - 0.02 * h, shY + len - 0.05 * h], [x + 0.07 * h, shY + len - 0.07 * h], [x + 0.08 * h, shY + len + 0.04 * h], [x - 0.01 * h, shY + len + 0.05 * h]], { ...k, closed: true, fill: DARK });
  if (front && o.holds === 'phone') pen.shape([[x + 0.0 * h, shY + len - 0.04 * h], [x + 0.035 * h, shY + len - 0.045 * h], [x + 0.04 * h, shY + len + 0.02 * h], [x + 0.005 * h, shY + len + 0.025 * h]], { ...k, closed: true, fill: DARK });
}

function hair(pen, kind, h, y, r, lean, layer) {
  const k = { amp: 0.4, step: 3 };
  const cx = lean + 0.012 * h;
  const cap = (col, extra = 0) => pen.shape([
    [cx + r * 0.95, y - r * 0.15], [cx + r * 0.6, y - r * 1.05 - extra], [cx - r * 0.2, y - r * 1.2 - extra],
    [cx - r * 1.05, y - r * 0.5], [cx - r * 1.0, y + r * 0.45], [cx - r * 0.35, y + r * 0.2],
    [cx + r * 0.1, y - r * 0.45], [cx + r * 0.7, y - r * 0.5],
  ], { ...k, closed: true, fill: col });
  switch (kind) {
    case 'long':
      if (layer === 'back') pen.shape([[cx - r * 0.2, y - r * 1.1], [cx - r * 1.25, y - r * 0.2], [cx - r * 1.3, y + r * 2.3], [cx - r * 0.1, y + r * 2.1], [cx + r * 0.2, y + r * 0.4]], { ...k, closed: true, fill: DARK });
      else cap(DARK);
      break;
    case 'bun':
    case 'bun-grey': {
      const col = kind === 'bun' ? DARK : GREY;
      if (layer === 'back') pen.shape(ellipsePts(cx - r * 0.85, y - r * 0.9, r * 0.45, r * 0.42, 12), { ...k, closed: true, fill: col });
      else cap(col);
      break;
    }
    case 'ponytail':
      if (layer === 'back') pen.shape([[cx - r * 0.8, y - r * 0.6], [cx - r * 1.7, y + r * 0.2], [cx - r * 1.45, y + r * 1.2], [cx - r * 0.95, y - r * 0.1]], { ...k, closed: true, fill: DARK });
      else cap(DARK);
      break;
    case 'afro':
      if (layer === 'back') {
        const pts = [];
        for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; const rr = r * (1.45 + 0.1 * Math.sin(a * 9)); pts.push([cx - r * 0.25 + Math.cos(a) * rr, y - r * 0.35 + Math.sin(a) * rr * 0.95]); }
        pen.shape(pts, { ...k, closed: true, fill: DARK });
      }
      break;
    case 'bald':
      if (layer === 'front') pen.shape([[cx - r * 0.95, y - r * 0.2], [cx - r * 0.75, y + r * 0.55], [cx - r * 0.35, y + r * 0.35], [cx - r * 0.55, y - r * 0.25]], { ...k, closed: true, fill: GREY });
      break;
    case 'cap':
      if (layer === 'front') {
        cap(DARK);
        pen.shape([[cx - r * 0.95, y - r * 0.35], [cx - r * 0.2, y - r * 1.25], [cx + r * 0.7, y - r * 0.85], [cx + r * 1.6, y - r * 0.55], [cx + r * 0.75, y - r * 0.4]], { ...k, closed: true, fill: LIGHT });
      }
      break;
    case 'pigtails':
      if (layer === 'back') {
        pen.shape(ellipsePts(cx - r * 1.15, y + r * 0.1, r * 0.38, r * 0.5, 10), { ...k, closed: true, fill: DARK });
      } else cap(DARK);
      break;
    case 'bowl':
      if (layer === 'front') pen.shape([[cx + r * 0.95, y - r * 0.05], [cx + r * 0.8, y - r * 0.85], [cx - r * 0.1, y - r * 1.2], [cx - r * 1.05, y - r * 0.6], [cx - r * 1.05, y + r * 0.35], [cx - r * 0.5, y + r * 0.1], [cx + r * 0.6, y - r * 0.1]], { ...k, closed: true, fill: DARK });
      break;
    case 'hijab':
      if (layer === 'back') {
        pen.shape([[cx + r * 0.95, y - r * 0.4], [cx + r * 0.55, y - r * 1.25], [cx - r * 0.5, y - r * 1.35], [cx - r * 1.35, y - r * 0.4],
          [cx - r * 1.45, y + r * 1.6], [cx - r * 0.2, y + r * 2.6], [cx + r * 1.1, y + r * 2.1], [cx + r * 1.0, y + r * 0.9]], { ...k, closed: true, fill: DARK });
        pen.shape(ellipsePts(cx + r * 0.25, y + r * 0.08, r * 0.72, r * 0.86, 18), { ...k, closed: true, fill: WHITE });
      }
      break;
    case 'short':
    default:
      if (layer === 'front') cap(DARK);
  }
}

function accessories(P, o, h, hipY, shY) {
  const k = { amp: 0.4, step: 3.5 };
  if (o.bag === 'handbag') {
    P.shape([[0.07 * h, hipY - 0.02 * h], [0.16 * h, hipY - 0.03 * h], [0.17 * h, hipY + 0.07 * h], [0.06 * h, hipY + 0.08 * h]], { ...k, closed: true, fill: LIGHT });
    P.shape([[0.08 * h, hipY - 0.02 * h], [0.11 * h, hipY - 0.08 * h], [0.15 * h, hipY - 0.03 * h]], k);
  }
  if (o.bag === 'tote') {
    P.shape([[-0.12 * h, shY + 0.02 * h], [-0.14 * h, hipY + 0.02 * h]], k);
    P.shape([[-0.2 * h, hipY - 0.02 * h], [-0.08 * h, hipY - 0.03 * h], [-0.07 * h, hipY + 0.12 * h], [-0.21 * h, hipY + 0.12 * h]], { ...k, closed: true, fill: WHITE });
  }
}

function dog(pen) {
  const g = pen.group({ class: 'dog' });
  const P = pen.with(g);
  const k = { amp: 0.35, step: 3 };
  for (const [x, cls] of [[-10, 'leg b'], [10, 'leg b2'], [-14, 'leg f'], [6, 'leg f2']]) {
    const lg = svgEl('g', { class: cls }, g);
    P.with(lg).line(x, -9, x + 1, 0, k);
  }
  const tail = svgEl('g', { class: 'tail' }, g);
  P.with(tail).shape([[-17, -12], [-24, -19], [-27, -24]], k);
  P.shape(ellipsePts(-2, -12, 17, 6.5, 18), { ...k, closed: true, fill: WHITE });
  P.shape(ellipsePts(17, -18, 6.5, 5.5, 14), { ...k, closed: true, fill: WHITE });
  P.shape([[13, -22], [10, -14], [14, -13]], { ...k, fill: DARK });
  P.shape(ellipsePts(24, -17, 1.6, 1.6, 6), { ...k, closed: true, fill: DARK, cls: 'ink thin' });
  P.shape(ellipsePts(19, -19.5, 0.9, 0.9, 6), { ...k, closed: true, fill: DARK, cls: 'ink thin' });
  return g;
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

const DOOR = [686, 471];
const PATHS = [
  { from: 'door', pts: [DOOR, [760, 498], [905, 556, 4, 1], [1090, 612]] },
  { from: 'right', pts: [[1090, 626], [700, 612, 3, -1], [430, 604, 4, -1], [-130, 630]] },
  { from: 'left', pts: [[-130, 606], [440, 574, 4.5, -1], [600, 512], DOOR] },
  { from: 'door', pts: [DOOR, [745, 480, 5, 1], [820, 492, 2.5, 1], [1090, 600]] },
  { from: 'right', pts: [[1090, 596], [900, 552, 3.5, 1], [700, 480], DOOR] },
  { from: 'left', pts: [[-130, 640], [560, 626, 3.5, -1], [1100, 640]] },
];

const scaleAt = (y) => Math.min(0.98, Math.max(0.33, 0.34 + ((y - 466) / (648 - 466)) * 0.64));

/* ------------------------------------------------------------------ */
/* Runtime                                                              */
/* ------------------------------------------------------------------ */

export function startVisitors(svg, { observeEl }) {
  const layer = svg.querySelector('#visitors');
  const rand = rng(Date.now() % 100000);
  const groups = [];
  let deck = [];
  let last = 0, nextSpawn = 0, running = false, raf = 0, seed = 1;
  const narrow = () => window.innerWidth < 760;

  function build(name) {
    const def = CAST[name];
    const g = svgEl('g', { class: 'visitor-group', 'data-cast': name }, layer);
    const inner = svgEl('g', { class: 'walker' }, g);
    const pen = makePen(inner, { seed: seed++ * 97, amp: 0.45, step: 3.5 });
    // draw back-most members first
    const order = [...def.members].sort((a, b) => a.dy - b.dy);
    for (const m of order) {
      const mg = svgEl('g', { transform: `translate(${m.dx} ${m.dy})`, class: 'member' }, inner);
      person(pen.with(mg), m.o);
      mg.style.setProperty('--delay', `${-(rand() * 0.8).toFixed(2)}s`);
    }
    if (def.hold) pen.shape([[def.hold[0][0], def.hold[0][1]], [(def.hold[0][0] + def.hold[1][0]) / 2, def.hold[0][1] + 4], [def.hold[1][0], def.hold[1][1]]], { amp: 0.3, step: 3 });
    if (def.dog) {
      const dg = svgEl('g', { transform: 'translate(34 4)', class: 'member' }, inner);
      dog(pen.with(dg));
      pen.shape([[4, -50], [20, -30], [40, -16]], { amp: 0.3, step: 3, cls: 'ink thin' });
    }
    bubble(pen, def.react, 6, -128);
    return g;
  }

  function spawn(startAt = null) {
    if (!deck.length) deck = Object.keys(CAST).sort(() => rand() - 0.5);
    const active = new Set(groups.map((g) => g.name));
    const idx = deck.findIndex((n) => !active.has(n));
    if (idx < 0) return;
    const name = deck.splice(idx, 1)[0];
    const path = startAt?.path ?? PATHS[Math.floor(rand() * PATHS.length)];
    const el = build(name);
    const grp = {
      name, el, path, seg: startAt?.seg ?? 0, t: startAt?.t ?? 0, pause: startAt?.pause ?? 0,
      speed: CAST[name].speed * (0.9 + rand() * 0.2), weight: CAST[name].weight ?? 1, face: 1, fade: startAt ? 1 : 0,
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
    // fade in/out at the doorway
    const nearDoor = Math.hypot(x - DOOR[0], y - DOOR[1]);
    grp.el.style.opacity = Math.min(1, nearDoor / 22).toFixed(2);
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
      if (!b) { g.el.remove(); groups.splice(i, 1); continue; }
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
    const sorted = [...groups].sort((a, b) => a.y - b.y);
    sorted.forEach((g, i) => { if (layer.children[i] !== g.el) layer.appendChild(g.el); });
  }

  const play = () => { if (!running && !motion.reduced) { running = true; last = 0; raf = requestAnimationFrame(step); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  // opening scene: someone already admiring the back wall, someone at the map
  spawn({ path: PATHS[3], seg: 1, t: 0, pause: motion.reduced ? 1e9 : 6 });
  spawn({ path: PATHS[2], seg: 1, t: 0, pause: motion.reduced ? 1e9 : 3 });
  groups.forEach(place);
  nextSpawn = performance.now() + 4000;

  new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop())).observe(observeEl);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  motion.query.addEventListener?.('change', () => (motion.reduced ? stop() : play()));
}

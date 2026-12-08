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

const DARK = '#2b2b2b', GREY = '#a8a7a2', LIGHT = '#e8e6df', WHITE = '#fdfdfb';

function person(pen, o) {
  const h = (o.h ?? 1) * H;
  const g = pen.group({ class: 'body' + (o.cls ? ' ' + o.cls : '') });
  const P = pen.with(g);
  const k = { amp: 0.45, step: 3.5 };
  const hipY = -0.47 * h, shY = -0.79 * h, headY = -0.885 * h, hr = 0.085 * h;
  const lean = o.lean ?? 0;

  const legShape = (gg, dx) => {
    const lp = P.with(gg);
    const w = 0.055 * h;
    if (o.legs === 'bare') {
      lp.shape([[dx - w * 0.35, hipY], [dx - w * 0.3, -0.04 * h], [dx + w * 0.3, -0.04 * h], [dx + w * 0.35, hipY]], { ...k, fill: WHITE });
    } else {
      lp.shape([[dx - w * 0.5, hipY], [dx - w * 0.42, -0.05 * h], [dx + w * 0.42, -0.05 * h], [dx + w * 0.55, hipY]], { ...k, fill: o.pants ?? WHITE });
    }
    lp.shape(ellipsePts(dx + 0.02 * h, -0.02 * h, 0.05 * h, 0.022 * h, 12), { ...k, closed: true, fill: o.shoes ?? DARK });
  };
  const legB = svgEl('g', { class: 'leg b' }, g);
  legShape(legB, -0.012 * h);
  const armB = svgEl('g', { class: 'arm b' + (o.armB ? ' ' + o.armB : '') }, g);
  arm(P.with(armB), h, shY, -0.02 * h, o);
  const legF = svgEl('g', { class: 'leg f' }, g);
  legShape(legF, 0.012 * h);

  // torso / dress
  const tw = (o.wide ?? 1) * 0.12 * h;
  const torso = svgEl('g', { class: 'torso' }, g);
  const T = P.with(torso);
  const top = shY + 0.01 * h;
  if (o.dress) {
    const hem = o.dress === 'long' ? -0.07 * h : -0.27 * h;
    const flare = o.dress === 'long' ? 1.55 : 1.45;
    T.shape([[-tw * 0.9 + lean, top], [-tw * flare, hem], [tw * flare, hem], [tw * 0.9 + lean, top]], { ...k, closed: true, fill: o.top ?? WHITE });
  } else {
    T.shape([[-tw + lean, top], [-tw * 0.9, hipY + 0.03 * h], [tw * 0.95, hipY + 0.03 * h], [tw + lean, top]], { ...k, closed: true, fill: o.top ?? WHITE });
  }
  if (o.stripes) {
    const bottom = o.dress ? (o.dress === 'long' ? -0.1 * h : -0.3 * h) : hipY + 0.05 * h;
    for (let y = top + 0.05 * h; y < bottom; y += 0.045 * h) T.line(-tw * 0.85, y, tw * 0.9, y + 0.004 * h, { ...k, cls: 'ink thin' });
  }
  if (o.cardigan) T.line(tw * 0.35 + lean, top + 0.02 * h, tw * 0.3, hipY + 0.06 * h, { ...k, cls: 'ink thin' });
  if (o.backpack) T.shape([[-tw * 1.05, top + 0.03 * h], [-tw * 1.75, top + 0.06 * h], [-tw * 1.7, top + 0.2 * h], [-tw * 1.0, top + 0.21 * h]], { ...k, closed: true, fill: LIGHT });

  // head
  const head = svgEl('g', { class: 'head' }, g);
  const Hd = P.with(head);
  Hd.line(0.01 * h + lean, shY, 0.012 * h + lean, headY + hr * 0.8, k);
  hair(Hd, o.hair, h, headY, hr, lean, 'back');
  if (o.hair !== 'hijab') Hd.shape(ellipsePts(lean + 0.005 * h, headY, hr, hr * 1.04, 20), { ...k, closed: true, fill: WHITE });
  hair(Hd, o.hair, h, headY, hr, lean, 'front');
  face(Hd, o.face ?? 'smile', h, headY, hr, lean, o);

  const armF = svgEl('g', { class: 'arm f' + (o.armF ? ' ' + o.armF : '') }, g);
  arm(P.with(armF), h, shY, 0.03 * h, o, true);
  accessories(P, o, h, hipY, shY, headY, hr, lean);
  return g;
}

function arm(pen, h, shY, x, o, front) {
  const k = { amp: 0.4, step: 3.5 };
  const w = 0.022 * h, len = 0.3 * h;
  pen.shape([[x - w, shY + 0.02 * h], [x - w * 0.8, shY + len], [x + w * 0.8, shY + len], [x + w, shY + 0.02 * h]], { ...k, closed: true, fill: o.sleeve ?? o.top ?? WHITE });
  pen.shape(ellipsePts(x, shY + len + 0.015 * h, 0.02 * h, 0.02 * h, 10), { ...k, closed: true, fill: WHITE });
  if (front && o.holds === 'flag') {
    pen.line(x, shY + len, x + 0.02 * h, shY - 0.18 * h, k);
    pen.shape([[x + 0.02 * h, shY - 0.18 * h], [x + 0.14 * h, shY - 0.14 * h], [x + 0.02 * h, shY - 0.1 * h]], { ...k, closed: true, fill: '#f2a44a', cls: 'ink accent' });
  }
  if (front && o.holds === 'cane') pen.line(x + 0.01 * h, shY + len, x + 0.07 * h, 0, k);
  if (front && o.holds === 'book') pen.shape([[x - 0.02 * h, shY + len - 0.05 * h], [x + 0.07 * h, shY + len - 0.07 * h], [x + 0.08 * h, shY + len + 0.04 * h], [x - 0.01 * h, shY + len + 0.05 * h]], { ...k, closed: true, fill: LIGHT });
  if (front && o.holds === 'phone') pen.shape([[x + 0.0 * h, shY + len - 0.04 * h], [x + 0.035 * h, shY + len - 0.045 * h], [x + 0.04 * h, shY + len + 0.02 * h], [x + 0.005 * h, shY + len + 0.025 * h]], { ...k, closed: true, fill: DARK });
}

function hair(pen, kind, h, y, r, lean, layer) {
  const k = { amp: 0.4, step: 3 };
  const cx = lean + 0.005 * h;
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
          [cx - r * 1.45, y + r * 1.6], [cx - r * 0.2, y + r * 2.6], [cx + r * 1.1, y + r * 2.1], [cx + r * 1.0, y + r * 0.9]], { ...k, closed: true, fill: LIGHT });
        pen.shape(ellipsePts(cx + r * 0.25, y + r * 0.08, r * 0.72, r * 0.86, 18), { ...k, closed: true, fill: WHITE });
        pen.shape([[cx - r * 0.9, y + r * 1.4], [cx + r * 0.2, y + r * 1.9]], { ...k, cls: 'ink thin' });
      }
      break;
    case 'short':
    default:
      if (layer === 'front') cap(DARK);
  }
}

function face(pen, kind, h, y, r, lean, o) {
  const k = { amp: 0.25, step: 2 };
  const fx = lean + 0.005 * h + (o.hair === 'hijab' ? r * 0.25 : 0);
  const ex1 = fx + r * 0.55, ex2 = fx + r * 0.05, ey = y - r * 0.08;
  const dot = (x, yy, rr = r * 0.09) => pen.shape(ellipsePts(x, yy, rr, rr, 8), { ...k, closed: true, fill: DARK, cls: 'ink thin' });
  if (kind === 'laugh' || kind === 'happy') {
    for (const ex of [ex1, ex2]) pen.shape([[ex - r * 0.13, ey + r * 0.05], [ex, ey - r * 0.1], [ex + r * 0.13, ey + r * 0.05]], { ...k, cls: 'ink thin' });
  } else if (kind === 'sleepy') {
    for (const ex of [ex1, ex2]) pen.line(ex - r * 0.12, ey, ex + r * 0.12, ey, { ...k, cls: 'ink thin' });
  } else {
    dot(ex1, ey); dot(ex2, ey);
  }
  const my = y + r * 0.42, mx = fx + r * 0.38;
  switch (kind) {
    case 'o': pen.shape(ellipsePts(mx, my, r * 0.1, r * 0.13, 8), { ...k, closed: true, cls: 'ink thin' }); break;
    case 'flat': pen.line(mx - r * 0.15, my, mx + r * 0.15, my, { ...k, cls: 'ink thin' }); break;
    case 'grin':
    case 'laugh':
      pen.shape([[mx - r * 0.25, my - r * 0.06], [mx + r * 0.25, my - r * 0.08], [mx + r * 0.12, my + r * 0.2], [mx - r * 0.12, my + r * 0.2]], { ...k, closed: true, fill: DARK, cls: 'ink thin' });
      break;
    default: pen.shape([[mx - r * 0.22, my - r * 0.06], [mx, my + r * 0.1], [mx + r * 0.22, my - r * 0.08]], { ...k, cls: 'ink thin' });
  }
  if (o.blush) pen.shape(ellipsePts(fx + r * 0.72, my - r * 0.2, r * 0.13, r * 0.08, 8), { ...k, closed: true, fill: '#f3c9b5', cls: 'blush' });
  if (o.glasses) {
    pen.shape(ellipsePts(ex1, ey, r * 0.2, r * 0.17, 10), { ...k, closed: true, cls: 'ink thin' });
    pen.shape(ellipsePts(ex2, ey, r * 0.2, r * 0.17, 10), { ...k, closed: true, cls: 'ink thin' });
    pen.line(ex2 + r * 0.2, ey, ex1 - r * 0.2, ey, { ...k, cls: 'ink thin' });
  }
  if (o.headphones) pen.shape([[fx - r * 0.4, y + r * 0.2], [fx - r * 0.7, y - r * 0.9], [fx + r * 0.2, y - r * 1.35], [fx + r * 0.5, y - r * 0.6]], { ...k });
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
      { dx: 0, dy: 0, o: { hair: 'long', dress: 'short', legs: 'bare', bag: 'handbag', face: 'happy', blush: true, armB: 'hold' } },
      { dx: -30, dy: 4, o: { hair: 'short', top: WHITE, pants: LIGHT, face: 'smile', h: 1.06, armF: 'hold' } },
    ],
    hold: [[-3, -52], [-24, -54]],
  },
  olderCouple: {
    speed: 0.6, react: 'note',
    members: [
      { dx: 0, dy: 0, o: { hair: 'bald', glasses: true, cardigan: true, pants: GREY, holds: 'cane', face: 'smile', h: 0.98, lean: 2, armF: 'still' } },
      { dx: -30, dy: 4, o: { hair: 'bun-grey', glasses: true, dress: 'long', bag: 'handbag', face: 'happy', h: 0.92, blush: true } },
    ],
  },
  hijabiGirl: {
    speed: 0.9, react: 'star',
    members: [{ dx: 0, dy: 0, o: { hair: 'hijab', dress: 'long', stripes: true, bag: 'tote', face: 'smile', blush: true, h: 0.95, holds: 'book' } }],
  },
  guy: {
    speed: 1.05, react: 'bang',
    members: [{ dx: 0, dy: 0, o: { hair: 'cap', backpack: true, pants: GREY, headphones: false, face: 'o', h: 1.04 } }],
  },
  threeFriends: {
    speed: 1, react: 'bang',
    members: [
      { dx: 0, dy: 0, o: { hair: 'afro', top: LIGHT, face: 'laugh', h: 1.0 } },
      { dx: -30, dy: 5, o: { hair: 'ponytail', dress: 'short', legs: 'bare', stripes: true, face: 'grin', h: 0.95, holds: 'phone' } },
      { dx: -58, dy: -2, o: { hair: 'short', pants: DARK, face: 'laugh', h: 1.03, glasses: true } },
    ],
  },
  ladyAndDog: {
    speed: 0.55, react: 'heart', dog: true,
    members: [{ dx: 0, dy: 0, o: { hair: 'bun-grey', dress: 'long', cardigan: true, glasses: true, face: 'smile', h: 0.9, blush: true, armF: 'leash' } }],
  },
  kindergarten: {
    speed: 0.7, react: 'star', weight: 2,
    members: [
      { dx: 0, dy: 0, o: { hair: 'bun', glasses: true, dress: 'long', cardigan: true, holds: 'flag', face: 'grin', h: 1.0 } },
      ...[
        ['pigtails', 'happy', true], ['bowl', 'grin'], ['cap', 'o'], ['short', 'laugh'],
        ['ponytail', 'smile', true], ['bowl', 'happy'], ['pigtails', 'o', true], ['short', 'grin'],
      ].map(([hairStyle, faceKind, dress], i) => ({
        dx: -26 - Math.floor(i / 2) * 20 - (i % 2) * 6,
        dy: (i % 2 ? 6 : -1),
        o: { hair: hairStyle, face: faceKind, h: 0.56, backpack: true, dress: dress ? 'short' : false, legs: dress ? 'bare' : undefined, top: i % 3 ? WHITE : LIGHT, blush: i % 2 === 0, armF: i === 1 ? 'point' : undefined },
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

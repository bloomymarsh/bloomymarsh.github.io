/**
 * main.js — wires up the museum.
 */
import { makePen, pathD, ellipsePts, motion, startBoil } from './sketch.js';
import { drawHall } from './hall.js';
import { startVisitors } from './visitors.js';
import { initExhibits } from './exhibits.js';
import { initLibrary } from './library.js';

document.documentElement.classList.add('js');

/* ---- item 4: keep the blinking spark of the title ---- */
const spark = document.getElementById('spark');
if (spark && !motion.reduced) {
  const stars = ['✦', '✧'];
  let k = 0;
  setInterval(() => { spark.textContent = stars[(k = (k + 1) % stars.length)]; }, 1000);
}

/* ---- a wobbly border image for every .sketch-box ---- */
(function sketchBorder() {
  // 48 × 48 tile; the middle 16 px of each edge repeats, so the wobble is
  // periodic over 16 px to tile seamlessly.
  const S = 48, I = 4, A = 0.9;
  const wav = (t) => A * Math.sin(((t - 16) / 16) * Math.PI * 2);
  const pts = [];
  for (let x = I; x <= S - I; x += 2) pts.push([x, I + wav(x)]);
  for (let y = I; y <= S - I; y += 2) pts.push([S - I + wav(y), y]);
  for (let x = S - I; x >= I; x -= 2) pts.push([x, S - I - wav(x)]);
  for (let y = S - I; y >= I; y -= 2) pts.push([I - wav(y), y]);
  const d = pathD(pts) + 'Z';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${S}' height='${S}'><path d='${d}' fill='none' stroke='%231f1e1c' stroke-width='1.4' stroke-linecap='round'/></svg>`;
  document.documentElement.style.setProperty('--sketch-border', `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'")}")`);
})();

/* ---- 1 · Home ---- */
const hall = document.getElementById('hall');
drawHall(hall);
startVisitors(hall, { observeEl: hall });

// item 8: speech bubble for the map (hover, keyboard focus, or tap)
const map = document.getElementById('world-map');
const bubble = document.getElementById('map-bubble');
const showBubble = (on) => { bubble.classList.toggle('is-visible', on); map.classList.toggle('is-coloured', on); };
map.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && showBubble(true));
map.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && showBubble(false));
map.addEventListener('focus', () => showBubble(true));
map.addEventListener('blur', () => showBubble(false));
map.addEventListener('click', () => showBubble(!bubble.classList.contains('is-visible')));
map.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showBubble(!bubble.classList.contains('is-visible')); } });

// the display table and the specimen rod
(function drawTable() {
  const table = document.querySelector('.specimen .table');
  const pen = makePen(table, { seed: 81, amp: 0.7, step: 6 });
  // fluted pedestal, waisted in the middle
  const flutes = 9;
  for (let i = 0; i <= flutes; i++) {
    const t = i / flutes - 0.5;
    pen.shape([[110 + t * 64, 24], [110 + t * 26, 70], [110 + t * 88, 120]], { amp: 0.5, step: 5 });
  }
  pen.shape(ellipsePts(110, 121, 46, 6, 30), { closed: true, fill: '#fbfaf6' });
  pen.shape(ellipsePts(110, 119, 44, 5, 30), { cls: 'ink faint' });
  // table top with thickness
  pen.shape([[10, 14], [10, 20], ...ellipsePts(110, 20, 100, 11, 30, Math.PI, 0).reverse(), [210, 14]], { fill: '#f4f3ef' });
  pen.shape(ellipsePts(110, 14, 100, 11, 44), { closed: true, fill: '#fbfaf6' });
  const rod = document.querySelector('.specimen .rod');
  const rp = makePen(rod, { seed: 82, amp: 0.25, step: 10 });
  rp.line(8.5, 0, 8.6, 100);
  rp.line(11.5, 0, 11.4, 100);
  rp.shape([[3, 98], [17, 98]], {});
})();

// mobile: start the hall strip near the map
const strip = document.querySelector('.hall-scroll');
if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = strip.scrollWidth * 0.24;

/* lazy 3D: load three.js only when the display is about to be seen */
function whenNear(el, fn) {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: '300px' });
  io.observe(el);
}
const webgl = (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
})();

const specimen = document.querySelector('.specimen');
if (webgl) {
  whenNear(specimen, () => import('./specimen.js').then((m) => m.initSpecimen(specimen)).catch((err) => console.warn('3D display unavailable', err)));
} else {
  specimen.querySelector('[data-specimen-status]').textContent = '3D display needs WebGL, which this browser does not provide.';
  specimen.querySelector('.hint').textContent = '3D needs WebGL';
}

/* ---- 2 · Games ---- */
initExhibits(document.getElementById('games'));

/* ---- 3 · Courses & Papers ---- */
initLibrary(document.getElementById('papers'));
const vase = document.querySelector('.vase');
if (webgl) whenNear(vase, () => import('./vase.js').then((m) => m.initVase(vase)).catch((err) => console.warn('3D vase unavailable', err)));

startBoil();


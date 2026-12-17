/**
 * main.js — wires up the museum.
 */
import { motion, startBoil } from './sketch.js';
import { drawHall, startButterflies } from './hall.js';
import { startVisitors } from './visitors.js';
import { initExhibits } from './exhibits.js';
import { initLibrary } from './library.js';
import { hydrateTraces } from './traced.js';
import { courseUrl } from './moodle-config.js';

document.documentElement.classList.add('js');

/* ---- item 4: keep the blinking spark of the title ---- */
const spark = document.getElementById('spark');
if (spark && !motion.reduced) {
  const stars = ['✦', '✧'];
  let k = 0;
  setInterval(() => { spark.textContent = stars[(k = (k + 1) % stars.length)]; }, 1000);
}

/* ---- every pop-up box is outlined with the traced label card's line ---- */
document.querySelectorAll('.sketch-box').forEach((box) => {
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  art.setAttribute('class', 'label-art');
  art.setAttribute('data-trace', 'label-card');
  art.setAttribute('viewBox', '0 0 130 87');
  art.setAttribute('preserveAspectRatio', 'none');
  art.setAttribute('aria-hidden', 'true');
  art.setAttribute('focusable', 'false');
  box.prepend(art);
});

/* ---- 1 · Home ---- */
const hall = document.getElementById('hall');
drawHall(hall);
startVisitors(hall, { observeEl: hall });

// now and then a butterfly passes the garden window
startButterflies(hall);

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
// each "Read more" opens its project's course in the project library (Moodle)
document.querySelectorAll('a[data-course]').forEach((a) => {
  const url = courseUrl(a.dataset.course);
  if (url) a.href = url;
  else console.warn(`moodle-config.js: no course for "${a.dataset.course}"; its Read more opens the catalogue`);
});
initExhibits(document.getElementById('games'));

/* ---- 3 · Courses & Papers ---- */
initLibrary(document.getElementById('papers'));
const vase = document.querySelector('.vase');
if (webgl) whenNear(vase, () => import('./vase.js').then((m) => m.initVase(vase)).catch((err) => console.warn('3D vase unavailable', err)));
// the retro computer (wide screens only; without WebGL its still picture shows)
const computer = document.querySelector('.computer');
if (webgl && computer) whenNear(computer, () => import('./computer.js').then((m) => m.initComputer(computer)).catch((err) => console.warn('3D computer unavailable', err)));
else computer?.classList.add('is-still');

hydrateTraces();
startBoil();


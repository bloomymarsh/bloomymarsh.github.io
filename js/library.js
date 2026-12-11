/**
 * library.js — Section 3: fifteen hand-drawn books (item 16) held up by the
 * flower vase, which works as a bookend.
 *
 * The spines are redrawn from traces of the bookshelf illustration
 * (js/traced.js). Seven carry real project titles, printed into a cleared
 * panel of the spine; eight are decorative.
 *
 * On wide screens the vase can be dragged along the shelf (or nudged with the
 * arrow keys). Pull it away and the books tip over under gravity until they
 * rest against it, with a small bounce; push it back and it stands them up
 * again. Running the pointer along the spines jostles them like a hand
 * brushing past.
 */
import { motion } from './sketch.js';

/* largest size at which each title fits its panel */
function fitTitles(section) {
  section.querySelectorAll('.spine-title').forEach((t) => {
    let fs = 15;
    t.style.setProperty('--fs', fs + 'px');
    while (fs > 7 && (t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1)) {
      fs -= 0.5;
      t.style.setProperty('--fs', fs + 'px');
    }
  });
}

export function initLibrary(section) {
  initShelfPhysics(section);
  fitTitles(section);
  document.fonts?.ready.then(() => fitTitles(section));
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => fitTitles(section), 150); });
  // titled books without an external destination open their catalogue card
  section.querySelectorAll('button.spine').forEach((btn) => {
    const book = btn.closest('.book');
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const open = !book.classList.contains('is-open');
      section.querySelectorAll('.book.is-open').forEach((b) => { b.classList.remove('is-open'); b.querySelector('button.spine')?.setAttribute('aria-expanded', 'false'); });
      book.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.book')) section.querySelectorAll('.book.is-open').forEach((b) => { b.classList.remove('is-open'); b.querySelector('button.spine')?.setAttribute('aria-expanded', 'false'); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') section.querySelectorAll('.book.is-open').forEach((b) => b.classList.remove('is-open'));
  });
}

/* ------------------------------------------------------------------ */
/* Bookend physics                                                     */
/* ------------------------------------------------------------------ */

const MAX_LEAN = 0.62; // rad: a stack with nothing to stop it comes to rest here
const GRAVITY = 9; // rad/s² at full tilt; gives a quick, weighty topple

function initShelfPhysics(section) {
  const shelf = section.querySelector('.shelf');
  const vase = section.querySelector('.vase');
  if (!shelf || !vase) return;
  const wide = window.matchMedia('(min-width: 900px)');
  const books = [...shelf.querySelectorAll('.book')];
  const spines = books.map((b) => b.querySelector('.spine'));

  let vx = 0; // vase offset from its resting place, px
  let lean = 0, leanVel = 0; // shared lean of the stack (clockwise), rad
  const touch = books.map(() => ({ a: 0, v: 0 })); // per-book jostle, rad
  let geo = null, raf = 0, last = 0;

  // geometry of the upright row, in shelf coordinates (transforms ignored)
  function measure() {
    const vis = books.filter((b) => b.offsetParent !== null);
    if (!vis.length) { geo = null; return; }
    const left = vis[0].offsetLeft;
    const adv = vis.map((b, i) => (i < vis.length - 1 ? vis[i + 1].offsetLeft - b.offsetLeft : b.offsetWidth));
    const lastBook = vis[vis.length - 1];
    const vw = vase.offsetWidth;
    geo = {
      vis, left, adv,
      right: vis.map((b) => b.offsetLeft + b.offsetWidth),
      // the bulb of the vase: its widest point is ~25% in from the canvas
      // edge, ~23% of the canvas width above the shelf
      vaseX: vase.offsetLeft - shelf.offsetLeft + vw * 0.25,
      contactH: vw * 0.23,
      maxSlide: Math.max(0, Math.min(vw * 1.1, 360)),
      lastH: lastBook.offsetHeight,
    };
  }

  // pivot of book i (its bottom-right corner) when the stack leans by t
  const pivots = (t) => {
    const c = Math.cos(t);
    let x = geo.left;
    return geo.adv.map((w) => (x += w / c));
  };

  // the lean at which the last book's face meets the vase
  function restingLean() {
    const wall = geo.vaseX + vx;
    const reach = (t) => pivots(t).at(-1) + geo.contactH * Math.tan(t);
    if (reach(0) >= wall) return 0;
    if (reach(MAX_LEAN) <= wall) return MAX_LEAN;
    let lo = 0, hi = MAX_LEAN;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (reach(mid) < wall) lo = mid; else hi = mid;
    }
    return lo;
  }

  function paint() {
    if (!geo) return;
    const P = pivots(lean);
    geo.vis.forEach((b, i) => {
      const shift = P[i] - geo.right[i];
      b.style.transform = lean > 1e-4 ? `translateX(${shift.toFixed(2)}px) rotate(${lean.toFixed(4)}rad)` : '';
      b.style.setProperty('--lean', `${lean.toFixed(4)}rad`);
    });
    books.forEach((b, i) => {
      const a = touch[i].a;
      spines[i].style.transform = Math.abs(a) > 1e-4 ? `rotate(${a.toFixed(4)}rad)` : '';
    });
    vase.style.transform = vx ? `translateX(${vx.toFixed(1)}px)` : '';
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000);
    last = now;
    let moving = false;
    if (geo) {
      const rest = restingLean();
      if (motion.reduced) { lean = rest; leanVel = 0; } else if (lean < rest) {
        // falling: gravity pulls harder the further it tips
        leanVel += GRAVITY * (Math.sin(lean) + 0.05) * dt;
        lean += leanVel * dt;
        if (lean >= rest) {
          lean = rest;
          leanVel = Math.abs(leanVel) > 0.4 ? -leanVel * 0.28 : 0; // a little bounce off the vase
        }
        moving = true;
      } else if (lean > rest + 1e-4) {
        lean = rest; leanVel = 0; // the vase pushes the books back up
      } else if (leanVel < 0) {
        lean += leanVel * dt; leanVel += GRAVITY * 0.9 * dt;
        if (lean < 0) { lean = 0; leanVel = 0; }
        moving = true;
      }
    }
    for (const t of touch) {
      if (Math.abs(t.a) < 1e-4 && Math.abs(t.v) < 1e-3) { t.a = 0; t.v = 0; continue; }
      t.v += (-140 * t.a - 7 * t.v) * dt; // damped spring back to rest
      t.a += t.v * dt;
      moving = true;
    }
    paint();
    if (moving || dragging) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* ---- dragging the vase along the shelf ---- */
  let dragging = false, startX = 0, startVx = 0;
  const slide = (to) => {
    const next = Math.max(0, Math.min(geo ? geo.maxSlide : 0, to));
    const dx = next - vx;
    vx = next;
    if (dx) vase.dispatchEvent(new CustomEvent('vase-slide', { detail: { dx } }));
    wake();
  };
  vase.addEventListener('pointerdown', (e) => {
    if (!wide.matches || e.button > 0) return;
    if (!geo) measure();
    dragging = true;
    startX = e.clientX;
    startVx = vx;
    vase.setPointerCapture(e.pointerId);
    vase.classList.add('is-dragging');
    e.preventDefault();
    wake();
  });
  vase.addEventListener('pointermove', (e) => { if (dragging) slide(startVx + e.clientX - startX); });
  const drop = () => { dragging = false; vase.classList.remove('is-dragging'); wake(); };
  vase.addEventListener('pointerup', drop);
  vase.addEventListener('pointercancel', drop);
  vase.addEventListener('keydown', (e) => {
    if (!wide.matches || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    if (!geo) measure();
    slide(vx + (e.key === 'ArrowLeft' ? -24 : 24));
  });

  /* ---- brushing past the spines ---- */
  books.forEach((b, i) => {
    let lastX = null;
    b.addEventListener('pointermove', (e) => {
      if (motion.reduced) return;
      const dx = lastX === null ? 0 : e.clientX - lastX;
      lastX = e.clientX;
      if (Math.abs(dx) < 0.5) return;
      const push = Math.max(-1, Math.min(1, dx / 14)) * 0.9;
      touch[i].v += push;
      if (touch[i - 1]) touch[i - 1].v += push * 0.35;
      if (touch[i + 1]) touch[i + 1].v += push * 0.35;
      wake();
    });
    b.addEventListener('pointerenter', (e) => {
      lastX = e.clientX;
      if (motion.reduced) return;
      touch[i].v += (e.movementX >= 0 ? 1 : -1) * 0.6;
      wake();
    });
    b.addEventListener('pointerleave', () => { lastX = null; });
    b.addEventListener('focusin', () => { if (!motion.reduced) { touch[i].v += 0.8; wake(); } });
  });

  /* ---- layout changes ---- */
  function relayout() {
    books.forEach((b) => { b.style.transform = ''; });
    vase.style.transform = '';
    if (!wide.matches) {
      vx = 0; lean = 0; leanVel = 0; geo = null;
      books.forEach((b) => b.style.removeProperty('--lean'));
      return;
    }
    measure();
    if (geo) vx = Math.min(vx, geo.maxSlide);
    wake();
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 120); });
  wide.addEventListener('change', relayout);
  document.fonts?.ready.then(relayout);
  // start with the vase a hand's width out, so the books already rest on it
  relayout();
  if (geo) { vx = Math.min(18, geo.maxSlide); lean = restingLean(); paint(); }
}

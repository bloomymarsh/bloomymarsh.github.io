/**
 * library.js — Section 3: fifteen hand-drawn books (item 16) held up by the
 * flower vase, which works as a bookend.
 *
 * The spines are redrawn from traces of the bookshelf illustration
 * (js/traced.js). Seven carry real project titles, printed into a cleared
 * panel of the spine; ten are decorative.
 *
 * At rest the vase stands right against the last book and holds the row
 * upright. On wide screens it can be dragged along the shelf (or nudged with
 * the arrow keys). Pull it away and the books tip over under gravity until they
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

  const library = section.querySelector('.library');
  const bookW = books.map((b) => parseFloat(b.style.getPropertyValue('--w')) || 0);
  const bookH = books.map((b) => parseFloat(b.style.getPropertyValue('--h')) || 0);
  // where the vase's body is in its canvas (set by vase.js once it has
  // loaded): left edge and height of its widest point, and its foot
  const vaseFit = () => ({
    edge: parseFloat(vase.dataset.edgeX) || 0.42,
    contact: parseFloat(vase.dataset.edgeY) || 0.82,
    foot: parseFloat(vase.dataset.footY) || 0.99,
  });

  /* tablets and wider: the shelf spans ~3/4 of the page, the vase stands right
     against the last book, and the orchids reach out over the rest */
  const fits = window.matchMedia('(min-width: 761px)'); // phones scroll the row instead
  function fit() {
    if (!fits.matches) {
      library.style.removeProperty('--k');
      library.style.marginTop = '';
      vase.style.width = vase.style.height = vase.style.margin = '';
      return;
    }
    const W = library.clientWidth;
    const sumW = bookW.reduce((a, b) => a + b, 0);
    const maxH = Math.max(...bookH);
    const k = Math.min((W * 0.765 + 2 * (books.length - 1)) / sumW, (window.innerHeight * 0.72) / maxH);
    library.style.setProperty('--k', k.toFixed(4));
    const tall = maxH * k;
    const vh = tall * 1.45, vw = Math.max(W * 0.34, vh * 0.78);
    const f = vaseFit();
    vase.style.width = `${vw.toFixed(1)}px`;
    vase.style.height = `${vh.toFixed(1)}px`;
    vase.style.margin = `0 0 ${(-(1 - f.foot) * vh).toFixed(1)}px ${(-f.edge * vw).toFixed(1)}px`;
    // the orchids rise above the books: let them reach up beside the title
    library.style.marginTop = `${(-(vh - tall) + 40).toFixed(1)}px`;
  }
  vase.addEventListener('vase-ready', () => relayout());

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
    const vw = vase.offsetWidth, vh = vase.offsetHeight, f = vaseFit();
    geo = {
      vis, left, adv,
      right: vis.map((b) => b.offsetLeft + b.offsetWidth),
      // the widest point of the vase's body, and its height above the shelf
      vaseX: vase.offsetLeft - shelf.offsetLeft + vw * f.edge,
      contactH: Math.max(20, vh * (f.foot - f.contact)),
      maxSlide: Math.max(0, Math.min(vw * 0.8, 360)),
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
    if (geo) {
      const P = pivots(lean);
      geo.vis.forEach((b, i) => {
        const shift = P[i] - geo.right[i];
        b.style.transform = lean > 1e-4 ? `translateX(${shift.toFixed(2)}px) rotate(${lean.toFixed(4)}rad)` : '';
        b.style.setProperty('--lean', `${lean.toFixed(4)}rad`);
      });
    }
    books.forEach((b, i) => {
      const a = touch[i].a;
      spines[i].style.transform = Math.abs(a) > 1e-4 ? `rotate(${a.toFixed(4)}rad)` : '';
    });
    if (geo) vase.style.transform = vx ? `translateX(${vx.toFixed(1)}px)` : '';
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
      // a heavy book: stiff, well damped, so it gives a little and settles
      // back without wobbling
      t.v += (-70 * t.a - 13 * t.v) * dt;
      t.a = Math.max(-0.06, Math.min(0.06, t.a + t.v * dt));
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
    vx = Math.max(0, Math.min(geo ? geo.maxSlide : 0, to));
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
    const brushing = (e) => wide.matches && e.pointerType === 'mouse' && !motion.reduced;
    b.addEventListener('pointermove', (e) => {
      if (!brushing(e)) return;
      const dx = lastX === null ? 0 : e.clientX - lastX;
      lastX = e.clientX;
      if (Math.abs(dx) < 0.5) return;
      const push = Math.max(-1, Math.min(1, dx / 30)) * 0.24;
      touch[i].v += push;
      if (touch[i - 1]) touch[i - 1].v += push * 0.2;
      if (touch[i + 1]) touch[i + 1].v += push * 0.2;
      wake();
    });
    b.addEventListener('pointerenter', (e) => {
      lastX = e.clientX;
      if (!brushing(e)) return;
      touch[i].v += (e.movementX >= 0 ? 1 : -1) * 0.1;
      wake();
    });
    b.addEventListener('pointerleave', () => { lastX = null; });
    b.addEventListener('focusin', () => { if (wide.matches && !motion.reduced) { touch[i].v += 0.12; wake(); } });
  });

  /* ---- phones: swiping the shelf sways the books ---- */
  // like moving a bookcase: the shelf slides, the tops lag behind and sway
  // back, each book a little differently
  const heft = books.map((b, i) => 0.7 + ((i * 37) % 11) / 18);
  let lastScroll = library.scrollLeft, lastT = 0;
  library.addEventListener('scroll', () => {
    const now = performance.now();
    const d = library.scrollLeft - lastScroll;
    lastScroll = library.scrollLeft;
    const dtS = Math.max(0.008, (now - (lastT || now - 16)) / 1000);
    lastT = now;
    if (wide.matches || motion.reduced || !d) return;
    const v = Math.max(-1, Math.min(1, d / dtS / 1500));
    books.forEach((b, i) => { touch[i].v += v * 0.05 * heft[i]; });
    wake();
  }, { passive: true });


  /* ---- layout changes ---- */
  function relayout() {
    fit();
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
  fits.addEventListener('change', relayout);
  document.fonts?.ready.then(relayout);
  // at rest the vase stands against the last book and holds the row upright
  relayout();
}

/**
 * library.js — Section 3: fifteen hand-drawn books (item 16) held up by the
 * flower vase, which works as a bookend.
 *
 * The spines are redrawn from traces of the bookshelf illustration
 * (js/traced.js). Seven carry real project titles, printed into a cleared
 * panel of the spine; ten are decorative.
 *
 * The shelf can be tidied like a real one. Books are lifted up out of the
 * row and put back somewhere else (drag them with the mouse, or hold one on
 * a touch screen and then drag); the books around make room. On wide screens
 * the row stops short of the vase, and the last book leans across the gap
 * onto it: pick it up and it straightens. The vase can be dragged along the
 * shelf too (or nudged with the arrow keys): pull it away and the last book
 * tips under gravity until it rests against it, with a small bounce; push it
 * back and it stands the book up again. Running the pointer along the spines
 * jostles them like a hand brushing past.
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
/* Shelf physics: the leaning book, the vase, rearranging              */
/* ------------------------------------------------------------------ */

const MAX_LEAN = 0.85; // rad: a book with nothing to stop it comes to rest here
const REST_LEAN = 0.3; // rad: at first the last book leans this far onto the vase
const GRAVITY = 9; // rad/s² at full tilt; gives a quick, weighty topple

function initShelfPhysics(section) {
  const shelf = section.querySelector('.shelf');
  const vase = section.querySelector('.vase');
  if (!shelf || !vase) return;
  const wide = window.matchMedia('(min-width: 900px)');
  const books = [...shelf.querySelectorAll('.book')];
  const spineOf = new Map(books.map((b) => [b, b.querySelector('.spine')]));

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

  /* tablets and wider: the shelf spans ~3/4 of the page with room to spare
     for one leaning book, and the orchids reach out over the rest */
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
    const k = Math.min((W * 0.7 + 2 * (books.length - 1)) / sumW, (window.innerHeight * 0.72) / maxH);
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

  let vx = 0, vaseMoved = false; // vase offset from its resting place, px
  let lean = 0, leanVel = 0; // lean of the last book (clockwise), rad
  let leaner = null; // the book that leans
  const jostle = new Map(books.map((b) => [b, { a: 0, v: 0 }])); // per-book, rad
  let geo = null, raf = 0, last = 0;
  let held = null; // the book being carried

  const order = () => [...shelf.children].filter((b) => b.offsetParent !== null);

  // the row's geometry, upright, in shelf coordinates (transforms ignored)
  function measure() {
    const row = order();
    const free = row.filter((b) => b !== held?.book);
    if (!free.length) { geo = null; leaner = null; return; }
    const lb = free[free.length - 1];
    const i = row.indexOf(lb);
    const prev = row[i - 1];
    const vw = vase.offsetWidth, vh = vase.offsetHeight, f = vaseFit();
    const vaseX = vase.offsetLeft - shelf.offsetLeft + vw * f.edge;
    if (leaner && leaner !== lb) { leaner.style.transform = ''; leaner.classList.remove('is-leaning'); }
    leaner = lb;
    lb.classList.add('is-leaning');
    geo = {
      // the leaning book pivots on its bottom-right corner, its foot kept
      // against the book before it
      base: prev ? prev.offsetLeft + prev.offsetWidth - 2 : lb.offsetLeft,
      w: lb.offsetWidth,
      right: lb.offsetLeft + lb.offsetWidth,
      // the vase's widest point, the row's end and the reach of a slide
      vaseX,
      contactH: Math.min(lb.offsetHeight * 0.96, Math.max(20, vh * (f.foot - f.contact))),
      maxSlide: Math.max(0, Math.min(vw * 0.8, 360)),
    };
  }

  const pivot = (t) => geo.base + geo.w / Math.cos(t);
  const reach = (t) => pivot(t) + geo.contactH * Math.tan(t);
  // the lean at which the book's face meets the vase
  function restingLean() {
    const wall = geo.vaseX + vx;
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
    if (geo && leaner) {
      const shift = pivot(lean) - geo.right;
      leaner.style.transform = lean > 1e-4 ? `translateX(${shift.toFixed(2)}px) rotate(${lean.toFixed(4)}rad)` : '';
      leaner.style.setProperty('--lean', `${lean.toFixed(4)}rad`);
    }
    for (const [b, j] of jostle) {
      const sp = spineOf.get(b);
      sp.style.transform = Math.abs(j.a) > 1e-4 ? `rotate(${j.a.toFixed(4)}rad)` : '';
    }
    vase.style.transform = geo && vx ? `translateX(${vx.toFixed(1)}px)` : '';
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
        lean = rest; leanVel = 0; // the vase pushes the book back up
      } else if (leanVel < 0) {
        lean += leanVel * dt; leanVel += GRAVITY * 0.9 * dt;
        if (lean < 0) { lean = 0; leanVel = 0; }
        moving = true;
      }
    }
    for (const j of jostle.values()) {
      if (Math.abs(j.a) < 1e-4 && Math.abs(j.v) < 1e-3) { j.a = 0; j.v = 0; continue; }
      // a heavy book: stiff, well damped, so it gives a little and settles
      // back without wobbling
      j.v += (-70 * j.a - 13 * j.v) * dt;
      j.a = Math.max(-0.06, Math.min(0.06, j.a + j.v * dt));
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
    vaseMoved = true;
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
    vaseMoved = true;
    slide(vx + (e.key === 'ArrowLeft' ? -24 : 24));
  });

  /* ---- brushing past the spines ---- */
  books.forEach((b) => {
    let lastX = null;
    const j = jostle.get(b);
    const near = (d) => {
      const row = [...shelf.children];
      return jostle.get(row[row.indexOf(b) + d]);
    };
    const brushing = (e) => wide.matches && e.pointerType === 'mouse' && !motion.reduced && !held;
    b.addEventListener('pointermove', (e) => {
      if (!brushing(e)) return;
      const dx = lastX === null ? 0 : e.clientX - lastX;
      lastX = e.clientX;
      if (Math.abs(dx) < 0.5) return;
      const push = Math.max(-1, Math.min(1, dx / 30)) * 0.24;
      j.v += push;
      const l = near(-1), r = near(1);
      if (l) l.v += push * 0.2;
      if (r) r.v += push * 0.2;
      wake();
    });
    b.addEventListener('pointerenter', (e) => {
      lastX = e.clientX;
      if (!brushing(e)) return;
      j.v += (e.movementX >= 0 ? 1 : -1) * 0.1;
      wake();
    });
    b.addEventListener('pointerleave', () => { lastX = null; });
    b.addEventListener('focusin', () => { if (wide.matches && !motion.reduced) { j.v += 0.12; wake(); } });
  });

  /* ---- phones: swiping the shelf sways the books ---- */
  // like moving a bookcase: the shelf slides, the tops lag behind and sway
  // back, each book a little differently
  const heft = new Map(books.map((b, i) => [b, 0.7 + ((i * 37) % 11) / 18]));
  let lastScroll = library.scrollLeft, lastT = 0;
  library.addEventListener('scroll', () => {
    const now = performance.now();
    const d = library.scrollLeft - lastScroll;
    lastScroll = library.scrollLeft;
    const dtS = Math.max(0.008, (now - (lastT || now - 16)) / 1000);
    lastT = now;
    if (wide.matches || motion.reduced || !d || held) return;
    const v = Math.max(-1, Math.min(1, d / dtS / 1500));
    for (const [b, j] of jostle) j.v += v * 0.05 * heft.get(b);
    wake();
  }, { passive: true });

  /* ---- tidying: lift a book out and put it back somewhere else ---- */
  // A book has to come up out of the row before it can move sideways, as
  // on a real shelf; while it is held above the row the other books shuffle
  // to make room where it would go down. The mouse picks a book up straight
  // away; a finger holds it for a moment first, so a swipe still scrolls.
  let justMoved = false;
  const LIFT = 0.55; // of the book's height before it clears its neighbours
  const flip = (moved) => {
    // books that changed place glide there from where they were
    for (const [b, r] of moved) {
      const n = b.getBoundingClientRect();
      const dx = r.left - n.left;
      if (Math.abs(dx) < 0.5 || b === held?.book || motion.reduced) continue;
      b.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
  };
  function pickUp(book, x, y) {
    const r = book.getBoundingClientRect();
    const h = book.offsetHeight;
    // phones: the scrolling row clips above itself, so it may only rise
    // into the room left over the books
    const room = wide.matches || fits.matches ? h * 1.4 : Math.max(24, r.top - library.getBoundingClientRect().top - 4);
    held = { book, x0: x, y0: y, homeL: r.left, lifted: false, dx: 0, dy: 0, room, need: Math.min(h * LIFT, room * 0.8) };
    book.classList.add('is-held');
    book.getAnimations().forEach((a) => a.cancel());
    section.querySelectorAll('.book.is-open').forEach((b) => b.classList.remove('is-open'));
    if (book === leaner) { book.style.transform = ''; lean = 0; leanVel = 0; } // it straightens in the hand
    measure();
    wake();
  }
  function carry(x, y) {
    const { book } = held;
    let dy = Math.max(-held.room, Math.min(0, y - held.y0));
    if (!held.lifted && -dy >= held.need) held.lifted = true;
    // until it clears the row it only slides up and down in its slot
    let dx = held.lifted ? x - held.x0 : 0;
    // over the row, find where it would go down and make room there
    if (held.lifted) {
      const row = order();
      const others = row.filter((b) => b !== book);
      const cx = held.homeL + dx + book.offsetWidth / 2;
      let idx = others.findIndex((b) => {
        const r = b.getBoundingClientRect();
        return cx < r.left + r.width / 2;
      });
      if (idx < 0) idx = others.length;
      const now = row.indexOf(book);
      if (idx !== now) {
        const before = new Map(row.map((b) => [b, b.getBoundingClientRect()]));
        const ref = others[idx] || null;
        if (ref) shelf.insertBefore(book, ref);
        else if (others.length) others[others.length - 1].after(book);
        const r = book.getBoundingClientRect();
        // keep it under the pointer from its new slot
        held.x0 += r.left - held.homeL;
        held.homeL = r.left;
        dx = x - held.x0;
        flip(before);
        measure();
        wake();
      }
    }
    held.dx = dx; held.dy = dy;
    book.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
  }
  function putDown() {
    const { book, dx, dy } = held;
    book.classList.remove('is-held');
    book.style.translate = '';
    if (!motion.reduced && (dx || dy)) {
      book.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.4,0,.6,1.25)' });
    }
    justMoved = Math.abs(dx) > 4 || Math.abs(dy) > 4;
    held = null;
    measure();
    wake();
  }
  // a book that was just carried is not also clicked open
  shelf.addEventListener('click', (e) => {
    if (justMoved) { e.preventDefault(); e.stopPropagation(); justMoved = false; }
  }, true);

  // mouse
  shelf.addEventListener('mousedown', (e) => {
    const book = e.target.closest('.book');
    if (!book || e.button !== 0 || e.target.closest('.book-card')) return;
    e.preventDefault();
    justMoved = false;
    let started = false;
    const sx = e.clientX, sy = e.clientY;
    const move = (ev) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        started = true;
        pickUp(book, sx, sy);
      }
      carry(ev.clientX, ev.clientY);
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      if (started) putDown();
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up, { once: true });
  });
  // touch: hold, then drag
  let pending = null;
  shelf.addEventListener('touchstart', (e) => {
    const book = e.target.closest('.book');
    if (!book || e.touches.length > 1 || e.target.closest('.book-card')) return;
    const t = e.touches[0];
    justMoved = false;
    pending = { x: t.clientX, y: t.clientY, timer: setTimeout(() => {
      if (!pending) return;
      pickUp(book, pending.x, pending.y);
      navigator.vibrate?.(12);
      pending = null;
    }, 380) };
  }, { passive: true });
  shelf.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (pending) {
      // moved before the hold: a swipe, so let it scroll
      if (Math.hypot(t.clientX - pending.x, t.clientY - pending.y) > 8) { clearTimeout(pending.timer); pending = null; }
      return;
    }
    if (!held) return;
    if (e.cancelable) e.preventDefault();
    carry(t.clientX, t.clientY);
  }, { passive: false });
  const endTouch = () => {
    if (pending) { clearTimeout(pending.timer); pending = null; }
    if (held) putDown();
  };
  shelf.addEventListener('touchend', endTouch);
  shelf.addEventListener('touchcancel', endTouch);
  shelf.addEventListener('contextmenu', (e) => { if (held || pending) e.preventDefault(); });

  /* ---- layout changes ---- */
  function relayout() {
    fit();
    books.forEach((b) => { b.style.transform = ''; });
    vase.style.transform = '';
    if (!wide.matches) {
      vx = 0; lean = 0; leanVel = 0; geo = null; leaner = null;
      books.forEach((b) => b.style.removeProperty('--lean'));
      paint();
      return;
    }
    measure();
    if (geo && !vaseMoved) {
      // at first the vase stands a little off, and the last book leans on it
      vx = Math.max(0, reach(REST_LEAN) - geo.vaseX);
      if (!lean) lean = REST_LEAN;
    }
    if (geo) vx = Math.min(vx, geo.maxSlide);
    wake();
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 120); });
  wide.addEventListener('change', relayout);
  fits.addEventListener('change', relayout);
  document.fonts?.ready.then(relayout);
  relayout();
}

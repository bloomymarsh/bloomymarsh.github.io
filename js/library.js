/**
 * library.js — Section 3: fifteen hand-drawn books (item 16) held up by the
 * flower vase, which works as a bookend.
 *
 * The spines are redrawn from traces of the bookshelf illustration
 * (js/traced.js). Seven carry real project titles, printed into a cleared
 * panel of the spine; ten are decorative.
 *
 * The shelf is a small physics world (matter.js, vendor/matter): books stand,
 * lean, fall and stack under gravity. Lift a book straight up out of the row
 * and it can be carried anywhere and put down, upright, leaning or lying on
 * other books; grab one low down and it can be pushed along the shelf
 * instead. A mouse picks a book up at once; a finger holds it for a moment
 * first, so a swipe still pans the row. One book leans in the middle of the
 * row to leave some room. On wide screens the vase stands on the shelf too:
 * it can be slid along, its orchids drawn over the books, but its body never
 * passes through them.
 */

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

  // phones: the cards live outside the (transformed) books so they can sit
  // fixed at the bottom of the screen; each shows while its book is open or
  // focused
  const phone = window.matchMedia('(max-width: 760px)');
  const cards = [...section.querySelectorAll('.book')].map((b) => [b, b.querySelector('.book-card')]).filter(([, c]) => c);
  const notes = Object.assign(document.createElement('div'), { className: 'book-notes' });
  section.append(notes);
  const sync = () => {
    for (const [b, c] of cards) c.classList.toggle('is-shown', phone.matches && (b.classList.contains('is-open') || b.matches(':focus-within')));
  };
  const place = () => {
    for (const [b, c] of cards) (phone.matches ? notes : b).append(c);
    sync();
  };
  phone.addEventListener('change', place);
  const mo = new window.MutationObserver(sync);
  cards.forEach(([b]) => {
    mo.observe(b, { attributes: true, attributeFilter: ['class'] });
    b.addEventListener('focusin', sync);
    b.addEventListener('focusout', () => setTimeout(sync));
  });
  place();
}

/* ------------------------------------------------------------------ */
/* Shelf physics                                                       */
/* ------------------------------------------------------------------ */

const SLANT = 0.34; // rad: the book that leans in the middle of the row
const STEP = 1000 / 120; // ms: fixed physics step
const GRAB_LOW = 0.25; // grabbing this far below a book's middle pushes it

function initShelfPhysics(section) {
  const M = window.Matter;
  const library = section.querySelector('.library');
  const shelf = section.querySelector('.shelf');
  const vase = section.querySelector('.vase');
  if (!M || !library || !shelf) return;
  library.classList.add('is-physical');
  const wide = window.matchMedia('(min-width: 900px)');
  const fits = window.matchMedia('(min-width: 761px)'); // narrower: the row pans sideways
  const books = [...shelf.querySelectorAll('.book')];
  const size = books.map((b) => [parseFloat(b.style.getPropertyValue('--w')) || 30, parseFloat(b.style.getPropertyValue('--h')) || 300]);
  const slantAt = Math.floor(books.length / 2) - 1;

  // the vase's body in its canvas (set by vase.js once it has loaded)
  const vaseFit = () => ({
    edge: parseFloat(vase?.dataset.edgeX) || 0.36,
    axis: parseFloat(vase?.dataset.footX) || 0.5,
    rim: parseFloat(vase?.dataset.rimY) || 0.6,
    foot: parseFloat(vase?.dataset.footY) || 0.99,
  });
  // the vase is grabbed by its body only; its orchids let the pointer through
  const vaseHit = vase ? Object.assign(document.createElement('div'), { className: 'vase-hit' }) : null;
  if (vaseHit) vase.append(vaseHit);

  let engine, bodies = [], vaseBody = null, W = 0, H = 0, k = 1, vw = 0, vh = 0, pan = 0;
  let raf = 0, last = 0, acc = 0, visible = true;
  let held = null; // { body, el, c: constraint, free, startX }

  /* ---- the world ---- */
  function build() {
    const vaseOn = vase && fits.matches;
    const sumW = size.reduce((a, [w]) => a + w, 0);
    const maxH = Math.max(...size.map(([, h]) => h));
    const LW = library.clientWidth;
    if (fits.matches) k = Math.min((LW * 0.68) / sumW, (window.innerHeight * 0.72) / maxH);
    else k = 1.05;
    H = maxH * k;
    const pad = fits.matches ? LW * 0.004 : 18;
    // phones: the row is longer than the screen, with room to spare
    W = fits.matches ? LW : sumW * k * 1.3 + pad * 2;
    library.style.setProperty('--k', k.toFixed(4));
    library.style.height = `${H.toFixed(1)}px`;
    shelf.style.width = `${W.toFixed(1)}px`;
    shelf.style.height = `${H.toFixed(1)}px`;

    engine = M.Engine.create({ positionIterations: 14, velocityIterations: 10, enableSleeping: true });
    engine.gravity.scale = 0.0035;
    const wall = { isStatic: true, friction: 0.9 };
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, H + 100, W * 4, 200, wall), // the shelf
      M.Bodies.rectangle(-100, H / 2 - 2000, 200, H + 4000, wall),
      M.Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 4000, wall),
    ]);

    // the row, left to right, with one book leaning in the middle
    let x = pad;
    bodies = books.map((el, i) => {
      const [w0, h0] = size[i];
      const w = w0 * k, h = h0 * k;
      const opts = { friction: 0.55, frictionStatic: 0.9, frictionAir: 0.025, restitution: 0, density: 0.0016, chamfer: { radius: Math.min(3, w * 0.08) }, sleepThreshold: 40 };
      let body;
      if (i === slantAt) {
        // leaning right: it stands on its bottom-right corner, its
        // bottom-left corner lifted, its right face on the next book
        const c = Math.cos(SLANT), s = Math.sin(SLANT);
        const cx = x + (w / 2) * c + (h / 2) * s, cy = H - ((w / 2) * s + (h / 2) * c);
        body = M.Bodies.rectangle(cx, cy - 0.5, w, h, opts);
        M.Body.setAngle(body, SLANT);
        const foot = cx + (w / 2) * c - (h / 2) * s; // bottom-right corner
        const hn = (size[i + 1]?.[1] ?? 0) * k;
        x = hn >= h * c ? cx + (w / 2) * c + (h / 2) * s : foot + hn * Math.tan(SLANT);
        x += 0.5;
      } else {
        body = M.Bodies.rectangle(x + w / 2, H - h / 2 - 0.5, w, h, opts);
        x += w - 0.5;
      }
      body.el = el;
      body.w = w; body.h = h;
      return body;
    });
    M.Composite.add(engine.world, bodies);

    vaseBody = null;
    if (vaseOn) {
      const f = vaseFit();
      vh = H * 1.45; vw = Math.max(LW * 0.34, vh * 0.78);
      const bw = Math.max(40, (f.axis - f.edge) * 2 * vw), bh = Math.max(40, (f.foot - f.rim) * vh);
      vaseBody = M.Bodies.rectangle(Math.min(W - bw / 2 - 4, x + 26 + bw / 2), H - bh / 2, bw, bh, { isStatic: true, friction: 0.9 });
      vaseBody.bw = bw; vaseBody.bh = bh;
      M.Composite.add(engine.world, vaseBody);
      vase.style.width = `${vw.toFixed(1)}px`;
      vase.style.height = `${vh.toFixed(1)}px`;
      Object.assign(vaseHit.style, { left: `${((f.axis * vw) - bw / 2).toFixed(1)}px`, top: `${(f.rim * vh).toFixed(1)}px`, width: `${bw.toFixed(1)}px`, height: `${bh.toFixed(1)}px` });
    } else if (vase) {
      vase.style.width = vase.style.height = vase.style.transform = '';
    }
    // let it settle before it is shown
    for (let n = 0; n < 240; n++) M.Engine.update(engine, STEP);
    for (const b of bodies) { M.Body.setVelocity(b, { x: 0, y: 0 }); M.Body.setAngularVelocity(b, 0); }
    pan = Math.min(pan, Math.max(0, W - library.clientWidth));
    paint();
  }

  /* ---- drawing ---- */
  function paint() {
    for (const b of bodies) {
      const { x, y } = b.position;
      b.el.style.transform = `translate(${(x - b.w / 2).toFixed(2)}px, ${(y - b.h / 2).toFixed(2)}px) rotate(${b.angle.toFixed(4)}rad)`;
      b.el.style.setProperty('--lean', `${b.angle.toFixed(4)}rad`);
    }
    if (vaseBody) {
      const f = vaseFit();
      vase.style.transform = `translate(${(vaseBody.position.x - f.axis * vw).toFixed(1)}px, ${(H - f.foot * vh).toFixed(1)}px)`;
    }
    shelf.style.translate = pan ? `${(-pan).toFixed(1)}px 0` : '';
  }

  function frame(now) {
    const dt = Math.min(50, now - (last || now));
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n++ < 8) {
      if (held) hold();
      M.Engine.update(engine, STEP);
      acc -= STEP;
    }
    if (panVel && !panning) {
      pan = clampPan(pan + panVel * dt);
      panVel *= Math.pow(0.004, dt / 1000);
      if (Math.abs(panVel) < 0.01) panVel = 0;
    }
    paint();
    const awake = bodies.some((b) => !b.isSleeping);
    if (visible && (awake || held || panVel)) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; acc = 0; }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* ---- carrying a book ---- */
  // where the pointer is, in shelf coordinates
  const toWorld = (cx, cy) => {
    const r = shelf.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  // a book must be lifted clear of the books beside it before it can move
  // sideways, as on a real shelf
  function cleared(b) {
    const bottom = Math.max(...b.vertices.map((v) => v.y));
    const xs = b.vertices.map((v) => v.x);
    const x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2;
    return bodies.every((o) => {
      if (o === b) return true;
      const ox = o.vertices.map((v) => v.x);
      if (Math.max(...ox) < x0 || Math.min(...ox) > x1) return true;
      return bottom <= Math.min(...o.vertices.map((v) => v.y)) + 2;
    });
  }
  function pickUp(el, cx, cy) {
    const body = bodies.find((b) => b.el === el);
    if (!body) return;
    const p = toWorld(cx, cy);
    // the grab point in the book's own frame
    const dx = p.x - body.position.x, dy = p.y - body.position.y;
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    const local = { x: dx * c - dy * s, y: dx * s + dy * c };
    const low = local.y > body.h * GRAB_LOW;
    const con = M.Constraint.create({ pointA: { ...p }, bodyB: body, pointB: { x: dx, y: dy }, stiffness: 0.12, damping: 0.12, length: 0 });
    M.Composite.add(engine.world, con);
    for (const b of bodies) M.Sleeping.set(b, false);
    held = { body, el, con, free: low, startX: p.x, pointer: { ...p } };
    el.classList.add('is-held');
    section.querySelectorAll('.book.is-open').forEach((b) => b.classList.remove('is-open'));
    wake();
  }
  function carry(cx, cy) {
    if (held) held.pointer = toWorld(cx, cy);
  }
  function hold() {
    if (!held.free && cleared(held.body)) held.free = true;
    const { pointer } = held;
    held.con.pointA.x = held.free ? pointer.x : held.startX;
    held.con.pointA.y = pointer.y;
    if (vaseBody) M.Sleeping.set(held.body, false);
  }
  function putDown() {
    if (!held) return;
    M.Composite.remove(engine.world, held.con);
    const v = held.body.velocity;
    const sp = Math.hypot(v.x, v.y);
    if (sp > 18) M.Body.setVelocity(held.body, { x: (v.x / sp) * 18, y: (v.y / sp) * 18 });
    held.el.classList.remove('is-held');
    held = null;
    wake();
  }

  /* ---- sliding the vase ---- */
  let vaseDrag = null;
  function slideVase(to) {
    if (!vaseBody) return;
    const half = vaseBody.bw / 2;
    let x = Math.max(half + 2, Math.min(W - half - 2, to));
    // it stops against the books rather than passing through them
    const dir = Math.sign(x - vaseBody.position.x);
    const y0 = H - vaseBody.bh, y1 = H;
    for (const b of bodies) {
      const ys = b.vertices.map((v) => v.y);
      if (Math.max(...ys) < y0 || Math.min(...ys) > y1) continue;
      const xs = b.vertices.map((v) => v.x);
      const bl = Math.min(...xs), br = Math.max(...xs);
      if (dir < 0 && br <= vaseBody.position.x - half + 1) x = Math.max(x, br + half);
      if (dir > 0 && bl >= vaseBody.position.x + half - 1) x = Math.min(x, bl - half);
    }
    M.Body.setPosition(vaseBody, { x, y: vaseBody.position.y });
    for (const b of bodies) M.Sleeping.set(b, false);
    wake();
  }
  if (vaseHit) {
    vaseHit.addEventListener('pointerdown', (e) => {
      if (!vaseBody || e.button > 0) return;
      e.preventDefault();
      vaseHit.setPointerCapture(e.pointerId);
      vaseDrag = { x: e.clientX, from: vaseBody.position.x };
      vase.classList.add('is-dragging');
    });
    vaseHit.addEventListener('pointermove', (e) => { if (vaseDrag) slideVase(vaseDrag.from + e.clientX - vaseDrag.x); });
    const end = () => { vaseDrag = null; vase.classList.remove('is-dragging'); };
    vaseHit.addEventListener('pointerup', end);
    vaseHit.addEventListener('pointercancel', end);
    vase.addEventListener('keydown', (e) => {
      if (!vaseBody || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      slideVase(vaseBody.position.x + (e.key === 'ArrowLeft' ? -24 : 24));
    });
  }

  /* ---- pointer input ---- */
  let justMoved = false;
  shelf.addEventListener('click', (e) => {
    if (justMoved) { e.preventDefault(); e.stopPropagation(); justMoved = false; }
  }, true);
  // mouse: drag a book
  shelf.addEventListener('mousedown', (e) => {
    const el = e.target.closest('.book');
    if (!el || e.button !== 0 || e.target.closest('.book-card')) return;
    e.preventDefault();
    justMoved = false;
    let started = false;
    const sx = e.clientX, sy = e.clientY;
    const move = (ev) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        started = true;
        justMoved = true;
        pickUp(el, sx, sy);
      }
      carry(ev.clientX, ev.clientY);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', () => {
      window.removeEventListener('mousemove', move);
      if (started) putDown();
    }, { once: true });
  });
  // touch: hold a book, then drag it; a swipe pans the row (phones)
  let touch = null, panning = false, panVel = 0;
  const clampPan = (v) => Math.max(0, Math.min(Math.max(0, W - library.clientWidth), v));
  library.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { touch = null; return; }
    const t = e.touches[0];
    const el = e.target.closest('.book');
    panVel = 0;
    justMoved = false;
    touch = { x: t.clientX, y: t.clientY, px: t.clientX, pt: performance.now(), axis: null, pan0: pan, timer: 0 };
    if (el && !e.target.closest('.book-card')) {
      touch.timer = setTimeout(() => {
        if (!touch || touch.axis) return;
        touch.axis = 'hold';
        justMoved = true;
        pickUp(el, touch.x, touch.y);
        navigator.vibrate?.(12);
      }, 380);
    }
  }, { passive: true });
  library.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const t = e.touches[0];
    if (touch.axis === 'hold') {
      if (e.cancelable) e.preventDefault();
      carry(t.clientX, t.clientY);
      return;
    }
    const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
    if (!touch.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      clearTimeout(touch.timer);
      touch.axis = Math.abs(dx) >= Math.abs(dy) && W > library.clientWidth ? 'x' : 'y';
    }
    if (touch.axis !== 'x') return; // a page scroll
    if (e.cancelable) e.preventDefault();
    panning = true;
    const now = performance.now();
    panVel = -(t.clientX - touch.px) / Math.max(8, now - touch.pt);
    touch.px = t.clientX; touch.pt = now;
    pan = clampPan(touch.pan0 - dx);
    paint();
  }, { passive: false });
  const endTouch = () => {
    if (!touch) return;
    clearTimeout(touch.timer);
    if (touch.axis === 'hold') putDown();
    if (touch.axis === 'x') { panning = false; wake(); }
    touch = null;
  };
  library.addEventListener('touchend', endTouch);
  library.addEventListener('touchcancel', endTouch);
  library.addEventListener('contextmenu', (e) => { if (held || touch?.timer) e.preventDefault(); });

  // a title card opens towards the middle of the screen
  books.forEach((el) => {
    const side = () => {
      const r = el.getBoundingClientRect(), vwp = document.documentElement.clientWidth;
      el.classList.toggle('card-l', r.left + r.width / 2 < 150);
      el.classList.toggle('card-r', r.left + r.width / 2 > vwp - 150);
    };
    el.addEventListener('pointerenter', side);
    el.addEventListener('focusin', side);
  });

  /* ---- layout ---- */
  let lastW = -1;
  function relayout(force) {
    const LW = library.clientWidth;
    if (!force && Math.abs(LW - lastW) < 2) return;
    lastW = LW;
    if (held) putDown();
    build();
    wake();
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => relayout(false), 150); });
  wide.addEventListener('change', () => relayout(true));
  fits.addEventListener('change', () => relayout(true));
  vase?.addEventListener('vase-ready', () => relayout(true));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(library);
  relayout(true);
}

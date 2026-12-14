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
const G = 0.0035; // gravity scale: px/ms² per unit of gravity
// the hand: a spring on the grab point, strong enough to lift a book and a
// little more, and well damped, so a heavy book follows slowly and never
// flies off
const HAND_K = 0.05; // spring, in weights per px
const HAND_MAX = 2.4; // strongest pull, in weights
const HAND_DAMP = 0.0016; // damping, per px/step of speed
const LEANING = 0.12; // rad: a book leaning this far can be pushed upright
const BOOK = { friction: 0.7, frictionStatic: 1.1, frictionAir: 0.045, restitution: 0, density: 0.004, slop: 0.02, sleepThreshold: 45 };

function initShelfPhysics(section) {
  const M = window.Matter;
  const library = section.querySelector('.library');
  const shelf = section.querySelector('.shelf');
  const vase = section.querySelector('.vase');
  if (!M || !library || !shelf) return;
  library.classList.add('is-physical');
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

  let engine, bodies = [], things = [], vaseBody = null, W = 0, H = 0, k = 1, vw = 0, vh = 0, pan = 0;
  let raf = 0, last = 0, acc = 0, visible = true;
  let held = null; // { body, el, local, client, free }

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

    engine = M.Engine.create({ positionIterations: 16, velocityIterations: 12, enableSleeping: true });
    engine.gravity.scale = G;
    const wall = { isStatic: true, friction: 0.9, frictionStatic: 1.2 };
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, H + 100, W * 4, 200, wall), // the shelf
      M.Bodies.rectangle(-100, H / 2 - 2000, 200, H + 4000, wall),
      M.Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 4000, wall),
    ]);

    // the row, left to right, each book just clear of the next, with one
    // leaning in the middle
    let x = pad;
    bodies = books.map((el, i) => {
      const [w0, h0] = size[i];
      const w = w0 * k, h = h0 * k;
      const opts = { ...BOOK, chamfer: { radius: Math.min(2.5, w * 0.06) } };
      let body;
      if (i === slantAt) {
        // leaning right: it stands on its bottom-right corner, its
        // bottom-left corner lifted, its right face on the next book
        const c = Math.cos(SLANT), s = Math.sin(SLANT);
        const cx = x + (w / 2) * c + (h / 2) * s, cy = H - ((w / 2) * s + (h / 2) * c);
        body = M.Bodies.rectangle(cx, cy - 0.3, w, h, opts);
        M.Body.setAngle(body, SLANT);
        const foot = cx + (w / 2) * c - (h / 2) * s; // bottom-right corner
        const hn = (size[i + 1]?.[1] ?? 0) * k;
        x = (hn >= h * c ? cx + (w / 2) * c + (h / 2) * s : foot + hn * Math.tan(SLANT)) + 0.6;
      } else {
        body = M.Bodies.rectangle(x + w / 2, H - h / 2 - 0.3, w, h, opts);
        x += w + 0.6;
      }
      body.el = el;
      body.w = w; body.h = h;
      return body;
    });
    M.Composite.add(engine.world, bodies);

    // the vase: heavy, bottom-weighted, it stays upright and is lifted to
    // be moved
    vaseBody = null;
    if (vaseOn) {
      const f = vaseFit();
      vh = H * 1.45; vw = Math.max(LW * 0.34, vh * 0.78);
      const bw = Math.max(40, (f.axis - f.edge) * 2 * vw), bh = Math.max(40, (f.foot - f.rim) * vh);
      vaseBody = M.Bodies.rectangle(Math.min(W - bw / 2 - 4, x + 26 + bw / 2), H - bh / 2 - 0.3, bw, bh, {
        friction: 0.6, frictionStatic: 1.0, frictionAir: 0.05, restitution: 0, density: 0.006, slop: 0.02, inertia: Infinity, sleepThreshold: 45,
      });
      vaseBody.el = vase; vaseBody.w = bw; vaseBody.h = bh; vaseBody.isVase = true;
      M.Composite.add(engine.world, vaseBody);
      vase.style.width = `${vw.toFixed(1)}px`;
      vase.style.height = `${vh.toFixed(1)}px`;
      Object.assign(vaseHit.style, { left: `${((f.axis * vw) - bw / 2).toFixed(1)}px`, top: `${(f.rim * vh).toFixed(1)}px`, width: `${bw.toFixed(1)}px`, height: `${bh.toFixed(1)}px` });
    } else if (vase) {
      vase.style.width = vase.style.height = vase.style.transform = '';
    }
    things = vaseBody ? [...bodies, vaseBody] : bodies;
    // let it settle before it is shown
    for (let n = 0; n < 240; n++) M.Engine.update(engine, STEP);
    for (const b of things) { M.Body.setVelocity(b, { x: 0, y: 0 }); M.Body.setAngularVelocity(b, 0); M.Sleeping.set(b, true); }
    pan = clampPan(pan);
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
      const { x, y } = vaseBody.position;
      vase.style.transform = `translate(${(x - f.axis * vw).toFixed(1)}px, ${(y + vaseBody.h / 2 - f.foot * vh).toFixed(1)}px)`;
    }
    shelf.style.translate = pan ? `${(-pan).toFixed(1)}px 0` : '';
  }

  function frame(now) {
    const dt = Math.min(50, now - (last || now));
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n++ < 8) {
      if (held) hand();
      M.Engine.update(engine, STEP);
      acc -= STEP;
    }
    if (panVel && !panning) {
      pan = clampPan(pan + panVel * dt);
      panVel *= Math.pow(0.004, dt / 1000);
      if (Math.abs(panVel) < 0.01) panVel = 0;
    }
    paint();
    const awake = things.some((b) => !b.isSleeping);
    if (visible && (awake || held || panVel)) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; acc = 0; }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const wakeAll = () => { for (const b of things) M.Sleeping.set(b, false); wake(); };

  /* ---- the hand ---- */
  const toWorld = (cx, cy) => {
    const r = shelf.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  const bounds = (b) => {
    const xs = b.vertices.map((v) => v.x), ys = b.vertices.map((v) => v.y);
    return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
  };
  // a book (or the vase) is clear once it is off the shelf and above
  // everything near it; until then it only goes up and down, whether or not
  // there is room beside it
  function cleared(b) {
    const me = bounds(b);
    if (me.b > H - 14) return false;
    return things.every((o) => {
      if (o === b) return true;
      const ob = bounds(o);
      if (ob.r < me.l - 30 || ob.l > me.r + 30) return true;
      return me.b <= ob.t + 2;
    });
  }
  // which sides something is right up against: books or the vase beside
  // it, within a few px (contacts flicker, so nearness is what counts)
  function pressed(b) {
    const side = { l: false, r: false };
    const me = bounds(b);
    for (const o of things) {
      if (o === b) continue;
      const ob = bounds(o);
      if (ob.b <= me.t + 2 || ob.t >= me.b - 2) continue; // above or below it
      if (ob.r >= me.l - 4 && ob.l < me.l) side.l = true;
      if (ob.l <= me.r + 4 && ob.r > me.r) side.r = true;
    }
    return side;
  }
  function hand() {
    const b = held.body;
    if (!held.free && (cleared(b) || (!b.isVase && Math.abs(b.angle) > LEANING))) held.free = true;
    const t = toWorld(held.client.x, held.client.y);
    // the grab point, where the hand holds it
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    const g = { x: b.position.x + held.local.x * c - held.local.y * s, y: b.position.y + held.local.x * s + held.local.y * c };
    const r = { x: g.x - b.position.x, y: g.y - b.position.y };
    const vg = { x: b.velocity.x - b.angularVelocity * r.y, y: b.velocity.y + b.angularVelocity * r.x };
    const weight = b.mass * G;
    let fx = weight * (HAND_K * (t.x - g.x)) - b.mass * HAND_DAMP * vg.x;
    let fy = weight * (HAND_K * (t.y - g.y)) - b.mass * HAND_DAMP * vg.y - weight; // and holds up its weight
    const f = Math.hypot(fx, fy), cap = weight * HAND_MAX;
    if (f > cap) { fx *= cap / f; fy *= cap / f; }
    // still in the row: the hand cannot shove the books beside it
    if (!held.free) {
      const side = pressed(b);
      fx = 0;
      // and nothing carries it on into them
      let vx = b.velocity.x * 0.5;
      if ((vx > 0 && side.r) || (vx < 0 && side.l)) vx = 0;
      M.Body.setVelocity(b, { x: vx, y: b.velocity.y });
    }
    M.Body.applyForce(b, g, { x: fx, y: fy });
    // a heavy book in the hand swings slowly
    M.Body.setAngularVelocity(b, b.angularVelocity * 0.94);
    // phones: carried to the edge of the screen, the row pans along
    if (!fits.matches) {
      const edge = 46, vwp = document.documentElement.clientWidth;
      const d = held.client.x < edge ? -(edge - held.client.x) : held.client.x > vwp - edge ? held.client.x - (vwp - edge) : 0;
      if (d) pan = clampPan(pan + d * 0.12);
    }
  }
  function pickUp(body, cx, cy) {
    if (!body) return;
    const p = toWorld(cx, cy);
    const dx = p.x - body.position.x, dy = p.y - body.position.y;
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    held = { body, el: body.el, local: { x: dx * c - dy * s, y: dx * s + dy * c }, client: { x: cx, y: cy }, free: false };
    body.el.classList.add('is-held');
    section.querySelectorAll('.book.is-open').forEach((b) => b.classList.remove('is-open'));
    wakeAll();
  }
  function carry(cx, cy) {
    if (held) held.client = { x: cx, y: cy };
  }
  function putDown() {
    if (!held) return;
    const b = held.body;
    // set down, not thrown
    const sp = Math.hypot(b.velocity.x, b.velocity.y);
    if (sp > 4) M.Body.setVelocity(b, { x: (b.velocity.x / sp) * 4, y: (b.velocity.y / sp) * 4 });
    M.Body.setAngularVelocity(b, Math.max(-0.05, Math.min(0.05, b.angularVelocity)));
    held.el.classList.remove('is-held');
    held = null;
    wakeAll();
  }
  const bodyOf = (target) => {
    if (vaseHit && target.closest('.vase-hit')) return vaseBody;
    const el = target.closest('.book');
    return el && bodies.find((b) => b.el === el);
  };

  /* ---- pointer input ---- */
  let justMoved = false;
  shelf.addEventListener('click', (e) => {
    if (justMoved) { e.preventDefault(); e.stopPropagation(); justMoved = false; }
  }, true);
  // mouse: drag a book or the vase
  library.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('.book-card')) return;
    const body = bodyOf(e.target);
    if (!body) return;
    e.preventDefault();
    justMoved = false;
    let started = false;
    const sx = e.clientX, sy = e.clientY;
    const move = (ev) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        started = true;
        justMoved = true;
        pickUp(body, sx, sy);
      }
      carry(ev.clientX, ev.clientY);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', () => {
      window.removeEventListener('mousemove', move);
      if (started) putDown();
    }, { once: true });
  });
  if (vase) {
    vase.addEventListener('keydown', (e) => {
      if (!vaseBody || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      // nudged along the shelf, if nothing is in the way
      const side = pressed(vaseBody), dir = e.key === 'ArrowLeft' ? -1 : 1;
      if ((dir < 0 && side.l) || (dir > 0 && side.r)) return;
      M.Body.setVelocity(vaseBody, { x: dir * 3, y: vaseBody.velocity.y });
      wakeAll();
    });
  }
  // touch: hold a book, then drag it; a swipe pans the row (phones)
  let touch = null, panning = false, panVel = 0;
  function clampPan(v) { return Math.max(0, Math.min(Math.max(0, W - library.clientWidth), v)); }
  library.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { touch = null; return; }
    const t = e.touches[0];
    const body = e.target.closest('.book-card') ? null : bodyOf(e.target);
    panVel = 0;
    justMoved = false;
    touch = { x: t.clientX, y: t.clientY, px: t.clientX, pt: performance.now(), axis: null, pan0: pan, timer: 0 };
    if (body) {
      touch.timer = setTimeout(() => {
        if (!touch || touch.axis) return;
        touch.axis = 'hold';
        justMoved = true;
        pickUp(body, touch.x, touch.y);
        navigator.vibrate?.(12);
      }, 420);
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
      if (Math.hypot(dx, dy) < 6) return;
      clearTimeout(touch.timer);
      touch.axis = Math.abs(dx) >= Math.abs(dy) * 0.8 && W > library.clientWidth ? 'x' : 'y';
      touch.x = t.clientX; touch.pan0 = pan; // pan from here, without a jump
    }
    if (touch.axis !== 'x') return; // a page scroll
    if (e.cancelable) e.preventDefault();
    panning = true;
    const now = performance.now();
    panVel = -(t.clientX - touch.px) / Math.max(8, now - touch.pt);
    touch.px = t.clientX; touch.pt = now;
    pan = clampPan(touch.pan0 - (t.clientX - touch.x));
    paint();
  }, { passive: false });
  const endTouch = () => {
    if (!touch) return;
    clearTimeout(touch.timer);
    if (touch.axis === 'hold') putDown();
    panning = false;
    if (touch.axis === 'x') wake();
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
  let lastW = -1, vaseSeen = false;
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
  fits.addEventListener('change', () => relayout(true));
  // the vase's measurements arrive once it has loaded
  vase?.addEventListener('vase-ready', () => { if (!vaseSeen) { vaseSeen = true; relayout(true); } });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(library);
  relayout(true);
}

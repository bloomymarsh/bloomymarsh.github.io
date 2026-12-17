/**
 * library.js — Section 3: fifteen hand-drawn books (item 16) held up by the
 * flower vase, which works as a bookend.
 *
 * The spines are redrawn from traces of the bookshelf illustration
 * (js/traced.js). Seven carry real project titles, printed into a cleared
 * panel of the spine; ten are decorative.
 *
 * The shelf is a small rigid-body world (matter.js, vendor/matter): every
 * book is a heavy body with its own size, mass, friction and inertia, under
 * gravity, resting on the shelf and on its neighbours. Nothing follows a
 * rule of its own: what a book can do comes from where it is held and what
 * is around it.
 *
 * The hand holds the very point that was grabbed, for as long as it is held:
 * it pulls that point towards the pointer with a firm, damped, limited force
 * (it can lift a book and slide it, but not shove a row of them), and grips
 * it against turning, a little more loosely than gravity and contact can
 * overcome. So a book held by its top swings a little below the hand, held
 * by its middle it stays steady, held by its foot it stays upright; slid
 * along an open shelf it drags on its foot, and wedged in the row it can
 * only come up and out. One book leans in the middle of the row to leave
 * some room. On wider screens the vase is on the shelf too, heavy and
 * bottom-weighted, its orchids swaying a little when it is moved.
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
const STEP = 1000 / 180; // ms: fixed physics step
const G = 0.0035; // gravity scale: px/ms² per unit of gravity
const BASE = 1000 / 60; // ms: matter.js's velocity unit
const BOOK = { friction: 0.6, frictionStatic: 1.3, frictionAir: 0.02, restitution: 0, density: 0.004, slop: 0.01, sleepThreshold: 60 };
// the hand
const REACH = 2 * Math.PI / 220; // rad/ms: it brings the grabbed point to the pointer in ~0.2 s, no overshoot
const LIFT = 1.7; // most it can lift, in weights of what it holds (it holds the weight, and a little more)
const PUSH = 0.8; // most it can push or pull sideways, in weights: enough to slide a book, not a row
const GRIP = 0.7; // grip against turning, in weight × height
const GRIP_MAX = 0.3; // most torque the grip gives, in weight × height: contact and gravity can win

function initShelfPhysics(section) {
  const M = window.Matter;
  const library = section.querySelector('.library');
  const shelf = section.querySelector('.shelf');
  const vase = section.querySelector('.vase');
  const computer = section.querySelector('.computer');
  const sign = section.querySelector('.moodle-sign');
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

  let engine, bodies = [], things = [], vaseBody = null, vasePot = null, at = { x: 0, y: 0 }, W = 0, H = 0, k = 1, vw = 0, vh = 0;
  let raf = 0, last = 0, acc = 0, visible = true;
  let held = null; // { body, el, local, client, angle0 }

  /* ---- the world ---- */
  function build() {
    const vaseOn = !!vase;
    const sumW = size.reduce((a, [w]) => a + w, 0);
    const maxH = Math.max(...size.map(([, h]) => h));
    const LW = library.clientWidth;
    // wide screens, as in the reference: the vase at the start of the row,
    // the retro computer at its end; phones: the vase after the books
    const left = fits.matches;
    if (vase) vase.dataset.side = left ? 'left' : 'right';
    if (fits.matches) k = Math.min((LW * (computer ? 0.56 : 0.68)) / sumW, (window.innerHeight * 0.72) / maxH);
    else k = 1.05;
    H = maxH * k;
    const pad = fits.matches ? LW * 0.004 : 18;
    // phones: the row is longer than the screen, with room to spare (and,
    // once the vase is placed, room for its orchids at the end)
    W = fits.matches ? LW : sumW * k * 1.3 + pad * 2;
    library.style.setProperty('--k', k.toFixed(4));
    library.style.height = `${H.toFixed(1)}px`;
    shelf.style.height = `${H.toFixed(1)}px`;

    engine = M.Engine.create({ positionIterations: 20, velocityIterations: 14, constraintIterations: 4, enableSleeping: true });
    engine.gravity.scale = G;

    // the vase's size (it is placed below, once the row is known)
    const f = vaseOn ? vaseFit() : null;
    if (vaseOn) {
      // on phones the same vase stands a little smaller beside the books, so
      // the whole arrangement fits on one screen, and its canvas is wider
      // (more of the scene, not bigger) so the sprays leaning right fit in it
      vh = H * (fits.matches ? 1.45 : 1.3);
      vw = fits.matches ? Math.max(LW * 0.34, vh * 0.78) : vh * 1.2;
    }
    const bw = vaseOn ? Math.max(40, (f.axis - f.edge) * 2 * vw) : 0;
    const bh = vaseOn ? Math.max(40, (f.foot - f.rim) * vh) : 0;
    const vaseX0 = pad + LW * 0.07 + bw / 2; // its centre, when it starts the row

    // the row, left to right, each book a hair clear of the next, with one
    // leaning in the middle
    let x = vaseOn && left ? vaseX0 + bw / 2 + 6 : pad;
    bodies = books.map((el, i) => {
      const [w0, h0] = size[i];
      const w = w0 * k, h = h0 * k;
      const opts = { ...BOOK, chamfer: { radius: Math.min(2, w * 0.05) } };
      let body;
      if (i === slantAt) {
        // leaning right: it stands on its bottom-right corner, its
        // bottom-left corner lifted, its right face on the next book
        const c = Math.cos(SLANT), s = Math.sin(SLANT);
        const cx = x + (w / 2) * c + (h / 2) * s, cy = H - ((w / 2) * s + (h / 2) * c);
        body = M.Bodies.rectangle(cx, cy - 0.2, w, h, opts);
        M.Body.setAngle(body, SLANT);
        const foot = cx + (w / 2) * c - (h / 2) * s; // bottom-right corner
        const hn = (size[i + 1]?.[1] ?? 0) * k;
        x = (hn >= h * c ? cx + (w / 2) * c + (h / 2) * s : foot + hn * Math.tan(SLANT)) + 0.4;
      } else {
        body = M.Bodies.rectangle(x + w / 2, H - h / 2 - 0.2, w, h, opts);
        x += w + 0.4;
      }
      body.el = el;
      body.w = w; body.h = h;
      return body;
    });
    M.Composite.add(engine.world, bodies);
    const rowEnd = x; // where the row of books ends

    // the vase: a heavy pot on a heavier foot, so it stands steady and only
    // tips when it is really pushed over
    vaseBody = vasePot = null;
    if (vaseOn) {
      // on the right it stands just past the last book; on phones the shelf
      // runs on far enough that its orchids, leaning right, are never cut off
      if (!fits.matches) W = Math.max(W, x + 26 + bw / 2 + (1 - f.axis) * vw + pad);
      const cx = left ? vaseX0 : Math.min(W - bw / 2 - 4, x + 26 + bw / 2);
      const footH = bh * 0.22;
      vasePot = M.Bodies.rectangle(cx, H - bh / 2 - 0.2, bw, bh, { density: 0.003 });
      const base = M.Bodies.rectangle(cx, H - footH / 2 - 0.2, bw * 0.96, footH, { density: 0.03 });
      vaseBody = M.Body.create({ parts: [vasePot, base], friction: 0.5, frictionStatic: 1.3, frictionAir: 0.02, restitution: 0, slop: 0.01, sleepThreshold: 60 });
      vaseBody.el = vase; vaseBody.w = bw; vaseBody.h = bh; vaseBody.isVase = true;
      M.Composite.add(engine.world, vaseBody);
      vase.style.width = `${vw.toFixed(1)}px`;
      vase.style.height = `${vh.toFixed(1)}px`;
      // the pot's centre, in the canvas: the vase turns about it
      vase.style.transformOrigin = `${(f.axis * vw).toFixed(1)}px ${((f.foot - (f.foot - f.rim) / 2) * vh).toFixed(1)}px`;
      Object.assign(vaseHit.style, { left: `${((f.axis * vw) - bw / 2).toFixed(1)}px`, top: `${(f.rim * vh).toFixed(1)}px`, width: `${bw.toFixed(1)}px`, height: `${bh.toFixed(1)}px` });
    } else if (vase) {
      vase.style.width = vase.style.height = vase.style.transform = '';
    }
    shelf.style.width = `${W.toFixed(1)}px`;
    const wall = { isStatic: true, friction: 0.6, frictionStatic: 1.3 };
    // the computer: it does not move; the books stop against its side
    if (computer && fits.matches) {
      const cw = Math.min(LW * 0.22, H * 1.25), cx0 = Math.min(W - pad - cw, rowEnd - cw * 0.1);
      Object.assign(computer.style, { width: `${cw.toFixed(1)}px`, height: `${cw.toFixed(1)}px`, transform: `translate(${cx0.toFixed(1)}px, ${(H - cw).toFixed(1)}px)` });
      M.Composite.add(engine.world, M.Bodies.rectangle(cx0 + cw * 0.13 + 50, H - cw * 0.4, 100, cw * 0.8, wall));
      // the "Go to my Moodle" sign hangs above it
      if (sign) {
        const sr = section.getBoundingClientRect(), lr = library.getBoundingClientRect();
        sign.style.left = `${(lr.left - sr.left + cx0 + cw / 2 - sign.offsetWidth / 2).toFixed(1)}px`;
        sign.style.top = `${(lr.top - sr.top + H - cw * 0.82 - sign.offsetHeight - 8).toFixed(1)}px`;
      }
    } else if (computer) {
      computer.style.width = computer.style.height = computer.style.transform = '';
      if (sign) sign.style.left = sign.style.top = '';
    }
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, H + 100, W * 4, 200, wall), // the shelf
      M.Bodies.rectangle(-100, H / 2 - 2000, 200, H + 4000, wall),
      M.Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 4000, wall),
    ]);
    things = vaseBody ? [...bodies, vaseBody] : bodies;
    // let it settle before it is shown
    for (let n = 0; n < 360; n++) M.Engine.update(engine, STEP);
    for (const b of things) { M.Body.setVelocity(b, { x: 0, y: 0 }); M.Body.setAngularVelocity(b, 0); M.Sleeping.set(b, true); }
    // phones: the scroller reaches up over the title, so a book lifted out
    // of the row is still in view; its padding and margin cancel out
    if (!fits.matches) {
      library.style.setProperty('--lift', '0px');
      const lift = Math.max(0, shelf.getBoundingClientRect().top - section.getBoundingClientRect().top);
      library.style.setProperty('--lift', `${lift.toFixed(1)}px`);
      library.style.height = `${(H + lift).toFixed(1)}px`;
    } else {
      library.style.removeProperty('--lift');
    }
    // the vase is placed from the corner of the box it sits in, which is
    // not the shelf's on phones (the scroller, padded above the shelf)
    at = vase && vase.offsetParent === shelf.offsetParent ? { x: shelf.offsetLeft, y: shelf.offsetTop } : { x: 0, y: 0 };
    paint();
  }

  /* ---- drawing ---- */
  let vaseVx = 0, edgeScroll = 0;
  function paint() {
    for (const b of bodies) {
      const { x, y } = b.position;
      b.el.style.transform = `translate(${(x - b.w / 2).toFixed(2)}px, ${(y - b.h / 2).toFixed(2)}px) rotate(${b.angle.toFixed(4)}rad)`;
      b.el.style.setProperty('--lean', `${b.angle.toFixed(4)}rad`);
    }
    if (vaseBody) {
      const f = vaseFit();
      const { x, y } = vasePot.position;
      const ox = f.axis * vw, oy = (f.foot - (f.foot - f.rim) / 2) * vh;
      vase.style.transform = `translate(${(x - ox + at.x).toFixed(1)}px, ${(y - oy + at.y).toFixed(1)}px) rotate(${vaseBody.angle.toFixed(4)}rad)`;
    }
  }

  function frame(now) {
    const dt = Math.min(50, now - (last || now));
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n++ < 12) {
      if (held) hand();
      keel();
      M.Engine.update(engine, STEP);
      acc -= STEP;
    }
    // phones: carried to the edge of the screen, the row scrolls along
    if (held && !fits.matches) {
      const edge = 46, vwp = document.documentElement.clientWidth;
      const d = held.client.x < edge ? -(edge - held.client.x) : held.client.x > vwp - edge ? held.client.x - (vwp - edge) : 0;
      if (d) { edgeScroll += d * 0.015 * dt; library.scrollLeft = Math.round(edgeScroll); }
      else edgeScroll = library.scrollLeft;
    }
    paint();
    // the orchids feel the pot's sideways acceleration (px/ms²), measured
    // over the frame; at rest, or barely moving, they are told nothing
    if (vaseBody && dt > 0) {
      const vx = M.Body.getVelocity(vaseBody).x / BASE;
      const ax = (vx - vaseVx) / Math.max(8, dt);
      vaseVx = vx;
      if (Math.abs(ax) > 2e-4) vase.dispatchEvent(new CustomEvent('vase-motion', { detail: { ax, g: G } }));
    }
    const awake = things.some((b) => !b.isSleeping);
    if (visible && (awake || held)) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; acc = 0; }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* ---- the vase's weighted foot ---- */
  // the vase carries its weight low in a rounded foot, like a weighted toy:
  // tipped and let go, it rocks back upright unless something holds it over
  function keel() {
    if (!vaseBody || vaseBody.isSleeping || held?.body === vaseBody) return;
    const weight = vaseBody.mass * G, k = weight * vaseBody.h * 0.9;
    // and the rocking dies away quickly, without swinging past upright
    const w = M.Body.getAngularVelocity(vaseBody) / BASE;
    vaseBody.torque += -k * Math.sin(vaseBody.angle) - 1.6 * Math.sqrt(k * vaseBody.inertia) * w;
  }

  /* ---- the hand ---- */
  const toWorld = (cx, cy) => {
    const r = shelf.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  // the grabbed point, in the world, and how fast it moves (px/ms)
  function grabPoint(b) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    const g = { x: b.position.x + held.local.x * c - held.local.y * s, y: b.position.y + held.local.x * s + held.local.y * c };
    const v = M.Body.getVelocity(b), w = M.Body.getAngularVelocity(b);
    const r = { x: g.x - b.position.x, y: g.y - b.position.y };
    return { g, v: { x: (v.x - w * r.y) / BASE, y: (v.y + w * r.x) / BASE }, w: w / BASE };
  }
  function hand() {
    const b = held.body;
    const weight = b.mass * G;
    const t = toWorld(held.client.x, held.client.y);
    const { g, v, w } = grabPoint(b);
    // a firm, critically damped pull on the grabbed point...
    let fx = b.mass * (REACH * REACH * (t.x - g.x) - 2 * REACH * v.x);
    let fy = b.mass * (REACH * REACH * (t.y - g.y) - 2 * REACH * v.y) - weight; // ...that also bears the weight
    // ...within what a hand can do: lift the book and a little more, slide
    // it, but not shove the books around it
    fx = Math.max(-PUSH * weight, Math.min(PUSH * weight, fx));
    fy = Math.max(-LIFT * weight, Math.min(0.4 * weight, fy));
    M.Body.applyForce(b, g, { x: fx, y: fy });
    // the grip: it holds the book's angle, loosely, and gives way to the
    // book's own weight and to whatever it presses against; the wrist
    // follows where the book has been turned
    // Held below its middle, the book stands on the hand like an inverted pendulum: gravity
    // tips it by weight × (how far below the middle) per radian, so the wrist stiffens by more than that.
    const below = Math.max(0, held.local.y);
    // a vase is held round its body, upright, and does not swing in the hand
    const firm = b.isVase ? 3 : 1;
    const kθ = firm * weight * (GRIP * b.h + 2.5 * below), cθ = 2 * Math.sqrt(kθ * b.inertia);
    const cap = firm * weight * (GRIP_MAX * b.h + below);
    const tq = -kθ * (b.angle - held.angle0) - cθ * w;
    b.torque += Math.max(-cap, Math.min(cap, tq));
    if (!b.isVase) held.angle0 += (b.angle - held.angle0) * 0.004;
  }
  function pickUp(body, cx, cy) {
    if (!body) return;
    const p = toWorld(cx, cy);
    const dx = p.x - body.position.x, dy = p.y - body.position.y;
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    held = { body, el: body.el, local: { x: dx * c - dy * s, y: dx * s + dy * c }, client: { x: cx, y: cy }, angle0: body.isVase ? 0 : body.angle };
    body.el.classList.add('is-held');
    section.querySelectorAll('.book.is-open').forEach((b) => b.classList.remove('is-open'));
    M.Sleeping.set(body, false);
    wake();
  }
  function carry(cx, cy) {
    if (held) held.client = { x: cx, y: cy };
  }
  function putDown() {
    if (!held) return;
    // let go: it is set down, not thrown
    const b = held.body, v = M.Body.getVelocity(b), sp = Math.hypot(v.x, v.y);
    if (sp > 3) M.Body.setVelocity(b, { x: (v.x / sp) * 3, y: (v.y / sp) * 3 });
    held.el.classList.remove('is-held');
    held = null;
    wake();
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
      // a nudge along the shelf: friction and whatever is beside it decide
      // how far it goes
      M.Sleeping.set(vaseBody, false);
      M.Body.applyForce(vaseBody, vaseBody.position, { x: (e.key === 'ArrowLeft' ? -1 : 1) * vaseBody.mass * G * 6, y: 0 });
      wake();
    });
  }
  // touch (phones): the row scrolls natively, sideways, and the page
  // scrolls up and down; a book held still for a moment is picked up, and
  // only then does a moving finger carry it instead of scrolling
  let touch = null;
  const cancelHold = () => { if (touch && touch.axis !== 'hold') { clearTimeout(touch.timer); touch.timer = 0; } };
  library.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { cancelHold(); touch = null; return; }
    const t = e.touches[0];
    const body = e.target.closest('.book-card') ? null : bodyOf(e.target);
    justMoved = false;
    touch = { x: t.clientX, y: t.clientY, sl: library.scrollLeft, axis: null, timer: 0 };
    if (body) {
      touch.timer = setTimeout(() => {
        if (!touch || touch.axis) return;
        touch.axis = 'hold';
        justMoved = true;
        edgeScroll = library.scrollLeft;
        pickUp(body, touch.x, touch.y);
        navigator.vibrate?.(12);
      }, 420);
    }
  }, { passive: true });
  library.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const t = e.touches[0];
    if (touch.axis === 'hold') {
      // carrying a book: the finger moves the book, not the page
      if (e.cancelable) e.preventDefault();
      carry(t.clientX, t.clientY);
      return;
    }
    // moved before the hold: a scroll, left to the browser
    if (!touch.axis && Math.hypot(t.clientX - touch.x, t.clientY - touch.y) >= 6) { cancelHold(); touch.axis = 'scroll'; }
  }, { passive: false });
  const endTouch = () => {
    if (!touch) return;
    clearTimeout(touch.timer);
    if (touch.axis === 'hold') putDown();
    touch = null;
  };
  library.addEventListener('touchend', endTouch);
  library.addEventListener('touchcancel', endTouch);
  // a scroll that has started is never turned into a pick-up (a touch that
  // only stops the row coasting is not one)
  library.addEventListener('scroll', () => { if (touch && Math.abs(library.scrollLeft - touch.sl) > 4) cancelHold(); }, { passive: true });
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
  vase?.addEventListener('vase-turned', () => relayout(true));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(library);
  relayout(true);
  // read-only view of the world, for checking the physics from tests
  Object.defineProperty(library, 'shelfWorld', { value: () => ({ engine, bodies, vaseBody, H, W, held }) });
}

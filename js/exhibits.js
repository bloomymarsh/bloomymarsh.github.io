/**
 * exhibits.js — Section 2: six game projects shown through one ornate frame
 * (items 13–15). One frame holds every project: swiping or dragging it
 * sideways slides the next project's media through it (with a slower inner
 * layer for parallax) while the museum label and CTAs cross-fade; past the
 * last project it comes back round to the first.
 */
import { svgEl, makePen, rectPts, ellipsePts, motion } from './sketch.js';

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

export function initExhibits(section) {
  const wrap = section.querySelector('.exhibits');
  const exhibits = [...section.querySelectorAll('.exhibit')];
  const count = exhibits.length;
  const counter = section.querySelector('[data-exhibit-index]');
  const desktop = window.matchMedia('(min-width: 900px)');

  drawInterstice(section.querySelector('[data-illustration="interstice"]'));

  // YouTube: load the player only when asked
  section.querySelectorAll('.yt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.yt}?autoplay=1&rel=0`;
      iframe.title = 'YouTube interview with Michael Cennamo';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      btn.replaceWith(iframe);
      iframe.focus();
    });
  });

  /* ---- state ---- */
  // One frame holds every project, on every screen. A sideways swipe or
  // drag slides the next project's media through it — with a slower inner layer
  // for parallax — while its museum label cross-fades. Past the last project
  // it comes back round to the first.
  let active = -1, inView = false;
  const panes = exhibits.map((ex) => ex.querySelector('.media-pane'));
  const videos = exhibits.map((ex) => ex.querySelector('video'));
  const frameBox = section.querySelector('.frame-box');
  const overFrame = (x, y) => {
    const r = frameBox.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  // one dot per project, so visitors can tell how many the frame holds; a dot jumps to its project
  const dots = exhibits.map((ex, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gallery-dot';
    b.setAttribute('aria-label', `${ex.querySelector('h3').textContent} (${i + 1} of ${count})`);
    b.addEventListener('click', () => goTo(target + mod(i - target + count / 2) - count / 2));
    return b;
  });
  section.querySelector('[data-exhibit-dots]')?.append(...dots);

  let pos = 0, target = 0, from = 0, t0 = 0, anim = 0, lockUntil = 0, wheelAcc = 0, wheelT = 0;
  const DUR = 720;

  const mod = (k) => ((k % count) + count) % count;
  // positions run on past the last exhibit (6 → back to 1), so each pane's
  // offset is wrapped to the nearest copy: the first exhibit slides in after
  // the last one rather than rewinding through all of them
  function paint(p) {
    panes.forEach((pane, i) => {
      const off = mod(i - p + count / 2) - count / 2;
      pane.style.setProperty('--offset', off.toFixed(4));
    });
  }
  function tick(now) {
    const t = clamp01((now - t0) / DUR);
    pos = from + (target - from) * smooth(smooth(t));
    paint(pos);
    if (t < 1) { anim = requestAnimationFrame(tick); return; }
    anim = 0;
    pos = target = mod(target); // settle back into 0…count-1
    paint(pos);
  }
  function goTo(k) {
    if (k === target && anim) return;
    target = k;
    setActive(mod(k));
    if (motion.reduced) { pos = target = mod(k); paint(pos); return; }
    from = pos; t0 = performance.now();
    if (!anim) anim = requestAnimationFrame(tick);
  }

  function setActive(k) {
    if (k === active) return;
    active = k;
    exhibits.forEach((ex, i) => ex.classList.toggle('is-active', i === k));
    if (counter) counter.textContent = String(k + 1);
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === k)));
    playVideos();
  }

  // a sideways swipe, drag or trackpad scroll changes project on every
  // screen; the projects wrap round both ways
  function step(dir, e) {
    e?.preventDefault();
    if (performance.now() < lockUntil) return true;
    lockUntil = performance.now() + DUR * 0.85;
    goTo(target + dir);
    return true;
  }
  /* desktop: while the stage holds still, the label rises over the title
     until it hides it */
  const stage = section.querySelector('.exhibits-stage');
  const head = section.querySelector('.gallery-head');
  const info0 = exhibits[0].querySelector('.exhibit-info');
  let cover = 1, lift = 0;
  function measureLift() {
    if (!desktop.matches) { stage.style.removeProperty('--lift'); lift = 0; return; }
    const applied = cover * lift;
    const t = head.getBoundingClientRect();
    lift = Math.max(0, info0.getBoundingClientRect().top + applied - (t.top - 14));
    stage.style.setProperty('--lift', `${lift.toFixed(1)}px`);
  }
  function updateCover() {
    if (!desktop.matches) { cover = 1; stage.style.removeProperty('--cover'); return; }
    const extra = section.offsetHeight - window.innerHeight;
    cover = extra > 0 ? Math.max(0, Math.min(1, -section.getBoundingClientRect().top / extra)) : 1;
    stage.style.setProperty('--cover', cover.toFixed(4));
  }
  /* phones: once the frame has slid over the title, the title goes */
  const frame0 = exhibits[0].querySelector('.frame-box');
  function updateHead() {
    if (desktop.matches) { head.classList.remove('is-gone'); return; }
    const covered = frame0.getBoundingClientRect().top <= head.getBoundingClientRect().top + 2;
    head.classList.toggle('is-gone', covered);
  }
  const onScroll = () => { updateCover(); updateHead(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { measureLift(); onScroll(); });
  desktop.addEventListener('change', () => { measureLift(); onScroll(); });
  document.fonts?.ready.then(() => { measureLift(); onScroll(); });
  measureLift(); onScroll();

  // trackpads: a sideways scroll over the stage changes project; an
  // up-and-down one scrolls the page
  wrap.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const d = e.deltaX, dir = Math.sign(d);
    if (!dir) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelT > 260) wheelAcc = 0; // a new gesture
    wheelT = now;
    wheelAcc += d * (e.deltaMode === 1 ? 32 : 1);
    if (Math.abs(wheelAcc) >= 50) { wheelAcc = 0; step(dir, e); }
  }, { passive: false });

  // a sideways swipe (touch) or drag (mouse) over the frame or its label
  // pulls the media with it and, on release, moves to the next or previous
  // project; a mostly vertical swipe is left to scroll the page (the stage
  // is touch-action: pan-y)
  let drag = null, dragged = false;
  const frameW = () => frameBox.getBoundingClientRect().width || 1;
  const pull = (dx) => Math.max(-0.9, Math.min(0.9, dx / frameW()));
  function dragStart(x, y) { drag = { x, y, axis: null, dx: 0 }; }
  function dragMove(x, y, e) {
    if (!drag) return;
    const dx = drag.x - x, dy = drag.y - y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) * 0.7 ? 'x' : 'y';
    }
    if (drag.axis !== 'x') return; // a page scroll
    if (e.cancelable) e.preventDefault();
    drag.dx = dx;
    if (!anim && !motion.reduced) paint(pos + pull(dx));
  }
  function dragEnd() {
    if (!drag || drag.axis !== 'x') { drag = null; return; }
    const { dx } = drag;
    drag = null;
    dragged = true;
    if (Math.abs(dx) >= Math.min(40, frameW() * 0.12)) {
      lockUntil = 0;
      if (!anim && !motion.reduced) pos += pull(dx); // carry on from the drag
      step(Math.sign(dx));
    } else if (!anim) {
      // too short: slide back
      from = pos + pull(dx); t0 = performance.now(); target = pos;
      if (!motion.reduced) anim = requestAnimationFrame(tick); else paint(pos);
    }
  }
  wrap.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { drag = null; return; }
    dragStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  wrap.addEventListener('touchmove', (e) => dragMove(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
  wrap.addEventListener('touchend', dragEnd);
  wrap.addEventListener('touchcancel', dragEnd);
  // mouse: drag the frame itself (the label's links stay clickable)
  wrap.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !overFrame(e.clientX, e.clientY)) return;
    e.preventDefault(); // no image drag or text selection
    dragged = false;
    dragStart(e.clientX, e.clientY);
    const move = (ev) => dragMove(ev.clientX, ev.clientY, ev);
    const up = () => { window.removeEventListener('mousemove', move); dragEnd(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up, { once: true });
  });
  // a drag that ends on a link is not a click
  wrap.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); dragged = false; } }, true);

  function playVideos() {
    videos.forEach((v, i) => {
      if (!v) return;
      if (inView && i === active) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    });
  }

  new IntersectionObserver(([e]) => { inView = e.isIntersecting; playVideos(); }, { threshold: 0.1 }).observe(wrap);
  if (motion.reduced) videos.forEach((v) => v && v.removeAttribute('loop'));

  paint(0);
  setActive(0);

  /* ---- buttons, keyboard focus ---- */
  section.querySelector('[data-exhibit-prev]')?.addEventListener('click', () => goTo(target - 1));
  section.querySelector('[data-exhibit-next]')?.addEventListener('click', () => goTo(target + 1));
  exhibits.forEach((ex, i) => ex.addEventListener('focusin', () => {
    if (i !== mod(target)) goTo(i);
  }));
}

/* ------------------------------------------------------------------ */
/* Interstice: wordless picture cards and feeling stickers             */
/* ------------------------------------------------------------------ */

function drawInterstice(host) {
  if (!host) return;
  const svg = svgEl('svg', { viewBox: '0 0 640 360', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, host);
  svgEl('rect', { width: 640, height: 360, fill: '#fbfaf6' }, svg);
  const g = svgEl('g', { class: 'boil' }, svg);
  const cards = [
    { a: -16, face: 'happy', tint: '#fde3b8' },
    { a: -5, face: 'sad', tint: '#cfe4f3' },
    { a: 6, face: 'worried', tint: '#e7e0f2' },
    { a: 17, face: 'calm', tint: '#d9ecd0' },
  ];
  const pivot = [320, 470];
  cards.forEach((c, i) => {
    const rad = (c.a * Math.PI) / 180;
    const rot = (x, y) => {
      const dx = x - pivot[0], dy = y - pivot[1];
      return [pivot[0] + dx * Math.cos(rad) - dy * Math.sin(rad), pivot[1] + dx * Math.sin(rad) + dy * Math.cos(rad)];
    };
    const p = makePen(g, { map: rot, seed: 900 + i, amp: 1.1, step: 8 });
    const x = 262, y = 92, w = 116, h = 168;
    p.shape(rectPts(x, y, w, h), { closed: true, fill: '#fffefb' });
    p.shape(rectPts(x + 10, y + 10, w - 20, h - 20), { closed: true, fill: c.tint, cls: 'ink faint' });
    const cx = x + w / 2, cy = y + 74;
    p.shape(ellipsePts(cx, cy, 34, 34, 28), { closed: true, fill: '#fffefb' });
    const eye = (ex, ey, kind) => {
      if (kind === 'closed') p.shape([[ex - 6, ey], [ex, ey + 4], [ex + 6, ey]]);
      else p.shape(ellipsePts(ex, ey, 2.6, 2.6, 8), { closed: true, fill: '#1f1e1c' });
    };
    if (c.face === 'happy') { eye(cx - 12, cy - 8); eye(cx + 12, cy - 8); p.shape([[cx - 15, cy + 8], [cx, cy + 19], [cx + 15, cy + 8]]); }
    if (c.face === 'sad') {
      eye(cx - 12, cy - 6); eye(cx + 12, cy - 6);
      p.shape([[cx - 13, cy + 17], [cx, cy + 10], [cx + 13, cy + 17]]);
      p.shape([[cx + 15, cy], [cx + 12, cy + 9], [cx + 16, cy + 11], [cx + 18, cy + 7]], { closed: true, fill: '#8ec5ea' });
    }
    if (c.face === 'worried') {
      eye(cx - 12, cy - 4); eye(cx + 12, cy - 4);
      p.shape([[cx - 18, cy - 17], [cx - 8, cy - 14]]); p.shape([[cx + 8, cy - 14], [cx + 18, cy - 17]]);
      p.shape([[cx - 14, cy + 14], [cx - 7, cy + 10], [cx, cy + 14], [cx + 7, cy + 10], [cx + 14, cy + 14]]);
    }
    if (c.face === 'calm') { eye(cx - 12, cy - 6, 'closed'); eye(cx + 12, cy - 6, 'closed'); p.shape([[cx - 10, cy + 10], [cx, cy + 15], [cx + 10, cy + 10]]); }
    // a little scene line at the bottom of each card
    p.shape([[x + 18, y + 138], [x + 40, y + 128], [x + 62, y + 136], [x + 96, y + 126]], { cls: 'ink faint' });
  });

  // stickers
  const s = makePen(g, { seed: 950, amp: 0.9, step: 6 });
  // sun
  s.shape(ellipsePts(92, 92, 26, 26, 22), { closed: true, fill: '#fbd36b' });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    s.line(92 + Math.cos(a) * 34, 92 + Math.sin(a) * 34, 92 + Math.cos(a) * 46, 92 + Math.sin(a) * 46);
  }
  // rain cloud
  s.shape([[500, 112], [494, 92], [512, 78], [532, 82], [546, 68], [570, 74], [578, 92], [592, 100], [586, 118]], { closed: true, fill: '#e6eef4' });
  for (const [x, y] of [[516, 132], [540, 140], [564, 132]]) s.line(x, y, x - 5, y + 14);
  // heart
  s.shape([[110, 296], [82, 266], [86, 246], [104, 246], [110, 258], [116, 246], [134, 246], [138, 266]], { closed: true, fill: '#f4a3a0' });
  // star
  const star = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 11 : 26;
    star.push([548 + Math.cos(a) * r, 270 + Math.sin(a) * r]);
  }
  s.shape(star, { closed: true, fill: '#f7c45a' });
  // little house
  s.shape([[200, 334], [200, 302], [222, 284], [244, 302], [244, 334]], { closed: true, fill: '#fffefb' });
  s.shape(rectPts(216, 314, 12, 20), { closed: true });
}

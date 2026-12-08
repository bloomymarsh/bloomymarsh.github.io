/**
 * exhibits.js — Section 2: six game projects shown through one ornate frame
 * (items 13–15). On wide screens the gallery is sticky: scrolling slides each
 * project's media through the frame (with a slower inner layer for parallax)
 * while the museum label and CTAs cross-fade. On small screens every exhibit
 * gets its own frame and the projects simply stack.
 */
import { svgEl, makePen, rectPts, ellipsePts, motion } from './sketch.js';
import { drawFrame } from './art.js';

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

export function initExhibits(section) {
  const wrap = section.querySelector('.exhibits');
  const exhibits = [...section.querySelectorAll('.exhibit')];
  const count = exhibits.length;
  const counter = section.querySelector('[data-exhibit-index]');
  const desktop = window.matchMedia('(min-width: 900px)');

  // grand frame for every exhibit (only the first is shown on desktop)
  exhibits.forEach((ex, i) => {
    const host = ex.querySelector('.frame-art');
    const svg = svgEl('svg', { viewBox: '0 0 1000 620', preserveAspectRatio: 'none', class: 'boil' }, host);
    const pen = makePen(svg, { seed: 500 + (i === 0 ? 0 : i), amp: 1.5, step: 10 });
    drawFrame(pen, 'ornate', 40, 40, 920, 540, { a: 14, b: 30, orn: 34, bevel: 7, frameFill: 'none', paper: null });
  });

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

  /* ---- scroll-driven state ---- */
  let active = -1, inView = false, raf = 0;
  const panes = exhibits.map((ex) => ex.querySelector('.media-pane'));
  const videos = exhibits.map((ex) => ex.querySelector('video'));

  function progress() {
    const r = wrap.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const raw = clamp01(-r.top / Math.max(1, total)) * (count - 1);
    const i = Math.min(count - 2, Math.floor(raw));
    const f = raw - i;
    // hold each exhibit still for most of its scroll span, then glide
    return i + smooth(clamp01((f - 0.3) / 0.4));
  }

  function setActive(k) {
    if (k === active) return;
    active = k;
    exhibits.forEach((ex, i) => ex.classList.toggle('is-active', i === k));
    if (counter) counter.textContent = String(k + 1);
    playVideos();
  }

  function update() {
    raf = 0;
    if (!desktop.matches) return;
    const p = motion.reduced ? Math.round(progress()) : progress();
    panes.forEach((pane, i) => pane.style.setProperty('--offset', (i - p).toFixed(4)));
    setActive(Math.round(p));
  }
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };

  function playVideos() {
    videos.forEach((v, i) => {
      if (!v) return;
      const shouldPlay = desktop.matches ? inView && i === active : v.dataset.visible === '1';
      if (shouldPlay) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    });
  }

  new IntersectionObserver(([e]) => { inView = e.isIntersecting; playVideos(); }, { threshold: 0.1 }).observe(wrap);
  const vio = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.dataset.visible = e.isIntersecting ? '1' : '0';
    playVideos();
  }, { threshold: 0.35 });
  videos.forEach((v) => v && vio.observe(v));
  if (motion.reduced) videos.forEach((v) => v && v.removeAttribute('loop'));

  function layoutMode() {
    if (desktop.matches) {
      active = -1;
      update();
    } else {
      panes.forEach((p) => p.style.removeProperty('--offset'));
      exhibits.forEach((ex) => ex.classList.add('is-active'));
      active = -1;
      playVideos();
    }
  }
  desktop.addEventListener('change', layoutMode);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  layoutMode();

  /* ---- jump to an exhibit (buttons, keyboard focus) ---- */
  function goTo(k) {
    k = Math.max(0, Math.min(count - 1, k));
    if (!desktop.matches) { exhibits[k].scrollIntoView({ behavior: motion.reduced ? 'auto' : 'smooth' }); return; }
    const r = wrap.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const top = window.scrollY + r.top + (k / (count - 1)) * total;
    window.scrollTo({ top, behavior: motion.reduced ? 'auto' : 'smooth' });
  }
  section.querySelector('[data-exhibit-prev]')?.addEventListener('click', () => goTo(active - 1));
  section.querySelector('[data-exhibit-next]')?.addEventListener('click', () => goTo(active + 1));
  exhibits.forEach((ex, i) => ex.addEventListener('focusin', () => {
    if (desktop.matches && i !== active) goTo(i);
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

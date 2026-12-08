/**
 * library.js — Section 3: fifteen hand-drawn books (item 16).
 * Seven carry real project titles on their spines; eight are decorative and
 * keep the squiggly spine patterns. Each spine is drawn with the same pen as
 * the rest of the museum, with a top and side face for a little depth.
 */
import { svgEl, makePen, rectPts, ellipsePts, spiralPts } from './sketch.js';

export function initLibrary(section) {
  section.querySelectorAll('.book').forEach((book, i) => drawBook(book, i));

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

function drawBook(book, i) {
  const w = parseFloat(getComputedStyle(book).getPropertyValue('--w')) || 50;
  const h = parseFloat(getComputedStyle(book).getPropertyValue('--h')) || 300;
  const spine = book.querySelector('.spine');
  const titled = !!book.querySelector('.spine-title');
  const d = 6; // depth of the visible top / side faces
  const svg = svgEl('svg', { class: 'spine-art', viewBox: `0 ${-d} ${w + d} ${h + d}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', style: `width: calc(100% + ${d}px * var(--k)); height: calc(100% + ${d}px * var(--k)); top: calc(${-d}px * var(--k))` }, null);
  spine.prepend(svg);
  const pen = makePen(svg, { seed: 300 + i * 17, amp: 0.7, step: 7 });

  // faces: top (pages), side, spine
  pen.shape([[0, 0], [d, -d], [w + d, -d], [w, 0]], { closed: true, fill: '#ecebe5' });
  pen.shape([[w, 0], [w + d, -d], [w + d, h - d], [w, h]], { closed: true, fill: '#e3e1da' });
  pen.shape(rectPts(0, 0, w, h), { closed: true, fill: '#fbfaf6' });

  const art = book.dataset.art || 'lines';
  const band = (y) => { pen.line(2, y, w - 2, y + 0.6, { amp: 0.5 }); pen.line(2, y + 4, w - 2, y + 4.4, { amp: 0.5 }); };
  const cx = w / 2;

  if (titled) {
    band(h * 0.06); band(h * 0.92);
    // label plate behind the title
    pen.shape(rectPts(w * 0.14, h * 0.13, w * 0.72, h * 0.74), { closed: true, cls: 'ink faint', fill: 'none' });
    if (art === 'ornate') {
      pen.shape(spiralPts(cx - 6, h * 0.035, 4, 1.1, 1, 0, 16));
      pen.shape(spiralPts(cx + 6, h * 0.035, 4, 1.1, -1, Math.PI, 16));
      pen.shape([[cx - 7, h * 0.965], [cx, h * 0.95], [cx + 7, h * 0.965], [cx, h * 0.98]], { closed: true });
    }
    return;
  }

  switch (art) {
    case 'swirl': {
      band(h * 0.05);
      for (let y = h * 0.16; y < h * 0.84; y += w * 1.05) pen.shape(spiralPts(cx, y + w * 0.4, w * 0.34, 1.6, i % 2 ? 1 : -1, 0, 30));
      band(h * 0.92);
      break;
    }
    case 'dots': {
      pen.line(cx, h * 0.08, cx, h * 0.3);
      for (let y = h * 0.36; y < h * 0.9; y += 22) pen.shape(ellipsePts(cx, y, Math.min(7, w * 0.22), Math.min(7, w * 0.22), 12), { closed: true });
      band(h * 0.93);
      break;
    }
    case 'wave': {
      band(h * 0.06);
      for (const x of [w * 0.32, w * 0.68]) {
        const pts = [];
        for (let y = h * 0.14; y <= h * 0.86; y += 6) pts.push([x + Math.sin(y * 0.18 + x) * w * 0.12, y]);
        pen.shape(pts, { amp: 0.4, step: 4 });
      }
      band(h * 0.9);
      break;
    }
    case 'ornate':
    case 'bands':
    case 'lines':
    default: {
      band(h * 0.05);
      const n = Math.max(2, Math.round(w / 12));
      for (let k = 0; k < n; k++) {
        const x = (w / (n + 1)) * (k + 1);
        const pts = [];
        const y0 = h * (0.18 + 0.1 * ((k * 7 + i) % 3) / 3), y1 = h * (0.82 - 0.08 * ((k * 5 + i) % 4) / 4);
        for (let y = y0; y <= y1; y += 5) pts.push([x + Math.sin(y * 0.35 + k) * 2.2, y]);
        pen.shape(pts, { amp: 0.35, step: 3 });
      }
      band(h * 0.9);
    }
  }
}

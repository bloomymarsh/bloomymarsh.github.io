/**
 * library.js — Section 3: fifteen hand-drawn books (item 16).
 * The spines are vector traces of the hand-drawn bookshelf illustration
 * (assets/img/books/*.svg). Seven carry real project titles, printed into a
 * cleared panel of the spine; eight are decorative.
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

// Portfolio Visitor Analytics: in-page events for one page view.
// Sends section views, scroll milestones, active time and the exit point to collect.php in batches.
(() => {
  const el = document.getElementById('bm-analytics');
  if (!el) return;
  const cfg = JSON.parse(el.textContent);
  let queue = [];
  const push = (t, v = 0, s = 0, c = 0) => queue.push({ t, v, s, c });
  const flush = () => {
    if (!queue.length) return;
    const body = new FormData();
    body.append('sesskey', cfg.sesskey);
    body.append('pageview', cfg.pageview);
    body.append('events', JSON.stringify(queue.splice(0, 40)));
    navigator.sendBeacon(cfg.url, body);
  };

  // Sections: counted once, after one has filled half its own height, or half the screen
  // for very tall sections, for 1.5 s.
  let lastSection = 0;
  const timers = new Map();
  const seen = new Set();
  const sections = document.querySelectorAll('li.course-section[data-id]');
  const io = 'IntersectionObserver' in window && new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = +e.target.dataset.id;
      if (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= innerHeight * 0.5) {
        lastSection = id;
        if (!seen.has(id) && !timers.has(id)) timers.set(id, setTimeout(() => {
          seen.add(id); push('section_view', 0, id);
        }, 1500));
      } else { clearTimeout(timers.get(id)); timers.delete(id); }
    }
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1] });
  if (io) sections.forEach((s) => io.observe(s));

  // Scroll milestones, once each per page view.
  const marks = [25, 50, 75, 90, 100];
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    setTimeout(() => {
      ticking = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const pct = max <= 0 ? 100 : (scrollY / max) * 100;
      while (marks.length && pct >= marks[0] - 0.5) push('scroll_depth', marks.shift());
    }, 250);
  };
  addEventListener('scroll', onScroll, { passive: true });

  // Active time: the tab is visible and there was input in the last 60 s.
  let lastInput = Date.now(), active = 0;
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'])
    addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
  setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastInput < 60000) active++;
  }, 1000);
  const takeActive = () => { if (active > 0) { push('engagement', active); active = 0; } };

  // Link-out resources open outside the site: only the click is known.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href*="/mod/url/view.php"]');
    const id = a && +new URL(a.href).searchParams.get('id');
    if (id) { push('activity_view', 1, 0, id); takeActive(); flush(); }
  }, true);

  setInterval(() => { takeActive(); flush(); }, 15000);
  addEventListener('pagehide', () => {
    takeActive();
    if (sections.length) push('course_exit', 0, lastSection);
    flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { takeActive(); flush(); }
  });
  onScroll();
})();

/**
 * Cloudflare Worker: one domain, two servers.
 *
 *   /projects/...  → the Moodle server (MOODLE_ORIGIN, e.g. https://moodle-origin.example.net)
 *   everything else → GitHub Pages (the portfolio), unchanged
 *
 * Route it on the custom domain (e.g. "www.example.com/*"). Moodle must have
 * $CFG->wwwroot = 'https://www.example.com/projects' and $CFG->reverseproxy = true
 * (see moodle/DEPLOY.md). Cookies need no rewriting: the browser only ever sees
 * the custom domain, and Moodle scopes its session cookie to /projects/.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/projects') return Response.redirect(`${url.origin}/projects/${url.search}`, 301);
    if (!url.pathname.startsWith('/projects/')) return fetch(request);

    const origin = new URL(env.MOODLE_ORIGIN);
    const target = new URL(url.pathname + url.search, origin);
    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', 'https');
    return fetch(new Request(target, { method: request.method, headers, body: request.body, redirect: 'manual' }));
  },
};

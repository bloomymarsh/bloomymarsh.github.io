/**
 * Cloudflare Worker in front of the project library (Moodle).
 *
 *   /projects/...   → the Moodle server (MOODLE_ORIGIN), with the shared ORIGIN_KEY header
 *   anything else   → PORTFOLIO_URL when set (a workers.dev address: send people to the portfolio),
 *                     otherwise passed on unchanged (a custom domain whose other paths are GitHub Pages)
 *
 * Variables: MOODLE_ORIGIN (e.g. https://203-0-113-7.sslip.io), PORTFOLIO_URL (optional),
 * secret ORIGIN_KEY (printed by moodle/deploy/install-server.sh). Moodle has
 * $CFG->wwwroot = '<this Worker's address>/projects' and $CFG->reverseproxy = true.
 * Cookies need no rewriting: the browser only ever sees this address, and Moodle scopes its
 * session cookie to /projects/.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/projects') return Response.redirect(`${url.origin}/projects/${url.search}`, 301);
    if (!url.pathname.startsWith('/projects/')) {
      return env.PORTFOLIO_URL ? Response.redirect(env.PORTFOLIO_URL, 302) : fetch(request);
    }
    if (!env.MOODLE_ORIGIN || !env.ORIGIN_KEY) {
      return new Response('The project library is not online yet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '3600' } });
    }

    const target = new URL(url.pathname + url.search, env.MOODLE_ORIGIN);
    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', 'https');
    headers.set('X-Origin-Key', env.ORIGIN_KEY);
    return fetch(new Request(target, { method: request.method, headers, body: request.body, redirect: 'manual', duplex: 'half' }));
  },
};

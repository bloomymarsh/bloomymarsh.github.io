/**
 * Cloudflare Worker in front of the project library (Moodle).
 *
 *   /projects/...   → Moodle
 *   /__origin/gcp, /__origin/render, /__origin/default
 *                   → test switch: sends this browser's requests to one server (cookie), then /projects/
 *   anything else   → PORTFOLIO_URL (send people to the portfolio)
 *
 * Two Moodle servers can be configured:
 *   - gcp:    MOODLE, a Workers VPC Service binding to the Cloudflare Tunnel on the Google Cloud
 *             server. Nginx there listens only on the server itself, so this is the only way in.
 *   - render: MOODLE_ORIGIN (the old Render address) with the secret ORIGIN_KEY header. Kept as
 *             the rollback until the Google Cloud server is verified.
 * DEFAULT_ORIGIN ('gcp' or 'render') picks the server for everyone; the test switch overrides it
 * for one browser. Cutover and rollback are a change of DEFAULT_ORIGIN.
 *
 * Moodle has $CFG->wwwroot = 'https://<this Worker's address>/projects' and $CFG->sslproxy = true.
 * The Host header is the public address, so Moodle's own address checks and cookies just work.
 *
 * Nothing here is cached: Workers Caching is off unless turned on in the Worker settings, and
 * neither the VPC binding nor the Render fetch goes through Cloudflare's cache.
 */
const SWITCH = /^\/__origin\/(gcp|render|default)$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const choice = url.pathname.match(SWITCH);
    if (choice) {
      const value = choice[1] === 'default' ? '' : choice[1];
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${url.origin}/projects/`,
          'Set-Cookie': `bm_origin=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${value ? 86400 : 0}`,
          'Cache-Control': 'no-store',
        },
      });
    }
    if (url.pathname === '/projects') return Response.redirect(`${url.origin}/projects/${url.search}`, 301);
    if (!url.pathname.startsWith('/projects/')) {
      return Response.redirect(env.PORTFOLIO_URL || 'https://bloomymarsh.github.io/', 302);
    }

    const headers = new Headers(request.headers);
    // The visitor's address, set here and never taken from the visitor: Moodle trusts this header
    // for rate limits and logs, so a visitor must not be able to choose it.
    headers.delete('X-Real-IP');
    headers.delete('Client-IP');
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
    headers.set('X-Forwarded-Proto', 'https');
    headers.set('X-Forwarded-Host', url.host);
    const init = { method: request.method, headers, body: request.body, redirect: 'manual', duplex: 'half' };

    const picked = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)bm_origin=(gcp|render)/)?.[1]
      || env.DEFAULT_ORIGIN || (env.MOODLE ? 'gcp' : 'render');
    if (picked === 'gcp' && env.MOODLE) {
      // A VPC Service always connects to the host and port it was set up with; the URL host only
      // fills in the Host header.
      return env.MOODLE.fetch(new Request(`http://${url.host}${url.pathname}${url.search}`, init));
    }
    if (picked === 'render' && env.MOODLE_ORIGIN && env.ORIGIN_KEY) {
      headers.set('X-Origin-Key', env.ORIGIN_KEY);
      return fetch(new Request(new URL(url.pathname + url.search, env.MOODLE_ORIGIN), init));
    }
    return new Response('The project library is not online yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '3600', 'Cache-Control': 'no-store' },
    });
  },
};

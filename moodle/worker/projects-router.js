/**
 * Cloudflare Worker in front of the project library (Moodle).
 *
 *   /projects/...   → Moodle on the Google Cloud server
 *   anything else   → PORTFOLIO_URL (send people to the portfolio)
 *
 * MOODLE is a Workers VPC Service binding to the Cloudflare Tunnel on the Google Cloud server.
 * Nginx there listens only on the server itself, so this binding is the only way in.
 *
 * Moodle has $CFG->wwwroot = 'https://<this Worker's address>/projects' and $CFG->sslproxy = true.
 * The Host header is the public address, so Moodle's own address checks and cookies just work.
 *
 * Nothing here is cached: Workers Caching is off unless turned on in the Worker settings, and the
 * VPC binding does not go through Cloudflare's cache.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/projects') return Response.redirect(`${url.origin}/projects/${url.search}`, 301);
    if (!url.pathname.startsWith('/projects/')) {
      return Response.redirect(env.PORTFOLIO_URL || 'https://bloomymarsh.github.io/', 302);
    }
    if (!env.MOODLE) {
      return new Response('The project library is not online yet.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '3600', 'Cache-Control': 'no-store' },
      });
    }

    const headers = new Headers(request.headers);
    // The visitor's address, set here and never taken from the visitor: Moodle trusts this header
    // for rate limits and logs, so a visitor must not be able to choose it.
    headers.delete('X-Real-IP');
    headers.delete('Client-IP');
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
    headers.set('X-Forwarded-Proto', 'https');
    headers.set('X-Forwarded-Host', url.host);
    // A VPC Service always connects to the host and port it was set up with; the URL host only
    // fills in the Host header.
    return env.MOODLE.fetch(new Request(`http://${url.host}${url.pathname}${url.search}`,
      { method: request.method, headers, body: request.body, redirect: 'manual', duplex: 'half' }));
  },
};

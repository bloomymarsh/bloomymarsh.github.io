import worker from './projects-router.js';
// Run: node moodle/worker/projects-router.test.mjs
import assert from 'node:assert/strict';
const seen = [];
const MOODLE = { fetch: async (r) => { seen.push([r.url, r.headers.get('host') ?? new URL(r.url).host, r.headers.get('x-forwarded-for'), r.headers.get('x-real-ip')]); return new Response('gcp'); } };
const req = (p, h = {}) => new Request('https://projects.bloomymarsh.workers.dev' + p, { headers: { 'CF-Connecting-IP': '203.0.113.5', 'X-Forwarded-For': '6.6.6.6', 'X-Real-IP': '6.6.6.6', ...h } });
const env = { MOODLE };
assert.equal(await (await worker.fetch(req('/projects/x?a=1'), env)).text(), 'gcp');
assert.deepEqual(seen.pop(), ['http://projects.bloomymarsh.workers.dev/projects/x?a=1', 'projects.bloomymarsh.workers.dev', '203.0.113.5', null]);
assert.equal((await worker.fetch(req('/projects/'), {})).status, 503);
assert.equal((await worker.fetch(req('/'), env)).headers.get('location'), 'https://bloomymarsh.github.io/');
assert.equal((await worker.fetch(req('/__origin/render'), env)).status, 302); // old test switch: now just the portfolio redirect
assert.equal((await worker.fetch(req('/projects'), env)).status, 301);
console.log('worker unit checks: all passed');

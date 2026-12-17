/**
 * Smoke test for the static site: every local file referenced from index.html
 * (src, href, poster, srcset, importmap, CSS url()) and every relative JS import
 * must exist, ids referenced by href="#…"/aria attributes must exist, and
 * external links opened in a new tab must carry rel="noopener".
 *   node check-site.mjs
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const problems = [];
// /projects/ is the project library (Moodle), routed to its own server on the live domain
const local = (u) => u && !/^(https?:|mailto:|data:|#|\/\/|\/projects\/)/.test(u);
const check = (from, u) => {
  const file = path.resolve(path.dirname(from), decodeURI(u.split(/[?#]/)[0]));
  if (!existsSync(file)) problems.push(`${path.relative(root, from)} → missing ${u}`);
};

const index = path.join(root, 'index.html');
for (const m of html.matchAll(/\b(?:src|href|poster|data-src)="([^"]+)"/g)) if (local(m[1])) check(index, m[1]);
for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) check(index, part.trim().split(/\s+/)[0]);
const importmap = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if (importmap) for (const u of Object.values(JSON.parse(importmap[1]).imports)) check(index, u);

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) problems.push(`missing #${m[1]}`);
for (const m of html.matchAll(/aria-(?:describedby|labelledby|controls)="([^"]+)"/g))
  for (const id of m[1].split(/\s+/)) if (!ids.has(id)) problems.push(`aria reference to missing #${id}`);
for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) if (!/rel="[^"]*noopener/.test(m[0])) problems.push(`no rel=noopener: ${m[0]}`);

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
for (const f of walk(path.join(root, 'js')).filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:import\s[^'"]*?from\s*|import\s*\(\s*)['"](\.[^'"]+)['"]/g)) check(f, m[1]);
  for (const m of src.matchAll(/['"`]((?:\.\.\/|\.\/)?assets\/[^'"`$]+)['"`]/g)) check(index, m[1].replace(/^\.\.\//, ''));
}
for (const f of walk(path.join(root, 'css')))
  for (const m of readFileSync(f, 'utf8').matchAll(/url\(["']?([^"')]+)["']?\)/g)) if (local(m[1])) check(f, m[1]);

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('check-site: all references resolve');

/**
 * Prepares the bookend models (js/vase.js):
 *
 *   node process-vase.mjs <vase.glb> <orchid/scene.gltf> <outDir>
 *
 *  • "VASE (PBR free model)" by SHARK FIN — a tilted scan: its long axis is
 *    found by PCA and turned to +Y (mouth up).
 *  • "Orchid flower" by Lassi Kaukonen — 1.2 M vertices of unshared
 *    triangles: normals are dropped (recomputed at runtime), vertices welded,
 *    then simplified with meshoptimizer.
 * Both: one mesh, textures at most 1024 px WebP. Both CC BY 4.0 (Sketchfab).
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, join, flatten, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import path from 'node:path';

const [vasePath, orchidPath, outDir] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: node process-vase.mjs <vase.glb> <orchid/scene.gltf> <outDir>');
  process.exit(1);
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

async function slim(inp, ratio, error) {
  const doc = await io.read(inp);
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('NORMAL', null);
  await doc.transform(dedup(), flatten(), join(), weld({ tolerance: 0.0002 }),
    simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }),
    prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 80 }));
  return doc;
}

/** Turn the mesh's principal axis to +Y and centre it. */
function standUp(doc) {
const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
const accs = [...new Set(prims.map((p) => p.getAttribute('POSITION')))];
let n = 0; const c = [0, 0, 0];
for (const a of accs) for (let i = 0; i < a.getCount(); i++) { const v = a.getElement(i, []); c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; n++; }
c.forEach((_, k) => (c[k] /= n));
const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
for (const a of accs) for (let i = 0; i < a.getCount(); i++) { const v = a.getElement(i, []).map((x, k) => x - c[k]); for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) C[r][s] += v[r] * v[s]; }
let e = [0.3, 0.9, 0.2];
for (let it = 0; it < 200; it++) { const ne = C.map((row) => row[0] * e[0] + row[1] * e[1] + row[2] * e[2]); const L = Math.hypot(...ne); e = ne.map((x) => x / L); }
// rotation taking e to +Y (Rodrigues)
const y = [0, 1, 0];
const ax = [e[1] * y[2] - e[2] * y[1], e[2] * y[0] - e[0] * y[2], e[0] * y[1] - e[1] * y[0]];
const s = Math.hypot(...ax), co = e[1];
const k = s > 1e-9 ? ax.map((x) => x / s) : [1, 0, 0];
const ang = Math.atan2(s, co);
const rot = (v) => { const [x, yy, z] = v; const cs = Math.cos(ang), sn = Math.sin(ang); const d = k[0] * x + k[1] * yy + k[2] * z;
  const cr = [k[1] * z - k[2] * yy, k[2] * x - k[0] * z, k[0] * yy - k[1] * x];
  return [x * cs + cr[0] * sn + k[0] * d * (1 - cs), yy * cs + cr[1] * sn + k[1] * d * (1 - cs), z * cs + cr[2] * sn + k[2] * d * (1 - cs)]; };
for (const a of accs) for (let i = 0; i < a.getCount(); i++) a.setElement(i, rot(a.getElement(i, []).map((x, kk) => x - c[kk])));
for (const nd of doc.getRoot().listNodes()) { nd.setMatrix([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]); }
console.log('axis', e.map((x) => x.toFixed(3)).join(','));
}

const vase = await slim(vasePath, 0.3, 0.002);
standUp(vase);
await io.write(path.join(outDir, 'vase.glb'), vase);
await io.write(path.join(outDir, 'orchid.glb'), await slim(orchidPath, 0.08, 0.01));

/**
 * Turns the full-body animal models into lightweight "specimen heads" for the
 * Home section's display table.
 *
 *   node process-models.mjs <rhino.glb> <tiger.gltf> <ram.glb> <outDir>
 *
 * For every animal:
 *  1. Every vertex is skinned into its bind pose (three.js convention), so all
 *     work happens in one world space.
 *  2. The mesh is clipped with an oblique plane through the neck. Triangles
 *     that cross the plane are split, so the cut edge is clean, and the cut is
 *     capped with a separate dark "mount plate" material.
 *  3. Rigged models keep only the neck → head joint subtree. Weights on removed
 *     joints are folded into the neck joint, and the idle animation is reduced
 *     to the kept joints and damped so the head barely moves.
 *  4. The unrigged ram gets the minimum rig: a neck joint and a head joint,
 *     with a short, slow look-around clip.
 *  5. Each head is rotated to face +Z and scaled to the same overall size
 *     (largest bounding-box side = 1), centred on the origin.
 *  6. Textures are downscaled and re-encoded as JPEG; tangents, extra UV sets
 *     and unused materials are dropped.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import * as THREE from 'three';
import path from 'node:path';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const V = (a) => new THREE.Vector3().fromArray(a);

const [rhinoPath, tigerPath, ramPath, outDir] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: node process-models.mjs <rhino.glb> <tiger.gltf> <ram.glb> <outDir>');
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* Source extraction                                                    */
/* ------------------------------------------------------------------ */

function readSource(doc) {
  const root = doc.getRoot();
  // biggest primitive is the animal's body
  let best = null;
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      const n = prim.getAttribute('POSITION').getCount();
      if (!best || n > best.n) best = { n, node, prim, skin: node.getSkin() };
    }
  }
  const { node, prim, skin } = best;
  const pos = prim.getAttribute('POSITION').getArray();
  const nrm = prim.getAttribute('NORMAL').getArray();
  const uv = prim.getAttribute('TEXCOORD_0').getArray();
  const idx = prim.getIndices().getArray();
  const count = pos.length / 3;
  const meshWorld = new THREE.Matrix4().fromArray(node.getWorldMatrix());

  const P = new Float32Array(count * 3);
  const N = new Float32Array(count * 3);
  let J = null, W = null, joints = null, jointWorld = null;

  if (skin) {
    joints = skin.listJoints();
    const ibm = skin.getInverseBindMatrices().getArray();
    jointWorld = joints.map((j) => new THREE.Matrix4().fromArray(j.getWorldMatrix()));
    const B = joints.map((j, i) =>
      jointWorld[i].clone().multiply(new THREE.Matrix4().fromArray(ibm, i * 16)).multiply(meshWorld));
    J = prim.getAttribute('JOINTS_0').getArray();
    W = prim.getAttribute('WEIGHTS_0').getArray();
    const M = new THREE.Matrix4(), tmp = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (let i = 0; i < count; i++) {
      M.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = W[i * 4 + k];
        if (!w) continue;
        tmp.copy(B[J[i * 4 + k]]);
        for (let e = 0; e < 16; e++) M.elements[e] += tmp.elements[e] * w;
      }
      v.fromArray(pos, i * 3).applyMatrix4(M).toArray(P, i * 3);
      nm.getNormalMatrix(M);
      v.fromArray(nrm, i * 3).applyMatrix3(nm).normalize().toArray(N, i * 3);
    }
  } else {
    const nm = new THREE.Matrix3().getNormalMatrix(meshWorld), v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.fromArray(pos, i * 3).applyMatrix4(meshWorld).toArray(P, i * 3);
      v.fromArray(nrm, i * 3).applyMatrix3(nm).normalize().toArray(N, i * 3);
    }
  }
  return { doc, prim, skin, joints, jointWorld, P, N, UV: uv, J, W, idx, count };
}

/* ------------------------------------------------------------------ */
/* Plane clipping with caps                                             */
/* ------------------------------------------------------------------ */

function clip(src, planePoint, planeNormal, keepComponent) {
  const n = planeNormal.clone().normalize();
  const d0 = n.dot(planePoint);
  const out = { P: [], N: [], UV: [], J: [], W: [], idx: [], cap: [] };
  const skinned = !!src.J;
  const map = new Int32Array(src.count).fill(-1);
  const dist = (i) => n.x * src.P[i * 3] + n.y * src.P[i * 3 + 1] + n.z * src.P[i * 3 + 2] - d0;
  const D = new Float32Array(src.count);
  for (let i = 0; i < src.count; i++) D[i] = dist(i);

  const push = (p, nn, uv, j, w) => {
    out.P.push(...p); out.N.push(...nn); out.UV.push(...uv);
    if (skinned) { out.J.push(...j); out.W.push(...w); }
    return out.P.length / 3 - 1;
  };
  const get = (arr, i, s) => Array.from(arr.subarray(i * s, i * s + s));
  const keepV = (i) => {
    if (map[i] < 0) map[i] = push(get(src.P, i, 3), get(src.N, i, 3), get(src.UV, i, 2),
      skinned ? get(src.J, i, 4) : null, skinned ? get(src.W, i, 4) : null);
    return map[i];
  };
  const edgeCache = new Map();
  const cutV = (a, b) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (edgeCache.has(key)) return edgeCache.get(key);
    const t = D[a] / (D[a] - D[b]);
    const L = (arr, s) => get(arr, a, s).map((x, k) => x + (arr[b * s + k] - x) * t);
    const nn = V(L(src.N, 3)).normalize().toArray();
    const inside = D[a] >= 0 ? a : b; // skin data from the kept endpoint
    const id = push(L(src.P, 3), nn, L(src.UV, 2),
      skinned ? get(src.J, inside, 4) : null, skinned ? get(src.W, inside, 4) : null);
    edgeCache.set(key, id);
    return id;
  };

  const segs = []; // [entryVertex, exitVertex] along the cut
  for (let t = 0; t < src.idx.length; t += 3) {
    const tri = [src.idx[t], src.idx[t + 1], src.idx[t + 2]];
    const ins = tri.map((i) => D[i] >= 0);
    if (ins.every(Boolean)) { out.idx.push(...tri.map(keepV)); continue; }
    if (!ins.some(Boolean)) continue;
    const poly = [];
    let exit = -1, entry = -1;
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3];
      const ia = D[a] >= 0, ib = D[b] >= 0;
      if (ia) poly.push(keepV(a));
      if (ia !== ib) {
        const c = cutV(a, b);
        poly.push(c);
        if (ia) exit = c; else entry = c;
      }
    }
    for (let k = 1; k + 1 < poly.length; k++) out.idx.push(poly[0], poly[k], poly[k + 1]);
    if (exit >= 0 && entry >= 0) segs.push([entry, exit]);
  }

  // Drop stray pieces (legs, shoulders) that also fall on the kept side.
  dropComponents(out, keepComponent);

  // Cap: weld cut vertices by position and walk the loops.
  const q = (i) => out.P.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 1e4)).join(',');
  const live = new Set(out.idx);
  const weld = new Map(), rep = new Map();
  const wid = (i) => { const k = q(i); if (!weld.has(k)) { weld.set(k, weld.size); rep.set(weld.get(k), i); } return weld.get(k); };
  const next = new Map();
  for (const [a, b] of segs) if (live.has(a) && live.has(b)) next.set(wid(a), wid(b));
  const seen = new Set();
  const capTris = [];
  const capVerts = [];
  const pushCap = (i) => {
    capVerts.push(i);
    return capVerts.length - 1;
  };
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let cur = start;
    while (cur !== undefined && !seen.has(cur)) { seen.add(cur); loop.push(rep.get(cur)); cur = next.get(cur); }
    if (loop.length < 3) continue;
    const c = new THREE.Vector3();
    loop.forEach((i) => c.add(V(out.P.slice(i * 3, i * 3 + 3))));
    c.divideScalar(loop.length);
    const ci = pushCap({ center: c, from: loop[0] });
    const ids = loop.map(pushCap);
    for (let k = 0; k < ids.length; k++) capTris.push(ci, ids[k], ids[(k + 1) % ids.length]);
  }
  // Cap vertex data, normal = -n (facing out of the kept volume).
  const cap = { P: [], N: [], J: [], W: [], idx: [] };
  for (const v of capVerts) {
    const from = typeof v === 'number' ? v : v.from;
    const p = typeof v === 'number' ? out.P.slice(from * 3, from * 3 + 3) : v.center.toArray();
    cap.P.push(...p); cap.N.push(-n.x, -n.y, -n.z);
    if (skinned) { cap.J.push(...out.J.slice(from * 4, from * 4 + 4)); cap.W.push(...out.W.slice(from * 4, from * 4 + 4)); }
  }
  // Make sure the cap faces outwards.
  if (capTris.length) {
    const a = V(cap.P.slice(capTris[0] * 3, capTris[0] * 3 + 3));
    let area = new THREE.Vector3();
    for (let t = 0; t < capTris.length; t += 3) {
      const b = V(cap.P.slice(capTris[t + 1] * 3, capTris[t + 1] * 3 + 3)).sub(a);
      const c2 = V(cap.P.slice(capTris[t + 2] * 3, capTris[t + 2] * 3 + 3)).sub(a);
      area.add(b.cross(c2));
    }
    if (area.dot(n) > 0) for (let t = 0; t < capTris.length; t += 3) [capTris[t + 1], capTris[t + 2]] = [capTris[t + 2], capTris[t + 1]];
  }
  cap.idx = capTris;
  out.cap = cap;
  return out;
}

function dropComponents(out, keep) {
  const nv = out.P.length / 3;
  const parent = new Int32Array(nv).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  // weld by position so UV seams don't split components
  const byPos = new Map();
  for (let i = 0; i < nv; i++) {
    const k = out.P.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 1e4)).join(',');
    if (byPos.has(k)) union(i, byPos.get(k)); else byPos.set(k, i);
  }
  for (let t = 0; t < out.idx.length; t += 3) { union(out.idx[t], out.idx[t + 1]); union(out.idx[t], out.idx[t + 2]); }
  const stats = new Map();
  for (let t = 0; t < out.idx.length; t += 3) {
    const r = find(out.idx[t]);
    if (!stats.has(r)) stats.set(r, { tris: 0, c: new THREE.Vector3() });
    const s = stats.get(r);
    s.tris++;
    s.c.add(V(out.P.slice(out.idx[t] * 3, out.idx[t] * 3 + 3)));
  }
  const drop = new Set();
  for (const [r, s] of stats) {
    s.c.divideScalar(s.tris);
    if (!keep(s.c, s.tris)) drop.add(r);
  }
  const idx = [];
  for (let t = 0; t < out.idx.length; t += 3) if (!drop.has(find(out.idx[t]))) idx.push(out.idx[t], out.idx[t + 1], out.idx[t + 2]);
  console.log(`  components: ${stats.size}, dropped ${drop.size} (${(out.idx.length - idx.length) / 3} tris)`);
  out.idx = idx;
}

/* ------------------------------------------------------------------ */
/* Output                                                               */
/* ------------------------------------------------------------------ */

async function jpeg(img, size, quality) {
  return new Uint8Array(await sharp(Buffer.from(img)).resize(size, size, { fit: 'inside' }).jpeg({ quality, mozjpeg: true }).toBuffer());
}

/** Compact arrays: keep only vertices referenced by idx. */
function compact(g, stride) {
  const remap = new Map();
  const res = {}; for (const k of Object.keys(stride)) res[k] = [];
  const idx = g.idx.map((i) => {
    if (!remap.has(i)) {
      remap.set(i, remap.size);
      for (const [k, s] of Object.entries(stride)) if (g[k]?.length) res[k].push(...g[k].slice(i * s, i * s + s));
    }
    return remap.get(i);
  });
  res.idx = idx;
  return res;
}

/**
 * @param cfg.name, cfg.src, cfg.cut, cfg.R (orientation Matrix4), cfg.topJoint, cfg.damp
 */
async function build(cfg) {
  console.log('▶', cfg.name);
  const src = cfg.src;
  const g = clip(src, cfg.cut.point, cfg.cut.normal, cfg.keepComponent);

  const stride = { P: 3, N: 3, UV: 2, J: 4, W: 4 };
  const body = compact(g, stride);
  const cap = compact(g.cap, { P: 3, N: 3, J: 4, W: 4 });

  // Normalisation: rotate, centre, scale so the largest side is 1.
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < body.P.length; i += 3) box.expandByPoint(v.fromArray(body.P, i).applyMatrix4(cfg.R));
  const size = box.getSize(new THREE.Vector3());
  const s = 1 / Math.max(size.x, size.y, size.z);
  const centre = box.getCenter(new THREE.Vector3());
  const Nm = new THREE.Matrix4().makeScale(s, s, s)
    .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z))
    .multiply(cfg.R);
  const Nrot = new THREE.Matrix3().getNormalMatrix(Nm);
  const xf = (geo) => {
    for (let i = 0; i < geo.P.length; i += 3) v.fromArray(geo.P, i).applyMatrix4(Nm).toArray(geo.P, i);
    for (let i = 0; i < geo.N.length; i += 3) v.fromArray(geo.N, i).applyMatrix3(Nrot).normalize().toArray(geo.N, i);
  };
  xf(body); xf(cap);
  console.log(`  size ${size.toArray().map((x) => x.toFixed(3))}, verts ${body.P.length / 3}, tris ${body.idx.length / 3}, cap tris ${cap.idx.length / 3}`);

  /* ---- document ---- */
  const doc = new Document();
  const buffer = doc.createBuffer();
  const acc = (arr, type, Ctor, extra = {}) => {
    const a = doc.createAccessor().setType(type).setArray(new Ctor(arr)).setBuffer(buffer);
    if (extra.normalized) a.setNormalized(true);
    return a;
  };
  const scene = doc.createScene(cfg.name);
  const rootNode = doc.createNode(cfg.name + '_specimen');
  scene.addChild(rootNode);

  // textures
  const srcMat = src.prim.getMaterial();
  const baseImg = srcMat.getBaseColorTexture().getImage();
  const normImg = srcMat.getNormalTexture()?.getImage();
  const baseTex = doc.createTexture('base').setMimeType('image/jpeg').setImage(await jpeg(baseImg, 1024, 78));
  const mat = doc.createMaterial(cfg.name + '_skin').setBaseColorTexture(baseTex)
    .setRoughnessFactor(0.85).setMetallicFactor(0);
  if (normImg) mat.setNormalTexture(doc.createTexture('normal').setMimeType('image/jpeg').setImage(await jpeg(normImg, 512, 85)));
  const capMat = doc.createMaterial('mount_plate').setBaseColorFactor([0.09, 0.09, 0.09, 1]).setRoughnessFactor(1).setMetallicFactor(0);

  // skeleton
  let jointNodes = null, ibms = null, remapJoint = null;
  if (src.skin) {
    const top = src.joints.find((j) => j.getName() === cfg.topJoint);
    if (!top) throw new Error('top joint not found');
    const kept = [];
    const walk = (n) => { if (src.joints.includes(n)) kept.push(n); n.listChildren().forEach(walk); };
    walk(top);
    remapJoint = new Map(src.joints.map((j, i) => [i, kept.includes(j) ? kept.indexOf(j) : 0]));
    const newNode = new Map();
    const worldOf = (j) => src.jointWorld[src.joints.indexOf(j)];
    for (const j of kept) {
      const nn = doc.createNode(j.getName());
      if (j === top) {
        const m = Nm.clone().multiply(worldOf(j));
        const t = new THREE.Vector3(), r = new THREE.Quaternion(), sc = new THREE.Vector3();
        m.decompose(t, r, sc);
        nn.setTranslation(t.toArray()).setRotation(r.toArray()).setScale(sc.toArray());
        rootNode.addChild(nn);
      } else {
        nn.setTranslation(j.getTranslation()).setRotation(j.getRotation()).setScale(j.getScale());
        newNode.get(j.getParentNode()).addChild(nn);
      }
      newNode.set(j, nn);
    }
    jointNodes = kept.map((j) => newNode.get(j));
    ibms = kept.flatMap((j) => Nm.clone().multiply(worldOf(j)).invert().toArray());
    // remap weights
    for (const geo of [body, cap]) {
      for (let i = 0; i < geo.J.length; i += 4) {
        const acc2 = new Map();
        for (let k = 0; k < 4; k++) {
          const w = geo.W[i + k]; if (!w) continue;
          const nj = remapJoint.get(geo.J[i + k]);
          acc2.set(nj, (acc2.get(nj) || 0) + w);
        }
        const e = [...acc2.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const tot = e.reduce((s2, x) => s2 + x[1], 0) || 1;
        for (let k = 0; k < 4; k++) { geo.J[i + k] = e[k]?.[0] ?? 0; geo.W[i + k] = e[k] ? e[k][1] / tot : 0; }
      }
    }
    // animation: kept joints minus the top one, damped
    const anim = src.doc.getRoot().listAnimations()[0];
    if (anim) {
      const out = doc.createAnimation('Idle');
      let channels = 0;
      for (const ch of anim.listChannels()) {
        const tn = ch.getTargetNode();
        const pathName = ch.getTargetPath();
        if (!kept.includes(tn) || tn === top || pathName === 'scale') continue;
        const smp = ch.getSampler();
        const input = smp.getInput().getArray();
        const output = Float32Array.from(smp.getOutput().getArray());
        const k = cfg.damp(tn.getName());
        if (k <= 0) continue;
        if (pathName === 'rotation') {
          const rest = new THREE.Quaternion().fromArray(tn.getRotation());
          const q2 = new THREE.Quaternion();
          for (let i = 0; i < output.length; i += 4) { q2.fromArray(output, i); rest.clone().slerp(q2, k).toArray(output, i); }
        } else {
          const rest = tn.getTranslation();
          for (let i = 0; i < output.length; i += 3) for (let c = 0; c < 3; c++) output[i + c] = rest[c] + (output[i + c] - rest[c]) * k;
        }
        // skip constant channels
        let varies = false; const st = pathName === 'rotation' ? 4 : 3;
        for (let i = st; i < output.length && !varies; i++) if (Math.abs(output[i] - output[i % st]) > 1e-4) varies = true;
        if (!varies) continue;
        const sampler = doc.createAnimationSampler().setInput(acc(input, 'SCALAR', Float32Array))
          .setOutput(acc(output, pathName === 'rotation' ? 'VEC4' : 'VEC3', Float32Array)).setInterpolation(smp.getInterpolation());
        out.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(newNode.get(tn)).setTargetPath(pathName).setSampler(sampler));
        channels++;
      }
      console.log(`  joints kept ${kept.length}/${src.joints.length}, anim channels ${channels}`);
    }
  } else if (cfg.rig) {
    // minimal rig for an unrigged model
    const r = cfg.rig(body, cap, Nm, doc, acc);
    jointNodes = r.joints; ibms = r.ibms;
    rootNode.addChild(r.joints[0]);
  }

  const makePrim = (geo, material, uv) => {
    const p = doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION', acc(geo.P, 'VEC3', Float32Array))
      .setAttribute('NORMAL', acc(geo.N, 'VEC3', Float32Array))
      .setIndices(acc(geo.idx, 'SCALAR', geo.P.length / 3 > 65535 ? Uint32Array : Uint16Array));
    if (uv) p.setAttribute('TEXCOORD_0', acc(geo.UV, 'VEC2', Float32Array));
    if (jointNodes) {
      p.setAttribute('JOINTS_0', acc(geo.J, 'VEC4', Uint8Array));
      p.setAttribute('WEIGHTS_0', acc(geo.W, 'VEC4', Float32Array));
    }
    return p;
  };
  const mesh = doc.createMesh(cfg.name).addPrimitive(makePrim(body, mat, true));
  if (cap.idx.length) mesh.addPrimitive(makePrim(cap, capMat, false));
  const meshNode = doc.createNode(cfg.name + '_head').setMesh(mesh);
  scene.addChild(meshNode); // identity world transform (keeps three.js and the spec in agreement)
  if (jointNodes) {
    const skin = doc.createSkin().setSkeleton(jointNodes[0]).setInverseBindMatrices(acc(ibms, 'MAT4', Float32Array));
    jointNodes.forEach((j) => skin.addJoint(j));
    meshNode.setSkin(skin);
  }
  doc.getRoot().setDefaultScene(scene);
  // keep the original author / licence information with the derived model
  const credit = cfg.credit || src.doc.getRoot().getAsset().extras;
  doc.getRoot().getAsset().extras = { ...credit, note: 'Head-only derivative (clipped, re-rigged, normalised) made for bloomymarsh.github.io' };
  const file = path.join(outDir, cfg.name + '.glb');
  await io.write(file, doc);
  console.log('  wrote', file);
}

/* ------------------------------------------------------------------ */
/* Animals                                                              */
/* ------------------------------------------------------------------ */

const jointPos = (src, name) => new THREE.Vector3().setFromMatrixPosition(src.jointWorld[src.joints.findIndex((j) => j.getName() === name)]);

// Rhino ─ head hangs low, so lift it ~22° for a prouder pose.
{
  const src = readSource(await io.read(rhinoPath));
  const neck = jointPos(src, 'neck_01_4'), head = jointPos(src, 'head_3');
  await build({
    name: 'rhino', src, topJoint: 'neck_01_4',
    cut: { point: neck.clone().lerp(head, 0.5), normal: new THREE.Vector3(0, 0.3, 0.95) },
    keepComponent: (c) => c.distanceTo(head) < 1.3,
    R: new THREE.Matrix4().makeRotationX(-0.38),
    damp: (n) => (/ear|jaw/.test(n) ? 0.6 : n.startsWith('head') ? 0.25 : 0),
  });
}

// Tiger ─ rich face rig; keep ears/eyelids/brows lively, head motion subtle.
{
  const doc = await io.read(tigerPath);
  const src = readSource(doc);
  const tigerCredit = {
    title: 'White Tiger (RIGGED ANIMATED)', author: 'CGJAY1111 (https://sketchfab.com/CGJAY1111)',
    license: 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)',
    source: 'https://sketchfab.com/3d-models/white-tiger-rigged-animated-9dd099d283e54f99b7cbd40b531b1a29',
  };
  const n0 = jointPos(src, 'c_neck_00_uJnt_108'), head = jointPos(src, 'c_head_00_uJnt_105');
  const n1 = jointPos(src, 'c_neck_01_uJnt_107');
  const dir = head.clone().sub(n0).normalize();
  await build({
    name: 'tiger', src, topJoint: 'c_neck_00_uJnt_108', credit: tigerCredit,
    cut: { point: n0.clone().lerp(n1, 0.6), normal: dir.clone().add(new THREE.Vector3(0, -0.2, 0)) },
    keepComponent: (c) => c.distanceTo(head) < 60,
    R: new THREE.Matrix4(),
    damp: (n) => (/ear|eyelid|brow|nose|Lip|jaw|cheek|mouth/.test(n) ? 0.7 : /head|neck_0[12]/.test(n) ? 0.3 : 0),
  });
}

// Ram ─ unrigged; head points along (-0.77, 0, 0.64). Rotate 50° to face +Z.
{
  const src = readSource(await io.read(ramPath));
  const R = new THREE.Matrix4().makeRotationY(50 * Math.PI / 180);
  const Rinv = R.clone().invert();
  // work out the cut in the rotated frame, then map back
  const headR = new THREE.Vector3(0, 0.72, 0.36);
  const cutPointR = new THREE.Vector3(0, 0.6, 0.24);
  const cutNormalR = new THREE.Vector3(0, 0.65, 1);
  await build({
    name: 'ram', src,
    cut: { point: cutPointR.clone().applyMatrix4(Rinv), normal: cutNormalR.clone().applyMatrix4(Rinv) },
    keepComponent: (c) => c.distanceTo(headR.clone().applyMatrix4(Rinv)) < 0.5,
    R,
    rig(body, cap, Nm, doc, acc) {
      // Minimum rig: neck (at the mount plate) → head (inside the skull).
      const capC = new THREE.Vector3();
      for (let i = 0; i < cap.P.length; i += 3) capC.add(new THREE.Vector3().fromArray(cap.P, i));
      capC.divideScalar(Math.max(1, cap.P.length / 3));
      const headP = headR.clone().applyMatrix4(Nm.clone().multiply(Rinv));
      const axis = headP.clone().sub(capC);
      const len = axis.length();
      axis.normalize();
      const neck = doc.createNode('neck').setTranslation(capC.toArray());
      const headJ = doc.createNode('head').setTranslation(headP.clone().sub(capC).toArray());
      neck.addChild(headJ);
      const ibms = [
        ...new THREE.Matrix4().makeTranslation(-capC.x, -capC.y, -capC.z).toArray(),
        ...new THREE.Matrix4().makeTranslation(-headP.x, -headP.y, -headP.z).toArray(),
      ];
      const weigh = (geo) => {
        geo.J = []; geo.W = [];
        const v = new THREE.Vector3();
        for (let i = 0; i < geo.P.length; i += 3) {
          const t = THREE.MathUtils.smoothstep(v.fromArray(geo.P, i).sub(capC).dot(axis) / len, 0.15, 0.75);
          geo.J.push(0, 1, 0, 0); geo.W.push(1 - t, t, 0, 0);
        }
      };
      weigh(body); weigh(cap);
      // 10 s look-around: a few degrees of yaw and a little nod.
      const T = 10, steps = 40, times = [], neckQ = [], headQ = [];
      const q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let k = 0; k <= steps; k++) {
        const t = (k / steps) * T, a = (k / steps) * Math.PI * 2;
        times.push(t);
        q.setFromEuler(e.set(0, Math.sin(a) * 0.05, 0)); neckQ.push(...q.toArray());
        q.setFromEuler(e.set(Math.sin(a * 2) * 0.04, Math.sin(a) * 0.09, Math.sin(a) * 0.02)); headQ.push(...q.toArray());
      }
      const anim = doc.createAnimation('Idle');
      for (const [node, data] of [[neck, neckQ], [headJ, headQ]]) {
        const smp = doc.createAnimationSampler().setInput(acc(times, 'SCALAR', Float32Array)).setOutput(acc(data, 'VEC4', Float32Array)).setInterpolation('LINEAR');
        anim.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(smp));
      }
      return { joints: [neck, headJ], ibms };
    },
  });
}

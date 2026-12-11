/**
 * vase.js — the 3D flower vase beside the library (item 17).
 * A lathed ceramic vase in the shape of the reference, holding tall foxtail
 * lilies (Eremurus) and arching Phalaenopsis orchids. Built procedurally,
 * with the same grayscale → orange hover treatment as the specimen heads.
 */
import { createViewer, tint, THREE } from './three-kit.js';

const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

export function initVase(root) {
  const canvas = root.querySelector('canvas');
  // on wide screens the vase slides along the shelf when dragged (library.js);
  // it rolls a little as it goes. On phones a drag turns it.
  const wide = window.matchMedia('(min-width: 900px)');
  const viewer = createViewer(canvas, { cameraPos: [0, 1.3, 4.9], target: [0, 1.4, 0], fov: 36, autoSpin: 0.12, hoverEl: root, spotScale: 48, canRotate: () => !wide.matches });
  root.addEventListener('vase-slide', (e) => viewer.spin(e.detail.dx * 0.012));
  const U = viewer.uniforms;
  const mat = (color, o = {}) => tint(new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }), U);
  const group = new THREE.Group();
  viewer.turntable.add(group);

  /* ---- vase: rounded bulb, slightly flared lip ---- */
  const profile = [
    [0.0, 0.0], [0.16, 0.012], [0.3, 0.07], [0.41, 0.18], [0.47, 0.32], [0.48, 0.45],
    [0.45, 0.58], [0.39, 0.69], [0.34, 0.76], [0.33, 0.8], [0.345, 0.83], [0.33, 0.845], [0.3, 0.83], [0.29, 0.7],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const vaseGeo = new THREE.LatheGeometry(profile, 72);
  const vase = new THREE.Mesh(vaseGeo, mat(0xb9b5ad, { roughness: 0.42, side: THREE.DoubleSide }));
  group.add(vase);
  // soft contact shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  group.add(shadow);

  const stemMat = mat(0x5b7a45);
  const sway = [];

  const stem = (pts, r = 0.011) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, r, 6), stemMat));
    return curve;
  };

  /* ---- foxtail lilies: tall spikes densely covered in star florets ---- */
  const floret = new THREE.ConeGeometry(0.04, 0.035, 6, 1, true);
  floret.rotateX(Math.PI / 2);
  const bud = new THREE.SphereGeometry(0.014, 6, 5);
  const foxtails = [
    { top: [0.06, 2.75, 0.04], lean: [0.2, 0, 0.05], color: 0xf2b134 },
    { top: [-0.32, 2.45, 0.1], lean: [-0.35, 0, 0.1], color: 0xf6d27a },
    { top: [0.36, 2.3, -0.12], lean: [0.4, 0, -0.1], color: 0xe98d2a },
  ];
  for (const f of foxtails) {
    const [tx, ty, tz] = f.top;
    const curve = stem([[0, 0.5, 0], [tx * 0.25, 1.1, tz * 0.25], [tx * 0.7 + f.lean[0] * 0.1, 1.9, tz * 0.7], [tx, ty, tz]]);
    const g = new THREE.Group();
    const open = new THREE.InstancedMesh(floret, mat(f.color, { side: THREE.DoubleSide, roughness: 0.6 }), 260);
    const buds = new THREE.InstancedMesh(bud, mat(0xc9b87a), 70);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    let oi = 0, bi = 0;
    for (let i = 0; i < 330; i++) {
      const t = 0.58 + (i / 330) * 0.42; // upper 42% of the stem
      const c = curve.getPoint(t);
      const a = i * 2.39996; // golden angle
      const isBud = t > 0.86;
      const rad = isBud ? 0.03 * (1 - (t - 0.86) * 4) : 0.075 * (1 - (t - 0.58) * 0.8);
      p.set(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad);
      q.setFromEuler(new THREE.Euler(-0.4, -a + Math.PI / 2, 0));
      const s = isBud ? 1 : 0.8 + rand() * 0.5;
      sc.set(s, s, s);
      m.compose(p, q, sc);
      if (isBud && bi < 70) buds.setMatrixAt(bi++, m);
      else if (!isBud && oi < 260) open.setMatrixAt(oi++, m);
    }
    open.count = oi; buds.count = bi;
    g.add(open, buds);
    group.add(g);
  }

  /* ---- orchids: arching stems with flat five-petal flowers and a lip ---- */
  const petal = new THREE.CircleGeometry(0.085, 16);
  const lip = new THREE.CircleGeometry(0.04, 12);
  const orchidMat = mat(0xf7eef5, { side: THREE.DoubleSide, roughness: 0.55 });
  const lipMat = mat(0xc04a8a, { side: THREE.DoubleSide });
  const orchids = [
    { pts: [[0.05, 0.6, 0.05], [0.2, 1.4, 0.2], [0.55, 1.65, 0.35], [0.85, 1.45, 0.4]], n: 5 },
    { pts: [[-0.05, 0.6, 0], [-0.25, 1.3, 0.15], [-0.6, 1.5, 0.25], [-0.82, 1.3, 0.28]], n: 4 },
    { pts: [[0, 0.6, -0.05], [0.05, 1.25, -0.3], [-0.2, 1.45, -0.6], [-0.4, 1.35, -0.75]], n: 4 },
  ];
  for (const o of orchids) {
    const curve = stem(o.pts, 0.008);
    for (let i = 0; i < o.n; i++) {
      const t = 0.52 + (i / o.n) * 0.46;
      const c = curve.getPoint(t);
      const flower = new THREE.Group();
      const petals = [[0, 0.1, 0.8, 1.15], [-0.09, -0.06, 1.0, 1.0], [0.09, -0.06, 1.0, 1.0], [-0.075, 0.04, 0.9, 1.1], [0.075, 0.04, 0.9, 1.1]];
      for (const [x, y, sx, sy] of petals) {
        const pm = new THREE.Mesh(petal, orchidMat);
        pm.position.set(x, y, 0);
        pm.scale.set(sx, sy, 1);
        flower.add(pm);
      }
      const l = new THREE.Mesh(lip, lipMat);
      l.position.set(0, -0.02, 0.012);
      l.scale.set(1, 1.3, 1);
      flower.add(l);
      flower.position.copy(c).add(new THREE.Vector3(0, -0.07, 0));
      flower.lookAt(c.clone().multiplyScalar(2.2).setY(c.y));
      flower.scale.setScalar(1 - i * 0.07);
      group.add(flower);
      sway.push({ obj: flower, base: flower.rotation.z, phase: rand() * 6 });
    }
  }

  /* ---- a few long leaves spilling over the rim ---- */
  const leafMat = mat(0x6e8f55, { side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
    const len = 0.7 + rand() * 0.5;
    const geo = new THREE.PlaneGeometry(0.05, len, 1, 12);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k) + len / 2, t = y / len;
      pos.setXYZ(k, pos.getX(k) * (1 - t * 0.9), y * 0.9, -Math.sin(t * 2.2) * len * 0.55);
    }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, leafMat);
    leaf.position.set(Math.cos(a) * 0.15, 0.72, Math.sin(a) * 0.15);
    leaf.rotation.y = -a + Math.PI / 2;
    group.add(leaf);
  }

  // gentle breeze for the orchids
  viewer.addTicker((dt, now) => {
    const t = now / 1000;
    for (const s of sway) s.obj.rotation.z = s.base + Math.sin(t * 0.9 + s.phase) * 0.06;
  });
  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
}

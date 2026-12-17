/**
 * vase.js — the 3D flower vase that holds up the books (item 17).
 * Models: "VASE (PBR free model)" by SHARK FIN and "Orchid flower" by Lassi
 * Kaukonen (both CC BY 4.0, via Sketchfab), slimmed and stood upright by
 * tools/process-vase.mjs. Three sprays of the orchid are set in the vase,
 * blossoms to the front, leaning right, away from the books it holds up.
 * It stands still, facing front: grayscale, showing its own colours on hover.
 */
import { createViewer, tint, THREE } from './three-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const VASE_H = 0.95; // display units
const SPRAY_H = 1.35;
const ROSE_FRONT = Math.PI * 1.25; // yaw that faces the vase's rose to the viewer

export function initVase(root) {
  const canvas = root.querySelector('canvas');
  // the vase never turns; on wide screens it slides along the shelf when
  // dragged (library.js)
  const viewer = createViewer(canvas, { cameraPos: [0.1, 1.16, 3.6], target: [0.1, 1.16, 0], fov: 36, autoSpin: 0, hoverEl: root, spotScale: 48, canRotate: () => false, trueHover: true });
  const loader = new GLTFLoader();
  const group = new THREE.Group();
  viewer.turntable.add(group);

  const prep = (scene) => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.material.side = THREE.DoubleSide;
      tint(o.material, viewer.uniforms);
      o.frustumCulled = false;
    });
    return scene;
  };

  Promise.all([loader.loadAsync('assets/models/vase.glb'), loader.loadAsync('assets/models/orchid.glb')]).then(([v, f]) => {
    /* ---- vase: base on y = 0, centred ---- */
    const vase = prep(v.scene);
    let box = new THREE.Box3().setFromObject(vase);
    const vs = VASE_H / (box.max.y - box.min.y);
    vase.scale.setScalar(vs);
    box = new THREE.Box3().setFromObject(vase);
    const c = box.getCenter(new THREE.Vector3());
    vase.position.set(-c.x, -box.min.y, -c.z);
    // turn the moulded rose to the front
    const stand = new THREE.Group();
    stand.add(vase);
    stand.rotation.y = ROSE_FRONT;
    group.add(stand);
    const mouth = new THREE.Vector3(0, VASE_H - 0.01, 0);

    /* ---- orchid sprays: the foot of each stem stands on the rim, so the
       bare stalk rises out of the vase before the first blossom ---- */
    const spray = prep(f.scene);
    let fb = new THREE.Box3().setFromObject(spray);
    const fs = SPRAY_H / (fb.max.y - fb.min.y);
    spray.scale.setScalar(fs);
    spray.updateMatrixWorld(true);
    // find the stem's foot: the lowest vertex
    const foot = new THREE.Vector3(0, Infinity, 0), p = new THREE.Vector3();
    spray.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 3) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (p.y < foot.y) foot.copy(p);
      }
    });
    // [yaw, height, lean to the right, depth]: every spray shows its blossoms
    const holders = [];
    [[0, 0, 0.16, 0.04], [-0.6, -0.02, 0.02, -0.04], [0.4, -0.01, 0.3, 0]].forEach(([yaw, dy, lean, dz], i) => {
      const holder = new THREE.Group();
      const s = i ? spray.clone() : spray;
      s.position.copy(foot).multiplyScalar(-1);
      holder.add(s);
      holder.position.copy(mouth).add(new THREE.Vector3(0, dy, dz));
      holder.rotation.set(0, yaw, -lean, 'ZYX');
      holder.scale.setScalar(1 - i * 0.12);
      group.add(holder);
      holders.push({ holder, lean });
    });

    /* ---- the sprays answer the vase's movement, and nothing else: each
       stem is a stiff, well-damped spring rooted in the rim that leans
       against the pot's sideways acceleration (reported by library.js) a
       small fraction of what a free pendulum would, so it trails the pot a
       moment and settles back. Nothing moves them while the vase is still. ---- */
    const STIFF = 0.3; // lean per unit of acceleration over gravity
    const MOST = 0.06; // rad: the most a stem leans
    const stems = holders.map((h, i) => ({ ...h, a: 0, v: 0, w: 10 - i * 1.2, give: 1 + i * 0.12 }));
    let push = 0, stop = null;
    // the sprays lean away from the books: right when the vase ends the
    // row, left when it starts it (library.js sets data-side)
    let dir = 1;
    const settle = (dt) => {
      const s = Math.min(0.033, dt);
      let still = push === 0;
      for (const st of stems) {
        // pushed one way, the blossoms lean the other
        const to = -MOST * Math.tanh((push * STIFF * st.give) / MOST);
        st.v += (st.w * st.w * (to - st.a) - 2 * 0.8 * st.w * st.v) * s;
        st.a += st.v * s;
        st.holder.rotation.z = -dir * st.lean + st.a;
        if (Math.abs(st.a) > 2e-4 || Math.abs(st.v) > 2e-3) still = false;
      }
      push = 0;
      if (still) { for (const st of stems) { st.a = st.v = 0; st.holder.rotation.z = -dir * st.lean; } stop?.(); stop = null; }
    };
    // read-only: how far each stem leans now (radians), for checking from tests
    Object.defineProperty(root, 'orchidLean', { value: () => stems.map((st) => st.a) });
    root.addEventListener('vase-motion', (e) => {
      push = e.detail.ax / e.detail.g;
      if (!stop) stop = viewer.addTicker(settle);
    });
    group.updateMatrixWorld(true);
    // tell the shelf (library.js) where the body of the vase is in the
    // canvas: the left edge of its widest point, its rim, and its foot
    const measure = () => {
      viewer.camera.updateMatrixWorld();
      const q = new THREE.Vector3();
      let edge = null;
      vase.traverse((o) => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 2) {
          q.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (q.y < VASE_H * 0.1 || q.y > VASE_H * 0.75) continue;
          const n = q.clone().project(viewer.camera);
          if (!edge || n.x < edge.x) edge = n;
        }
      });
      const foot = new THREE.Vector3(0, 0, 0).project(viewer.camera);
      const rim = new THREE.Vector3(0, VASE_H, 0).project(viewer.camera);
      root.dataset.footX = ((foot.x + 1) / 2).toFixed(4);
      root.dataset.rimY = ((1 - rim.y) / 2).toFixed(4);
      root.dataset.edgeX = ((edge.x + 1) / 2).toFixed(4);
      root.dataset.edgeY = ((1 - edge.y) / 2).toFixed(4);
      root.dataset.footY = ((1 - foot.y) / 2).toFixed(4);
    };
    const remeasure = () => {
      const before = root.dataset.edgeX;
      measure();
      if (before === undefined || Math.abs(before - root.dataset.edgeX) > 0.002) root.dispatchEvent(new CustomEvent('vase-ready'));
    };
    let sided = false;
    const side = () => {
      const d = root.dataset.side === 'left' ? -1 : 1;
      if (sided && d === dir) return;
      dir = d;
      for (const st of stems) st.holder.rotation.z = -dir * st.lean + st.a;
      viewer.camera.position.x = 0.1 * dir;
      viewer.camera.lookAt(0.1 * dir, 1.16, 0);
      group.updateMatrixWorld(true);
      remeasure();
      // the shelf re-places the vase from its new measurements
      if (sided) root.dispatchEvent(new CustomEvent('vase-turned'));
      sided = true;
      viewer.wake();
    };
    new window.MutationObserver(side).observe(root, { attributes: true, attributeFilter: ['data-side'] });
    side();
    new ResizeObserver(() => requestAnimationFrame(remeasure)).observe(canvas);
    viewer.wake();
  }).catch((err) => console.warn('Vase models failed to load', err));

  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
}

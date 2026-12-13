/**
 * vase.js — the 3D flower vase that holds up the books (item 17).
 * Models: "VASE (PBR free model)" by SHARK FIN and "Orchid flower" by Lassi
 * Kaukonen (both CC BY 4.0, via Sketchfab), slimmed and stood upright by
 * tools/process-vase.mjs. Three sprays of the orchid are set in the vase.
 * Same grayscale → orange hover treatment as the specimen heads.
 */
import { createViewer, tint, THREE } from './three-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const VASE_H = 0.95; // display units
const SPRAY_H = 1.2;

export function initVase(root) {
  const canvas = root.querySelector('canvas');
  // on wide screens the vase slides along the shelf when dragged (library.js);
  // it rolls a little as it goes. On phones a drag turns it.
  const wide = window.matchMedia('(min-width: 900px)');
  const viewer = createViewer(canvas, { cameraPos: [0, 1.2, 4.6], target: [0, 1.28, 0], fov: 36, autoSpin: 0.12, hoverEl: root, spotScale: 48, canRotate: () => !wide.matches });
  root.addEventListener('vase-slide', (e) => viewer.spin(e.detail.dx * 0.012));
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
    group.add(vase);
    const mouth = new THREE.Vector3(0, VASE_H * 0.86, 0);

    /* ---- orchid sprays: the lowest point of the stem goes into the mouth ---- */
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
    [[0, 0, 0], [2.3, -0.08, 0.12], [4.3, 0.06, -0.1]].forEach(([yaw, dy, tilt], i) => {
      const holder = new THREE.Group();
      const s = i ? spray.clone() : spray;
      s.position.copy(foot).multiplyScalar(-1);
      holder.add(s);
      holder.position.copy(mouth).add(new THREE.Vector3(0, dy - 0.25, 0));
      holder.rotation.set(tilt, yaw, -tilt * 0.6);
      holder.scale.setScalar(1 - i * 0.08);
      group.add(holder);
    });
    viewer.wake();
  }).catch((err) => console.warn('Vase models failed to load', err));

  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
}

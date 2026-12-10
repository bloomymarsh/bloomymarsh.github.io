/**
 * specimen.js — the interactive animal-head display on the table (item 7).
 * Rhino → Tiger → Ram, each a head-only model prepared by
 * tools/process-models.mjs, mounted on a rod like a natural-history specimen.
 */
import { createViewer, tint, THREE } from './three-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const ANIMALS = [
  { id: 'rhino', file: 'assets/models/rhino.glb', label: 'My Origin', species: 'Southern white rhinoceros', yaw: -0.75, size: 1.0, exposure: 1.55 },
  { id: 'tiger', file: 'assets/models/tiger.glb', label: 'My Shio', species: 'White tiger', yaw: -0.45, size: 1.0, exposure: 0.95 },
  { id: 'ram', file: 'assets/models/ram.glb', label: 'My Zodiac', species: 'Woolly ram', yaw: -0.55, size: 0.92, exposure: 1.2 },
];

const SPOTS = 24; // speckle cells per display unit

export function initSpecimen(root) {
  const canvas = root.querySelector('canvas');
  const stage = root.querySelector('.specimen-stage');
  const title = root.querySelector('[data-specimen-title]');
  const species = root.querySelector('[data-specimen-species]');
  const status = root.querySelector('[data-specimen-status]');
  const viewer = createViewer(canvas, { cameraPos: [0, 0.62, 2.7], target: [0, 0.46, 0], fov: 27, hoverEl: stage });
  const loader = new GLTFLoader();
  const cache = new Map();
  const pivot = new THREE.Group();
  viewer.turntable.add(pivot);
  let index = 0, current = null, mixer = null, token = 0;

  function load(a) {
    if (!cache.has(a.id)) {
      cache.set(a.id, loader.loadAsync(a.file).then((gltf) => {
        const model = gltf.scene;
        model.traverse((o) => {
          if (o.isMesh) {
            o.frustumCulled = false;
            tint(o.material, viewer.uniforms);
          }
        });
        // consistent display size: equal bounding-sphere radius, base on y = 0
        const box = new THREE.Box3().setFromObject(model, true);
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        const s = (0.62 * a.size) / sphere.radius;
        model.scale.setScalar(s);
        model.position.set(-sphere.center.x * s, -box.min.y * s, -sphere.center.z * s);
        const holder = new THREE.Group();
        holder.add(model);
        holder.userData.clip = gltf.animations[0] || null;
        holder.userData.base = 0;
        // spots per display unit stay the same whatever units the model uses
        holder.updateMatrixWorld(true);
        let mesh = null;
        model.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
        holder.userData.spot = SPOTS * (mesh ? mesh.getWorldScale(new THREE.Vector3()).x : 1);
        return holder;
      }));
    }
    return cache.get(a.id);
  }

  let fadeFrom = 0;
  viewer.addTicker((dt) => {
    mixer?.update(dt);
    if (current && current.scale.x < 1) {
      fadeFrom = Math.min(1, fadeFrom + dt * 3.2);
      const e = 1 - (1 - fadeFrom) ** 3;
      current.scale.setScalar(0.86 + 0.14 * e);
      current.position.y = -0.06 * (1 - e);
    }
  });

  async function show(i, { initial = false } = {}) {
    index = (i + ANIMALS.length) % ANIMALS.length;
    const a = ANIMALS[index];
    const my = ++token;
    root.dataset.animal = a.id;
    title.textContent = a.label;
    species.textContent = a.species;
    stage.classList.add('is-switching');
    stage.setAttribute('aria-busy', 'true');
    const wait = initial ? Promise.resolve() : new Promise((r) => setTimeout(r, 220));
    const [holder] = await Promise.all([load(a), wait]).catch((err) => {
      console.warn('Specimen failed to load', err);
      status.textContent = 'This specimen could not be loaded.';
      return [null];
    });
    if (my !== token || !holder) return;
    if (current) pivot.remove(current);
    mixer?.stopAllAction();
    mixer = null;
    current = holder;
    viewer.uniforms.uExposure.value = a.exposure;
    viewer.uniforms.uSpot.value = holder.userData.spot;
    current.scale.setScalar(0.86);
    fadeFrom = 0;
    pivot.add(current);
    if (holder.userData.clip) {
      mixer = new THREE.AnimationMixer(holder.children[0]);
      mixer.clipAction(holder.userData.clip).play();
    }
    viewer.setYaw(a.yaw);
    stage.classList.remove('is-switching');
    stage.removeAttribute('aria-busy');
    status.textContent = `${a.label}: ${a.species}. Specimen ${index + 1} of ${ANIMALS.length}.`;
    viewer.wake();
    // warm the cache for the neighbours once the first one is in
    if (initial) (window.requestIdleCallback || setTimeout)(() => ANIMALS.forEach(load));
  }

  root.querySelector('[data-specimen-prev]').addEventListener('click', () => show(index - 1));
  root.querySelector('[data-specimen-next]').addEventListener('click', () => show(index + 1));
  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
  show(0, { initial: true });
}

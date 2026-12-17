/**
 * computer.js — the retro computer at the end of the bookshelf (Library of
 * Curiosity). Its screen shows the project library: screenshots of the real
 * Moodle site, the course page and, on hover or focus, the catalogue.
 * The model ("Retro computer monitor", supplied by the site owner) is
 * prepared by tools/process-computer.mjs. Grayscale, its own colours on
 * hover, like the vase; it does not turn.
 */
import { createViewer, tint, THREE } from './three-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SCREENS = { course: 'assets/img/moodle-screen-course.webp', catalogue: 'assets/img/moodle-screen-catalogue.webp' };

export function initComputer(root) {
  const canvas = root.querySelector('canvas');
  const viewer = createViewer(canvas, { cameraPos: [0, 0.5, 3.1], target: [0, 0.48, 0], fov: 26, autoSpin: 0, hoverEl: root, spotScale: 48, canRotate: () => false, trueHover: true });
  const tex = new THREE.TextureLoader();
  const load = (url) => tex.loadAsync(url).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    // the screen's UVs run bottom-up, unlike glTF's own textures
    t.flipY = true;
    t.anisotropy = 4;
    return t;
  });

  Promise.all([new GLTFLoader().loadAsync('assets/models/computer.glb'), load(SCREENS.course), load(SCREENS.catalogue)]).then(([g, course, catalogue]) => {
    const model = g.scene;
    let screen = null;
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.name === 'Plane__0') {
        screen = o.material;
        screen.color.setScalar(1);
        screen.map = screen.emissiveMap = course;
        screen.emissive.setScalar(0.55);
        screen.needsUpdate = true;
      }
      tint(o.material, viewer.uniforms);
      o.frustumCulled = false;
    });
    // its screen faces about +x in the file, a little off-axis: this turns it square to the viewer
    const stand = new THREE.Group();
    model.rotation.y = -Math.PI / 2 + 1.05;
    stand.add(model);
    let box = new THREE.Box3().setFromObject(stand);
    stand.scale.setScalar(1 / (box.max.y - box.min.y));
    box = new THREE.Box3().setFromObject(stand);
    const c = box.getCenter(new THREE.Vector3());
    stand.position.set(-c.x, -box.min.y, -c.z);
    // stand it on the canvas's bottom edge, which js/library.js puts on the floor (the footer's top):
    // drop it until its lowest-looking vertex projects onto that edge
    viewer.camera.updateMatrixWorld();
    stand.updateMatrixWorld(true);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(viewer.camera.fov / 2));
    const toView = new THREE.Matrix4(), v = new THREE.Vector3();
    let drop = Infinity;
    stand.traverse((o) => {
      if (!o.isMesh) return;
      toView.multiplyMatrices(viewer.camera.matrixWorldInverse, o.matrixWorld);
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toView);
        drop = Math.min(drop, v.y - v.z * tanHalf);
      }
    });
    stand.position.y -= drop;
    viewer.turntable.add(stand);

    // hover or focus: the screen goes from the course page to the catalogue
    const show = (t) => { if (screen.map !== t) { screen.map = screen.emissiveMap = t; viewer.wake(); } };
    root.addEventListener('pointerenter', () => show(catalogue));
    root.addEventListener('pointerleave', () => show(course));
    root.addEventListener('focusin', () => show(catalogue));
    root.addEventListener('focusout', () => show(course));
    root.classList.add('is-ready');
    viewer.wake();
  }).catch((err) => console.warn('Computer model failed to load', err));

  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
}

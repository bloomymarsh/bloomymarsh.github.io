/**
 * three-kit.js — the small turntable viewer shared by the specimen heads
 * (item 7) and the flower vase (item 17).
 *
 *  • Horizontal 360° rotation only (drag, touch, arrow keys). No vertical
 *    orbit, no zoom, and the camera never moves.
 *  • Grayscale by default; a warm orange duotone fades in on hover/focus.
 *  • Renders only while on screen, the tab is visible and something moves.
 */
import * as THREE from 'three';
import { motion } from './sketch.js';

export { THREE };

/** Patch a standard material so it renders grayscale ↔ orange via uHover. */
export function tint(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHover = uniforms.uHover;
    shader.fragmentShader = 'uniform float uHover;\n' + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
      float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 warm = mix(vec3(0.20, 0.08, 0.02), vec3(1.0, 0.80, 0.52), smoothstep(0.02, 0.95, lum));
      warm = mix(warm, gl_FragColor.rgb * vec3(1.1, 0.8, 0.55), 0.25);
      gl_FragColor.rgb = mix(vec3(lum), warm, uHover);`,
    );
  };
  material.customProgramCacheKey = () => 'museum-tint';
  material.needsUpdate = true;
  return material;
}

export function createViewer(canvas, { cameraPos = [0, 0.6, 2.6], target = [0, 0.4, 0], fov = 30, autoSpin = 0.18, hoverEl = canvas } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);
  camera.position.set(...cameraPos);
  camera.lookAt(...target);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8a80, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 3, 2.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(-2.5, 1.5, -2);
  scene.add(rim);

  const turntable = new THREE.Group();
  scene.add(turntable);
  const uniforms = { uHover: { value: 0 } };

  const state = { yaw: 0, vel: 0, hover: 0, hoverTarget: 0, lastInput: -1e9, dragging: false, visible: false, running: false };
  const tickers = new Set();

  /* ---- input: horizontal drag only ---- */
  let lastX = 0, lastT = 0, touchTimer = 0;
  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    lastX = e.clientX; lastT = performance.now();
    state.vel = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('grabbing');
    if (e.pointerType !== 'mouse') { state.hoverTarget = 1; clearTimeout(touchTimer); }
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    const d = (dx / Math.max(200, canvas.clientWidth)) * Math.PI * 1.6;
    state.yaw += d;
    state.vel = d / Math.max(0.008, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now;
    state.lastInput = now;
    wake();
  });
  const end = (e) => {
    if (!state.dragging) return;
    state.dragging = false;
    state.lastInput = performance.now();
    canvas.classList.remove('grabbing');
    if (performance.now() - lastT > 80) state.vel = 0;
    if (e.pointerType !== 'mouse') touchTimer = setTimeout(() => { state.hoverTarget = 0; wake(); }, 1400);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  hoverEl.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { state.hoverTarget = 1; wake(); } });
  hoverEl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { state.hoverTarget = 0; wake(); } });
  hoverEl.addEventListener('focusin', () => { state.hoverTarget = 1; wake(); });
  hoverEl.addEventListener('focusout', () => { state.hoverTarget = 0; wake(); });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      state.vel = (e.key === 'ArrowLeft' ? -1 : 1) * 3.2;
      state.lastInput = performance.now();
      wake();
    }
  });

  /* ---- sizing ---- */
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  /* ---- loop ---- */
  let raf = 0, prev = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - (prev || now)) / 1000);
    prev = now;
    let active = tickers.size > 0 && !motion.reduced;
    if (!state.dragging) {
      if (Math.abs(state.vel) > 0.01) {
        state.yaw += state.vel * dt;
        state.vel *= Math.exp(-3.2 * dt);
        active = true;
      } else if (autoSpin && !motion.reduced && now - state.lastInput > 2500) {
        state.yaw += autoSpin * dt;
        active = true;
      }
    } else active = true;
    const dh = state.hoverTarget - state.hover;
    if (Math.abs(dh) > 0.002) { state.hover += dh * Math.min(1, dt * 6); active = true; } else state.hover = state.hoverTarget;
    uniforms.uHover.value = state.hover;
    turntable.rotation.y = state.yaw;
    for (const t of tickers) t(dt, now);
    renderer.render(scene, camera);
    if (active && state.visible && !document.hidden) raf = requestAnimationFrame(frame);
    else { state.running = false; prev = 0; }
  }
  function wake() {
    if (state.running || !state.visible || document.hidden) return;
    state.running = true;
    raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(([e]) => { state.visible = e.isIntersecting; if (state.visible) wake(); });
  io.observe(canvas);
  const onVis = () => wake();
  document.addEventListener('visibilitychange', onVis);

  function disposeObject(obj) {
    obj.traverse((o) => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
        m.dispose();
      }
    });
  }

  return {
    THREE, renderer, scene, camera, turntable, uniforms, state,
    wake,
    addTicker(fn) { tickers.add(fn); wake(); return () => tickers.delete(fn); },
    setYaw(y) { state.yaw = y; state.vel = 0; wake(); },
    disposeObject,
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      disposeObject(scene);
      renderer.dispose();
    },
  };
}

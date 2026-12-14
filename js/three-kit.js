/**
 * three-kit.js — the small turntable viewer shared by the specimen heads
 * (item 7) and the flower vase (item 17).
 *
 *  • Horizontal 360° rotation only (drag, touch, arrow keys). No vertical
 *    orbit, no zoom, and the camera never moves.
 *  • Grayscale by default (or a grey hologram, for the specimen heads); on
 *    hover/focus a warm orange duotone fades in, or the model's own colours
 *    (trueHover, for the vase).
 *  • Renders only while on screen, the tab is visible and something moves.
 */
import * as THREE from 'three';
import { motion } from './sketch.js';

export { THREE };

/**
 * Patch a standard material for the museum look: a dark "gothic print"
 * monochrome — deep shadows, engraved edges and small speckled spots that
 * are fixed to the model's surface (they turn with it, like texture on an
 * old cast) — warming to an orange duotone via uHover. uExposure lets each
 * model sit at the right darkness.
 */
export function tint(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHover = uniforms.uHover;
    shader.uniforms.uExposure = uniforms.uExposure;
    shader.uniforms.uSpot = uniforms.uSpot;
    shader.uniforms.uGlitch = uniforms.uGlitch;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uHolo = uniforms.uHolo;
    shader.uniforms.uTrue = uniforms.uTrue;
    shader.vertexShader = `varying vec3 vSpotPos;
uniform float uGlitch;
uniform float uTime;
float gHash(float n) { return fract(sin(n) * 43758.5453); }
` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n      vSpotPos = position;',
    ).replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      // digital glitch: the screen splits into horizontal slices that jump
      // sideways, re-rolled many times a second
      if (uGlitch > 0.001) {
        float tick = floor(uTime * 22.0);
        float ny = gl_Position.y / gl_Position.w;
        float band = floor(ny * mix(6.0, 22.0, gHash(tick * 1.7)));
        float h = gHash(band * 12.9898 + tick * 78.233);
        float on = step(1.0 - uGlitch * 0.75, gHash(band * 3.1 + tick));
        gl_Position.x += (h - 0.5) * 0.55 * uGlitch * on * gl_Position.w;
      }`,
    );
    shader.fragmentShader = `uniform float uHover;
uniform float uExposure;
uniform float uSpot;
uniform float uGlitch;
uniform float uTime;
uniform float uHolo;
uniform float uTrue;
varying vec3 vSpotPos;
float gRow(float n) { return fract(sin(n) * 43758.5453); }
float spotHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 spotHash3(vec3 p) { return vec3(spotHash(p), spotHash(p + 31.7), spotHash(p + 57.3)); }
// round spots: one jittered dot per cell, of random size; 0 outside a dot
float spots(vec3 p) {
  vec3 c = floor(p), f = fract(p);
  float n = spotHash(c);
  float r = mix(0.08, 0.34, spotHash(c + 11.0));
  vec3 q = 0.25 + 0.5 * spotHash3(c);
  return (n > 0.12 ? 1.0 : 0.0) * (1.0 - smoothstep(r * 0.55, r, length(f - q)));
}
` + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
      vec3 trueCol = gl_FragColor.rgb;
      float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)) * uExposure;
      float edge = clamp(fwidth(lum) * 1.4, 0.0, 0.35);
      float g = pow(clamp(lum, 0.0, 1.0), 1.55);
      g = smoothstep(0.02, 0.95, g) * 0.9;
      g = clamp(g + edge * 0.45, 0.0, 1.0);
      // speckles that sit on the surface: light flecks where it is lit,
      // dark pits everywhere, at two sizes
      vec3 sp = vSpotPos * uSpot;
      float big = spots(sp), small = spots(sp * 2.3 + 7.0);
      float lit = smoothstep(0.08, 0.6, g);
      g += (big * 0.42 + small * 0.24) * lit;
      g -= spots(sp * 1.7 + 19.0) * 0.16 * (0.3 + g);
      g = clamp(g, 0.0, 1.0);
      vec3 ink = vec3(g) * vec3(1.0, 0.985, 0.96);
      vec3 warm = mix(vec3(0.09, 0.03, 0.0), vec3(1.0, 0.6, 0.18), smoothstep(0.0, 0.85, g));
      // on hover: an orange duotone, or (uTrue) the model's own colours
      gl_FragColor.rgb = mix(ink, mix(warm, trueCol, uTrue), uHover);
      if (uHolo > 0.5) {
        // hologram: a dark, grainy projection in grey ink, mostly solid —
        // dark rims, fine scanlines, film grain, a slow sweep band and a
        // faint flicker
        float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.7);
        float scan = 0.84 + 0.16 * step(0.5, fract(gl_FragCoord.y / 3.0));
        float sweep = smoothstep(0.9, 1.0, fract(gl_FragCoord.y / 260.0 + uTime * 0.28));
        float flick = 0.96 + 0.04 * sin(uTime * 41.0) * sin(uTime * 13.0);
        float grain = gRow(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233)) + floor(uTime * 12.0) * 3.1) - 0.5;
        float hg = clamp(g * 0.95 - fres * 0.4 + grain * 0.22, 0.0, 1.0);
        vec3 holo = vec3(mix(0.02, 0.46, hg));
        gl_FragColor.rgb = mix(holo + sweep * 0.12, warm, uHover);
        gl_FragColor.a = clamp((0.8 + fres * 0.3 + sweep * 0.1 + grain * 0.12) * scan * flick, 0.0, 1.0);
        // inside faces (an open neck): a solid black surface
        if (!gl_FrontFacing) { gl_FragColor = vec4(vec3(0.015 + grain * 0.02), 1.0); }
      }
      if (uGlitch > 0.001) {
        float tick = floor(uTime * 22.0);
        float row = floor(gl_FragCoord.y / mix(3.0, 14.0, gRow(tick)));
        float r = gRow(row * 1.31 + tick * 7.7);
        // dropped scanlines, inverted strips, blocky noise and scanline shade
        if (r < uGlitch * 0.22) discard;
        if (r > 1.0 - uGlitch * 0.16) gl_FragColor.rgb = 1.0 - gl_FragColor.rgb;
        float blk = gRow(floor(gl_FragCoord.x / 18.0) * 3.7 + row * 0.9 + tick);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(step(0.5, blk)), step(1.0 - uGlitch * 0.08, blk));
        gl_FragColor.rgb *= 1.0 - uGlitch * 0.35 * step(0.5, fract(gl_FragCoord.y * 0.5));
      }`,
    );
  };
  material.customProgramCacheKey = () => 'museum-gothic-spots-glitch-holo-true';
  if (uniforms.uHolo.value) { material.transparent = true; material.depthWrite = true; material.side = THREE.DoubleSide; }
  material.needsUpdate = true;
  return material;
}

export function createViewer(canvas, { cameraPos = [0, 0.6, 2.6], target = [0, 0.4, 0], fov = 30, autoSpin = 0.18, hoverEl = canvas, spotScale = 60, canRotate = () => true, holo = false, trueHover = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);
  camera.position.set(...cameraPos);
  camera.lookAt(...target);

  // low fill, a strong key from above: deep shadows, lit top surfaces
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1c1a18, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 3.1);
  key.position.set(1.2, 3.6, 2.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.5);
  rim.position.set(-2.5, 2, -2);
  scene.add(rim);

  const turntable = new THREE.Group();
  scene.add(turntable);
  const uniforms = { uHover: { value: 0 }, uExposure: { value: 1 }, uSpot: { value: spotScale }, uGlitch: { value: 0 }, uTime: { value: 0 }, uHolo: { value: holo ? 1 : 0 }, uTrue: { value: trueHover ? 1 : 0 } };

  const state = { yaw: 0, vel: 0, hover: 0, hoverTarget: 0, lastInput: -1e9, dragging: false, visible: false, running: false };
  const tickers = new Set();

  /* ---- input: horizontal drag only ---- */
  let lastX = 0, lastT = 0, touchTimer = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!canRotate()) return; // the page handles this drag (the vase slides)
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
    if (!canRotate()) return;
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
    uniforms.uTime.value = now / 1000;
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
    spin(d) { state.yaw += d; state.lastInput = performance.now(); wake(); },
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

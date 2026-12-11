// Flat config with no plugins, so `eslint` works without a local install.
const browser = Object.fromEntries(['window', 'document', 'navigator', 'performance', 'requestAnimationFrame', 'CustomEvent', 'cancelAnimationFrame',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'IntersectionObserver', 'ResizeObserver', 'matchMedia',
  'getComputedStyle', 'requestIdleCallback', 'HTMLElement', 'Element', 'console', 'URL', 'innerWidth', 'innerHeight',
  'scrollTo', 'location', 'devicePixelRatio', 'addEventListener', 'removeEventListener', 'queueMicrotask'].map((g) => [g, 'readonly']));
const node = Object.fromEntries(['process', 'console', 'Buffer', 'URL'].map((g) => [g, 'readonly']));
const rules = { 'no-unused-vars': ['error', { args: 'none' }], 'no-undef': 'error', 'no-redeclare': 'error',
  'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error', 'no-self-assign': 'error' };
export default [
  { ignores: ['vendor/**', 'content/**'] },
  { files: ['js/**/*.js'], languageOptions: { sourceType: 'module', globals: browser }, rules },
  { files: ['tools/*.mjs'], languageOptions: { sourceType: 'module', globals: node }, rules },
];

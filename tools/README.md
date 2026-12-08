# tools/

The site is static (GitHub Pages, no build step). These scripts are only for
regenerating assets and checking the page; nothing here is served.

```bash
cd tools && npm install
```

| Command | What it does |
| --- | --- |
| `npm run models -- <rhino.glb> <tiger.gltf> <ram.glb> ../assets/models` | Cuts the three source animals to heads (bind-pose bake, plane clip with a capped mount plate, skeleton pruned to the neck, animations damped), adds a minimal neck/head rig to the ram, normalises size, recompresses textures to JPEG, writes credits into `asset.extras`. |
| `npm run map` | Regenerates `js/data/world.js` from Natural Earth 1:110m land (`world-atlas`). |
| `npm run lint` | ESLint over `js/` and `tools/` (config: `/eslint.config.js`). |
| `npm test` | Checks every local file, anchor and ARIA id referenced by `index.html`, `css/` and `js/` exists, and that new-tab links carry `rel="noopener"`. |

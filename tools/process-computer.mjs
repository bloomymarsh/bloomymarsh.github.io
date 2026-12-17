/**
 * Prepares the retro computer for the Library (js/computer.js):
 *
 *   node process-computer.mjs <retro_computer_monitor.glb> <out.glb>
 *
 *  • Its materials use the old specular-glossiness extension, which three.js
 *    no longer reads: they are converted to metal-roughness.
 *  • Textures at most 1024 px.
 *  • The screen's wallpaper is dropped (its UVs kept): the page paints screenshots of the
 *    real project library (Moodle) on the screen instead.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, textureCompress, prune } from '@gltf-transform/functions';
import sharp from 'sharp';

const [src, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const screen = doc.getRoot().listMaterials().find((m) => m.getName() === 'Plane__0');
if (!screen) throw new Error('screen material "Plane__0" not found');
await doc.transform(metalRough());
screen.setBaseColorTexture(null).setEmissiveTexture(null);
await doc.transform(prune({ keepAttributes: true }), textureCompress({ encoder: sharp, resize: [1024, 1024] }));
await io.write(out, doc);
console.log('wrote', out);

// Pictures of items for the pack: the same Blender models the hero wears, photographed one by one.
// Each item's seed changes its proportions, metal and stones, so two swords of a kind still differ.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ready, surface, shared } from './models.js';
import { WEAPONS } from './view.js';

const GEMS = ['#e0281c', '#2a6ff0', '#2fc862', '#f0c02a', '#a83af0', '#f0f0ff', '#f0741a'], CELL = 80;
const roll = seed => { let s = (Number(BigInt.asUintN(32, BigInt(Math.trunc(Number(seed) || 1)))) ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const cache = new Map(); let rig = null;

function studio(renderer) {
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5; pm.dispose();
  const sun = new THREE.DirectionalLight('#fff2dc', 2.1), rim = new THREE.DirectionalLight('#9ab8ff', 1.2); sun.position.set(-3, 5, 6); rim.position.set(5, 1, -3); scene.add(sun, rim); const mat = surface(), gem = new THREE.MeshPhysicalMaterial({ roughness: .08, metalness: 0, clearcoat: 1 });
  return { scene, mat, gem, ball: new THREE.IcosahedronGeometry(1, 1), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20) };
}
/** Which model shows an item, how it is turned and how much of it is in the picture. */
function subject(it, hero) {
  if (it.type === 'potion') return { model: 'drop_' + it.potion, turn: [.12, .3, 0] };
  if (it.type === 'weapon') return { model: WEAPONS[it.base] || 'sword', turn: [0, .35, 0], blade: true };
  if (it.type === 'shield') return { model: { round: 'round', heater: 'heater', kite: 'kite', tower: 'tower' }[it.art] || 'heater', turn: [.1, -1.25, 0], blade: true };
  if (it.type === 'armor' || it.type === 'helm') return { model: `${hero}_${it.look || (it.type === 'helm' ? 'helm_cap' : 'armor_light')}`, turn: [.1, .3, 0] };
  if (it.type === 'boots') return { model: hero + '_boots', turn: [.25, .55, 0] };
  return { model: 'drop_' + it.type, turn: { ring: [-.5, .3, 0], amulet: [1.35, 0, 0], charm: [1.2, .2, 0], gloves: [1.3, 0, 0], belt: [.9, 0, 0] }[it.type] || [.4, 0, 0] };
}
/** The picture of an item as a canvas; painted once for each item and hero. */
export function itemPicture(renderer, it, hero) {
  const key = `${it.type}|${it.art}|${it.base}|${it.seed}|${it.potion || ''}|${it.type === 'armor' || it.type === 'helm' || it.type === 'boots' ? hero : ''}`; let cv = cache.get(key); if (cv) return cv;
  const W = it.w * CELL, H = it.h * CELL, sub = subject(it, hero), m = ready[sub.model]; cv = document.createElement('canvas'); cv.width = W; cv.height = H; if (!m) return cv; rig ||= studio(renderer); const r = roll(it.seed), { scene, cam, mat } = rig;
  // proportions of this very item
  const geo = m.lods[0].clone(), P = geo.attributes.position = m.lods[0].attributes.position.clone(), box = m.lods[0].boundingBox || (m.lods[0].computeBoundingBox(), m.lods[0].boundingBox), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const wide = .84 + r() * .34, long = .93 + r() * .14, bend = sub.blade ? (r() - .5) * .16 : 0, flare = (r() - .5) * .3; if (it.type !== 'potion') for (let i = 0; i < P.count; i++) { const y = (P.getY(i) - c.y) / (s.y || 1), k = wide * (1 + flare * y); P.setXYZ(i, c.x + (P.getX(i) - c.x) * k + bend * s.x * y * y, c.y + (P.getY(i) - c.y) * long, c.z + (P.getZ(i) - c.z) * (it.type === 'weapon' ? k : 1)); }
  const t = it.tint, col = new THREE.Color(t.r ?? t[0], t.g ?? t[1], t.b ?? t[2]).offsetHSL((r() - .5) * .05, (r() - .5) * .16, (r() - .5) * .1).convertSRGBToLinear().multiplyScalar(1.3); mat.u.uTint.value.copy(it.type === 'potion' ? new THREE.Color(1, 1, 1) : col); mat.u.uRim.value.set(1, .85, .6, .35);
  const mesh = new THREE.Mesh(geo, mat), group = new THREE.Group(); group.add(mesh); mesh.position.copy(c).negate(); group.rotation.set(sub.turn[0], sub.turn[1] + (r() - .5) * .3, sub.turn[2], 'XYZ');
  if (it.type === 'charm' || it.type === 'ring' || it.type === 'amulet') { rig.gem.color.set(GEMS[Math.floor(r() * GEMS.length)]); rig.gem.emissive.copy(rig.gem.color).multiplyScalar(.25); const top = m.points?.gem, g = new THREE.Mesh(rig.ball, rig.gem); g.scale.setScalar(Math.max(s.x, s.z) * (.1 + r() * .05)); if (top) g.position.set(...top.slice(-3)).sub(c); else g.position.set(0, s.y / 2, it.type === 'ring' ? 0 : s.z * .1); group.add(g); }
  scene.add(group); group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(group, true), size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3()), tilt = sub.blade && it.type === 'weapon' && it.w > 1 ? .28 : 0; group.rotation.z = tilt; if (tilt) { group.updateMatrixWorld(true); b.setFromObject(group, true); b.getSize(size); b.getCenter(mid); }
  const half = Math.max(size.y / 2, size.x / 2 * H / W) * 1.1; cam.top = half; cam.bottom = -half; cam.right = half * W / H; cam.left = -cam.right; cam.position.set(mid.x, mid.y, mid.z + 8); cam.lookAt(mid); cam.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.LinearSRGBColorSpace }), px = new Uint8Array(W * H * 4), keep = [shared.uFogK.value, shared.uMist.value.w], old = renderer.getRenderTarget(), oldC = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate;
  shared.uFogK.value = 0; shared.uMist.value.w = 0; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(old); renderer.setClearColor(oldC, oldA); renderer.shadowMap.autoUpdate = sh; [shared.uFogK.value, shared.uMist.value.w] = keep; rt.dispose(); geo.dispose(); scene.remove(group);
  const x = cv.getContext('2d'), out = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((H - 1 - j) * W + i) * 4, d = (j * W + i) * 4, al = px[a + 3]; if (!al) continue; for (let k = 0; k < 3; k++) out.data[d + k] = 255 * (1 - Math.exp(-1.9 * px[a + k] / al)) ** .4545; out.data[d + 3] = al; } x.putImageData(out, 0, 0);
  if (cache.size > 400) cache.clear(); cache.set(key, cv); return cv;
}

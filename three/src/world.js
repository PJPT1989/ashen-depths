// An area to look at: ground, water, dungeon walls, everything standing about, and the light on it.
// A tile of the rules is a metre: tile x runs along x, tile y along z. The camera looks from +x +z.
import * as THREE from 'three';
import { shared, stack, loadModel, ready, surface, AIR, BUMP, SEE } from './models.js';
import { WATER, PATH, VOID } from './map.js';
import { AREAS, dist } from './data.js';

const LAYER = { bog: 0, mud: 1, heath: 2, cobble: 3, cave: 4, crypt: 5, flags: 6, wall: 7, rock: 8, sinew: 9, litter: 10 };
/** The look of each biome: ground, its second kind (in drifts), the path; light, air. */
const LOOK = {
  town: { ground: ['bog', 'mud', 'mud'], tint: [1.0, .98, .9], moon: ['#a9bfe6', 1.9], sky: ['#6b7f9e', '#3b3428', 1.05], fog: '#141a22', far: .038, mist: ['#5c6b78', .32], hero: 5, grass: ['#5d6a34', '#8b8248'], exp: 1.05 },
  moor: { ground: ['bog', 'litter', 'mud'], tint: [.9, .98, .92], moon: ['#a8c4e8', 1.9], sky: ['#62788f', '#2e2f26', 1.0], fog: '#111a20', far: .044, mist: ['#64787f', .5], hero: 6, grass: ['#556334', '#7a7a42'], exp: 1.05 },
  fields: { ground: ['heath', 'bog', 'mud'], tint: [1.0, .92, .82], moon: ['#d8c4b8', 1.9], sky: ['#7f7480', '#3c3126', 1.0], fog: '#1a1618', far: .04, mist: ['#7a7074', .34], hero: 6, grass: ['#8c7843', '#a89458'], exp: 1.0 },
  forest: { ground: ['litter', 'bog', 'mud'], tint: [.86, .96, .82], moon: ['#9fd0c4', 1.6], sky: ['#50706a', '#23271c', .95], fog: '#0b1512', far: .05, mist: ['#4f6e62', .55], hero: 8, grass: ['#4a5e2c', '#6c7638'], exp: 1.05 },
  ruins: { ground: ['bog', 'litter', 'cobble'], tint: [.95, .95, 1.05], moon: ['#b4b8f0', 2.0], sky: ['#6e7096', '#312e30', 1.0], fog: '#13131e', far: .042, mist: ['#6a6a88', .42], hero: 6, grass: ['#59603a', '#7d784a'], exp: 1.05 },
  cave: { ground: ['cave', 'mud', 'cave'], wall: 'rock', tint: [.98, 1.0, .88], sky: ['#3e4a44', '#1c1c16', .55], fog: '#020303', far: .075, mist: ['#38463e', .3], hero: 26, exp: 1.1 },
  crypt: { ground: ['crypt', 'mud', 'crypt'], wall: 'wall', tint: [.9, 1.0, .92], sky: ['#3a4a4c', '#161a18', .55], fog: '#020304', far: .075, mist: ['#35494a', .34], hero: 26, exp: 1.1 },
  abbey: { ground: ['flags', 'crypt', 'flags'], wall: 'wall', tint: [1.0, .94, 1.04], sky: ['#4c405a', '#1c1720', .55], fog: '#030204', far: .072, mist: ['#4a3d58', .26], hero: 26, exp: 1.1 },
  deep: { ground: ['cave', 'sinew', 'sinew'], wall: 'sinew', tint: [.95, .88, 1.05], sky: ['#4a3048', '#200f14', .6], fog: '#040205', far: .072, mist: ['#5a2f3c', .34], hero: 27, exp: 1.1 },
};
const MODELS = { willow: ['willow1', 'willow2'], deadtree: ['deadtree1', 'deadtree2', 'deadtree3'], pine: ['pine1', 'pine2'], rock: ['rock1', 'rock2', 'rock3'], reeds: ['reeds1', 'reeds2'], bush: ['bush1'], stump: ['stump1'], hay: ['hay1'], fence: ['fence1', 'fence2'], grave: ['grave1', 'grave2', 'grave3'], pillar: ['pillar1', 'pillar1', 'pillar2'], stone: ['stone1', 'stone2'], gallows: ['gallows1'], tent: ['tent1', 'tent2'], firepit: ['firepit1'], palisade: ['palisade1', 'palisade2'], wall: ['wall1', 'wall2', 'wall3'] };
const SWAY = new Set(['willow1', 'willow2', 'reeds1', 'reeds2', 'bush1', 'pine1', 'pine2', 'deadtree1', 'deadtree2', 'deadtree3']), TALL = /willow|deadtree|pine|gallows|palisade|tent|wall|pillar|stone|gate|cave|door|stairs_up/;
const EXTRA = ['bones1', 'bones2', 'urn', 'barrel', 'crate', 'brazier', 'sconce', 'waypoint', 'gate', 'cave', 'door', 'stairs_up', 'stairs_down'];
export const SCENERY = [...new Set([...Object.values(MODELS).flat(), ...EXTRA])];
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

const PLACE = /* glsl */`varying vec3 vW, vN; `;
const LAY = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray tGA, tGN;
struct Lay { vec3 c; vec3 n; };
Lay lay(vec2 uv, float l){ Lay r; r.c = texture(tGA, vec3(uv, l)).rgb; r.c *= r.c; r.n = texture(tGN, vec3(uv, l)).xyz; return r; }`;

export class World {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera }); this.root = new THREE.Group(); scene.add(this.root); this.time = 0; this.lampList = []; this.steady = []; this.flames = []; this.filled = null; this.near = 1;
    this.sky = new THREE.HemisphereLight('#ffffff', '#222222', 1); this.moon = new THREE.DirectionalLight('#ffffff', 1); this.moon.castShadow = true; this.moon.shadow.camera.near = 1; this.moon.shadow.camera.far = 60; Object.assign(this.moon.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); this.moon.shadow.bias = -.0006; this.moon.shadow.normalBias = .03;
    this.torch = new THREE.SpotLight('#ffcf98', 1, 17, 1.32, .55, 1.35); this.torch.castShadow = true; this.torch.shadow.camera.near = .4; this.torch.shadow.bias = -.002; this.torch.shadow.normalBias = .03;
    scene.add(this.sky, this.moon, this.moon.target, this.torch, this.torch.target); this.points = [];
    this.uni = { tGA: { value: null }, tGN: { value: null }, tMap: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uLay: { value: new THREE.Vector4() }, uTint: { value: new THREE.Color() }, uHole: { value: [new THREE.Vector4(0, 0, 0, -9), new THREE.Vector4(0, 0, 0, -9)] }, uWet: { value: 0 } };
    this.mats = {}; this.heights = null;
  }
  async load() {
    const [a, n] = await Promise.all([stack('ground_a', 8), stack('ground_n', 8), ...SCENERY.map(loadModel)]); this.uni.tGA.value = a; this.uni.tGN.value = n; this.skyMap();
    this.ground = this.makeGround(); this.wallMat = this.makeWall(); this.water = this.makeWater(); this.grassMat = surface({ sway: 1 }); this.grassMat.side = THREE.DoubleSide; this.grass = null;
  }
  /** What metal and water mirror: a dim overcast sky with a bright patch. */
  skyMap() {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 v; void main(){ float h = v.y; vec3 c = mix(vec3(.05,.045,.04), mix(vec3(.30,.33,.38), vec3(.10,.12,.17), clamp(h * 1.4, 0., 1.)), smoothstep(-.1, .12, h)); c += vec3(1.5,1.45,1.3) * pow(max(dot(v, normalize(vec3(-.4,.7,-.5))), 0.), 24.); c += vec3(1.1,.55,.2) * pow(max(dot(v, normalize(vec3(.8,.15,.4))), 0.), 14.); gl_FragColor = vec4(c, 1.); }' });
    s.add(new THREE.Mesh(g, m)); this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(s, .02).texture;
  }
  quality(q) {
    this.q = q; const n = [3, 6, 10][q]; while (this.points.length > n) { const l = this.points.pop(); this.scene.remove(l); l.dispose(); } while (this.points.length < n) { const l = new THREE.PointLight('#ffffff', 0, 10, 1.6); this.points.push(l); this.scene.add(l); }
    this.shade = q > 0; const s = q === 2 ? 2048 : 1024; for (const l of [this.moon, this.torch]) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } this.near = q === 0 ? 0 : 1; this.lit(); this.filled = null;
  }
  lit() { const out = this.map ? this.map.outdoor : true; this.moon.visible = out; this.moon.castShadow = this.shade && out; this.torch.castShadow = this.shade && !out; this.renderer.shadowMap.needsUpdate = true; }

  // --- an area ---
  build(game) {
    const m = this.map = game.map, L = this.look = LOOK[AREAS[game.area].biome], u = this.uni; for (const o of [...this.root.children]) { this.root.remove(o); if (o.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }
    this.sky.color.set(L.sky[0]); this.sky.groundColor.set(L.sky[1]); this.sky.intensity = L.sky[2]; this.scene.environmentIntensity = m.outdoor ? .5 : .22; if (L.moon) { this.moon.color.set(L.moon[0]); this.moon.intensity = L.moon[1]; }
    shared.uFogCol.value.set(L.fog); shared.uFogK.value = L.far; { const c = new THREE.Color(L.mist[0]); shared.uMist.value.set(c.r, c.g, c.b, L.mist[1]); } this.scene.background = new THREE.Color(L.fog); shared.uWind.value = m.outdoor ? 1 : .2;
    u.uLay.value.set(LAYER[L.ground[0]], LAYER[L.ground[1]], LAYER[L.ground[2]], L.wall ? LAYER[L.wall] : LAYER.rock); u.uTint.value.setRGB(...L.tint); u.uWet.value = m.outdoor ? 1 : .6;
    this.lit(); this.steady = []; this.flames = []; this.props = []; this.holes(game); this.floor(m); if (!m.outdoor) this.walls(m, L); this.dress(game); this.filled = null; this.meshes = {};
  }
  /** Stairs down open the floor they stand in. */
  holes(game) { const h = this.uni.uHole.value; h.forEach(v => v.set(0, 0, 0, -9)); let k = 0; for (const o of game.objects) if (o.kind === 'portal') { o.turn = this.facing(game.map, o); if (o.style === 'stairs_down' && k < 2) h[k++].set(o.x, o.y, Math.sin(o.turn), Math.cos(o.turn)); } }
  /** Which way a gate looks: along the side with the most room. */
  facing(m, o) {
    if (m.outdoor && o.style === 'gate') return o.y < m.H / 2 ? 0 : Math.PI;
    let best = 0, far = -1; for (const [a, dx, dy] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]]) { let n = 0; while (n < 7 && m.isFloor(Math.floor(o.x + dx * (n + 1)), Math.floor(o.y + dy * (n + 1)))) n++; if (n + (a === 0 || a === Math.PI / 2 ? 2.5 : 0) > far) { far = n + (a === 0 || a === Math.PI / 2 ? 2.5 : 0); best = a; } } return best;
  }

  floor(m) {
    const { W, H } = m, px = new Uint8Array(W * H * 4), wet = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, g = m.ground[i]; let ao = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (m.inside(x + a, y + b) ? m.map[(y + b) * W + x + a] !== 1 && m.ground[(y + b) * W + x + a] !== WATER : 1) ao++;
      px[i * 4] = g === PATH ? 255 : 0; px[i * 4 + 1] = g === WATER ? 255 : 0; px[i * 4 + 2] = m.outdoor ? (m.obst.has(i) ? 255 : ao * 14) : g === VOID ? 255 : ao * 22; px[i * 4 + 3] = g === VOID ? 0 : 255; wet[i] = g === WATER ? 1 : 0;
    }
    const t = new THREE.DataTexture(px, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.uni.tMap.value?.dispose(); this.uni.tMap.value = t; this.uni.uSize.value.set(W, H);
    const E = this.edge = m.outdoor ? 13 : 0, at = (a, x, y) => a[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))], cover = (x, y) => { let s = 0, w = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = Math.floor(x) + a, j = Math.floor(y) + b, d = Math.hypot(i + .5 - x, j + .5 - y), k = Math.max(0, 1.5 - d); s += at(wet, i, j) * k; w += k; } return s / w; };
    this.wetAt = cover; const S = m.outdoor ? 2 : 1, nx = (W + 2 * E) * S + 1, ny = (H + 2 * E) * S + 1, pos = new Float32Array(nx * ny * 3), idx = []; this.heights = { S, E, nx, ny, pos }; let any = false;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = i / S - E, y = j / S - E, k = j * nx + i; let h = 0;
      if (m.outdoor) { const c = cover(x, y); if (c > 0) any = true; h = (soft(x * .32, y * .32) - .5) * .2 + (soft(x * 1.1 + 40, y * 1.1) - .5) * .07 - .55 * sm(.12, .75, c); }
      else h = this.look.ground[0] === 'cave' ? (soft(x * .7, y * .7) - .5) * .1 : 0;
      pos.set([x, h, y], k * 3); if (i && j && (m.outdoor || m.ground[Math.floor((j - 1) / S) * W + Math.floor((i - 1) / S)] !== VOID)) idx.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const f = new THREE.Mesh(g, this.ground); f.own = true; f.receiveShadow = true; f.frustumCulled = false; this.root.add(f);
    if (any) { const w = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, -.13, H / 2), this.water); w.own = true; w.receiveShadow = true; this.root.add(w); }
  }
  /** Height of the ground under a spot. */
  height(x, y) { const h = this.heights; if (!h) return 0; const { S, E, nx, ny, pos } = h, fx = Math.min(nx - 1.001, Math.max(0, (x + E) * S)), fy = Math.min(ny - 1.001, Math.max(0, (y + E) * S)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * nx + i; return (pos[k * 3 + 1] * (1 - u) + pos[k * 3 + 4] * u) * (1 - v) + (pos[(k + nx) * 3 + 1] * (1 - u) + pos[(k + nx) * 3 + 4] * u) * v; }

  /** Stone round the halls: tall behind them, cut low where it would stand before the hero. */
  walls(m, L) {
    const { W, H } = m, rough = L.wall === 'rock' ? .2 : L.wall === 'sinew' ? .09 : .012, isV = (x, y) => !m.inside(x, y) || m.ground[y * W + x] === VOID, high = new Map();
    const hAt = (x, y) => { const k = y * 1000 + x; if (high.has(k)) return high.get(k); let h = 0; if (isV(x, y)) { let near = false, hides = false; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (!isV(x + a, y + b)) { near = true; if (a <= 0 && b <= 0) hides = true; } h = near ? hides ? .5 : 2.7 : 0; } high.set(k, h); return h; };
    const P = [], N = [], I = [], E = [], bend = (x, y, z) => { const a = soft(x * 1.3 + y * 1.7, z * 1.3 + 9) - .5, b = soft(z * 1.3 - y * 1.4 + 30, x * 1.3) - .5, c = soft(x * 1.9 + 70, z * 1.9 + y) - .5; return [x + a * rough * 3, y + c * rough * 1.6 * Math.min(1, y * 2), z + b * rough * 3]; };
    const quad = (a, b, c, d, nu, nv, n, e) => { const s = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = [0, 1, 2].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v); P.push(...bend(...p)); N.push(...n); E.push(e); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = s + j * (nu + 1) + i; I.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } };
    this.faces = []; const fine = rough > .05 ? 3 : 1;
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
      const h = hAt(x, y); if (!h) continue; quad([x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], [x, h, y], fine, fine, [0, 1, 0], h > 1 ? 1 : .25);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const o = hAt(x + dx, y + dy), fl = !isV(x + dx, y + dy); if (o >= h || (!fl && !o)) continue; const lo = fl ? -.05 : o, cx = x + .5 + dx * .5, cz = y + .5 + dy * .5, tx = dy, tz = -dx, a = [cx - tx * .5, lo, cz - tz * .5], b = [cx + tx * .5, lo, cz + tz * .5];
        quad(a, b, [b[0], h, b[2]], [a[0], h, a[2]], fine, fine > 1 ? Math.ceil((h - lo) * 2.5) : 1, [dx, 0, dy], 0); if (fl && h > 1 && (dx > 0 || dy > 0)) this.faces.push({ x: cx + dx * .02, y: cz + dy * .02, turn: Math.atan2(dx, dy), dx, dy });
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTop', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); if (rough > .05) { const flat = g.getAttribute('normal').array.slice(); g.computeVertexNormals(); const n = g.getAttribute('normal').array; for (let i = 0; i < n.length; i++) n[i] = n[i] * .8 + flat[i] * .2; }
    const w = new THREE.Mesh(g, this.wallMat); w.own = true; w.castShadow = w.receiveShadow = true; w.frustumCulled = false; this.root.add(w);
  }

  // --- what stands about: kept as places, drawn as instances round the hero ---
  put(name, x, y, turn = 0, size = 1, lift = 0) { this.props.push({ name, x, y, h: this.height(x, y) + lift, turn, size }); }
  dress(game) {
    const m = this.map, { W } = m; this.steady = [];
    for (const [i, kind] of m.obst) {
      const x = i % W, y = (i / W) | 0, a = hash(x, y), b = hash(x, y, 1), c = hash(x, y, 2), list = MODELS[kind] || MODELS.rock; let name = list[Math.floor(a * list.length)], turn = b * 6.283, size = .85 + .35 * c, ox = 0, oy = 0;
      const has = (dx, dy) => m.obst.get(m.idx(x + dx, y + dy)) === kind;
      if (kind === 'fence') { turn = m.fenceDir?.get(i) ? 0 : Math.PI / 2; size = 1; }
      else if (kind === 'palisade') { turn = has(1, 0) || has(-1, 0) ? 0 : Math.PI / 2; size = 1; }
      else if (kind === 'wall') { turn = Math.floor(b * 4) * Math.PI / 2; size = 1; const hides = m.isFloor(x - 1, y) || m.isFloor(x, y - 1) || m.isFloor(x - 1, y - 1); name = MODELS.wall[hides ? (a < .3 ? 1 : 2) : a < .7 ? 0 : 1]; }
      else if (kind === 'tent') { const f = m.spots.fire; turn = f ? Math.atan2(f.x - x - .5, f.y - y - .5) : turn; size = 1.15; }
      else if (kind === 'firepit') size = 1.15; else if (kind === 'grave') { turn = (b - .5) * .5; size = 1.05; } else if (kind === 'gallows') turn = .4 + (b - .5); else if (kind === 'pillar') { turn = 0; size = 1; if (m.outdoor) name = a < .5 ? 'pillar1' : 'pillar2'; else name = 'pillar1'; }
      else if (kind === 'rock') size = 1 + .5 * c; else { ox = (hash(x, y, 3) - .5) * .4; oy = (hash(x, y, 4) - .5) * .4; }
      this.put(name, x + .5 + ox, y + .5 + oy, turn, size);
      if (kind === 'tent') { const s = Math.sin(turn), q = Math.cos(turn); this.lampAt(x + .5 + s * 1.7, 1.6, y + .5 + q * 1.7, '#ffa24a', 5, 5, .15); }
    }
    for (const o of game.objects) {
      if (o.kind === 'waypoint') { this.put('waypoint', o.x, o.y); this.lampAt(o.x, .8, o.y, '#5aa8ff', 7, 5, .1, () => o.active || game.areas[game.area].waypoint ? 1 : .25); }
      if (o.kind !== 'portal') continue; const s = Math.sin(o.turn), c = Math.cos(o.turn), back = { cave: .75, door: .5, stairs_up: .9, stairs_down: 0, gate: .2 }[o.style] || 0; this.put(o.style, o.x - s * back, o.y - c * back, o.turn);
      const to = o.style === 'gate' ? ['#ffb060', 9, 1.7, .6] : o.style === 'stairs_up' ? ['#a8c4ff', 9, 2.6, -.6] : o.style === 'stairs_down' ? ['#ff7a3a', 6, .3, -.4] : ['#8a9cff', 5, 1.2, .3]; this.lampAt(o.x + s * to[3], to[2], o.y + c * to[3], to[0], to[1], 6, .1);
    }
    for (const f of game.fires) { if (!f.big) this.put(f.camp ? 'firepit1' : 'brazier', f.x, f.y, hash(f.x * 10 | 0, 3) * 6); const h = this.height(f.x, f.y) + (f.big || f.camp ? .25 : 1.05), k = f.big ? 1.5 : f.camp ? 1 : .6; this.flames.push({ x: f.x, y: h, z: f.y, size: k }); this.lampAt(f.x, h + .75, f.y, '#ff9440', f.big ? 34 : f.camp ? 22 : 20, f.big ? 13 : 10, .3); }
    if (!m.outdoor) this.inside(m, game); else this.outside(m);
  }
  lampAt(x, y, z, color, power, range, flicker = 0, on = null) { this.steady.push({ x, y, z, color: new THREE.Color(color), power, range, flicker, on, seed: x * 7 + z * 3 }); }
  /** Sconces along the walls, old bones and jars in the corners. */
  inside(m, game) {
    const open = p => dist(p, m.exit) > 2.5 && dist(p, m.entrance) > 2.5, set = [];
    if (this.look.wall !== 'rock') for (const f of this.faces) { const p = { x: f.x, y: f.y }; if (!open(p) || set.some(o => dist(o, p) < 6.5) || hash(f.x * 4 | 0, f.y * 4 | 0, 5) > .5) continue; set.push(p); this.put('sconce', f.x, f.y, f.turn); const x = f.x + f.dx * .22, z = f.y + f.dy * .22; this.flames.push({ x, y: 1.9, z, size: .32 }); this.lampAt(x + f.dx * .5, 2.0, z + f.dy * .5, this.look.wall === 'sinew' ? '#ff5a3a' : '#ff9a4a', 9, 7.5, .3); }
    for (let y = 1; y < m.H - 1; y++) for (let x = 1; x < m.W - 1; x++) {
      if (!m.isFloor(x, y)) continue; const a = hash(x, y, 7), L = !m.isFloor(x - 1, y), U = !m.isFloor(x, y - 1); if (a < .025) this.put(a < .012 ? 'bones2' : 'bones1', x + .3 + hash(x, y, 8) * .4, y + .3 + hash(x, y, 9) * .4, a * 900, .9);
      else if (L && U && this.look.wall !== 'rock' && a < .6 && open({ x, y })) { const k = ['urn', 'urn', 'barrel', 'crate'][Math.floor(hash(x, y, 10) * 4)]; this.put(k, x + .24, y + .24, a * 30, k === 'urn' ? 1 : .85); if (a < .3) this.put('urn', x + .7, y + .16, a * 50, .8); }
      else if (this.look.wall === 'rock' && (L || U) && a < .3) this.put('rock' + (1 + Math.floor(a * 9)), x + (L ? .04 : .5), y + (U ? .04 : .5), a * 40, .35 + .3 * hash(x, y, 11));
    }
  }
  outside(m) {
    // the wild goes on beyond the edge: trees behind, only low growth where it would hide the hero
    const { W, H } = m, seen = {}, kinds = []; for (const [i, k] of m.obst) { const x = i % W, y = (i / W) | 0; if ((x < 3 || y < 3 || x > W - 4 || y > H - 4) && /willow|deadtree|pine/.test(k)) seen[k] = (seen[k] || 0) + 1; } for (const k in seen) kinds.push(k); if (!kinds.length) kinds.push('pine', 'deadtree');
    for (let y = -12; y < H + 12; y++) for (let x = -12; x < W + 12; x++) { if (m.inside(x, y)) continue; const a = hash(x, y, 12), b = hash(x, y, 13), far = x < 0 || y < 0, list = MODELS[far ? kinds[Math.floor(b * kinds.length)] : ['reeds', 'bush', 'bush', 'stump', 'rock'][Math.floor(b * 5)]]; if (a < (far ? .36 : .3)) this.put(list[Math.floor(a * 97) % list.length], x + .5, y + .5, b * 40, .9 + .4 * hash(x, y, 14)); }
    for (let y = 1; y < m.H - 1; y++) for (let x = 1; x < m.W - 1; x++) { const a = hash(x, y, 7); if (m.isFloor(x, y) && m.ground[y * m.W + x] !== PATH && a < .012) this.put('rock' + (1 + Math.floor(a * 240)), x + .5, y + .5, a * 900, .16 + .14 * hash(x, y, 8), -.02); } }

  /** Fills the instance lists with everything within sight of f. */
  fill(f) {
    const R = this.map.outdoor ? 21 : 18, z = Math.max(.8, (this.sight ?? 19) / 19), wide = Math.max(.8, this.camera.aspect / 1.78), by = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(); this.filled = { x: f.x, y: f.y, z: this.sight ?? 19 };
    for (const p of this.props) { const dx = p.x - f.x, dy = p.y - f.y; const u = Math.abs(dx - dy) * .7071, v_ = (dx + dy) * .7071; if (dx * dx + dy * dy > R * R * z * z || u > 14.5 * z * wide || v_ > 9.5 * z || v_ < -17.5 * z) continue; const r = SWAY.has(p.name) ? [0, 4.5, 8][this.q] : 13, l = this.near && dx * dx + dy * dy < r * r ? 0 : 1; (by[p.name + '|' + l] ||= []).push(p); }
    for (const k in this.meshes) if (!by[k]) this.meshes[k].count = 0;
    for (const k in by) {
      const [name, l] = k.split('|'), model = ready[name], list = by[k]; let I = this.meshes[k];
      if (!I || I.capacity < list.length) { if (I) { this.root.remove(I); I.dispose(); } I = this.meshes[k] = new THREE.InstancedMesh(model.lods[+l], this.propMat(name), list.length + 12); I.capacity = list.length + 12; I.frustumCulled = false; I.castShadow = I.receiveShadow = true; this.root.add(I); }
      list.forEach((p, i) => { M.compose(v.set(p.x, p.h, p.y), Q.setFromAxisAngle(up, p.turn), s.setScalar(p.size * model.scale)); I.setMatrixAt(i, M); }); I.count = list.length; I.instanceMatrix.needsUpdate = true;
    }
    if (this.map.outdoor && this.look.grass) this.sow(f);
  }
  propMat(name) { const k = (SWAY.has(name) ? 's' : '') + (TALL.test(name) ? 't' : ''); return this.mats[name === 'waypoint' ? 'way' : k] ||= surface({ ...(k.includes('s') ? { sway: 1 } : {}), ...(k.includes('t') ? { see: 1 } : {}) }); }
  sow(f) {
    if (!this.grass) this.grass = this.tuft(); const G = this.grass; if (!G.parent) this.root.add(G); const m = this.map, dense = [2, 4, 7][this.q], R = 14.5, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), a = new THREE.Color(this.look.grass[0]), b = new THREE.Color(this.look.grass[1]), c = new THREE.Color(); let n = 0;
    for (let y = Math.floor(f.y - R); y < f.y + R; y++) for (let x = Math.floor(f.x - R); x < f.x + R; x++) {
      if (!m.inside(x, y)) continue; const i = y * m.W + x, g = m.ground[i], o = m.obst.get(i), d = g === PATH ? .12 : g === WATER ? .22 : o ? .8 : .35 + .9 * soft(x * .23 + 9, y * .23); for (let k = 0; k < dense * d; k++) {
        if (n >= G.capacity) break; const px = x + hash(x, y, 20 + k), py = y + hash(x, y, 40 + k), h = this.height(px, py); if (h < -.16) continue; const z = .55 + .75 * hash(x, y, 60 + k); M.compose(v.set(px, h - .02, py), Q.setFromAxisAngle(up, hash(x, y, 80 + k) * 6.3), s.set(z, z * (.7 + .6 * hash(x, y, 90 + k)), z)); G.setMatrixAt(n, M); G.setColorAt(n, c.copy(a).lerp(b, hash(x, y, 70 + k))); n++;
      }
    }
    G.count = n; G.instanceMatrix.needsUpdate = true; if (G.instanceColor) G.instanceColor.needsUpdate = true;
  }
  tuft() {
    const P = [], N = [], C = [], I = []; for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .03 + .012 * k, h = .2 + .13 * hash(k, 1), w = .013, l = .07 + .09 * hash(k, 2), x = r * Math.cos(a), z = r * Math.sin(a), s = P.length / 3; for (const [t, q] of [[0, 1], [.55, .8], [1, 0]]) for (const e of q ? [-1, 1] : [0]) { P.push(x + Math.cos(a) * l * t * t - Math.sin(a) * w * q * e, h * t, z + Math.sin(a) * l * t * t + Math.cos(a) * w * q * e); N.push(Math.cos(a) * .4, .9, Math.sin(a) * .4); C.push(.35 + .75 * t); } I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2, s + 2, s + 3, s + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, envMapIntensity: .3 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, shared); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK; varying vec3 vW; uniform float uTime, uWind; uniform vec3 uFocus;').replace('#include <project_vertex>', `vec4 o = instanceMatrix * vec4(0., 0., 0., 1.); vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); float hh = position.y * position.y * 5.; mvPosition.xz += vec2(sin(uTime * 1.7 + o.x * .8 + o.z * .5), cos(uTime * 1.3 + o.z * .9)) * hh * .13 * uWind; vec2 pd = mvPosition.xz - uFocus.xz; float pl = length(pd); mvPosition.xz += pd / max(pl, .01) * smoothstep(.6, .1, pl) * hh * .9; mvPosition.y -= smoothstep(.6, .1, pl) * hh * .5;
      vW = mvPosition.xyz; vK = aK; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(vW, 1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK; varying vec3 vW;${AIR}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vK;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, vW);'); };
    const G = new THREE.InstancedMesh(g, m, 5200); G.capacity = 5200; G.frustumCulled = false; G.receiveShadow = true; return G;
  }

  // --- surfaces ---
  makeGround() {
    const m = new THREE.MeshStandardMaterial({ roughness: .9 }), U = this.uni; m.envMapIntensity = .8;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PLACE}uniform sampler2D tMap; uniform vec2 uSize; uniform vec4 uLay; uniform vec3 uTint; uniform vec4 uHole[2]; uniform float uWet;${LAY}${AIR}${BUMP}`)
        .replace('#include <map_fragment>', /* glsl */`
          for (int k = 0; k < 2; k++) { vec2 d = vW.xz - uHole[k].xy, c = uHole[k].zw; if (c.y > -5. && abs(dot(d, vec2(c.y, -c.x))) < .8 && abs(dot(d, c)) < 1.24) discard; }
          vec2 p = vW.xz; float n1 = vnoise(p * .9), n2 = vnoise(p * 2.3 + 11.), n3 = vnoise(p * .21 + 4.); vec2 wob = (vec2(n1, vnoise(p * .9 + 31.)) - .5) * .9 + (vec2(n2, vnoise(p * 2.3 + 51.)) - .5) * .35;
          vec4 M = texture2D(tMap, (p + wob) / uSize), S = texture2D(tMap, p / uSize); vec2 uv = p * .23;
          Lay A = lay(uv, uLay.x), B = lay(uv * 1.07 + .3, uLay.y), C = lay(uv * (uLay.z == uLay.x ? 1. : 1.1), uLay.z);
          float drift = smoothstep(.5, .74, n3 * .75 + n1 * .25 + M.b * .3 * uWet), path = M.r;
          float wb = clamp((B.n.z - A.n.z) * 1.2 + drift * 3. - 1., 0., 1.); vec3 c = mix(A.c, B.c, wb), n = mix(A.n, B.n, wb); float wc = clamp((C.n.z - n.z) * 1.1 + path * 3. - 1., 0., 1.); c = mix(c, C.c, wc); n = mix(n, C.n, wc);
          float bed = smoothstep(.25, .8, S.g), shore = smoothstep(.02, .4, S.g) * (1. - .5 * bed); c = mix(c, lay(uv * 1.3, 1.).c * vec3(.45, .5, .42), max(shore * .75, bed));
          float damp = clamp(smoothstep(.55, .85, n3 * .5 + n2 * .3 + wc * .22 - n.z * .35) * uWet + shore, 0., 1.);
          c *= uTint * (.82 + .42 * n3 + .14 * n1) * mix(1., .62, damp); c *= 1. - .45 * smoothstep(.2, 1., S.b); diffuseColor.rgb = c * 1.7;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.97 - .22 * n.z, .2, damp * (1. - n.z * .7));')
        .replace('#include <normal_fragment_maps>', 'normal = bump(normal, uv, (n.xy * 2. - 1.) * mix(1.15, .45, damp), -vViewPosition);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, vW);');
    }; return m;
  }
  makeWall() {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, shadowSide: THREE.DoubleSide }), U = this.uni; m.envMapIntensity = .7;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACE}attribute float aTop; varying float vTop;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal; vTop = aTop;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PLACE}varying float vTop; uniform vec4 uLay; uniform vec3 uTint; ${LAY}${AIR}${BUMP}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 an = abs(normalize(vN)); vec2 uv = (an.y > .6 ? vW.xz : an.x > an.z ? vec2(-vW.z * sign(vN.x), vW.y) : vec2(vW.x * sign(vN.z), vW.y)) * .33; Lay A = lay(uv, uLay.w); vec3 n = A.n;
          float g = vnoise(vW.xz * .8 + vW.y * .6), drip = vnoise(vec2((vW.x + vW.z) * 5., vW.y * .7)); vec3 c = A.c * uTint * (.75 + .5 * g) * mix(1., .55, smoothstep(.5, .9, drip * (1. - vW.y * .2)));
          c *= mix(.38, 1., smoothstep(-.05, .55, vW.y)); if (vTop > 0.) c *= vTop > .5 ? .1 : .55; diffuseColor.rgb = c * 1.75;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95 - .2 * n.z, .4, smoothstep(.55, .9, drip) * .6);')
        .replace('#include <normal_fragment_maps>', 'normal = bump(normal, uv, (n.xy * 2. - 1.) * 1.2, -vViewPosition);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, vW);');
    }; return m;
  }
  makeWater() {
    const m = new THREE.MeshStandardMaterial({ roughness: .06, metalness: 0, transparent: true, color: '#0c1410' }), U = this.uni; m.envMapIntensity = 1.6;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PLACE}uniform sampler2D tMap; uniform vec2 uSize;${AIR}${BUMP}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec2 p = vW.xz, q = p + vec2(uTime * .12, uTime * .07); float e = .06; #define WH(o) (vnoise((q + o) * 1.7) * .5 + vnoise((q.yx + o.yx - uTime * .1) * 3.9 + 7.) * .3 + vnoise((p + o) * 8. - uTime * .35) * .1)
          float h0 = WH(vec2(0.)); vec2 slope = vec2(WH(vec2(e, 0.)) - h0, WH(vec2(0., e)) - h0) / e; float wet = texture2D(tMap, p / uSize).g, deep = smoothstep(.3, .85, wet);
          float scum = smoothstep(.62, .78, vnoise(p * .55 + 3.) * .7 + vnoise(p * 3.1 + uTime * .02) * .3); diffuseColor.rgb = mix(vec3(.02, .028, .022), vec3(.07, .085, .03), scum * .8); diffuseColor.a = mix(.35, .93, deep); diffuseColor.rgb += vec3(.10, .11, .09) * smoothstep(.16, .0, abs(wet - .36 + .05 * sin(uTime * .8 + p.x * 2. + p.y))) * .5;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.07, .6, scum);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * .16, 1., -slope.y * .16)), 0.)).xyz);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, vW);');
      s.fragmentShader = s.fragmentShader.replace(/#define WH\(o\) (.*)/, '\n#define WH(o) $1\n');
    }; return m;
  }

  // --- every frame ---
  /** A light for this frame: missiles, spells, burning things. */
  lamp(x, y, z, color, power, range) { this.lampList.push({ x, y, z, color, power, range }); }
  update(dt, f) {
    this.time += dt; shared.uTime.value = this.time; shared.uFocus.value.set(f.x, this.height(f.x, f.y), f.y); if (!this.filled || Math.hypot(this.filled.x - f.x, this.filled.y - f.y) > 1.5 || Math.abs(this.filled.z - (this.sight ?? 19)) > 1.5) this.fill(f);
    const y = shared.uFocus.value.y; if (this.map.outdoor) { const g = 30 / this.moon.shadow.mapSize.x * 8, x = Math.round(f.x / g) * g, z = Math.round(f.y / g) * g; this.moon.position.set(x - 9, 20, z + 5); this.moon.target.position.set(x, 0, z); }
    const t = this.time, w = 1 + .05 * Math.sin(t * 9.1) + .04 * Math.sin(t * 13.7); this.torch.position.set(f.x + 2.7, y + 6.4, f.y + 2.7); this.torch.target.position.set(f.x, y, f.y); this.torch.intensity = this.look.hero * (this.map.outdoor ? 2.5 : 2.75) * w * (this.dim ?? 1); this.torch.distance = this.map.outdoor ? 14 : 19;
    const cand = []; for (const l of this.steady) { const d = Math.hypot(l.x - f.x, l.z - f.y); if (d < 17) cand.push([l.power / (9 + d * d), l]); } for (const l of this.lampList) { const d = Math.hypot(l.x - f.x, l.z - f.y); if (d < 15) cand.push([1.6 * l.power / (6 + d * d), l]); } cand.sort((a, b) => b[0] - a[0]);
    this.points.forEach((p, i) => { const l = cand[i]?.[1]; if (!l) { p.intensity = 0; return; } p.position.set(l.x, l.y, l.z); p.color.set(l.color); p.distance = l.range; p.intensity = l.power * (l.flicker ? 1 + l.flicker * (.5 * Math.sin(t * 11 + l.seed) + .35 * Math.sin(t * 17.3 + l.seed * 2) + .3 * Math.sin(t * 5.1 + l.seed)) : 1) * (l.on ? l.on() : 1); });
    this.lampList.length = 0;
  }
}

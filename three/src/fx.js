// What the rules ask to be shown: blood, sparks, novas, curses, fires, missiles and skills at work.
// Game calls these by name (see game.js); sound and the numbers over heads are passed on.
import * as THREE from 'three';
import { Sprites, instanced, premul, HEAD, DOT, STREAK, FLAME, SMOKE, RING, STAR, MOTE } from './sprites.js';
import { loadModel, ready, surface, still } from './models.js';

const { random, sin, cos, PI, hypot, max, min } = Math, rnd = (a, b) => a + random() * (b - a), V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), hex = c => typeof c === 'string' && /^[0-9a-f]{6}$/i.test(c) ? '#' + c : c || '#e8e0d0';
const HUE = { fire: '#ff8a2a', cold: '#8ec8ff', lit: '#cfd8ff', pois: '#7adf3a', phys: '#d8ccb4' }, FLIES = ['arrow', 'bonespear', 'skull', 'bonewall', 'shard'];

export class Effects {
  constructor(scene, world) {
    this.world = world; this.s = new Sprites(scene, { lights: 0, count: 2600 }); this.scene = scene; this.flash_ = []; this.shakeK = 0; this.hurtK = 0; this.meshes = new Map(); this.props = []; this.audio = null; this.ui = null; this.busy = 1;
    // flat things on the ground, drawn afresh every frame: rings, circles of runes, shadows, wedges
    this.flat = instanced(260, [['iPos', 3], ['iSize', 1], ['iCol', 4], ['iKind', 1], ['iTurn', 1], ['iArg', 1]], new THREE.ShaderMaterial({ ...premul, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { uT: this.s.time },
      vertexShader: 'attribute vec3 iPos; attribute float iSize, iKind, iTurn, iArg; attribute vec4 iCol; varying vec2 vP; varying vec4 vC; varying float vK, vA; void main(){ vP = position.xy; vC = iCol; vK = iKind; vA = iArg; float c = cos(iTurn), s = sin(iTurn); vec2 p = vec2(position.x * c + position.y * s, position.y * c - position.x * s) * iSize; gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(p.x, .035, p.y), 1.); }',
      fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vK, vA; uniform float uT; ${HEAD}
        void main(){ float r = length(vP), a = 0., cover = 0.; if (r > 1.) discard; float an = atan(vP.y, vP.x);
          if (vK < .5) { a = smoothstep(1., .15, r) * vC.a; gl_FragColor = vec4(0., 0., 0., a); return; }
          else if (vK < 1.5) a = smoothstep(.86, .93, r) * smoothstep(1., .95, r) + .1 * smoothstep(.3, 1., r);
          else if (vK < 2.5) { float ring = smoothstep(.02, .0, abs(r - .95)) + smoothstep(.015, .0, abs(r - .78)); float seg = fract((an + uT * .35) / 6.2832 * 14.); float glyph = step(.8, r) * step(r, .93) * step(.3, seg) * step(seg, .7) * step(.45, h1(vec2(floor((an + uT * .35) / 6.2832 * 14.), floor(r * 34.)))); float q = fract((an - uT * .25) / 6.2832 * 3.), tri = smoothstep(.02, 0., abs(r * cos((q - .5) * 2.0944) - .39)) * step(r, .78); a = ring + glyph + tri * .8 + .16 * (1. - r); a *= .75 + .25 * vn(vP * 6. + uT); }
          else if (vK < 3.5) { float n = fbm(vP * 2.6 + vec2(uT * .15, -uT * .1)), edge = 1. - r + (n - .5) * .7; a = smoothstep(0., .5, edge) * (.45 + .6 * n); cover = .55; }
          else { float half_ = vA, d = half_ - abs(an - 1.5708); if (d < 0.) discard; a = smoothstep(0., .18, d) * smoothstep(.0, .4, r) * smoothstep(1., .8, r); }
          a = clamp(a, 0., 1.) * vC.a; gl_FragColor = vec4(vC.rgb * a, a * cover); }` }), 4);
    scene.add(this.flat.mesh); this.flats = []; this.rings = [];
  }
  load() { return Promise.all(FLIES.map(loadModel)); }
  at(p, y = 1) { return V3(p.x, this.world.height(p.x, p.y) + y, p.y); }
  /** A flat mark for this frame. kind: 0 shadow, 1 ring, 2 circle of runes, 3 stain, 4 wedge */
  ground(p, size, col, a = 1, kind = 1, turn = 0, arg = 0, k = 1) { const c = new THREE.Color(col); this.flats.push([p.x, this.world.height(p.x, p.y), p.y, size, c.r * k, c.g * k, c.b * k, a, kind, turn, arg]); }

  // --- passed on ---
  sound(name, at, extra) { this.audio?.play(name, at, extra); }
  itemSound(it) { this.audio?.item(it); }
  floater(at, text, color) { this.ui?.floater(at, text, color); }
  shake(k) { this.shakeK = min(16, max(this.shakeK, k)); }
  hurt(k) { this.hurtK = min(1, this.hurtK + .1 + k * 1.8); }
  area(game) { this.s.clear(); this.flash_.length = this.rings.length = this.props.length = 0; for (const m of this.meshes.values()) m.removeFromParent(); this.meshes.clear(); this.onArea?.(game); }
  light(p, col, power, range, life, y = 1.2) { this.flash_.push({ p: this.at(p, y), col, power, range, life, t: 0 }); }

  // --- blows ---
  burst(p, col, n, speed = 1.6, y = .6, life = .6, up = 2) { col = hex(col); const q = this.at(p, y); for (let i = 0; i < n; i++) { const a = rnd(0, 2 * PI), v = rnd(.3, 1) * speed; this.s.add(q, { kind: i % 3 ? DOT : MOTE, vel: V3(cos(a) * v, rnd(.4, 1) * up, sin(a) * v), life: life * rnd(.6, 1.3), size: rnd(.03, .075), g: 5, drag: 1, col, k: 1.4 }); } }
  blood(m, n = 6) {
    const col = hex(m.d?.blood || '5a0d0d'), dry = /6d675a|1a1020|203040/.test(col), p = this.at(m, .95 * (m.scale || 1)); const c = new THREE.Color(col).multiplyScalar(dry ? 1.2 : 2.2);
    for (let i = 0; i < n + 3; i++) { const a = rnd(0, 2 * PI), v = rnd(.5, 2.6); this.s.add(p, { kind: SMOKE, vel: V3(cos(a) * v, rnd(.4, 2.8), sin(a) * v), life: rnd(.3, .6), size: rnd(.03, .09), g: 9, col: c, a: 1.2 }); }
    if (random() < .5) this.stain({ x: m.x + rnd(-.4, .4), y: m.y + rnd(-.4, .4) }, rnd(.15, .32), col);
  }
  stain(p, size, col, a = .85) { this.s.mark(this.at(p, .03), UP, size, new THREE.Color(hex(col)).multiplyScalar(.55), 1, a, true); }
  sparks(m, crit) { this.s.sparks(this.at(m, 1.05), crit ? 16 : 6, crit ? '#ffd070' : '#ffe2b0', { speed: crit ? 7 : 4.5, life: .32, size: .02, k: 5 }); if (crit) this.s.add(this.at(m, 1.05), { kind: STAR, size: .7, life: .16, col: '#ffdf9a', k: 3 }); }
  spellHit(m, e) {
    const p = this.at(m, .95), c = HUE[e] || HUE.phys; if (e === 'fire') { for (let i = 0; i < 5; i++) this.s.add(p, { kind: FLAME, vel: V3(rnd(-1, 1), rnd(.4, 2), rnd(-1, 1)), size: rnd(.16, .34), life: rnd(.25, .5), g: -1, col: '#ff9a3a', k: 1.8 }); } else if (e === 'lit') this.s.sparks(p, 9, '#b8c8ff', { speed: 5, life: .25, k: 6 }); else if (e === 'pois') this.s.puff(p, 3, { col: '#5f8a2a', size: .22, speed: .6, a: .5 }); else this.s.add(p, { kind: DOT, size: .4, life: .2, col: c, k: 1.6 });
  }
  kill(m) {
    const big = m.boss ? 3 : m.unique ? 1.8 : 1, col = m.d.blood; this.blood(m, 12 * big); this.stain(m, .55 * m.scale * (m.d.r / .3), col); if (big > 1) { this.ring(m, 1.6 * big, .5, '#ffcf80'); this.light(m, '#ffcf80', 30 * big, 9, .5); }
    if (/bonewalker|bone_archer/.test(m.kind)) this.burst(m, '#cfc3a4', 14, 2.2, .8, .7, 3); if (m.kind === 'wraith') { this.s.puff(this.at(m, .8), 8, { col: '#6f8aa0', size: .5, a: .4, up: 1.4 }); }
  }
  /** A corpse blown apart. */
  gore(c, r) { this.blood(c, 34); for (let i = 0; i < 5; i++) this.stain({ x: c.x + rnd(-1, 1), y: c.y + rnd(-1, 1) }, rnd(.3, .65), c.d.blood); this.burst(c, '#d8c9a8', 14, 4, .5, .8, 4); this.ring(c, r, .3, '#d0402a'); this.light(c, '#ff4a2a', 26, 7, .3); }
  dust(p, n) { for (let i = 0; i < n; i++) { const a = rnd(0, 2 * PI); this.s.puff(this.at({ x: p.x + cos(a) * .4, y: p.y + sin(a) * .4 }, .1), 1, { col: '#7a6c58', size: rnd(.2, .5), speed: n > 6 ? 2 : .5, life: .7, a: .32, up: .2, dir: V3(cos(a), 0, sin(a)) }); } }

  // --- spells ---
  flash(p) { this.light(p, '#ffb060', 90, 11, .35); }
  ring(p, r, life, col) { this.rings.push({ p: { x: p.x, y: p.y }, r, life, t: 0, col: hex(col) }); }
  boom(p, r, kind, col, soft = false) {
    const q = this.at(p, .6), c = col || { hex: '#b060ff', bile: '#9adf3a', bone: '#e6dcc0', cold: '#8ec8ff', lit: '#c8d4ff' }[kind] || '#ff8a2a';
    if (kind === 'fire') {
      this.s.add(q, { kind: DOT, size: r * 1.3, life: .16, col: '#ffb060', k: 2 }); for (let i = 0; i < (soft ? 9 : 20) * this.busy; i++) { const a = rnd(0, 2 * PI), v = rnd(.4, 1) * r * 3.2; this.s.add(q, { kind: FLAME, vel: V3(cos(a) * v, rnd(.3, 3.4), sin(a) * v), size: rnd(.3, .62) * (.6 + r * .3), grow: .7, life: rnd(.32, .7), drag: 4.5, g: -1.6, col: '#ff8f30', k: 1.9 }); }
      this.s.puff(q, soft ? 3 : 7, { size: .5 + r * .22, speed: r * .9, life: 1.3, a: .42, col: '#37302c', up: 1.3 }); if (!soft) { this.s.sparks(q, 26 * this.busy, '#ffa040', { speed: 8, life: .7, size: .024, g: 11, k: 7 }); this.s.mark(this.at(p, .03), UP, r * .8, '#ff5a18', 1.6, .85); this.ring(p, r, .28, '#ff9a4a'); }
    } else if (kind === 'lit') { this.s.sparks(q, 24, c, { speed: 8, life: .35, k: 6 }); this.ring(p, r, .3, c); this.light(p, c, 60, 9, .25); }
    else { this.ring(p, r, .35, c); this.s.puff(q, 7, { size: .5, speed: r, life: .9, a: .45, col: c }); this.burst(p, c, 18, r * 2, .6, .6, 2.5); this.light(p, c, 34, 8, .3); }
  }
  shotHit(s, k) {
    const q = V3(s.x, this.world.height(s.x, s.y) + 1, s.y), c = { fire: '#ff8a2a', spark: s.elem === 'fire' ? '#ffa040' : '#c8d4ff', hex: '#b060ff', bile: '#9adf3a' }[s.kind]; if (c) { this.s.add(q, { kind: DOT, size: .5 * k + .15, life: .16, col: c, k: 2.4 }); this.s.sparks(q, 9 * k, c, { speed: 4, life: .35, k: 4 }); if (s.kind === 'bile') this.stain(s, .3, '3e5a1c'); } else this.s.sparks(q, 4 * k, '#d8ccb4', { speed: 3, life: .25, size: .014, k: 2 });
  }
  cone(p, dir, range, half, elem, col) {
    const c = elem === 'fire' ? '#ff8f30' : elem === 'cold' ? '#a8d8ff' : hex(col), n = 46 * this.busy, o = this.at(p, .9); this.light({ x: p.x + dir.x * range * .5, y: p.y + dir.y * range * .5 }, c, 50, 9, .35);
    for (let i = 0; i < n; i++) { const a = Math.atan2(dir.y, dir.x) + rnd(-half, half), v = rnd(.5, 1.05) * range / .42; this.s.add(o.clone().add(V3(cos(a) * .4, 0, sin(a) * .4)), elem === 'fire' ? { kind: FLAME, vel: V3(cos(a) * v, rnd(-.4, 1.2), sin(a) * v), size: rnd(.14, .3), grow: 1.1, life: rnd(.32, .52), drag: 1.2, col: c, k: 1.8, wait: rnd(0, .1) } : { kind: i % 4 ? SMOKE : STAR, vel: V3(cos(a) * v, rnd(-.8, .5), sin(a) * v), size: rnd(.12, .3), grow: 1, life: rnd(.34, .55), drag: 1.2, col: c, k: i % 4 ? .8 : 2, a: .5, wait: rnd(0, .1) }); }
    if (elem === 'cold') this.spikes(p, dir, range, half);
  }
  /** Ice (or bone) breaking out of the ground along a wedge. */
  spikes(p, dir, range, half, model = 'shard', tint = '#a8dcff') { for (let i = 0; i < 12; i++) { const a = Math.atan2(dir.y, dir.x) + rnd(-half, half) * .9, d = range * (.25 + .7 * (i / 12)); this.prop(model, { x: p.x + cos(a) * d, y: p.y + sin(a) * d }, rnd(0, 6), rnd(.5, .9), 1.1, .04 * i, tint); } }
  nova(p, r, e, col) {
    const c = HUE[e] || hex(col); this.ring(p, r, .42, c); this.light(p, c, 80, r * 2.4, .4); const n = (e === 'phys' ? 26 : 54) * this.busy;
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * PI + rnd(-.05, .05), v = r / .42 * rnd(.85, 1.05), q = this.at(p, rnd(.25, .8)).add(V3(cos(a) * .3, 0, sin(a) * .3)), vel = V3(cos(a) * v, rnd(-.2, .5), sin(a) * v);
      if (e === 'fire') this.s.add(q, { kind: FLAME, vel, size: rnd(.25, .45), grow: 1, life: rnd(.36, .5), col: '#ff8f30', k: 1.9 }); else if (e === 'lit') this.s.add(q, { kind: STREAK, vel, size: .05, life: .42, col: '#c8d4ff', k: 5 }); else if (e === 'pois') this.s.add(q, { kind: SMOKE, vel, size: rnd(.3, .5), grow: 1.2, life: rnd(.5, .8), drag: 1, col: '#5d9428', a: .6 }); else { this.s.puff(this.at(p, .1), 1, { col: '#8a7a62', size: .4, speed: .4, dir: V3(cos(a) * v * .4, 0, sin(a) * v * .4), a: .4, life: .6 }); }
    }
    if (e === 'lit') for (let k = 0; k < 9; k++) { const a = k * 2 * PI / 9 + random(); this.s.beam(this.at(p, .7), this.at({ x: p.x + cos(a) * r, y: p.y + sin(a) * r }, .3), '#b8c8ff', { w: .07, life: .25, k: 3, jit: .3, seg: 7 }); }
  }
  buff(p, s) { const c = s.id && /fire|flame|fiery|fervor|searing|mantle/.test(s.id) ? '#ff8a2a' : s.elem === 'lit' || s.id === 'mana_barrier' ? '#8ab0ff' : '#ffdf8a'; this.ring(p, 1.3, .6, c); for (let i = 0; i < 26; i++) { const a = i / 26 * 4 * PI, q = this.at({ x: p.x + cos(a) * .7, y: p.y + sin(a) * .7 }, .05); this.s.add(q, { kind: MOTE, vel: V3(-sin(a) * 1.1, 2.4, cos(a) * 1.1), size: .1, life: .9, wait: i * .012, col: c, k: 2.6 }); } this.light(p, c, 36, 7, .6); }
  levelUp(p) { this.buff(p, { id: 'level' }); this.ring(p, 2.6, .8, '#ffdf8a'); for (let i = 0; i < 40; i++) this.s.add(this.at({ x: p.x + rnd(-.5, .5), y: p.y + rnd(-.5, .5) }, 0), { kind: STREAK, vel: V3(0, rnd(3, 8), 0), size: .05, life: rnd(.5, 1.1), col: '#ffe2a0', k: 4, wait: rnd(0, .3) }); this.light(p, '#ffe0a0', 110, 12, 1); }
  curse(p, r) { this.rings.push({ p: { x: p.x, y: p.y }, r, life: 1, t: 0, col: '#a040ff', kind: 2 }); for (let i = 0; i < 26; i++) { const a = rnd(0, 2 * PI), q = r * Math.sqrt(random()); this.s.add(this.at({ x: p.x + cos(a) * q, y: p.y + sin(a) * q }, .1), { kind: i % 2 ? SMOKE : MOTE, vel: V3(0, rnd(.5, 1.6), 0), size: rnd(.12, .3), life: rnd(.6, 1.1), col: i % 2 ? '#3a1a50' : '#c070ff', k: i % 2 ? 1 : 2, a: .7 }); } this.light(p, '#9040ff', 30, r * 2.2, .7); }
  raise(p, s) { const fire = s?.id === 'fire_elemental', c = fire ? '#ff8a2a' : '#7affb0'; this.rings.push({ p: { x: p.x, y: p.y }, r: 1, life: .9, t: 0, col: c, kind: 2 }); this.s.puff(this.at(p, .15), 6, { col: '#5a4c3c', size: .35, speed: .7, a: .45 }); for (let i = 0; i < 18; i++) { const a = rnd(0, 2 * PI); this.s.add(this.at({ x: p.x + cos(a) * .5, y: p.y + sin(a) * .5 }, .05), { kind: fire ? FLAME : MOTE, vel: V3(0, rnd(.8, 2.4), 0), size: rnd(.08, .2), life: rnd(.5, 1), col: c, k: 2 }); } this.light(p, c, 28, 6, .8); }
  /** A model that comes out of the ground and goes again. */
  prop(name, p, turn, size, life, wait = 0, tint = '#ffffff') { const m = ready[name]; if (!m) return; const mat = (this.propMats ||= {})[tint] ||= surface(); mat.u.uTint.value.set(tint); const o = still(m, mat); o.rotation.y = turn; o.position.copy(this.at(p, -9)); o.visible = false; this.scene.add(o); this.props.push({ o, p, size, life, t: -wait }); }

  // --- every frame ---
  update(dt, game, cam) {
    const w = this.world, S = this.s, f = game.player; this.time = (this.time || 0) + dt; const T = this.time, tick = (this.tick = (this.tick || 0) + dt) > .033; if (tick) this.tick = 0;
    if (dt > 0 && f) {
      for (const l of w.flames) { const dx = l.x - f.x, dz = l.z - f.y; if (dx * dx + dz * dz > 260) continue; const k = l.size; if (random() < dt * 26 * this.busy) S.add(V3(l.x + rnd(-.16, .16) * k, l.y, l.z + rnd(-.16, .16) * k), { kind: FLAME, vel: V3(rnd(-.1, .1), rnd(.7, 1.5) * (.6 + k * .5), rnd(-.1, .1)), size: rnd(.24, .4) * (.35 + k * .65), grow: -.15, life: rnd(.4, .75), col: '#ff8f34', k: 1.5 }); if (random() < dt * 2.4 * k) S.add(V3(l.x, l.y + .3, l.z), { kind: DOT, vel: V3(rnd(-.4, .4), rnd(1, 2.2), rnd(-.4, .4)), size: .022, life: rnd(.8, 1.8), col: '#ff9a40', k: 4, drag: .3 }); if (random() < dt * 1.6 * k) S.puff(V3(l.x, l.y + .7 * k + .3, l.z), 1, { col: '#4a4440', size: .3 * k, speed: .15, life: 1.8, a: .16, up: .9 }); }
      if (w.map.outdoor && random() < dt * 5 * this.busy) { const a = rnd(0, 2 * PI), d = rnd(2, 10), q = { x: f.x + cos(a) * d, y: f.y + sin(a) * d }; S.add(this.at(q, rnd(.3, 1.8)), { kind: MOTE, vel: V3(rnd(-.3, .3), rnd(-.1, .2), rnd(-.3, .3)), size: .045, life: rnd(2, 4), col: w.look.exp > 1.02 ? '#b8e07a' : '#ffc070', k: 1.5 }); }                                                   // fireflies over the mire
      else if (!w.map.outdoor && random() < dt * 9 * this.busy) S.add(this.at({ x: f.x + rnd(-6, 6), y: f.y + rnd(-6, 6) }, rnd(.3, 2.4)), { kind: DOT, vel: V3(rnd(-.12, .12), rnd(-.12, .05), rnd(-.12, .12)), size: .014, life: rnd(2, 4), col: '#ffdcb0', k: .8 });
    }
    for (const l of this.flash_) { l.t += dt; if (l.t < l.life) w.lamp(l.p.x, l.p.y, l.p.z, l.col, l.power * .5 * (1 - l.t / l.life) ** 1.6, l.range); } this.flash_ = this.flash_.filter(l => l.t < l.life);
    for (const r of this.rings) { r.t += dt; const u = r.t / r.life; if (u >= 1) continue; if (r.kind === 2) this.ground(r.p, r.r * min(1, u * 5) ** .5, r.col, min(1, (1 - u) * 2), 2, 0, 0, 2.4); else this.ground(r.p, max(.05, r.r * 1.05 * (1 - (1 - u) ** 2.4)), r.col, (1 - u) ** 1.3, 1, 0, 0, 2.2); } this.rings = this.rings.filter(r => r.t < r.life);
    for (const p of this.props) { p.t += dt; if (p.t < 0) continue; const u = p.t / p.life, up = min(1, u * 7) * (u > .75 ? 1 - (u - .75) * 4 : 1); p.o.visible = u < 1; p.o.scale.setScalar(max(.01, p.size)); p.o.position.y = w.height(p.p.x, p.p.y) - (1 - up) * p.size * 1.2; if (u >= 1) p.o.removeFromParent(); } this.props = this.props.filter(p => p.t < p.life);
    for (const e of game.effects) this.effect(e, dt, tick, T);
    this.shots(game, dt, T); this.hurtK = max(0, this.hurtK - dt * 1.6); this.shakeK = max(0, this.shakeK - dt * 22);
    const F = this.flat, a = F.a; let n = 0; for (const q of this.flats) { if (n >= F.max) break; a.set(q, n++ * F.n); } F.put(n); this.flats.length = 0; S.update(dt, cam);
  }
  effect(e, dt, tick, T) {
    const S = this.s, w = this.world, P = e.points, u = 1 - e.life / e.total;
    if (e.kind === 'chain') { const c = e.color === '#fff07a' ? '#c0ccff' : e.color; if (tick) for (let i = 1; i < P.length; i++) { const a = this.at(P[i - 1], e.sky && i === 1 ? 7 : 1), b = this.at(P[i], .95), seg = max(4, Math.round(a.distanceTo(b) * 2)); S.beam(a, b, c, { w: .13, life: .07, k: 3.4, jit: .28, seg }); S.beam(a, b, c, { w: .05, life: .06, k: 2, jit: .5, seg }); } for (let i = 1; i < P.length; i++) w.lamp(P[i].x, 1.4, P[i].y, '#a8b8ff', 26, 7); }
    else if (e.kind === 'beam') { if (tick) { const a = this.at(P[0], 1.15), b = this.at(P[1], 1); S.beam(a, b, '#b8c8ff', { w: .26, life: .08, k: 3, jit: .16, seg: 14 }); S.beam(a, b, '#e0e6ff', { w: .1, life: .06, k: 4, jit: .4, seg: 18 }); S.sparks(b, 5, '#c0ccff', { speed: 5, life: .25 }); } for (const k of [.25, .7]) w.lamp(P[0].x + (P[1].x - P[0].x) * k, 1.4, P[0].y + (P[1].y - P[0].y) * k, '#a8b8ff', 34, 8); }
    else if (e.kind === 'blast') {
      const p = P[0], left = e.life; this.ground(p, e.radius * (.9 + .06 * sin(T * 20)), '#ff6a20', .35 + .5 * u, 2, 0, 0, 1.8); if (left < .55) { const y = left * 17 + .3, q = this.at({ x: p.x - left * 5, y: p.y - left * 5 }, y); S.sprite(q, .55, '#ff9040', 3, DOT); w.lamp(q.x, q.y, q.z, '#ff8030', 50, 9); if (dt > 0) for (let i = 0; i < 2; i++) S.add(q, { kind: FLAME, vel: V3(rnd(1, 3), rnd(3, 7), rnd(1, 3)), size: rnd(.3, .5), life: rnd(.2, .4), col: '#ff8a2a', k: 2 }); }
    } else if (e.kind === 'cloud') {
      const p = P[0], r = e.radius, fade = min(1, e.life * 2, (e.total - e.life) * 5), n = r * r * dt * this.busy;
      if (e.elem === 'fire') { this.ground(p, r * 1.1, '#ff5a18', .5 * fade, 3, e.seed * 6, 0, .7); w.lamp(p.x, .9, p.y, '#ff8030', 20 * fade * min(1.3, r) * (1 + .15 * sin(T * 13 + e.seed * 9)), 4 + r * 3); for (let k = n * 34; k > random(); k--) { const a = rnd(0, 2 * PI), d = r * Math.sqrt(random()) * .9; S.add(this.at({ x: p.x + cos(a) * d, y: p.y + sin(a) * d }, .1), { kind: FLAME, vel: V3(0, rnd(.7, 2), 0), size: rnd(.2, .42), life: rnd(.35, .7), col: '#ff8a2c', k: 1.4 * fade }); } }
      else if (e.elem === 'ward') { this.ground(p, r, '#c08a5a', .5 * fade, 2, 0, 0, 1.4); if (!e.shown) { e.shown = 1; for (let k = 0; k < 9; k++) { const a = k * 2 * PI / 9; this.prop('bonewall', { x: p.x + cos(a) * .55, y: p.y + sin(a) * .55 }, Math.atan2(-cos(a), -sin(a)), .8, e.total, k * .03); } } }
      else { this.ground(p, r * 1.1, '#4a7a1c', .6 * fade, 3, e.seed * 6); w.lamp(p.x, 1, p.y, '#80d040', 8 * fade, 3 + r * 2); for (let k = n * 9; k > random(); k--) { const a = rnd(0, 2 * PI), d = r * Math.sqrt(random()) * .85; S.add(this.at({ x: p.x + cos(a) * d, y: p.y + sin(a) * d }, rnd(.1, .6)), { kind: SMOKE, vel: V3(rnd(-.3, .3), rnd(.1, .5), rnd(-.3, .3)), size: rnd(.4, .7), grow: .5, life: rnd(.7, 1.4), col: random() < .7 ? '#4f7a22' : '#8fc23a', a: .34 * fade }); } }
    }
  }
  shots(game, dt, T) {
    const S = this.s, w = this.world, live = new Set();
    for (const s of game.shots) {
      live.add(s.id); const y = w.height(s.x, s.y) + (s.kind === 'bile' ? 1 + .6 * sin(min(1, s.life / 1.6) * PI) : 1), p = V3(s.x, y, s.y), l = hypot(s.vx, s.vy) || 1, back = V3(-s.vx / l, 0, -s.vy / l), fire = s.kind === 'fire' || (s.kind === 'spark' && s.elem === 'fire') || /shock|lava|flame/.test(s.skill || '');
      if (s.kind === 'arrow' || s.kind === 'quill' || s.kind === 'bone' || s.kind === 'hex') {
        let m = this.meshes.get(s.id); if (!m) { const n = s.kind === 'bone' ? 'bonespear' : s.kind === 'hex' ? 'skull' : 'arrow'; if (!ready[n]) continue; const mat = this.shotMat ||= surface(); mat.u.uTint.value.set('#c070ff'); m = still(ready[n], mat); if (s.kind === 'quill') m.scale.setScalar(.7); if (s.kind === 'bone' && s.skill !== 'bone_spear') m.scale.setScalar(.55); if (s.kind === 'hex') m.scale.setScalar(s.source ? .8 : 1.1); if (s.skill === 'hurled_blade' && this.blade) { m = this.blade() || m; m.spin = true; } this.scene.add(m); this.meshes.set(s.id, m); }
        m.position.copy(p); m.rotation.set(0, Math.atan2(s.vx, s.vy), 0); if (m.spin) { m.rotation.order = 'YXZ'; m.rotation.x = T * 22; }
      }
      if (dt <= 0) continue;
      if (s.kind === 'hex') { S.sprite(p, .42, '#a050ff', .9, DOT); S.add(p, { kind: SMOKE, vel: back.clone().multiplyScalar(1).add(V3(rnd(-.3, .3), rnd(0, .5), rnd(-.3, .3))), size: rnd(.12, .24), life: .5, col: '#5a2a80', a: .6 }); S.add(p, { kind: MOTE, vel: V3(rnd(-.5, .5), rnd(-.3, .6), rnd(-.5, .5)), size: .08, life: .4, col: '#d090ff', k: 2 }); w.lamp(p.x, p.y, p.z, '#9040ff', 11, 5); }
      else if (s.kind === 'fire') { const big = s.boom > 2 ? 1.5 : 1; S.sprite(p, .5 * big, '#ff9a40', 2.4, DOT); for (let i = 0; i < 2; i++) S.add(p.clone().addScaledVector(back, rnd(0, .3)), { kind: FLAME, vel: back.clone().multiplyScalar(rnd(.5, 2)).add(V3(0, rnd(0, 1), 0)), size: rnd(.18, .34) * big, life: rnd(.2, .42), col: '#ff8a2a', k: 2 }); w.lamp(p.x, p.y, p.z, '#ff8a30', 30 * big, 8); }
      else if (s.kind === 'spark') { const c = fire ? '#ffa040' : '#b8c8ff'; S.sprite(p, .22, c, 4, STAR); S.sprite(p, .34, c, 1.5, DOT); S.add(p, { kind: STREAK, vel: back.clone().multiplyScalar(3).add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))), size: .03, life: .22, col: c, k: 4 }); if (!fire && random() < .5) S.beam(p, p.clone().add(V3(rnd(-.6, .6), rnd(-.5, .5), rnd(-.6, .6))), c, { w: .03, life: .06, k: 3, jit: .1, seg: 4 }); w.lamp(p.x, p.y, p.z, c, 13, 5); }
      else if (s.kind === 'bile') { S.sprite(p, .24, '#a8e040', 1.6, DOT); S.add(p, { kind: SMOKE, vel: V3(rnd(-.4, .4), rnd(-1, 0), rnd(-.4, .4)), size: rnd(.07, .15), g: 3, life: .45, col: '#6a9a28', a: .9 }); w.lamp(p.x, p.y, p.z, '#90d040', 7, 4); }
      else if (s.elem === 'fire' || s.elem === 'cold') S.add(p, { kind: s.elem === 'fire' ? FLAME : MOTE, vel: back, size: .13, life: .25, col: HUE[s.elem], k: 1.6 });
      else if (s.kind === 'bone') S.add(p, { kind: MOTE, vel: back, size: .09, life: .3, col: '#e6e0c7', k: .8 });
    }
    for (const [id, m] of this.meshes) if (!live.has(id)) { m.removeFromParent(); this.meshes.delete(id); }
  }
}

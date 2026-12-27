// Shows who is about: the hero in what he wears, monsters coloured by rank, minions, the townsfolk,
// loot, the portal; and the camera above them.
import * as THREE from 'three';
import { Actor, loadModel, ready, surface, still, shared } from './models.js';
import { MOVES, bend } from './anim.js';
import { RANK_TINTS, RARITY, AREAS, TYPES, dist } from './data.js';

export const WEAPONS = { 'Short Sword': 'sword', Scimitar: 'sabre', Sabre: 'sabre', Falchion: 'sabre', 'Broad Sword': 'greatsword', 'Long Sword': 'greatsword', 'Hand Axe': 'axe', Axe: 'axe', 'Double Axe': 'axe2', 'War Axe': 'axe2', 'Military Pick': 'pick', Club: 'club', 'Spiked Club': 'spikeclub', Mace: 'mace', 'Morning Star': 'spikeclub', Flail: 'flail', 'War Hammer': 'hammer' };
const SHIELDS = { round: 'round', heater: 'heater', kite: 'kite', tower: 'tower' }, HEROES = ['ajani', 'chandra', 'liliana'];
const GRIP = [.024, -.078, .004], STRAP = [.085, -.12, .02], CREATURES = [...Object.keys(TYPES), 'sheoldred', 'elder', 'healer', 'vendor'], LOOT = ['hp', 'mp', 'gold', 'armor', 'helm', 'boots', 'gloves', 'belt', 'ring', 'amulet', 'charm'].map(k => 'drop_' + k);
const FLOATS = new Set(['wraith', 'moonsister']), SIZE = { scrabbler: 1, warden: 1.08, brute: 1.08, thornback: 1.12, spitter: 1.02, quillback: .95 };
export const VIEW_MODELS = [...CREATURES, ...LOOT, ...new Set([...Object.values(WEAPONS), ...Object.values(SHIELDS)])];
const tintOf = it => { const t = it.tint, c = t?.isColor ? t : new THREE.Color(t?.r ?? t?.[0] ?? 1, t?.g ?? t?.[1] ?? 1, t?.b ?? t?.[2] ?? 1); return c.convertSRGBToLinear(); };
const GEAR = ['_over', '_hair', '_armor_light', '_armor_medium', '_armor_heavy', '_boots', '_gloves', '_belt', '_helm_hood', '_helm_cap', '_helm_great'];
export const loadHero = id => Promise.all(['', ...GEAR].map(s => loadModel(id + s)));

/** A hero's model wearing what he has on. */
export class HeroModel extends Actor {
  constructor(id) { super(ready[id], surface()); this.who = id; this.gear = {}; if (id === 'ajani') this.mat.u.uTint.value.setScalar(.72); this.dress({}); }
  piece(slot, model, it) { if (!model) return this.put(slot, null); const mat = this.gear[slot] ||= surface(); mat.u.uTint.value.copy(it ? tintOf(it).multiplyScalar(1.5) : new THREE.Color(1, 1, 1)); this.put(slot, ready[model], mat); }
  dress(e) {
    const id = this.who, look = it => it?.look; this.piece('armor', e.armor ? `${id}_${look(e.armor) || 'armor_light'}` : null, e.armor); this.piece('over', e.armor ? null : id + '_over'); this.piece('helm', e.helm ? `${id}_${look(e.helm) || 'helm_cap'}` : null, e.helm); this.piece('hair', e.helm ? null : id + '_hair');
    for (const k of ['boots', 'gloves', 'belt']) this.piece(k, e[k] ? `${id}_${k}` : null, e[k]);
    const hold = (key, bone, name, it, at) => { if (this[key]?.of === it) return; if (this[key]) { this[key].removeFromParent(); this[key] = null; } if (!it || !ready[name]) return; const mat = this.gear[key] ||= surface(); mat.u.uTint.value.copy(tintOf(it).multiplyScalar(1.5)); const m = this[key] = still(ready[name], mat); m.of = it; m.position.set(...at); m.scale.multiplyScalar(key === 'weapon' ? 1.22 : 1.06); mat.u.uRim.value.set(.75, .85, 1, .5); this.b[bone].add(m); };
    hold('weapon', 'handR', WEAPONS[e.mainhand?.base] || 'sword', e.mainhand, GRIP); hold('shield', 'foreL', SHIELDS[e.offhand?.art] || 'heater', e.offhand, STRAP); this.mats = [this.mat, ...Object.values(this.gear)];
  }
}

/** One figure on screen: chooses its movement and eases towards it. */
class Body {
  constructor(scene, actor, moves) { this.a = actor; this.moves = moves; this.phase = Math.random(); this.turn = 0; this.first = true; this.gone = 0; scene.add(actor); this.mats = actor.mats || [actor.mat]; }
  pose(f, dt, size, y) {
    const a = this.a, M = this.moves, want = Math.atan2(f.face.x, f.face.y); let d = want - this.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turn += this.first ? d : d * (1 - Math.exp(-dt * 16)); a.rotation.y = this.turn; a.position.set(f.x, y, f.y); a.scale.setScalar(size * a.model.scale);
    let p, k; if (f.dead) { p = M.die(Math.min(1, f.dying === undefined ? 1 : f.dying > 0 ? 1 - f.dying / .9 : 1)); k = 1 - Math.exp(-dt * 26); }
    else if (f.actT > 0 && f.act !== 'block') { p = (M[f.act] || M.attack)(1 - f.actT / f.actLen); k = 1 - Math.exp(-dt * 34); this.last = f.act; }
    else if (f.moving) { this.phase = (this.phase + dt * Math.min(5, f.pace) / (M.stride * size)) % 1; p = M.walk(this.phase); k = 1 - Math.exp(-dt * 16); }
    else { this.phase = (this.phase + dt * .32) % 1; p = M.idle(this.phase); k = 1 - Math.exp(-dt * 11); }
    bend(a, p, this.first ? 1 : k); this.first = false;
  }
  set(name, v) { for (const m of this.mats) m.u[name].value = v; }
  flash(k, col = [1, .9, .8]) { for (const m of this.mats) m.u.uFlash.value.set(...col, k); }
  rim(c, a) { for (const m of this.mats) m.u.uRim.value.set(c[0], c[1], c[2], a); }
  drop(scene) { scene.remove(this.a); for (const m of this.mats) m.dispose(); this.a.skeleton.dispose(); }
}

export class View {
  constructor(scene, camera, world, fx) { Object.assign(this, { scene, camera, world, fx }); this.bodies = new Map(); this.loot = new Map(); this.zoom = 19; this.zoomTo = 19; this.look = new THREE.Vector3(); this.shadows = true; this.lootMats = {}; fx.blade = () => { const w = this.hero?.a.weapon; return w ? still(ready[WEAPONS[w.of.base]], w.material) : null; }; }
  load(onStep = () => {}) { return Promise.all(VIEW_MODELS.map(n => loadModel(n).then(onStep))); }
  setHero(p) { if (this.hero) this.hero.drop(this.scene); this.hero = new Body(this.scene, new HeroModel(p.cls), MOVES.hero); this.redress(p); }
  redress(p) { if (!this.hero) return; this.hero.a.dress(p.equip); this.hero.mats = this.hero.a.mats; }
  area() { for (const [k, b] of this.bodies) { b.drop(this.scene); this.bodies.delete(k); } for (const m of this.loot.values()) m.removeFromParent(); this.loot.clear(); this.jump = true; }

  body(f, name, moves) { let b = this.bodies.get(f); if (!b) { b = new Body(this.scene, new Actor(ready[name]), moves); b.a.lod(this.fine ? 0 : 1); this.bodies.set(f, b); b.name = name; } b.seen = this.stamp; return b; }

  update(dt, game) {
    const p = game.player, w = this.world, fx = this.fx, T = shared.uTime.value; this.stamp = (this.stamp || 0) + 1; if (!p) return;
    // the hero
    const h = this.hero, hy = w.height(p.x, p.y) + (p.lift || 0); h.pose(p, dt, 1, hy); h.flash(p.hit > 0 ? .5 : 0, [1, .2, .1]); const col = p.absorb > 0 ? [.9, .85, .7, .8] : p.fx.storm ? [.4, .5, 1, .8] : p.poisonT > 0 ? [.3, .8, .1, .7] : p.chill > 0 ? [.3, .6, 1, .8] : p.buffs.length ? [1, .7, .25, .35] : [.55, .65, .9, .28]; h.rim(col, col[3]); this.shadow(p, .42);
    if (p.cls === 'chandra' && dt > 0 && !p.equip.helm && Math.random() < dt * 9) fx.s.add(h.a.point('fire', new THREE.Vector3(), 'head'), { kind: 2, vel: new THREE.Vector3(0, .8, 0), size: .07, life: .4, col: '#ff9a3a', k: 1.4 });
    if (p.buffs.length) fx.ground(p, .62, '#ffcf7a', .35, 1, 0, 0, 1);
    // monsters, the falling and the fallen
    for (const m of game.monsters) if (m.visible !== false && dist(m, p) < 19) this.monster(m, dt, game); for (const m of game.fallen) if (m.d) (m.group ? this.minion(m, dt) : this.monster(m, dt, game)); for (const m of game.corpses) if (dist(m, p) < 17) this.monster(m, dt, game);
    for (const m of game.minions) this.minion(m, dt);
    for (const o of game.objects) if (o.kind === 'npc') { const b = this.body(o, o.role, MOVES.npc), d = dist(o, p); o.face = d < 6 ? { x: p.x - o.x, y: p.y - o.y } : o.face0 ||= { x: .5, y: .8 }; b.pose(o, dt, 1, w.height(o.x, o.y)); this.shadow(o, .4); if (o === this.hover) b.rim([1, .8, .5], .9); else b.rim([.5, .6, .8], .25); }
    this.portal(game, dt, T); this.drops(game, dt, T);
    for (const [k, b] of this.bodies) if (b.seen !== this.stamp) { b.drop(this.scene); this.bodies.delete(k); }
    this.cam(dt, p, hy - (p.lift || 0));
  }
  shadow(p, r, a = .5) { this.fx.ground(p, r * (this.shadows ? 1.15 : 1.5), '#000000', this.shadows ? a * .7 : a * 1.3, 0); }
  monster(m, dt, game) {
    const act = m.boss && AREAS[game.area].boss?.act_boss && !m.group, name = act ? 'sheoldred' : m.kind, b = this.body(m, name, MOVES[name]), w = this.world, size = m.scale * (SIZE[name] || 1); let y = w.height(m.x, m.y);
    if (m.dead && m.dying <= 0) { const left = Math.min(1, m.corpseT / 2); y -= (1 - left) * .5; b.set('uGone', (1 - left) * .9); if (b.laid && left >= 1) { b.a.position.y = y; b.flash(0); return; } b.laid = true; }
    b.pose(m, dt, size, y); if (b.rank !== m.rank) { b.rank = m.rank; const t = RANK_TINTS[m.rank - 1]; b.mats[0].u.uRank.value.set(t[0], t[1], t[2], m.rank === 1 ? 0 : .42); } b.flash(Math.max(0, m.hit / .12) * .4 * (m.dead ? Math.max(0, m.dying / .45 - 1) : 1));
    if (!m.dead) {
      this.shadow(m, m.radius * 1.35); const T = shared.uTime.value, pulse = .7 + .3 * Math.sin(T * 5), hov = m === this.hover;
      if (hov) b.rim([1, .35, .2], 1.2); else if (m.stun > 0) b.rim([1, 1, .6], .8); else if (m.slow > 0 && !m.dead) b.rim([.35, .7, 1], .9); else if (m.dotT > 0) b.rim([.9, .5, .15], .7); else if (m.unique || m.boss) b.rim(m.mods.includes('fire') ? [1, .4, .1] : m.mods.includes('cold') ? [.3, .6, 1] : [1, .7, .25], .75 * pulse); else b.rim([.5, .58, .75], .22);
      if (hov) this.fx.ground(m, m.radius * 1.7, '#ff5030', .7, 1, 0, 0, 1.6); if (m.cursed) { this.fx.ground(m, m.radius * 2, '#a040ff', .6 * pulse, 2, 0, 0, 1.6); const q = this.fx.at(m, 2.25 * size + .08 * Math.sin(T * 3)); this.fx.s.sprite(q, .13, '#c070ff', 2.4, 5); }
      if (dt > 0 && m.dotT > 0 && Math.random() < dt * 9) this.fx.s.add(this.fx.at(m, .5 + Math.random()), { kind: /7adf|5a/.test(m.dotColor) ? 3 : 2, vel: new THREE.Vector3(0, .9, 0), size: .14, life: .5, col: m.dotColor, k: 1.4, a: .6 });
      if (dt > 0 && m.fear > 0 && Math.random() < dt * 5) this.fx.s.add(this.fx.at(m, 1.9), { kind: 6, vel: new THREE.Vector3(0, .5, 0), size: .12, life: .6, col: '#b080ff', k: 2 });
      if (dt > 0 && m.mods.includes('fire') && Math.random() < dt * 12) this.fx.s.add(this.fx.at({ x: m.x + Math.random() * .6 - .3, y: m.y + Math.random() * .6 - .3 }, .3 + Math.random()), { kind: 2, vel: new THREE.Vector3(0, 1, 0), size: .16, life: .45, col: '#ff8a2a', k: 1.4 });
      if (m.kind === 'thornback') { const q = b.a.point('lure', new THREE.Vector3(), 'head'); this.fx.s.sprite(q, .26, '#80ffc0', .8, 0); }
    }
  }
  minion(m, dt) {
    const b = this.body(m, m.kind, MOVES[m.kind]), up = m.spawnT > 0 ? m.spawnT / .8 : 0, fire = m.skill === 'fire_elemental'; b.pose(m, dt, SIZE[m.kind] || 1, this.world.height(m.x, m.y) - up * 1.7); b.flash(Math.max(0, m.hit / .12) * .35);
    if (!b.tinted) { b.tinted = true; const t = m.tint; if (t) b.mats[0].u.uRank.value.set(...t, fire ? .9 : .4); } b.rim(fire ? [1, .45, .1] : [.3, 1, .6], fire ? 1.2 : .55); if (m.dead) { b.set('uGone', Math.max(0, 1 - m.dying / .9)); b.rim([.3, 1, .6], .5); return; } this.shadow(m, m.radius * 1.3); this.fx.ground(m, m.radius * 1.5, fire ? '#ff8a30' : '#50ff9a', .3, 1);
    if (fire && dt > 0) { this.world.lamp(m.x, 1.2, m.y, '#ff8030', 12, 5); for (let i = 0; i < 2; i++) this.fx.s.add(this.fx.at({ x: m.x + Math.random() * .5 - .25, y: m.y + Math.random() * .5 - .25 }, .2 + Math.random() * 1.3), { kind: 2, vel: new THREE.Vector3(0, 1.2, 0), size: .2, life: .4, col: '#ff8a2a', k: 1.5 }); }
  }
  portal(game, dt, T) {
    const s = this.fx.s, w = this.world; for (const o of game.objects) {
      if (o.kind === 'tportal') { w.lamp(o.x, 1.3, o.y, '#60a0ff', 26, 7); this.fx.ground(o, .95, '#4a90ff', .8, 2, 0, 0, 1.8); const q = this.fx.at(o, 1.15); s.sprite(q, 1.2, '#3a70ff', .5, 0); if (dt > 0) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = .75; const right = new THREE.Vector3(.7071, 0, -.7071), v = right.clone().multiplyScalar(Math.cos(a) * r); v.y = Math.sin(a) * 1.12; s.add(q.clone().add(v), { kind: 2, vel: right.clone().multiplyScalar(-Math.sin(a) * 1.4).add(new THREE.Vector3(0, Math.cos(a) * 2, 0)), size: .2, grow: -.2, life: .5, col: '#4a90ff', k: 1.8 }); } }
      else if (o.kind === 'waypoint') { const on = o.active; this.fx.ground(o, 1.05, on ? '#4aa0ff' : '#6a6f78', on ? .5 + .15 * Math.sin(T * 2) : .15, 2, 0, 0, 1.3); if (on && dt > 0 && Math.random() < dt * 6) s.add(this.fx.at({ x: o.x + Math.random() * 1.4 - .7, y: o.y + Math.random() * 1.4 - .7 }, .1), { kind: 6, vel: new THREE.Vector3(0, .8, 0), size: .08, life: 1.3, col: '#80c0ff', k: 2 }); const m = this.world.mats.way; if (m) m.u.uTint.value.set(on ? '#5aa8ff' : '#2a3038'); }
      else if (o.kind === 'portal' && o.sealed) { const q = this.fx.at(o, 1.1); this.fx.ground(o, 1.25, '#ff2a1a', .75, 2, 0, 0, 1.5); if (dt > 0) for (let i = 0; i < 2; i++) { const a = Math.random() * 2 - 1, c = Math.cos(o.turn), n = Math.sin(o.turn); s.add(q.clone().add(new THREE.Vector3(a * c * .9, Math.random() * 1.6 - 1, -a * n * .9)), { kind: 6, vel: new THREE.Vector3(0, .6, 0), size: .16, life: .7, col: '#ff3a20', k: 1.2 }); } w.lamp(o.x, 1.2, o.y, '#ff3020', 9, 5); }
    }
  }
  drops(game, dt, T) {
    const live = new Set(); for (const d of game.drops) {
      if (dist(d, game.player) > 16) continue; live.add(d); let m = this.loot.get(d); const it = d.item;
      if (!m) { const n = it?.type === 'weapon' ? WEAPONS[it.base] || 'sword' : it?.type === 'shield' ? SHIELDS[it.art] || 'heater' : 'drop_' + (it ? it.type : d.kind); if (!ready[n]) continue; const mat = it ? surface() : this.lootMats.plain ||= surface(); if (it) mat.u.uTint.value.copy(tintOf(it).multiplyScalar(1.4)); m = still(ready[n], mat); m.rotation.order = 'YXZ'; const h = (d.x * 13.7 + d.y * 7.3) % 6.28; m.rotation.y = h; if (it?.type === 'weapon') { m.rotation.x = 1.53; m.lie = .05; } else if (it?.type === 'shield') { m.rotation.z = 1.45; m.lie = .06; } else m.lie = 0; m.base = m.scale.x * (/ring|amulet|charm/.test(n) ? 1.9 : /drop_(hp|mp)/.test(n) ? 1.25 : 1.1); this.scene.add(m); this.loot.set(d, m); }
      const t = Math.min(1, (game.time - (d.born ?? -9)) / .45), hop = t < 1 ? Math.sin(t * Math.PI) * .9 : 0; m.position.set(d.x, this.world.height(d.x, d.y) + m.lie + hop, d.y); m.scale.setScalar(m.base * (.5 + .5 * t)); const u = m.material.u, hov = d === this.hover; if (it) u.uRim.value.set(1, .9, .6, hov ? 1.6 : .4);
      if (it && it.rarity !== 'normal') { const c = RARITY[it.rarity]; this.fx.ground(d, .42, c, .4 + .15 * Math.sin(T * 3), 1, 0, 0, 1.6); if (it.rarity !== 'magic') { this.world.lamp(d.x, .7, d.y, c, 5, 3.5); if (dt > 0 && Math.random() < dt * 7) this.fx.s.add(this.fx.at(d, .1), { kind: 6, vel: new THREE.Vector3(0, 1.1, 0), size: .09, life: 1, col: c, k: 2.4 }); } }
    }
    for (const [d, m] of this.loot) if (!live.has(d)) { m.removeFromParent(); if (d.item) m.material.dispose(); this.loot.delete(d); }
  }
  /** Where the camera hangs: over the hero's shoulder from the south-east, close enough to see the gear. */
  cam(dt, p, y) {
    this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-dt * 8)); this.world.sight = this.zoom; const t = this.look, k = this.jump || !this.placed ? 1 : 1 - Math.exp(-dt * 11); this.placed = true; this.jump = false; t.x += (p.x - t.x) * k; t.y += (y + .75 - t.y) * k; t.z += (p.y - t.z) * k; const e = (this.tilt ?? 41) * Math.PI / 180, s = this.fx.shakeK * .012, a = Math.PI / 4;
    this.camera.position.set(t.x + Math.sin(a) * Math.cos(e) * this.zoom + (Math.random() - .5) * s, t.y + Math.sin(e) * this.zoom + (Math.random() - .5) * s, t.z + Math.cos(a) * Math.cos(e) * this.zoom + (Math.random() - .5) * s); this.camera.lookAt(t); this.camera.updateMatrixWorld();
  }
  /** Screen place (pixels) to the tile under it. */
  ground(sx, sy, w, h) { const r = this.ray ||= new THREE.Raycaster(), v = new THREE.Vector2(sx / w * 2 - 1, 1 - sy / h * 2); r.setFromCamera(v, this.camera); const o = r.ray.origin, d = r.ray.direction, k = (o.y - this.look.y + .75) / -d.y; return { x: o.x + d.x * k, y: o.z + d.z * k }; }
  /** Pixel place of a spot `up` metres above the ground. */
  screen(p, up, w, h) { const v = (this.v ||= new THREE.Vector3()).set(p.x, this.world.height(p.x, p.y) + up, p.y).project(this.camera); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; }
}

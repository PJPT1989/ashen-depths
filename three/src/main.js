// Starts everything, turns mouse and keys into orders, and draws a frame at a time.
import * as THREE from 'three';
import { Game } from './game.js';
import { Saver } from './save.js';
import { World } from './world.js';
import { View, HeroModel, loadHero } from './view.js';
import { Effects } from './fx.js';
import { Post } from './post.js';
import { loadDetail, shared } from './models.js';
import { MOVES, bend } from './anim.js';
import { make } from './items.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { CLASS_ORDER, SKILL, V, dist } from './data.js';

const NAMES = ['Low', 'Medium', 'High'], Q = [{ msaa: 0, bloom: false, sharp: .3, scale: .7, max: 1 }, { msaa: 2, bloom: true, sharp: .25, scale: 1, max: 1 }, { msaa: 4, bloom: true, sharp: .2, scale: 1, max: 1.75 }];
const args = new URLSearchParams(location.search), get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

class Main {
  constructor() {
    const canvas = document.querySelector('#view'); this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', preserveDrawingBuffer: args.has('hold') }); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(26, 1, 1, 90); this.post = new Post(this.renderer, this.scene, this.camera); this.world = new World(this.renderer, this.scene, this.camera); this.fx = new Effects(this.scene, this.world); this.view = new View(this.scene, this.camera, this.world, this.fx); this.audio = new Audio();
    this.ui = new UI(this); this.game = new Game({ fx: this.fx, ui: this.ui }); this.fx.ui = this.ui; this.fx.audio = this.audio; this.audio.game = this.game; this.fx.onArea = g => this.area(g); this.mouse = { x: 0, y: 0, held: false, t: 0, over: false }; this.speed = [0, 0];
    this.quality = +(args.get('q') ?? get('ih-quality') ?? 1); this.chosen = args.has('q') || get('ih-quality') !== null;
  }
  async load() {
    let done = 0; const bar = document.querySelector('#bar i'), step = () => { bar.style.width = Math.min(100, ++done * 2.2) + '%'; };
    await Promise.all([loadDetail().then(step), this.world.load().then(step), this.fx.load().then(step), this.view.load(step), ...CLASS_ORDER.map(c => loadHero(c).then(step)), document.fonts.load('20px Alegreya'), document.fonts.load('20px Grenze').catch(() => {})]);
    let api = null; try { api = window.parent !== window && window.parent.tomanoGames || window.tomanoGames || null; } catch { /* another site's page */ }
    this.saver = this.game.saver = new Saver(this.game, api, window.localStorage); this.setQuality(this.quality, false); this.input(); addEventListener('resize', () => this.size()); this.title(); this.warm(); document.querySelector('#load').remove(); if (args.has('hold')) this.hold = true; this.last = performance.now(); requestAnimationFrame(t => this.loop(t));
  }

  // --- screens ---
  title() { this.game.reset(CLASS_ORDER[0]); this.game.state = 'title'; this.stage(); this.ui.title(); this.audio.music('title'); }
  /** The title: the three planeswalkers round the town's fire. */
  stage() {
    this.clearStage(); const f = this.game.map.spots.fire, W = this.world; this.actors = CLASS_ORDER.map((c, i) => { const m = new HeroModel(c); const a = Math.PI / 4, s = [-2.55, -.75, 1.75][i], px = f.x + Math.cos(a) * s + Math.sin(a) * 1.35, py = f.y - Math.sin(a) * s + Math.cos(a) * 1.35; m.position.set(px, W.height(px, py), py); m.rotation.y = a - s * .12; m.cls = c; for (const q of m.mats) q.u.uRim.value.set(.6, .7, 1, .5); this.scene.add(m); return m; });
    if (this.view.hero) { this.view.hero.drop(this.scene); this.view.hero = null; }
  }
  clearStage() { for (const m of this.actors || []) m.removeFromParent(); this.actors = null; }
  begin(cls, saved) { this.clearStage(); this.audio.wake(); if (saved) this.game.resume(saved); else this.game.start(cls); this.view.setHero(this.game.player); this.ui.play(); }
  area(g) { this.world.build(g); this.view.area(); if (g.state !== 'title' && g.player) { if (this.view.hero?.a.who !== g.player.cls || !this.view.hero) this.view.setHero(g.player); else this.view.redress(g.player); } this.post.mood({ exposure: this.world.look.exp, sat: 1.08, bloom: .3 }); this.ui.area?.(g); this.audio.area(g); }
  dressed() { if (this.view.hero) this.view.redress(this.game.player); }
  toTitle() { this.saver.now(); this.title(); }

  // --- picture ---
  setQuality(q, say = true) {
    this.quality = q; if (say) { this.chosen = true; put('ih-quality', q); this.ui.note(`${NAMES[q]} quality`); } this.world.quality(q); this.view.shadows = q > 0; this.view.fine = q > 0; this.fx.busy = [.45, .8, 1][q]; for (const b of this.view.bodies.values()) b.a.lod(q ? 0 : 1); this.renderer.shadowMap.needsUpdate = true; this.size();
  }
  size() { const w = innerWidth, h = innerHeight, q = Q[this.quality], r = Math.min(devicePixelRatio || 1, q.max) * q.scale; this.w = w; this.h = h; this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 32 : 26; this.camera.updateProjectionMatrix(); this.post.setup(q, w, h, r); this.ui.resize(w, h); }
  /** Draws one of everything once, so nothing stutters the first time it appears. */
  warm() { this.fx.nova({ x: 5, y: 5 }, 1, 'fire', '#fff'); this.fx.curse({ x: 5, y: 5 }, 1); this.fx.s.beam(new THREE.Vector3(), new THREE.Vector3(1, 1, 1), '#fff', {}); this.frame(.016); this.fx.s.clear(); }

  // --- a frame ---
  loop(t) { requestAnimationFrame(t => this.loop(t)); const dt = Math.max(0, Math.min(.1, (t - this.last) / 1000)); /* the first frame can carry a time from before loading ended */ this.last = t; if (this.hold) return; this.frame(dt); this.watchSpeed(dt); }
  frame(dt) { this.step(dt); this.draw(dt); }
  step(dt) {
    const g = this.game; if (g.state === 'play') { this.hover(); this.steer(dt); if (!this.ui.paused) g.update(dt); }
    else if (g.state === 'dead') g.update(dt);
    if (this.ui.paused) dt = 0; const p = g.player;
    if (this.actors) { const f = g.map.spots.fire; this.idle = (this.idle || 0) + dt; this.actors.forEach((a, i) => bend(a, MOVES.hero.idle((this.idle * .3 + i * .31) % 1), .5)); const t = this.idle, a = Math.PI / 4 + Math.sin(t * .13) * .1, narrow = this.w / this.h < 1.2; const cx = f.x - .28, cz = f.y + .28; this.camera.position.set(cx + Math.sin(a) * 9.6, 2.0, cz + Math.cos(a) * 9.6); this.camera.lookAt(cx, narrow ? 1.35 : 1.18, cz); this.world.dim = .25; this.world.update(dt, { x: f.x, y: f.y }); }
    else { this.world.dim = p.dead ? .25 : 1; this.view.update(dt, g); this.world.update(dt, p); }
    this.fx.update(dt, this.actors ? { player: { x: g.map.spots.fire.x, y: g.map.spots.fire.y }, effects: [], shots: [] } : g, this.camera); this.audio.update(dt, p); const u = this.post.uniforms; u.uTime.value = shared.uTime.value; u.uHurt.value = Math.max(this.fx.hurtK, !p.dead && !this.actors && p.hp < p.st.max_hp * .3 ? .28 + .1 * Math.sin(shared.uTime.value * 4) : 0); u.uDead.value += ((p.dead ? 1 : 0) - u.uDead.value) * Math.min(1, dt * 1.5); this.ui.update(dt);
  }
  draw() { this.renderer.info.autoReset = false; this.renderer.info.reset(); this.post.render(); }
  /** On a slow computer the game steps down by itself, once for each level, until someone chooses with L. */
  watchSpeed(dt) { if (this.chosen || this.quality === 0 || this.game.state !== 'play' || document.hidden) return; const s = this.speed; s[0] += dt; if (s[0] < 3) return; s[1]++; if (s[0] < 9) return; const fps = s[1] / (s[0] - 3); s[0] = s[1] = 0; if (fps < 26) { this.setQuality(this.quality - 1, false); this.ui.message(`${NAMES[this.quality]} quality`, 'The game was running slowly, so some shadows and effects are off. Press L to change it.', 6); } else if (fps > 0) this.speed = [-1e9, 0]; }

  // --- mouse and keys ---
  at() { return this.view.ground(this.mouse.x, this.mouse.y, this.w, this.h); }
  /** What the cursor is on: loot first, then foes, then doors and people. */
  hover() {
    const g = this.game, p = g.player, v = this.view, { x, y } = this.mouse; v.hover = null; if (!this.mouse.over) { this.hot = null; return; } let hot = this.ui.dropAt(x, y); this.hotKind = hot ? 'drop' : '';
    if (!hot) { let bd = Infinity; for (const m of g.monsters) { if (m.dead || m.visible === false || dist(m, p) > 14) continue; const s = m.scale, a = v.screen(m, .05, this.w, this.h), b = v.screen(m, (/scrabbler|quillback/.test(m.kind) ? .9 : /gloomhound/.test(m.kind) ? 1.2 : 2) * s, this.w, this.h), cy = (a.y + b.y) / 2, hh = Math.abs(a.y - b.y) / 2 + 6, dx = x - a.x, dy = y - cy; if (Math.abs(dx) < hh * .62 + 8 && Math.abs(dy) < hh && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; hot = m; this.hotKind = 'foe'; } } }
    if (!hot) for (const o of g.objects) { if (dist(o, p) > 16) continue; const up = { npc: 2, tportal: 2.3, portal: 2.6, waypoint: .5 }[o.kind], a = v.screen(o, 0, this.w, this.h), b = v.screen(o, up, this.w, this.h), r = o.kind === 'npc' ? 26 : o.kind === 'tportal' ? 36 : o.kind === 'portal' ? 62 : 56; if (Math.abs(x - a.x) < r && y > b.y - 6 && y < a.y + 18) { hot = o; this.hotKind = 'thing'; break; } }
    this.hot = hot; v.hover = hot || p.target; this.ui.cursor(this.hotKind);
  }
  /** Holding the button keeps the hero walking to the cursor. */
  steer(dt) { const m = this.mouse, p = this.game.player; if (!m.held || !m.over || p.target || p.targetObj) return; m.t -= dt; if (m.t <= 0) { m.t = .15; const q = this.game.map.nearestFloor(this.at()); if (q) p.orderMove(q); } }
  press(b) {
    const g = this.game, p = g.player, m = this.mouse; if (g.state !== 'play' || this.ui.paused) return; this.hover();
    if (b === 2) { const foe = this.hotKind === 'foe' ? this.hot : null; p.useSlot(1, foe ? V(foe.x, foe.y) : this.at(), foe); return; }
    if (b !== 0) return; if (p.held) { g.dropHeld(); return; } m.held = true; m.t = .2;
    if (this.hotKind === 'drop') p.orderPickup(this.hot); else if (this.hotKind === 'foe') p.orderAttack(this.hot); else if (this.hotKind === 'thing') p.orderUse(this.hot); else { const q = g.map.nearestFloor(this.at()); if (q) { p.orderMove(q); this.fx.ring(q, .4, .35, '#c8b890'); } }
  }
  input() {
    const c = document.querySelector('#view'), m = this.mouse, move = e => { m.x = e.clientX; m.y = e.clientY; m.over = e.target === c; this.ui.moved(e); };
    addEventListener('pointermove', move); addEventListener('pointerdown', e => { move(e); this.audio.wake(); if (e.target === c) { this.press(e.button); e.preventDefault(); } }); addEventListener('pointerup', e => { if (e.button === 0) m.held = false; }); addEventListener('blur', () => { m.held = false; }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (e.target === c && this.game.state !== 'title') { this.view.zoomTo = Math.min(28, Math.max(12, this.view.zoomTo * (1 + Math.sign(e.deltaY) * .08))); e.preventDefault(); } }, { passive: false });
    addEventListener('keydown', e => { if (e.ctrlKey || e.altKey || e.metaKey) return; if (e.target.tagName === 'INPUT') return; if (this.key(e.code, e.repeat)) e.preventDefault(); });
    addEventListener('beforeunload', () => this.saver.now()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.saver.now(); });
  }
  key(k, repeat) {
    const g = this.game, p = g.player, ui = this.ui; if (repeat) return /Tab|Space/.test(k); if (k === 'KeyM') { this.audio.mute(); ui.note(this.audio.muted ? 'Sound off' : 'Sound on'); return true; } if (k === 'KeyN') { this.audio.muteMusic(); ui.note(this.audio.quiet ? 'Music off' : 'Music on'); return true; } if (k === 'KeyL') { this.setQuality((this.quality + 1) % 3); return true; }
    if (k === 'Escape') { ui.escape(); return true; } if (g.state !== 'play') return false; if (ui.paused) return k === 'Tab';
    if (k === 'KeyQ') p.drink('hp'); else if (k === 'KeyW') p.drink('mp'); else if (k === 'KeyI' || k === 'KeyB') ui.toggle('bag'); else if (k === 'KeyC') ui.toggle('char'); else if (k === 'KeyS' || k === 'KeyK') ui.toggle('skills'); else if (k === 'Tab') ui.toggle('map'); else if (k === 'KeyT') g.townPortal(); else if (/^Digit[1-4]$|^Numpad[1-4]$/.test(k)) this.skillKey(+k.slice(-1) - 1); else return false; return true;
  }
  /** Over a skill in the tree or picker a number binds it; otherwise the number readies its skill. */
  skillKey(k) { const p = this.game.player, id = this.ui.hotSkill; if (id && p.skillLevel(id) > 0 && !SKILL.SKILLS[id].passive && SKILL.SKILLS[id].kind !== 'passive') { p.bindKey(k, id); this.fx.floater(p, `${SKILL.SKILLS[id].name} on key ${k + 1}`, '#c8a165'); } else if (p.selectKey(k)) this.fx.floater(p, SKILL.SKILLS[p.bar[1]].name, '#c8a165'); this.ui.refresh(); }
}
window.items = { make };
const main = window.main = new Main(); main.load().then(() => { window.ready = true; }).catch(e => { console.error(e); window.failed = true; document.querySelector('#load p').textContent = 'The game could not start: ' + e.message; });

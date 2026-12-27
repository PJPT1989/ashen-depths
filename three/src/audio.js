// The game's sound: recordings (public/assets/audio, cut by tools/gen_audio.py) placed round the
// hero, footsteps, the noises of each area and the music. Files are fetched after the first click,
// which browsers want before anything may sound.
import SOUNDS from './sounds.json';
import { AREAS, dist, clamp } from './data.js';
import { PATH, WATER } from './map.js';

const PAD = .12;                 // seconds before and after a loop in its file, see gen_audio.py
const THROAT = { scrabbler: 'rat', gloomhound: 'dog', rotling: 'corpse', reaver: 'corpse', bonewalker: 'bone', bone_archer: 'bone', quillback: 'insect', wraith: 'ghost', moonsister: 'ghost', hexcaller: 'witch', warden: 'knight', zealot: 'knight', brute: 'brute', spitter: 'frog', thornback: 'deep' };
const BONY = new Set(['bonewalker', 'bone_archer']), IRON = new Set(['warden', 'zealot', 'moonsister']);
const MATTER = { weapon: 'metal', shield: 'metal', armor: 'metal', helm: 'metal', gloves: 'cloth', belt: 'cloth', boots: 'cloth', ring: 'jewel', amulet: 'jewel', charm: 'jewel', gold: 'gold', hp: 'potion', mp: 'potion', potion: 'potion' };
/** How soon the same kind of sound may play again (seconds), and how far each carries (tiles to half as loud). */
const GAP = { hit: .07, kill: .09, wake: .35, attack: .16, death: .1, swing: .09, hurt: .28, try: 2.2, step: .1, block: .12, boom: .09, chain: .12, no_mana: .8, shot: .08, firewall: .15 }, REACH = { boom: 13, nova: 13, shout: 14, kill: 8, wake: 9, boss: 30, step: 6, drop: 8, death: 9 };
const stored = k => { try { return localStorage.getItem(k) === '1'; } catch { return false; } }, store = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* private window */ } };

export class Audio {
  constructor() { this.muted = stored('ih-mute'); this.quiet = stored('ih-nomusic'); this.buffers = {}; this.last = {}; this.loops = {}; this.playing = 0; this.turn = {}; this.walked = 0; this.look_ = 0; this.want = 'title'; this.log = []; }

  /** Call from a click or key, as often as you like. */
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), gain = (g, to) => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n; }, limit = c.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 6; limit.attack.value = .003; limit.release.value = .18; limit.connect(c.destination);
    this.out = gain(0, limit); this.world = gain(.8, this.out); this.flat = gain(.85, this.out); this.air = gain(.55, this.out); this.songs = gain(0, this.out); document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else c.resume(); }); this.apply();
    (async () => { const all = Object.keys(SOUNDS).filter(n => SOUNDS[n].len); for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(n => this.load(n))); })(); this.music(this.want); if (this.place_) this.area(this.place_);
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(this.muted ? 0 : .95, t, .05); this.songs.gain.setTargetAtTime(this.quiet ? 0 : .42, t, .3); }
  mute() { this.muted = !this.muted; store('ih-mute', this.muted); this.apply(); }
  muteMusic() { this.quiet = !this.quiet; store('ih-nomusic', this.quiet); this.apply(); }
  load(name) { return this.buffers[name] ||= fetch(`assets/audio/${name}.mp3`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).catch(e => { console.warn('sound', e?.message || name); return null; }); }

  /** A name from the rules turned into recordings: who it is about decides which. */
  files(name, at, extra) {
    const v = n => { const all = Object.keys(SOUNDS).filter(k => k.startsWith(n) && /^\d$/.test(k.slice(n.length))).length; if (!all) return n; this.turn[n] = ((this.turn[n] || 0) + 1 + Math.floor(Math.random() * (all - 1))) % all; return n + (this.turn[n] + 1); }, g = this.game, boss = at?.boss && AREAS[g.area]?.boss?.act_boss, voice = boss ? 'sheoldred' : THROAT[at?.kind], hero = g?.player?.cls;
    switch (name) {
      case 'hit': return [v(BONY.has(at?.kind) ? 'hit_bone' : IRON.has(at?.kind) || at?.mods?.includes('stone') ? 'hit_metal' : 'hit')];
      case 'swing': return [v('swing'), extra && Math.random() < .5 ? v('try_' + hero) : null];
      case 'kill': return [BONY.has(at?.kind) ? 'kill_bone' : v('kill'), voice && 'death_' + voice];
      case 'wake': return [voice && 'wake_' + voice, at?.boss ? 'boss_wake' : null];
      case 'attack': return [voice && 'attack_' + voice, v('swing')];
      case 'hurt': return [v('hurt_' + hero)]; case 'die': return ['die', 'die_' + hero]; case 'shout': return [hero === 'ajani' ? 'shout' : 'buff'];
      default: if (name.startsWith('drop_')) return ['drop_' + (MATTER[name.slice(5)] || 'cloth')]; return [name];
    }
  }
  play(name, at = null, extra = null) {
    if (this.log.length < 400) this.log.push(name); if (!this.ctx || this.ctx.state !== 'running' || this.muted) return; const kind = name.replace(/_.*/, ''), t = this.ctx.currentTime, key = GAP[name] ? name : kind;
    if (t - (this.last[key] ?? -9) < (GAP[key] ?? .04)) return; this.last[key] = t; let gain = 1, pan = 0, cut = 0;
    if (at && at.x !== undefined && this.game) { const p = this.game.player, dx = at.x - p.x, dy = at.y - p.y, d = Math.hypot(dx, dy), r = REACH[kind] || 9; gain = 1 / (1 + (d / r) ** 2); pan = clamp((dx - dy) * .07, -.8, .8); if (d > r) cut = Math.max(1200, 14000 / (d / r) ** 1.4); }
    if (gain < .04 || (this.playing > 30 && gain < .5)) return; for (const f of this.files(name, at, extra)) if (f && SOUNDS[f]) this.start(f, gain, pan, cut, at ? this.world : this.flat);
  }
  start(name, gain, pan, cut, to) {
    const c = this.ctx, asked = c.currentTime; this.load(name).then(b => {
      if (!b || c.currentTime - asked > .4) return; const s = c.createBufferSource(), g = c.createGain(); let end = g; s.buffer = b; s.playbackRate.value = /^(way|boss|level|learn|die)/.test(name) ? 1 : .94 + Math.random() * .12; g.gain.value = gain; s.connect(g);
      if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; end = end.connect(f); } if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; end = end.connect(p); } end.connect(to); this.playing++; s.onended = () => { end.disconnect(); this.playing--; }; s.start();
    });
  }
  item(it) { this.play('take_' + (it.type === 'armor' && it.look !== 'armor_light' ? 'metal' : it.type === 'armor' ? 'cloth' : MATTER[it.type] === 'gold' ? 'jewel' : MATTER[it.type] || 'cloth')); }

  loop(name, to) {
    const c = this.ctx; return this.loops[name] ||= (() => {
      const g = c.createGain(), p = c.createStereoPanner(), out = { gain: g.gain, pan: p.pan }; g.gain.value = 0; g.connect(p).connect(to); if (SOUNDS[name]) this.load(name).then(b => { if (!b || out.dead) return; const s = out.src = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + SOUNDS[name].loop; s.connect(g); s.start(0, PAD + (name.startsWith('music') ? 0 : Math.random() * SOUNDS[name].loop * .5)); });
      out.stop = () => { out.dead = true; g.gain.setTargetAtTime(0, c.currentTime, .7); setTimeout(() => { try { out.src?.stop(); } catch { /* never began */ } p.disconnect(); }, 3500); delete this.loops[name]; if (/^(amb|music)_/.test(name)) delete this.buffers[name]; }; return out;
    })();
  }
  /** One of a kind plays at a time; the old one fades out under the new. */
  only(prefix, name, bus, soft = 1.2) { for (const n in this.loops) if (n.startsWith(prefix) && n !== name) this.loops[n].stop(); if (SOUNDS[name] && !this.loops[name]) this.loop(name, bus).gain.setTargetAtTime(1, this.ctx.currentTime, soft); }
  music(name) { this.want = name; if (this.ctx) this.only('music_', 'music_' + name, this.songs); }
  area(g) { this.place_ = g; if (!this.ctx) return; const a = AREAS[g.area]; this.only('amb_', 'amb_' + a.biome, this.air); this.at = null; }
  follow(name, p, reach, gain) { const o = this.loops[name]; if (!p) { o?.gain.setTargetAtTime(0, this.ctx.currentTime, .25); return; } const l = this.loop(name, this.world), h = this.game.player, d = dist(p, h), t = this.ctx.currentTime; l.gain.setTargetAtTime(gain / (1 + (d / reach) ** 2.4), t, .15); l.pan.setTargetAtTime(clamp((p.x - h.x - p.y + h.y) * .06, -.7, .7), t, .15); }

  update(dt, p) {
    const g = this.game; if (!this.ctx || this.ctx.state !== 'running' || !g || dt <= 0) return; const m = g.map, near = (list, r) => { let b = null, bd = r; for (const o of list) { const d = dist(o, p); if (d < bd) { bd = d; b = o; } } return b; };
    if (g.state !== 'title') {
      const b = g.boss, fight = b && !b.dead && b.aggro && dist(b, p) < 15; this.lull = fight ? 0 : (this.lull || 0) + dt; const now = fight || (this.want === 'boss' && this.lull < 4 && b && !b.dead) ? 'boss' : g.inTown ? 'town' : m.outdoor ? 'wild' : 'dungeon'; if (now !== this.want) this.music(now);
      if (this.at) { const d = Math.hypot(p.x - this.at.x, p.y - this.at.y); if (d < 1.5 && p.moving) { this.walked += d; if (this.walked > 1.08) { this.walked = 0; const G = m.ground[m.idx(Math.floor(p.x), Math.floor(p.y))], wet = m.outdoor && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => m.inside(Math.floor(p.x) + x, Math.floor(p.y) + y) && m.ground[m.idx(Math.floor(p.x) + x, Math.floor(p.y) + y)] === WATER), bio = AREAS[g.area].biome; this.step(wet ? 'wet' : bio === 'ruins' && G === PATH || /crypt|abbey|deep/.test(bio) ? 'stone' : 'earth'); } } } this.at = { x: p.x, y: p.y };
    }
    this.look_ -= dt; if (this.look_ > 0) return; this.look_ = .2; if (g.state === 'title') { this.follow('fire', { x: p.x + 2, y: p.y - 1 }, 6, .8); return; } this.follow('fire', near(g.fires, 9), 3.5, .9); this.follow('burning', near(g.effects.filter(e => e.elem === 'fire' && e.kind === 'cloud').map(e => e.points[0]), 9), 5, .9);
    let w = null, wd = 7; if (m.outdoor) for (let y = -6; y <= 6; y += 2) for (let x = -6; x <= 6; x += 2) { const i = Math.floor(p.x) + x, j = Math.floor(p.y) + y; if (m.inside(i, j) && m.ground[m.idx(i, j)] === WATER && Math.hypot(x, y) < wd) { wd = Math.hypot(x, y); w = { x: i, y: j }; } } this.follow('water', w, 3.5, .9);
  }
  step(kind) { const n = `step_${kind}${1 + Math.floor(Math.random() * 4)}`; if (SOUNDS[n]) this.start(n, .8 + Math.random() * .25, 0, 0, this.world); }
}

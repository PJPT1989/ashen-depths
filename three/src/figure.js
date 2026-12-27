// Whoever walks: monsters, the hero's minions and the shared way of moving. Places are in tiles.
import { TYPES, MODS, V, dist, sub, norm, len, lerp, random, rint, rf, pick, shuffle, clamp, mlvl, hitChance, typeName, ELEM } from './data.js';

let serial = 0;
export class Figure {
  constructor(game, at) { this.id = ++serial; this.game = game; this.x = at.x; this.y = at.y; this.radius = .3; this.path = []; this.moving = false; this.pace = 0; this.face = V(.7, .7); this.act = ''; this.actT = 0; this.actLen = 1; this.acts = 0; this.hit = 0; this.dead = false; }
  get map() { return this.game.map; }
  look(d) { const l = len(d); if (l > .01) this.face = V(d.x / l, d.y / l); }
  play(act, length) { this.act = act; this.actLen = length; this.actT = length; this.acts++; }
  /** Moves with collision, sliding along walls. Returns how far. */
  moveBy(dx, dy) { const x = this.x, y = this.y, m = this.map; if (m.free(x + dx, y, this.radius)) this.x += dx; if (m.free(this.x, y + dy, this.radius)) this.y += dy; return Math.abs(this.x - x) + Math.abs(this.y - y); }
  /** A step along the path; true if it got anywhere. */
  follow(speed, dt) {
    if (!this.path.length) return false;
    const d = sub(this.path[0], this), l = len(d), step = speed * dt; this.look(d); this.pace = speed;
    if (l <= step) { this.moveBy(d.x, d.y); this.path.shift(); return true; }
    return this.moveBy(d.x / l * step, d.y / l * step) > step * .2;
  }
  near(o, r) { return dist(this, o) <= r; }
}

/** A creature of Act I: fifteen kinds, ranks 1 to 12. */
export class Monster extends Figure {
  constructor(game, kind, at, rank, role = 'normal', keepMods = null) {
    super(game, at);
    const d = this.d = TYPES[kind]; this.kind = kind; this.rank = rank = clamp(rank, 1, 12); this.role = role; this.lvl = mlvl(rank); this.unique = role === 'unique'; this.boss = role === 'boss'; this.uid = ''; this.ranged = !!d.shot; this.radius = d.r; this.leader = null;
    let hp = 1.3 ** (rank - 1), dm = 1.17 ** (rank - 1), xp = 1.3 ** (rank - 1), sp = 1, cd = 1; this.scale = 1; this.mods = [];
    this.def = 4 + this.lvl * 5; this.ar = 15 + this.lvl * 9;
    if (this.unique) { hp *= 3; dm *= 1.3; xp *= 4; this.scale = 1.12; this.mods = keepMods || shuffle(Object.keys(MODS)).slice(0, random() < .5 ? 1 : 2); }
    else if (this.boss) { hp *= 2.6; dm *= 1.2; xp *= 12; this.scale = 1.3; this.mods = keepMods || [pick(['strong', 'fast', 'stone', 'fire', 'cold'])]; }
    if (this.mods.includes('strong')) dm *= 1.5;
    if (this.mods.includes('fast')) { sp = 1.35; cd = .7; }
    if (this.mods.includes('stone')) { this.def *= 3; hp *= 1.2; }
    this.maxHp = this.hp = Math.max(1, Math.round(d.hp * hp)); this.dmg = d.dmg.map(v => Math.max(1, Math.round(v * dm))); this.xp = Math.round(d.xp * xp); this.speed = d.spd * sp; this.attackCd = d.cd * cd; this.name = typeName(kind, rank);
    this.cd = random(); this.aggro = false; this.repath = 0; this.corpseT = 0; this.dying = 0;
    for (const k of ['slow', 'stun', 'fear', 'weak', 'weakT', 'vuln', 'vulnT', 'blindT', 'confuseT', 'baitT', 'reflect', 'reflectT', 'tap', 'tapT', 'dotDps', 'dotT', 'dotAcc']) this[k] = 0;
    this.dotColor = '#ffffff';
  }

  get elem() { return this.mods.includes('fire') ? 'fire' : this.mods.includes('cold') ? 'cold' : this.d.elem || 'phys'; }
  get hurtMult() { return this.weakT > 0 ? 1 - this.weak / 100 : 1; }
  get cursed() { return this.vulnT > 0 || this.weakT > 0 || this.reflectT > 0 || this.tapT > 0 || this.confuseT > 0 || this.blindT > 0 || this.baitT > 0; }
  roll() { return Math.round(rint(...this.dmg) * this.hurtMult); }

  /** A skill's lasting effects. Bosses ignore fear, blinding and confusion, and shrug off most of a stun. */
  afflict(b, dur) {
    const most = (k, v) => { this[k] = Math.max(this[k + 'T'] > 0 ? this[k] : 0, v); this[k + 'T'] = Math.max(this[k + 'T'], dur); };
    for (const k of ['reflect', 'tap', 'weak', 'vuln']) if (k in b) most(k, b[k]);
    if ('bait' in b) this.baitT = Math.max(this.baitT, dur);
    if (!this.boss) { if ('blind' in b) this.blindT = Math.max(this.blindT, dur); if ('confuse' in b) this.confuseT = Math.max(this.confuseT, dur); if ('fear' in b) this.fear = Math.max(this.fear, b.fear); }
    if ('slow' in b) this.slow = Math.max(this.slow, b.slow <= 1 ? dur * b.slow : b.slow);
    if ('stun' in b) this.stun = Math.max(this.stun, b.stun * (this.boss ? .3 : 1));
  }
  /** Burning or rotting: total damage over dur seconds; a stronger one replaces a weaker. */
  addDot(total, dur, color) { const dps = total / dur; if (this.dotT <= 0 || dps * dur >= this.dotDps * this.dotT) { this.dotDps = dps; this.dotT = dur; this.dotColor = color; } }

  update(dt) {
    const g = this.game, p = g.player; this.actT = Math.max(0, this.actT - dt);
    if (this.dead) { if (this.dying > 0) { this.dying -= dt; if (this.dying <= 0) g.addCorpse(this); } else { this.corpseT -= dt; if (this.corpseT <= 0) g.removeCorpse(this); } return; }
    const near = dist(this, p); this.visible = near < (this.map.outdoor ? 16 : 13) && (this.map.outdoor || this.map.isSeen(this)); this.moving = false;
    if (near > 24) return;
    for (const k of ['hit', 'slow', 'stun', 'fear', 'weakT', 'vulnT', 'blindT', 'confuseT', 'baitT', 'reflectT', 'tapT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    this.cd -= dt * (this.slow > 0 ? .6 : 1);
    if (this.dotT > 0) { this.dotT -= dt; this.dotAcc += this.dotDps * dt; if (this.dotAcc >= Math.max(1, this.dotDps * .5)) { const n = Math.floor(this.dotAcc); this.dotAcc -= n; g.damage(this, n, this.dotColor); if (this.dead) return; } }
    if (this.stun > 0) return;
    if (this.fear > 0) { const a = norm(sub(this, p)), s = this.speed * .8; this.pace = s; this.moving = this.moveBy(a.x * s * dt, a.y * s * dt) > 0; this.look(a); return; }
    this.think(dt, p);
  }

  think(dt, p) {
    const g = this.game, m = this.map, d = dist(this, p);
    if (this.confuseT > 0 && this.fightOthers(dt)) return;
    if (this.blindT > 0 && d > 2) this.aggro = false;
    if (!this.aggro) {
      if (d < (this.blindT > 0 ? 2 : m.outdoor ? 9 : 7.5) && m.los(this, p)) this.wake();
      else { if (random() < dt * .3) { const h = this.leader && !this.leader.dead ? this.leader : this; this.path = [V(h.x + rf(-1.5, 1.5), h.y + rf(-1.5, 1.5))]; } if (this.path.length) this.moving = this.follow(this.speed * .35, dt); return; }
    }
    if (g.state !== 'play' || p.dead) return;
    if (d > 18) { this.aggro = false; this.path = []; return; }
    const spd = this.speed * (this.slow > 0 ? .5 : 1), sees = d < 10 && m.los(this, p), range = this.d.range;
    if (this.ranged && sees && d <= range) {
      this.look(sub(p, this));
      if (this.cd <= 0) {
        this.cd = this.attackCd; this.play('attack', .55); const a = norm(sub(p, this)), shot = this.d.shot, v = shot === 'arrow' ? 9 : shot === 'quill' ? 7 : 5.5, k = this.hurtMult;
        g.shoot({ kind: shot, x: this.x + a.x * .4, y: this.y + a.y * .4, vx: a.x * v, vy: a.y * v, source: this, elem: this.elem, dmg: this.dmg.map(q => Math.round(q * k)), life: 1.6, radius: .2 });
        g.fx.sound('shot_' + shot, this);
      }
      if (d < 2.5) { const a = norm(sub(this, p)), s = spd * .7; this.pace = s; this.moving = this.moveBy(a.x * s * dt, a.y * s * dt) > 0; }
      return;
    }
    if (!this.ranged) {
      if (d <= range + p.radius) { this.look(sub(p, this)); if (this.cd <= 0) { this.cd = this.attackCd; this.play('attack', .5); g.fx.sound('attack', this); this.melee(p); } return; }
      // a minion in the way is attacked instead
      for (const o of g.minions) if (!o.dead && dist(o, this) <= range + o.radius) { this.look(sub(o, this)); if (this.cd <= 0) { this.cd = this.attackCd; this.play('attack', .5); g.fx.sound('attack', this); if (random() < .75) o.takeHit(this.roll()); } return; }
    }
    this.repath -= dt;
    if (this.repath <= 0 || !this.path.length) { this.path = sees && d < 3 ? [V(p.x, p.y)] : m.findPath(this, p, this.radius); this.repath = rf(.45, .8); }
    if (this.path.length) this.moving = this.follow(spd, dt);
  }

  /** Delirium: goes for the nearest other monster, a lured one first. False when none is near. */
  fightOthers(dt) {
    let foe = null, bd = 6; const g = this.game;
    for (const o of g.monsters) if (o !== this && !o.dead) { const q = dist(o, this) - (o.baitT > 0 ? 4 : 0); if (q < bd) { bd = q; foe = o; } }
    if (!foe) return false;
    if (dist(this, foe) <= this.d.range + (this.ranged ? 0 : foe.radius)) { this.look(sub(foe, this)); this.path = []; if (this.cd <= 0) { this.cd = this.attackCd; this.play('attack', .5); g.fx.sound('attack', this); g.damage(foe, this.roll(), '#d080ff'); } }
    else { this.repath -= dt; if (this.repath <= 0 || !this.path.length) { this.path = this.map.findPath(this, foe, this.radius); this.repath = .4; } this.moving = this.follow(this.speed * (this.slow > 0 ? .5 : 1), dt); }
    return true;
  }

  wake() { if (!this.aggro) this.game.fx.sound('wake', this); this.aggro = true; for (const o of this.game.monsters) if (!o.aggro && dist(o, this) < 5) o.aggro = true; }

  melee(p) {
    const g = this.game;
    if (random() > hitChance(this.ar, p.st.def, this.lvl, p.level)) { g.fx.floater(p, 'miss', '#9a9080'); return; }
    if (p.tryBlock()) return;
    const n = this.roll(), e = this.elem;
    if (e === 'fire' || e === 'cold') { p.takeHit(Math.ceil(n * .6), 'phys', this); p.takeHit(Math.ceil(n * .6), e); } else p.takeHit(n, e, this);
    if (this.reflectT > 0 && !this.dead) g.damage(this, Math.max(1, Math.round(n * this.reflect / 100)), '#c060ff');
    if (this.mods.includes('manaburn')) p.mp = Math.max(0, p.mp - n * 1.5);
  }

  die() { this.dead = true; this.dying = .9; this.corpseT = 45; this.dotT = 0; this.moving = false; }
}

/** A creature fighting for the hero. */
export class Minion extends Figure {
  constructor(game, s, kind, at, level, bonus) {
    super(game, at);
    const d = this.d = TYPES[kind], r = clamp(1 + Math.floor((level - 1) / 2), 1, 12), m = 1.3 ** (r - 1) * (1 + bonus / 100);
    this.skill = s.id; this.group = s.group || s.id; this.kind = kind; this.maxHp = this.hp = d.hp * m * (s.hp ?? 1); this.dmg = d.dmg.map(v => Math.max(1, Math.round(v * m * (s.dmg ?? 1))));
    this.speed = Math.max(d.spd, 2.4); this.shot = s.revive ? d.shot || '' : s.shot || ''; this.dur = s.dur || 0; this.timed = this.dur > 0; this.lifelink = s.lifelink || 0; this.tint = s.revive ? null : s.tint || [.8, 1, .86]; this.radius = d.r;
    this.cd = 0; this.thinkT = 0; this.repath = 0; this.spawnT = .8; this.target = null; this.scale = 1; this.visible = true;
  }
  takeHit(n) { if (this.dead) return; this.hp -= n * (1 - Math.min(75, this.game.player.fx.minion_dr || 0) / 100); this.hit = .12; this.game.fx.sound('hit', this); if (this.hp <= 0) this.die(); }
  die() { if (this.dead) return; const g = this.game; this.dead = true; this.dying = .9; g.minions = g.minions.filter(m => m !== this); g.fallen.push(this); g.fx.burst(this, '#99a699', 10, 1.8, .5, .5, 2.5); g.fx.sound('kill', this); }

  update(dt) {
    const g = this.game, p = g.player; this.actT = Math.max(0, this.actT - dt); this.hit = Math.max(0, this.hit - dt); this.spawnT = Math.max(0, this.spawnT - dt);
    if (this.timed) { this.dur -= dt; if (this.dur <= 0) { this.die(); return; } }
    this.cd -= dt; this.moving = false; this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = .35; this.target = null; let bd = 7.5; for (const m of g.monsters) if (!m.dead) { const q = dist(m, this); if (q < bd && dist(m, p) < 12 && (m.aggro || q < 4)) { bd = q; this.target = m; } } }
    const t = this.target;
    if (t && !t.dead) {
      if (dist(this, t) <= (this.shot ? this.d.range : this.d.r + .75) + t.radius && (!this.shot || this.map.los(this, t))) { this.look(sub(t, this)); this.path = []; if (this.cd <= 0) this.attack(t); }
      else { this.repath -= dt; if (this.repath <= 0 || !this.path.length) { this.path = this.map.findPath(this, t, this.radius); this.repath = .4; } this.moving = this.follow(this.speed, dt); }
      return;
    }
    const d = dist(this, p);
    if (d > 16) { Object.assign(this, this.map.spotNear(p, 1.5)); this.path = []; }
    else if (d > 3) { this.repath -= dt; if (this.repath <= 0 || !this.path.length) { this.path = this.map.findPath(this, p, this.radius); this.repath = .5; } this.moving = this.follow(this.speed * (d > 6 ? 1.3 : 1), dt); }
    else this.path = [];
  }
  attack(t) {
    const g = this.game; this.cd = this.d.cd; this.play('attack', .5);
    if (this.shot) { const a = norm(sub(t, this)), v = this.shot === 'arrow' ? 9 : 7.5; g.shoot({ kind: this.shot, x: this.x + a.x * .4, y: this.y + a.y * .4, vx: a.x * v, vy: a.y * v, onHit: m => this.strike(m), life: (this.d.range + 1.5) / v, radius: .25 }); g.fx.sound('shot_' + this.shot, this); }
    else { this.strike(t); g.fx.sound('hit', t); }
  }
  strike(m) { if (m.dead) return; const g = this.game; g.damage(m, rint(...this.dmg), this.shot === 'fire' ? '#ffb347' : '#cfe8c0'); g.fx.blood(m, 4); if (this.lifelink > 0) { const p = g.player; p.hp = Math.min(p.st.max_hp, p.hp + p.st.max_hp * this.lifelink / 100); } }
}
export { lerp, ELEM };

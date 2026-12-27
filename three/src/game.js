// A run through Act I: the town and its eight areas, the hero, monsters, loot and the ways between
// them. No drawing here: what happens is told to `fx` (sights and sounds) and `ui` (panels).
import { AREAS, TYPES, NPCS, ELDER_LINES, RARITY, CLASSES, SKILL, V, dist, sub, norm, add, len, random, rint, rf, pick, hitChance, elemColor, Color } from './data.js';
import { generate } from './area.js';
import { make, pickType, rollRarity } from './items.js';
import { RESOURCE } from './skills.js';
import { Monster } from './figure.js';
import { Hero } from './hero.js';
import { restore } from './save.js';

const GREY = '#bbbbbb', quiet = () => new Proxy({}, { get: (t, k) => t[k] ?? (() => false), set: (t, k, v) => { t[k] = v; return true; } });

export class Game {
  constructor({ fx = quiet(), ui = quiet() } = {}) { this.fx = fx; this.ui = ui; this.state = 'title'; this.saver = { now() {}, update() {} }; this.time = 0; this.stop = 0; this.reset('ajani'); }

  reset(cls) {
    this.state = 'title';                  // a half-made hero must never be saved over a real one
    this.timers = []; this.minions = []; this.fallen = []; this.monsters = []; this.corpses = []; this.shots = []; this.effects = []; this.objects = []; this.fires = []; this.drops = []; this.stock = { vendor: [], healer: [] };
    this.map = null; this.area = 0; this.boss = null; this.noManaT = 0; this.bossesKilled = 0; this.resetAct();
    const p = this.player = new Hero(this, cls); p.equip.mainhand = make('weapon', 'normal', 1); p.equip.offhand = make('shield', 'normal', 1); p.gold = 120; p.recalc(); p.hp = p.st.max_hp; p.mp = p.st.max_mp;
    this.loadArea(0, 'start');
  }
  /** New layouts, every area unvisited and full of monsters. `opened` outlasts a run: the way on stays open. */
  resetAct() { this.seeds = AREAS.map(() => Math.floor(random() * 4294967296)); this.areas = AREAS.map((_, i) => ({ visited: false, waypoint: i === 0, opened: false, killed: {}, seen: null, drops: [], monsters: null, shape: null })); this.tp = null; }
  get inTown() { return this.area === 0; }

  start(cls) { this.reset(cls); this.state = 'play'; this.saver.now(); this.ui.message('Mirewatch', 'Speak with Elder Maelis, then take the north gate into the Blackwater Fen.', 5); }
  resume(d) { this.reset(d.cls); restore(this, d); this.ui.message('Mirewatch', `Welcome back, ${CLASSES[this.player.cls].name}.`, 3.5); }

  // --- areas ---
  keepArea() {
    if (!this.map) return; const s = this.areas[this.area]; s.seen = this.map.seen; s.drops = this.drops;
    if (!this.inTown) { const live = this.monsters.filter(m => !m.dead); s.monsters = live.map(m => ({ kind: m.kind, x: m.x, y: m.y, rank: m.rank, role: m.role, hp: m.hp, uid: m.uid, mods: m.mods, name: m.name, leader: live.indexOf(m.leader) })); }
  }
  /** Builds area i and puts the hero in it. how: start, back, waypoint, tp or town_tp. */
  loadArea(i, how) {
    this.keepArea(); const p = this.player, s = this.areas[i]; this.monsters = []; this.corpses = []; this.fallen = []; this.shots = []; this.effects = []; this.objects = []; this.fires = []; this.timers = []; this.boss = null; this.exitPortal = null; this.area = i;
    const m = this.map = generate(i, this.seeds[i]); if (s.seen) m.seen = s.seen; s.visited = true; this.drops = s.drops; this.placeObjects();
    if (this.inTown) this.restock(); else { this.placeFires(); if (!s.monsters) this.populate(); else { const made = s.monsters.map(r => { const o = this.spawn(r.kind, r, r.rank, r.role, r.mods); o.hp = Math.min(r.hp, o.maxHp); o.uid = r.uid; o.name = r.name; if (o.boss) this.boss = o; return o; }); s.monsters.forEach((r, k) => { made[k].leader = made[r.leader] || null; }); } }
    const at = { start: () => m.start, back: () => m.nearestFloor(add(m.exit, norm(sub(m.start, m.exit)), 2.5)) || m.spotNear(m.exit, 2), waypoint: () => m.spotNear(V(m.waypoint.x + 1.6, m.waypoint.y + 1.6), .6), tp: () => m.spotNear(V(this.tp.x + .8, this.tp.y + .8), .4), town_tp: () => m.spotNear(V(m.waypoint.x, m.waypoint.y + 2.5), .6) }[how]();
    Object.assign(p, { x: at.x, y: at.y, path: [], lunge: null, lift: 0, target: null, targetDrop: null, targetObj: null, jumped: true });
    for (const o of this.minions) { Object.assign(o, m.spotNear(V(p.x + rf(-1.5, 1.5), p.y + rf(-1.5, 1.5)), .4)); o.path = []; o.target = null; }
    m.markSeen(p); this.fx.area(this); this.ui.refresh(); if (this.state === 'play') { this.announce(); this.saver.now(); }
  }
  announce() { const a = AREAS[this.area]; if (this.inTown) this.ui.message(a.name, 'Act I · the last town above the mire', 3.5); else this.ui.message(a.name, `Act I · ${a.kind === 'open' ? 'Wilderness' : 'Dungeon'} · area ${this.area} of ${AREAS.length - 1}`, 3.5); }

  placeObjects() {
    const m = this.map, s = this.areas[this.area], put = o => { this.objects.push(o); return o; }, portal = (at, style, to, forward) => put({ kind: 'portal', x: at.x, y: at.y, style, to, forward, sealed: false, label: AREAS[to].name, range: 1.1 });
    put({ kind: 'waypoint', x: m.waypoint.x, y: m.waypoint.y, active: s.waypoint, label: 'Waypoint', range: 1.6 });
    if (this.area < AREAS.length - 1) { const e = this.exitPortal = portal(m.exit, m.exitStyle, this.area + 1, true); e.sealed = !this.inTown && !s.killed.boss && !s.opened; }
    if (this.area > 0) portal(m.entrance, m.entranceStyle, this.area - 1, false);
    if (this.tp) { if (this.inTown) put({ kind: 'tportal', x: m.waypoint.x, y: m.waypoint.y + 2, to: this.tp.area, label: `Town Portal to ${AREAS[this.tp.area].name}`, range: 1.1 }); else if (this.tp.area === this.area) put({ kind: 'tportal', x: this.tp.x, y: this.tp.y, to: 0, label: 'Town Portal to Mirewatch', range: 1.1 }); }
    if (this.inTown) { for (const role in NPCS) put({ kind: 'npc', role, x: m.spots[role].x, y: m.spots[role].y, label: NPCS[role].name, range: 1.7 }); this.fires.push({ x: m.spots.fire.x, y: m.spots.fire.y, big: true }); }
  }
  placeFires() {
    const m = this.map; if (m.outdoor) { const q = m.spotNear(V(m.waypoint.x - 2.5, m.waypoint.y + 1.5), .6); this.fires.push({ x: q.x, y: q.y, camp: true }); return; }
    const spots = [V(m.start.x + 1.5, m.start.y - 1.5), V(m.bossSpot.x + 2, m.bossSpot.y + 2), V(m.exit.x - 1.5, m.exit.y + 1.5)]; for (const p of m.packs) if (random() < .5) spots.push(V(p.x + rf(-2, 2), p.y + rf(-2, 2)));
    for (const s of spots) { const q = m.spotNear(s, 1, .45); if (m.free(q.x, q.y, .45)) this.fires.push({ x: q.x, y: q.y }); }
  }
  /** Packs, a few led by unique sub-bosses, and the area's boss with an escort near the way on. */
  populate() {
    const a = AREAS[this.area], r = a.rank, killed = this.areas[this.area].killed, m = this.map, uniques = rint(2, 4);
    m.packs.forEach((p, k) => {
      const kind = pick(a.types);
      if (k < uniques) { if (killed['u' + k]) return; const lead = this.spawn(kind, p, r + 2, 'unique'); lead.uid = 'u' + k; lead.name = a.uniques[k % a.uniques.length]; for (let n = rint(3, 5); n > 0; n--) this.spawn(kind, m.spotNear(p, 2), r + 1, 'minion').leader = lead; return; }
      for (let n = ['brute', 'warden', 'thornback'].includes(kind) ? rint(2, 3) : TYPES[kind].shot ? rint(2, 4) : rint(3, 6); n > 0; n--) { const q = random(); this.spawn(kind, m.spotNear(p, 2.2), r + (q < .03 ? 2 : q < .13 ? 1 : 0)); }
    });
    if (!killed.boss) { const b = this.boss = this.spawn(a.boss.type, m.bossSpot, r + 4, 'boss'); b.uid = 'boss'; b.name = a.boss.name; for (let n = rint(5, 7) - 1; n >= 0; n--) this.spawn(n % 2 ? pick(a.types) : a.boss.type, m.spotNear(m.bossSpot, 2.8), r + 1, 'minion').leader = b; }
  }
  spawn(kind, at, rank, role = 'normal', mods = null) { const r = TYPES[kind].r; if (!this.map.free(at.x, at.y, r)) at = this.map.spotNear(at, 1.5, r); const m = new Monster(this, kind, at, rank, role, mods); this.monsters.push(m); return m; }

  // --- using things ---
  use(o) {
    const p = this.player;
    if (o.kind === 'portal') { if (o.sealed) { this.fx.sound('sealed', o); this.ui.message('The way is sealed', `Slay ${AREAS[this.area].boss.name} to break the seal.`, 2.5); return; } this.fx.sound('way_' + o.style); this.loadArea(o.to, o.forward ? 'start' : 'back'); }
    else if (o.kind === 'tportal') { this.fx.sound('portal'); if (this.inTown) { this.loadArea(this.tp.area, 'tp'); this.tp = null; this.objects = this.objects.filter(t => t.kind !== 'tportal'); } else this.loadArea(0, 'town_tp'); }
    else if (o.kind === 'waypoint') { this.wakeWaypoint(o); this.ui.waypoints(); }
    else if (o.role === 'elder') this.ui.dialog(o.label, ELDER_LINES[Math.min(this.bossesKilled, ELDER_LINES.length - 1)]);
    else {
      if (o.role === 'healer' && (p.hp < p.st.max_hp || p.mp < p.st.max_mp || p.poisonT > 0)) { p.hp = p.st.max_hp; p.mp = p.st.max_mp; p.poisonT = 0; this.fx.burst(p, '#ffd38a', 20, 1.4, .8, .8, 2); this.fx.sound('heal'); this.fx.floater(p, 'Healed', '#ffd38a'); }
      this.ui.trade(o.role, o.label);
    }
  }
  wakeWaypoint(o) { if (o.active) return; o.active = true; this.areas[this.area].waypoint = true; this.fx.sound('waypoint', o); this.fx.floater(this.player, 'Waypoint activated', '#8ec8ff'); }
  travel(i) { if (!this.areas[i].waypoint) return; this.ui.close(); this.fx.sound('portal'); if (i !== this.area) this.loadArea(i, 'waypoint'); }
  townPortal() {
    const p = this.player; if (this.inTown || this.state !== 'play' || p.dead) return; this.objects = this.objects.filter(t => t.kind !== 'tportal'); const at = this.map.spotNear(V(p.x - 1.2, p.y - 1.2), .5, .4); this.tp = { area: this.area, x: at.x, y: at.y };
    this.objects.push({ kind: 'tportal', x: at.x, y: at.y, to: 0, label: 'Town Portal to Mirewatch', range: 1.1, born: this.time }); this.fx.sound('portal', at); this.fx.burst(at, '#8ec8ff', 20, 1.6, .8, .7, 2.5);
  }

  // --- the town's traders ---
  restock() {
    const l = Math.max(1, this.player.level + 1), v = [], h = [potion('hp'), potion('mp')]; for (let k = 0; k < 14; k++) v.push(make(pick(['weapon', 'weapon', 'weapon', 'shield', 'armor', 'armor', 'helm', 'gloves', 'belt', 'boots']), random() < .35 ? 'magic' : 'normal', l));
    for (let k = 0; k < 6; k++) h.push(make(pick(['ring', 'amulet', 'charm', 'charm']), 'magic', l)); this.stock = { vendor: arrange(v), healer: arrange(h) };
  }
  price(it) { return it.type === 'potion' ? 25 : it.value * 3; }
  buy(role, it) {
    const p = this.player, say = t => this.fx.floater(p, t, GREY); if (p.gold < this.price(it)) return say('Not enough gold');
    if (it.type === 'potion') { if (p.belt[it.potion] >= p.st.belt_cap) return say('Your belt is full'); p.belt[it.potion]++; }
    else { const c = { ...it, dmg: [...it.dmg], mods: { ...it.mods } }; if (!p.autoPlace(c)) return say('No room in the inventory'); this.stock[role] = this.stock[role].filter(o => o !== it); }
    p.gold -= this.price(it); this.fx.sound('coin'); this.ui.refresh();
  }
  sell(it) { this.player.removeFromGrid(it); this.player.gold += it.value; this.fx.sound('coin'); this.ui.refresh(); }

  // --- fighting ---
  shoot(s) { s.id = this.shotId = (this.shotId || 0) + 1; s.struck = []; s.elem ||= 'phys'; this.shots.push(s); }
  effect(e) { e.total = e.life; e.tickT = 0; e.seed = Math.random(); this.effects.push(e); }
  after(t, f) { this.timers.push([t, f]); }
  /** Hurts a monster; returns the damage really dealt. */
  damage(m, n, color) {
    if (m.dead) return 0; const p = this.player; if (m.vulnT > 0) n = Math.round(n * (1 + m.vuln / 100)); m.hp -= n; m.hit = .12; if (m.tapT > 0 && !p.dead) p.hp = Math.min(p.st.max_hp, p.hp + n * m.tap / 100);
    if (!m.aggro) m.wake(); this.fx.floater(m, String(n), color); if (m.hp <= 0) this.kill(m); return n;
  }
  kill(m) {
    if (m.dead) return; const p = this.player, s = this.areas[this.area]; m.die(); this.monsters = this.monsters.filter(o => o !== m); this.fallen.push(m); this.fx.sound('kill', m); this.fx.kill(m); this.fx.shake(m.boss ? 12 : 3); if (m.boss || m.unique) this.stop = m.boss ? .12 : .05;
    if (m.mods.includes('fire')) { this.fx.flash(m); this.fx.sound('boom', m); this.fx.boom(m, 1.6, 'fire', '#ff9a3a'); if (dist(m, p) < 2) p.takeHit(rint(...m.dmg), 'fire'); }
    if (p.target === m) p.target = null; p.gainXp(m.xp); this.loot(m); if (m.uid) { s.killed[m.uid] = true; if (m.uid === 'boss') s.opened = true; }
    if (m === this.boss) {
      this.boss = null; this.bossesKilled = Math.max(this.bossesKilled, this.area); if (this.exitPortal) this.exitPortal.sealed = false; this.fx.sound('boss_dead');
      if (AREAS[this.area].boss.act_boss) this.ui.message('Act I complete', `${m.name} is dead. The mire is free of her oil. Press T to go home.`, 7); else this.ui.message(`${m.name} falls`, `The way on to ${AREAS[this.area + 1].name} is open.`, 3.5); this.saver.now();
    }
  }
  addDrop(d, near) { let at = near; for (let t = 0; t < 8; t++) { const q = V(near.x + rf(-.8, .8), near.y + rf(-.8, .8)); if (this.map.free(q.x, q.y, .15)) { at = q; break; } } Object.assign(d, { x: at.x, y: at.y, born: this.time }); this.drops.push(d); this.fx.sound('drop_' + (d.kind === 'item' ? d.item.type : d.kind), at); }
  loot(m) {
    const b = m.boss, c = m.unique, st = this.player.st; if (random() < (b || c ? 1 : .3)) this.addDrop({ kind: 'gold', amt: Math.max(1, Math.round(rint(2, 8) * (m.lvl + 1) * (b ? 5 : c ? 2.5 : 1) * (1 + st.gold / 100))) }, m);
    if (random() < (b ? 1 : c ? .6 : .12)) this.addDrop({ kind: random() < .6 ? 'hp' : 'mp' }, m);
    const n = b ? rint(3, 4) : c ? 2 : random() < .12 ? 1 : 0; for (let i = 0; i < n; i++) { let r = rollRarity(b ? 4 : c ? 2.2 : 1, st.mf); if (b && !i && r === 'normal') r = 'magic'; this.addDrop({ kind: 'item', item: make(pickType(), r, m.lvl) }, m); }
  }
  pickup(d) {
    const p = this.player; if (d.kind === 'item') { if (!p.autoPlace(d.item)) { this.fx.floater(p, 'No room in the inventory', GREY); return false; } this.fx.itemSound(d.item); this.fx.floater(p, d.item.name, RARITY[d.item.rarity]); }
    else if (d.kind === 'gold') { p.gold += d.amt; this.fx.sound('coin'); this.fx.floater(p, `+${d.amt} gold`, '#e2c26a'); } else { if (p.belt[d.kind] >= p.st.belt_cap) return false; p.belt[d.kind]++; this.fx.sound('potion'); }
    this.drops.splice(this.drops.indexOf(d), 1); this.ui.refresh(); return true;
  }
  dropHeld() { const p = this.player; if (!p.held) return; this.addDrop({ kind: 'item', item: p.held }, p); p.held = null; this.ui.refresh(); }
  noMana() { if (this.noManaT <= 0) { this.fx.floater(this.player, `Not enough ${RESOURCE[this.player.cls].name}`, '#8ea4ff'); this.fx.sound('no_mana'); this.noManaT = 1; } }
  leveledUp(l) { this.ui.message(`Level ${l}`, '5 stat points (C) and a skill point (S) to spend.' + (SKILL.ROW_LVL.includes(l) ? '\nA new row of skills has opened.' : ''), 4.5); this.saver.now(); }
  addCorpse(m) { this.corpses.push(m); if (this.corpses.length > 60) this.corpses.shift().gone = true; }
  removeCorpse(m) { this.corpses = this.corpses.filter(c => c !== m); m.gone = true; }
  corpsesNear(at, r, n) { return this.corpses.filter(c => dist(c, at) <= r).sort((a, b) => dist(a, at) - dist(b, at)).slice(0, n); }
  heroDied() { const p = this.player; this.state = 'dead'; p.dead = true; p.deadT = 0; p.target = null; p.path = []; this.fx.sound('die', p); this.fx.burst(p, '#6a0b0b', 30, 2, .5, 1, 3); this.deadT = 1.4; }
  /** Wakes in town with full life and a tenth of the gold gone. */
  revive() { const p = this.player; p.gold = Math.floor(p.gold * .9); p.dead = false; p.poisonT = p.chill = 0; p.recalc(); p.hp = p.st.max_hp; p.mp = p.st.max_mp; this.state = 'play'; this.loadArea(0, 'waypoint'); }

  // --- time ---
  update(real) {
    let dt = Math.min(real, .1); if (this.stop > 0) { this.stop -= dt; dt *= .08; }                    // heavy hits land with a pause
    for (let left = dt; left > 1e-6; left -= .034) this.step(Math.min(left, .034));
  }
  step(dt) {
    this.time += dt; const p = this.player, play = this.state === 'play'; if (this.state === 'title') { return; }
    if (this.state === 'dead' && this.deadT > 0) { this.deadT -= dt; if (this.deadT <= 0) this.ui.dead(); }
    this.noManaT -= dt; const area = this.map; p.update(dt); if (this.map !== area) return;
    for (const m of this.monsters) m.update(dt); for (const m of [...this.fallen]) { if (m.update && m.d && m.corpseT !== undefined) m.update(dt); else m.dying -= dt; } this.fallen = this.fallen.filter(m => m.dying > 0 && !m.gone); for (const m of [...this.corpses]) m.update(dt);
    if (play) { for (const m of [...this.minions]) m.update(dt); this.moveShots(dt); }
    for (const e of [...this.effects]) { e.life -= dt; if (e.kind === 'cloud') { e.tickT -= dt; if (e.tickT <= 0 && e.life > 0) { e.tickT = .5; e.tick?.(); } } if (e.life <= 0) e.done?.(); } this.effects = this.effects.filter(e => e.life > 0);
    if (this.timers.length) { const due = []; this.timers = this.timers.filter(t => (t[0] -= dt) > 0 || (due.push(t[1]), false)); for (const f of due) f(); }
    if (this.state !== 'play') return;
    for (const d of [...this.drops]) if (d.kind !== 'item' && dist(d, p) < .55) this.pickup(d);
    for (const o of this.objects) if (o.kind === 'waypoint' && !o.active && dist(o, p) < 2) this.wakeWaypoint(o);
    this.separate(); this.saver.update(dt);
  }
  moveShots(dt) {
    const p = this.player, map = this.map;
    for (const s of this.shots) {
      s.life -= dt; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; let hit = !map.openAir(nx, ny) || s.life <= 0; if (!hit) { s.x = nx; s.y = ny; }
      if (s.source === undefined) {
        const m = hit ? null : this.monsters.find(o => !s.struck.includes(o) && dist(o, s) < o.radius + s.radius);
        if (m && s.pierce) { s.struck.push(m); s.onHit(m); this.fx.shotHit(s, .5); }
        else if (m || (hit && s.boom > 0)) { hit = true; if (s.boom > 0) { this.fx.sound('boom', s, s); this.fx.boom(s, s.boom, s.kind === 'fire' || s.kind === 'spark' ? 'fire' : s.kind, null); if (s.kind === 'fire' || s.kind === 'spark') this.fx.flash(s); this.fx.shake(4); for (const o of [...this.monsters]) if (dist(o, s) < s.boom + o.radius) s.onHit(o); } else { s.onHit(m); this.fx.shotHit(s, 1); } }
        else if (hit) this.fx.shotHit(s, .6);
      } else {
        if (!hit && dist(p, s) < p.radius + s.radius) {
          hit = true;
          if (s.elem === 'phys' && random() > hitChance(s.source.ar, p.st.def, s.source.lvl, p.level)) this.fx.floater(p, 'miss', '#9a9080');
          else if (!((s.elem === 'phys' || s.elem === 'fire') && p.tryBlock())) p.takeHit(rint(...s.dmg), s.elem);
        }
        if (hit) this.fx.shotHit(s, 1);
      }
      s.over = hit;
    }
    this.shots = this.shots.filter(s => !s.over);
  }
  /** Pushes overlapping bodies apart. */
  separate() {
    const act = this.monsters.filter(m => m.aggro && !m.dead), p = this.player;
    for (let i = 0; i < act.length; i++) {
      const a = act[i];
      for (let j = i + 1; j < act.length; j++) { const b = act[j], x = b.x - a.x, y = b.y - a.y, l = Math.hypot(x, y), q = a.radius + b.radius; if (l < q && l > .001) { const k = (q - l) * .5 / l; a.moveBy(-x * k, -y * k); b.moveBy(x * k, y * k); } }
      let x = a.x - p.x, y = a.y - p.y, l = Math.hypot(x, y), q = a.radius + p.radius; if (l < q && l > .001) a.moveBy(x * (q - l) / l, y * (q - l) / l);
      for (const o of this.minions) { x = o.x - a.x; y = o.y - a.y; l = Math.hypot(x, y); q = a.radius + o.radius; if (l < q && l > .001) o.moveBy(x * (q - l) / l, y * (q - l) / l); }
    }
  }
}

export function potion(kind) { return { type: 'potion', potion: kind, name: kind === 'hp' ? 'Healing Draught' : 'Mana Draught', rarity: 'normal', w: 1, h: 1, art: 'potion_' + kind, tint: Color.of(kind === 'hp' ? '#d0282c' : '#3050e0'), seed: 1, value: 25, mods: {} }; }
/** Lays goods out in a 10 x 10 grid, biggest first. */
function arrange(items) {
  const out = []; items.sort((a, b) => b.w * b.h - a.w * a.h);
  for (const it of items) place: for (let y = 0; y + it.h <= 10; y++) for (let x = 0; x + it.w <= 10; x++) if (out.every(o => x >= o.gx + o.w || o.gx >= x + it.w || y >= o.gy + o.h || o.gy >= y + it.h)) { it.gx = x; it.gy = y; out.push(it); break place; }
  return out;
}
export { elemColor, len };

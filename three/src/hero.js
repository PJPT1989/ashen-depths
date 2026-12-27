// The hero: attributes, worn gear, the pack, the skill trees and every kind of skill. Diablo II rules.
import { CLASSES, V, dist, sub, add, norm, len, lerp, rot, random, rint, rf, pick, clamp, hitChance, elemColor } from './data.js';
import { EQUIP_SLOTS, SLOT_OF, MOD_TEXT, make, pickType, rollRarity, weaponDamage } from './items.js';
import { SKILLS, START, RESOURCE, MAX_POINTS, resolve, reqLevel, isPassive } from './skills.js';
import { Figure, Minion } from './figure.js';

const SPEED = 3.6, GRID_W = 10, GRID_H = 4, GREY = '#bbbbbb';
export const xpNeeded = l => Math.round(50 * l ** 1.8);
const meet = (a, x, y, w, h) => x < a.gx + a.w && a.gx < x + w && y < a.gy + a.h && a.gy < y + h;

export class Hero extends Figure {
  constructor(game, cls = 'ajani') {
    super(game, V(0, 0));
    Object.assign(this, { level: 1, xp: 0, gold: 0, statPoints: 0, skillPoints: 0, inv: [], held: null, belt: { hp: 3, mp: 2 }, st: {}, fx: {}, target: null, targetDrop: null, targetObj: null, atkT: 0, swing: 0, castT: 0, attackSlot: 0, blazeT: 0, stormT: 0, lunge: null, chill: 0, poisonT: 0, poisonDps: 0, stuck: 0, repath: 0, deadT: 0, hp: 1, mp: 1 });
    this.equip = Object.fromEntries(EQUIP_SLOTS.map(s => [s, null]));
    this.setClass(cls);
  }

  /** A fresh level-1 hero of a class. */
  setClass(c) {
    this.cls = c; this.base = { ...CLASSES[c].stats }; const first = START[c];
    this.skills = { [first]: 1 }; this.bar = ['', first]; this.keys = [first, '', '', '']; this.cds = {}; this.buffs = []; this.absorb = 0; this.bonusSkills = 0;
    this.recalc(); this.hp = this.st.max_hp; this.mp = this.st.max_mp;
  }

  // --- skills known ---
  setSlot(i, id) { this.bar[i] = id; this.changed(); }
  bindKey(k, id) { this.keys = this.keys.map(x => x === id ? '' : x); this.keys[k] = id; this.changed(); }
  selectKey(k) { if (!this.keys[k] || this.skillLevel(this.keys[k]) <= 0) return false; this.bar[1] = this.keys[k]; this.changed(); return true; }
  skillLevel(id) { const n = this.skills[id] || 0; return n > 0 ? n + this.bonusSkills : 0; }
  skill(id) { return resolve(id, Math.max(1, this.skillLevel(id)), this.skills); }
  whyNotLearn(id) {
    const n = this.skills[id] || 0, need = reqLevel(id) + n; if (n >= MAX_POINTS) return 'Already at its highest level';
    if (this.level < need) return `Requires level ${need}`;
    for (const r of SKILLS[id].req) if (!(this.skills[r] > 0)) return `Requires ${SKILLS[r].name}`;
    return this.skillPoints <= 0 ? 'No skill points left' : '';
  }
  learn(id) {
    if (this.whyNotLearn(id)) return false;
    this.skillPoints--; const fresh = !this.skills[id]; this.skills[id] = (this.skills[id] || 0) + 1;
    if (fresh && !isPassive(id)) { const k = this.keys.indexOf(''); if (k >= 0) this.keys[k] = id; this.bar[1] = id; }
    const old = this.st.max_hp; this.recalc(); this.hp += Math.max(0, this.st.max_hp - old); this.game.fx.sound('learn'); return true;
  }

  // --- stats ---
  changed() { this.game.ui.refresh(); }
  canUse(it) { return this.level >= it.req_lvl && (this.st.str ?? this.base.str) >= it.req_str && (this.st.dex ?? this.base.dex) >= it.req_dex; }
  whyNot(it) { return this.level < it.req_lvl ? `You must be level ${it.req_lvl}` : this.st.str < it.req_str ? 'Not enough Strength' : this.st.dex < it.req_dex ? 'Not enough Dexterity' : ''; }

  recalc() {
    // gear whose requirements aren't met does nothing: check with everything on, then once more without what failed
    const { base, level, equip, buffs } = this, worn = [...EQUIP_SLOTS.map(s => equip[s]).filter(Boolean), ...this.inv.filter(i => i.type === 'charm')], total = list => { const m = {}; for (const k in MOD_TEXT) m[k] = 0; for (const it of list) for (const k in it.mods) m[k] = (m[k] || 0) + it.mods[k]; return m; };
    let on = worn; for (let i = 0; i < 2; i++) { const m = total(on), s = base.str + m.str + m.all, x = base.dex + m.dex + m.all; on = worn.filter(it => level >= it.req_lvl && s >= it.req_str && x >= it.req_dex); }
    const m = total(on), s = {}; this.bonusSkills = m.skills; for (const b of buffs) this.bonusSkills += Math.floor(b.fx.skills || 0);
    const fx = this.fx = this.sumFx(); for (const k of ['str', 'dex', 'vit', 'ene']) s[k] = base[k] + m[k] + m.all;
    for (const k of ['mf', 'gold', 'leech', 'mleech', 'ias', 'frw', 'dr', 'thorns', 'regen', 'spell', 'fdmg', 'cdmg', 'ldmg', 'skills']) s[k] = m[k];
    const f = k => fx[k] || 0, w = on.includes(equip.mainhand) ? equip.mainhand : null, wd = w ? weaponDamage(w) : [1, 2], pct = 1 + (s.str + m.ed - (w?.mods.ed || 0)) / 100, wm = 1 + f('wdmg') / 100;
    s.dmg_min = Math.max(1, Math.floor(wd[0] * pct * wm)); s.dmg_max = Math.max(s.dmg_min, Math.floor(wd[1] * pct * wm) + m.maxd - (w?.mods.maxd || 0));
    s.ar = Math.round(((s.dex - 7) * 5 + 20 + m.ar) * (1 + f('ar_pct') / 100));
    let def = 0; for (const it of on) if (it.type !== 'charm') def += it.def; s.def = Math.round((def + Math.floor(s.dex / 4)) * (1 + f('def') / 100));
    const sh = on.includes(equip.offhand) ? equip.offhand : null; s.block = sh ? clamp(Math.round((sh.block + m.block + f('block')) * (s.dex - 15) / (level * 2)), 0, 75) : 0;
    const c = CLASSES[this.cls]; s.max_hp = Math.round((c.life + (level - 1) * c.life_lvl + (s.vit - c.stats.vit) * c.life_vit + m.life) * (1 + f('life') / 100)); s.max_mp = Math.round((c.mana + (level - 1) * c.mana_lvl + (s.ene - c.stats.ene) * c.mana_ene + m.mana) * (1 + f('rmax') / 100));
    s.leech += f('leech'); for (const e of ['fire', 'cold', 'lit', 'pois']) s['res_' + e] = Math.min(75, m['res_' + e] + m.res_all + Math.round(f('res')));
    s.atk_time = .6 * (w ? w.spd : 1) / (1 + s.ias / 120) / (1 + f('aspd') / 100); s.speed = SPEED * (1 + s.frw * 1.5 / (s.frw + 150)) * (1 + f('speed') / 100);
    s.thorns += Math.round((s.dmg_min + s.dmg_max) * .5 * f('thorns') / 100); s.belt_cap = equip.belt ? equip.belt.potions : 3;
    this.st = s; for (const k of ['hp', 'mp']) this.belt[k] = Math.min(this.belt[k], s.belt_cap); this.hp = Math.min(this.hp, s.max_hp); this.mp = Math.min(this.mp, s.max_mp);
    this.gearVersion = (this.gearVersion || 0) + 1; this.changed();
  }
  addStat(k) { if (this.statPoints <= 0) return; this.statPoints--; this.base[k]++; const { max_hp, max_mp } = this.st; this.recalc(); this.hp += this.st.max_hp - max_hp; this.mp += this.st.max_mp - max_mp; this.game.fx.sound('learn'); }
  gainXp(n) {
    this.xp += n;
    while (this.xp >= xpNeeded(this.level)) { this.xp -= xpNeeded(this.level); this.level++; this.statPoints += 5; this.skillPoints++; this.recalc(); this.hp = this.st.max_hp; this.mp = this.st.max_mp; this.game.fx.sound('level'); this.game.fx.levelUp(this); this.game.leveledUp(this.level); }
  }

  // --- the pack: a 10 x 4 grid ---
  itemsIn(x, y, w, h, but = null) { return this.inv.filter(o => o !== but && meet(o, x, y, w, h)); }
  gridFits(it, x, y, but = null) { return x >= 0 && y >= 0 && x + it.w <= GRID_W && y + it.h <= GRID_H && !this.itemsIn(x, y, it.w, it.h, but).length; }
  autoPlace(it) { for (let x = 0; x < GRID_W; x++) for (let y = 0; y < GRID_H; y++) if (this.gridFits(it, x, y)) { it.gx = x; it.gy = y; this.inv.push(it); if (it.type === 'charm') this.recalc(); return true; } return false; }
  removeFromGrid(it) { this.inv = this.inv.filter(o => o !== it); if (it.type === 'charm') this.recalc(); }
  placeHeld(x, y) {
    const it = this.held; if (!it) return false; x = clamp(x, 0, GRID_W - it.w); y = clamp(y, 0, GRID_H - it.h); const under = this.itemsIn(x, y, it.w, it.h); if (under.length > 1) return false;
    it.gx = x; it.gy = y; this.inv.push(it); this.held = null; if (under.length) { this.inv = this.inv.filter(o => o !== under[0]); this.held = under[0]; } this.game.fx.itemSound(it); this.recalc(); return true;
  }
  accepts(slot, it) { return SLOT_OF[it.type].includes(slot); }
  clickSlot(slot) {
    const h = this.held, e = this.equip;
    if (h) { if (!this.accepts(slot, h)) return; if (!this.canUse(h)) { this.game.fx.floater(this, this.whyNot(h), '#ff6a5a'); return; } [e[slot], this.held] = [h, e[slot]]; this.game.fx.itemSound(h); this.recalc(); }
    else if (e[slot]) { this.held = e[slot]; e[slot] = null; this.game.fx.itemSound(this.held); this.recalc(); }
  }
  quickEquip(it) {
    const slots = SLOT_OF[it.type]; if (!slots.length) return; if (!this.canUse(it)) { this.game.fx.floater(this, this.whyNot(it), '#ff6a5a'); return; }
    const slot = slots.find(s => !this.equip[s]) || slots[0], old = this.equip[slot]; this.inv = this.inv.filter(o => o !== it); this.equip[slot] = it;
    if (old) { if (this.gridFits(old, it.gx, it.gy)) { old.gx = it.gx; old.gy = it.gy; this.inv.push(old); } else if (!this.autoPlace(old)) { this.equip[slot] = old; this.inv.push(it); this.game.fx.floater(this, 'No room in the inventory', GREY); return; } }
    this.game.fx.itemSound(it); this.recalc();
  }
  quickUnequip(slot) { const it = this.equip[slot]; if (!it) return; if (this.autoPlace(it)) { this.equip[slot] = null; this.game.fx.itemSound(it); this.recalc(); } else this.game.fx.floater(this, 'No room in the inventory', GREY); }

  // --- orders from the mouse ---
  orderAttack(m) { this.target = m; this.attackSlot = 0; this.targetDrop = this.targetObj = null; this.path = []; this.repath = 0; }
  orderPickup(d) { this.target = this.targetObj = null; this.targetDrop = d; this.path = this.map.findPath(this, d, this.radius); }
  orderUse(o) { this.target = this.targetDrop = null; this.targetObj = o; const to = this.map.nearestFloor(o); this.path = to ? this.map.findPath(this, to, this.radius) : []; }
  orderMove(to) { this.target = this.targetDrop = this.targetObj = null; const p = to && this.map.nearestFloor(to); if (!p) return; this.path = this.map.findPath(this, p, this.radius); this.stuck = 0; }

  // --- using skills ---
  useSlot(i, at, target = null) { return this.bar[i] ? this.useSkill(this.bar[i], at, target, i) : false; }
  useSkill(id, at, target = null, slot = -1) {
    const g = this.game; if (this.dead || g.state !== 'play' || g.inTown || this.skillLevel(id) <= 0 || isPassive(id)) return false;
    const s = this.skill(id), cost = s.cost || 0; if (this.cds[id] > 0 || this.castT > 0 || this.lunge) return false;
    if (this.mp < cost) { g.noMana(); return false; }
    const d = sub(at, this), dir = len(d) > .05 ? norm(d) : V(this.face.x, this.face.y);
    if (s.kind === 'melee') {
      if (!target || target.dead) target = this.meleeTarget(dir); if (!target) return false;
      if (dist(target, this) > 1 + target.radius) { this.orderAttack(target); this.attackSlot = Math.max(slot, 0); return false; }     // walk up first
      if (this.atkT > 0) return false;
    }
    if (!this.run(s, at, dir, target)) return false;
    this.mp -= cost; this.cds[id] = s.cd || 0; return true;
  }
  /** How close a target must be before an attacking skill is used on it. */
  reach(s) { switch (s.kind) { case 'melee': return 1; case 'cone': return s.range * .85; case 'beam': return s.length * .9; case 'nova': return s.radius * .8; case 'missile': case 'chain': return 8; case 'blast': case 'cloud': case 'curse': case 'corpse': case 'scavenge': return 10; } return 99; }
  repeats(s) { return ['melee', 'cone', 'beam', 'missile', 'chain', 'nova'].includes(s.kind); }
  meleeTarget(dir) { let b = null, bd = Infinity; for (const m of this.game.monsters) { const v = sub(m, this), q = len(v), n = norm(v); if (q <= 1 + m.radius && q < bd && (q < .5 || n.x * dir.x + n.y * dir.y > .2)) { bd = q; b = m; } } return b; }
  nearestTo(at, within, reach) { let b = null, bd = within; for (const m of this.game.monsters) { const q = dist(m, at); if (q < bd && dist(m, this) <= reach && this.map.los(this, m)) { bd = q; b = m; } } return b; }
  within(at, r) { return this.game.monsters.filter(m => dist(m, at) <= r + m.radius); }
  clampReach(at, r) { const d = sub(at, this), l = len(d); return l > r ? add(this, d, r / l) : V(at.x, at.y); }

  run(s, at, dir, target) {
    const g = this.game, fx = g.fx, map = this.map, col = elemColor(s.elem), lock = .32 / (1 + (this.fx.aspd || 0) / 100), cast = (act = 'cast', t = .4) => { this.castT = lock; this.play(act, t); }, elem = s.elem || 'phys'; this.path = [];
    const say = (n, p = this) => fx.sound(n, p, s);
    switch (s.kind) {
      case 'melee':
        this.look(sub(target, this)); this.atkT = this.st.atk_time * (s.aspd || 1); this.swing = .25; this.play('attack', Math.max(.3, this.atkT * .85)); say('swing');
        for (let h = 0; h < (s.hits || 1); h++) this.strike(target, s); this.selfBuff(s); return true;
      case 'cone': {
        this.look(dir); cast('cast', .35); this.atkT = lock + .05; say(s.elem === 'fire' ? 'cone_fire' : 'cone'); const half = s.angle * .5; fx.cone(this, dir, s.range, half, elem, col);
        this.strikeAll(g.monsters.filter(m => { const v = sub(m, this); return len(v) <= s.range + m.radius && Math.abs(Math.atan2(dir.x * v.y - dir.y * v.x, dir.x * v.x + dir.y * v.y)) <= half + .15 && map.los(this, m); }), s); return true;
      }
      case 'missile': {
        this.look(dir); cast('cast', .35); this.atkT = lock + .05; say('cast_' + s.look); const n = s.count || 1;
        for (let k = 0; k < n; k++) { const d = n === 1 ? dir : rot(dir, s.spread * (k / (n - 1) - .5)); g.shoot({ kind: s.look, x: this.x + d.x * .4, y: this.y + d.y * .4, vx: d.x * s.speed, vy: d.y * s.speed, onHit: m => this.strike(m, s), pierce: !!s.pierce, boom: s.boom || 0, life: 12 / Math.max(1, s.speed), radius: .25, skill: s.id }); }
        return true;
      }
      case 'chain': {
        const first = (target && dist(target, this) <= s.range ? target : this.nearestTo(at, 3, s.range)) || this.nearestTo(add(this, dir, 4), 4.5, s.range); if (!first) return false;
        this.look(sub(first, this)); cast('cast', .35); this.atkT = lock + .05; say('chain'); const pts = [V(this.x, this.y)], hit = []; let cur = first;
        for (let j = 0; j <= s.jumps && cur; j++) { hit.push(cur); pts.push(V(cur.x, cur.y)); let nx = null, nd = 4.5; for (const m of g.monsters) if (!hit.includes(m)) { const q = dist(m, cur); if (q < nd && map.los(cur, m)) { nd = q; nx = m; } } cur = nx; }
        g.effect({ kind: 'chain', points: pts, color: col, life: .3 }); this.strikeAll(hit, s); return true;
      }
      case 'beam': {
        this.look(dir); this.castT = lock + .1; this.atkT = this.castT + .05; this.play('cast', .4); say('beam'); let end = V(this.x, this.y);
        for (let q = .25; q <= s.length; q += .25) { const n = add(this, dir, q); if (!map.openAir(n.x, n.y)) break; end = n; }
        g.effect({ kind: 'beam', points: [add(this, dir, .4), end], color: col, life: .3 }); const v = sub(end, this), l2 = v.x * v.x + v.y * v.y || 1e-6;
        this.strikeAll(g.monsters.filter(m => { const t = clamp(((m.x - this.x) * v.x + (m.y - this.y) * v.y) / l2, 0, 1); return Math.hypot(m.x - this.x - v.x * t, m.y - this.y - v.y * t) <= .55 + m.radius; }), s); return true;
      }
      case 'nova':
        cast(s.src === 'weapon' ? 'attack' : 'cast'); this.atkT = lock + .05; this.nova(s, this); if (s.again) g.after(s.again, () => { if (!this.dead && g.state === 'play') this.nova(s, this); }); if (s.self_heal) this.heal(s.self_heal); return true;
      case 'blast': {
        const p = this.clampReach(at, 14); this.look(sub(p, this)); cast(); say('cast_blast');
        for (let k = 0; k < (s.count || 1); k++) {
          const q = k ? V(p.x + rf(-1.8, 1.8), p.y + rf(-1.8, 1.8)) : p;
          g.effect({ kind: 'blast', points: [q], color: col, elem, life: s.delay + k * .22, radius: s.radius, done: () => { say('boom', q); fx.flash(q); fx.shake(6); fx.boom(q, s.radius, elem, col); this.strikeAll(this.within(q, s.radius), s); } });
        }
        return true;
      }
      case 'cloud': {
        const p = this.clampReach(at, 14); this.look(sub(p, this)); cast(); say(elem === 'fire' ? 'firewall' : 'cloud', p); const per = Math.max(1, Math.round(this.rollDmg(s) / (s.dur * 2))), n = s.wall || 1;
        for (let k = 0; k < n; k++) {
          const o = (k - (n - 1) / 2) * s.radius * 1.6, q = V(p.x - dir.y * o, p.y + dir.x * o); if (n > 1 && !map.openAir(q.x, q.y)) continue;
          g.effect({ kind: 'cloud', points: [q], color: col, elem, life: s.dur, radius: s.radius, tick: () => { for (const m of this.within(q, s.radius)) this.strike(m, s, per); } });
        }
        return true;
      }
      case 'leap': case 'charge': {
        let to;
        if (s.kind === 'leap') { to = map.nearestFloor(add(this, dir, Math.min(s.dist, Math.max(1, dist(at, this))))); if (!to) return false; }
        else { let q = 0; while (q < s.dist && map.free(this.x + dir.x * (q + .25), this.y + dir.y * (q + .25), this.radius)) q += .25; if (q < .75) return false; to = add(this, dir, q); }
        this.look(sub(to, this)); this.target = null; const l = s.kind === 'leap' ? .42 : Math.max(.12, dist(this, to) / (s.lunge_speed || 20));
        this.lunge = { s, from: V(this.x, this.y), to, t: 0, len: l, hit: [] }; this.castT = l + .05; this.play(s.kind === 'charge' ? 'charge' : 'leap', l + .1); say(s.kind); return true;
      }
      case 'teleport': {
        const to = map.nearestFloor(add(this, dir, Math.min(s.dist, Math.max(1, dist(at, this))))); if (!to || !map.free(to.x, to.y, this.radius)) return false;
        say('teleport'); fx.boom(this, .8, 'fire', '#ff9a3a', true); if (s.pct > 0) { fx.flash(this); fx.ring(this, s.boom, .35, col); this.strikeAll(this.within(this, s.boom), s); }
        this.x = to.x; this.y = to.y; this.target = null; this.jumped = true; fx.boom(this, .8, 'fire', '#ff9a3a', true); this.selfBuff(s); return true;
      }
      case 'buff': this.addBuff(s.buff_id || s.id, s.fx, s.dur); cast(); say('buff'); fx.buff(this, s); return true;
      case 'shout':
        if (s.fx) this.addBuff(s.id, s.fx, s.dur); cast('shout', .55); say('shout'); fx.ring(this, s.radius, .5, '#ffcc66'); fx.shake(4);
        for (const m of g.monsters) if (dist(m, this) <= s.radius && map.los(this, m)) { m.afflict(s.debuff || {}, s.dur); m.wake(); } return true;
      case 'curse': {
        const p = this.clampReach(at, 14); this.look(sub(p, this));
        const go = () => { cast(); say('curse', p); fx.curse(p, s.radius); };
        if (s.debuff.bait) {                                  // the foe nearest the cursor is marked; the others go for it
          const b = this.nearestTo(p, 3, 16); if (!b) return false; go(); b.afflict({ bait: 1 }, s.dur); fx.ring(b, .8, .6, '#e5334d');
          for (const m of g.monsters) if (m !== b && dist(m, b) <= s.radius) m.afflict({ confuse: 1 }, s.dur); return true;
        }
        go(); const rot_ = s.debuff.dot ? this.rollDmg(s) : 0; for (const m of this.within(p, s.radius)) { m.afflict(s.debuff, s.dur); m.wake(); if (rot_ > 0) m.addDot(rot_, s.dur, elemColor('pois')); } return true;
      }
      case 'summon': if (!this.summon(s, at)) return false; cast(); say(s.id === 'fire_elemental' ? 'summon_fire' : 'summon'); return true;
      case 'corpse': {
        const bodies = g.corpsesNear(this.clampReach(at, 14), s.radius, s.corpses); if (!bodies.length) { fx.floater(this, 'No corpses there', GREY); return false; }
        this.look(sub(at, this)); cast(); fx.shake(5);
        for (const c of bodies) { say('gore', c); const n = this.rollDmg(s) + Math.round(c.maxHp * (s.corpse_pct ?? 10) / 100); fx.gore(c, s.boom); for (const m of this.within(c, s.boom)) this.strike(m, s, n); g.removeCorpse(c); } return true;
      }
      case 'shield': this.absorb = Math.max(this.absorb, s.absorb); cast(); say('bone_shield'); fx.burst(this, '#e6e0c7', 22, 2, .8, .7, 3); fx.floater(this, `Bone Shroud ${Math.round(this.absorb)}`, '#e6e0c7'); return true;
      case 'scavenge': {
        const bodies = g.corpsesNear(this.clampReach(at, 14), s.mode === 'ward' ? 3 : s.radius, 1); if (!bodies.length) { fx.floater(this, 'No corpses there', GREY); return false; }
        const c = bodies[0], q = V(c.x, c.y); this.look(sub(c, this)); cast(); g.removeCorpse(c); fx.burst(q, c.d.blood, 14, 1.6, .2, .6, 3);
        if (s.mode === 'ward') { say('ward', q); g.effect({ kind: 'cloud', points: [q], color: '#594d40', elem: 'ward', life: s.dur, radius: s.radius, tick: () => { for (const m of this.within(q, s.radius)) m.afflict({ fear: 1 }, 1); } }); }
        else if (random() * 100 < s.chance) g.addDrop(s.mode === 'potion' ? { kind: random() < .55 ? 'hp' : 'mp' } : { kind: 'item', item: make(pickType(), rollRarity(1.5, this.st.mf), c.lvl) }, q); else { say('gore', q); fx.floater(q, 'Nothing', GREY); }
        return true;
      }
    }
    return true;
  }

  nova(s, at) { const g = this.game, e = s.elem || 'phys', col = elemColor(e); g.fx.sound('nova_' + e, at, s); g.fx.nova(at, s.radius, e, col); if (e === 'fire') g.fx.flash(at); g.fx.shake(3 + s.radius); this.strikeAll(this.within(at, s.radius).filter(m => this.map.los(at, m)), s); }

  summon(s, at) {
    const g = this.game, group = s.group || s.id, spots = []; let mine = g.minions.filter(m => m.group === group);
    if (s.corpse) {
      let bodies = g.corpsesNear(this.clampReach(at, 14), 4, s.corpse); if (!bodies.length) bodies = g.corpsesNear(this, 6, s.corpse); if (!bodies.length) { g.fx.floater(this, 'No corpses nearby', GREY); return false; }
      for (const c of bodies) { spots.push([V(c.x, c.y), s.revive && !c.boss && !c.unique ? c.kind : s.minion]); g.removeCorpse(c); }
    } else {
      let n = s.count; if (group !== s.id) { for (const m of mine) if (m.skill !== s.id) m.die(); mine = mine.filter(m => !m.dead); }          // one golem at a time
      if (!s.dur) { n = Math.min(n, s.max - mine.length); if (n <= 0) { for (const m of mine) m.hp = m.maxHp; g.fx.floater(this, 'Already at full strength', GREY); return false; } }
      for (let k = 0; k < n; k++) spots.push([this.map.spotNear(V(this.x + rf(-1.5, 1.5), this.y + rf(-1.5, 1.5)), .4), s.minion]);
    }
    for (const [q, kind] of spots) { const m = new Minion(g, s, kind, q, this.level, (this.fx.minion || 0) + (s.golem ? this.fx.golem || 0 : 0)); m.face = V(this.face.x, this.face.y); g.minions.push(m); mine.push(m); g.fx.raise(q, s); }
    while (mine.length > s.max) mine.shift().die();
    return true;
  }

  selfBuff(s) { if (s.self) this.addBuff(s.id + '_after', s.self.fx, s.self.dur); }
  addBuff(id, fx, dur) { this.buffs = this.buffs.filter(b => b.id !== id); this.buffs.push({ id, fx, t: dur, len: dur }); this.recalc(); }
  /** Buffs and passive skills summed. "taken" multiplies; a mastery only counts with its weapon in hand. */
  sumFx() { const out = {}, parts = this.buffs.map(b => b.fx), w = this.equip.mainhand; for (const id in this.skills) if (SKILLS[id] && isPassive(id)) { const p = this.skill(id); if (!p.weapon || w?.look === p.weapon) parts.push(p.fx); } for (const p of parts) for (const k in p) out[k] = k === 'taken' ? (out[k] ?? 1) * p[k] : (out[k] || 0) + p[k]; return out; }

  /** The damage a skill deals now, gear, synergies, buffs and masteries included. */
  dmgRange(s) {
    let lo, hi; const f = k => this.fx[k] || 0;
    if (s.src === 'weapon') { lo = this.st.dmg_min * (s.pct ?? 100) / 100; hi = this.st.dmg_max * (s.pct ?? 100) / 100; } else if (s.dmg && s.kind !== 'summon') { const k = 1 + this.st.spell / 100; lo = s.dmg[0] * k; hi = s.dmg[1] * k; } else return [];
    const m = (1 + (s.synBonus || 0) / 100) * (1 + f('dmg') / 100) * (1 + f((s.elem || 'phys') + '_pct') / 100); return [Math.max(1, Math.round(lo * m)), Math.max(1, Math.round(hi * m))];
  }
  rollDmg(s) { const r = this.dmgRange(s); return r.length ? rint(...r) : 1; }

  /** One hit of skill s on m. Weapon skills can miss and strike critically. */
  strike(m, s, dmg = -1) {
    if (!m || m.dead) return false; const g = this.game, st = this.st, weapon = s.src === 'weapon', elem = s.elem || 'phys'; let col = elemColor(elem);
    if (weapon && !s.sure && random() > hitChance(Math.round(st.ar * (1 + (s.ar || 0) / 100)), m.def, this.level, m.lvl)) { g.fx.floater(m, 'miss', '#9a9080'); m.wake(); return false; }
    if (dmg < 0) { dmg = this.rollDmg(s); if (s.hp_pct) dmg = Math.max(1, Math.round(m.hp * s.hp_pct / 100 * (m.boss ? .5 : 1))); }
    if (s.as_dot) { m.addDot(dmg, 2, col); m.wake(); return true; }
    if (weapon && random() < .08) { dmg *= 2; col = '#ffd34a'; g.fx.shake(3); }
    if (weapon) { g.fx.sound('hit', m, s); g.fx.blood(m, 6); } else g.fx.spellHit(m, elem);
    const dealt = g.damage(m, dmg, col);
    if (!m.dead) {
      const d = {}; for (const k of ['slow', 'stun', 'fear', 'vuln']) if (k in s) d[k] = s[k]; if (Object.keys(d).length) m.afflict(d, 'vuln' in s ? 4 : s.slow || 0);
      if (s.knock && !m.boss) { const a = norm(sub(m, this)); for (let k = 0; k < 4; k++) m.moveBy(a.x * s.knock / 4, a.y * s.knock / 4); }
      const burn = (s.burn || 0) + (elem === 'fire' ? this.fx.burn || 0 : 0); if (burn > 0 && dealt * burn / 100 >= 1) m.addDot(dealt * burn / 100, 3, col);
    }
    if (s.heal) this.heal(s.heal); const leech = (s.leech || 0) + (weapon ? st.leech : this.fx.leech || 0); if (leech > 0) this.hp = Math.min(st.max_hp, this.hp + dealt * leech / 100); if (weapon && st.mleech > 0) this.mp = Math.min(st.max_mp, this.mp + dealt * st.mleech / 100);
    return true;
  }
  strikeAll(list, s) { for (const m of list) this.strike(m, s); }
  heal(pct) { this.hp = Math.min(this.st.max_hp, this.hp + this.st.max_hp * pct / 100); }

  /** A plain blow with the weapon. */
  attack(m) {
    const g = this.game, st = this.st; this.atkT = st.atk_time; this.swing = .25; this.play('attack', Math.max(.35, st.atk_time * .85)); g.fx.sound('swing', this); this.look(sub(m, this)); m.wake();
    if (random() > hitChance(st.ar, m.def, this.level, m.lvl)) { g.fx.floater(m, 'miss', '#9a9080'); return; }
    let dmg = rint(st.dmg_min, st.dmg_max); const crit = random() < .08; let col = crit ? '#ffd34a' : '#ffffff'; if (crit) { dmg *= 2; g.fx.shake(3); }
    if (st.fdmg > 0) { dmg += rint(Math.max(1, st.fdmg >> 1), st.fdmg); if (!crit) col = '#ffb070'; } if (st.ldmg > 0) dmg += rint(1, st.ldmg); if (st.cdmg > 0) { dmg += rint(Math.max(1, st.cdmg >> 1), st.cdmg); m.slow = Math.max(m.slow, 1.5); }
    g.fx.sound('hit', m); g.fx.sparks(m, crit); g.fx.blood(m, 6); if (st.leech > 0) this.hp = Math.min(st.max_hp, this.hp + dmg * st.leech / 100); if (st.mleech > 0) this.mp = Math.min(st.max_mp, this.mp + dmg * st.mleech / 100);
    g.damage(m, dmg, col);
  }

  drink(kind) {
    if (this.dead) return; const g = this.game, hp = kind === 'hp', st = this.st; if (this.belt[kind] <= 0) { g.fx.floater(this, hp ? 'No healing draughts' : 'No mana draughts', GREY); return; }
    this.belt[kind]--; g.fx.sound('drink'); if (hp) { this.heal(50); this.poisonT = 0; } else this.mp = Math.min(st.max_mp, this.mp + st.max_mp * .6); g.fx.burst(this, hp ? '#e44a4e' : '#7090ff', 12, 1, .9, .6, 2); this.changed();
  }
  tryBlock() { if (this.st.block > 0 && random() * 100 < this.st.block && this.swing <= 0) { this.game.fx.floater(this, 'block', '#c9b99a'); this.game.fx.sound('block', this); this.play('block', .3); return true; } return false; }

  /** Resistances cut elemental damage, Damage Reduced physical. Cold chills, poison hurts over time. */
  takeHit(n, elem = 'phys', attacker = null) {
    if (this.dead) return; const g = this.game, st = this.st, f = k => this.fx[k] || 0; let col = '#ff5a4a';
    if (elem === 'phys') n = Math.max(1, n - st.dr); else { n = Math.max(0, Math.round(n * (1 - st['res_' + elem] / 100))); col = elemColor(elem); }
    if (elem === 'pois') { if (n > 0) { this.poisonDps = Math.max(this.poisonT > 0 ? this.poisonDps : 0, n / 2.5); this.poisonT = 2.5; g.fx.floater(this, 'poisoned', col); } return; }
    if (elem === 'cold') this.chill = 2.5;
    n = Math.round(n * (this.fx.taken ?? 1) * (1 - Math.min(75, f('dr_pct') + (this.hp < st.max_hp * .3 ? f('low_dr') : 0)) / 100));
    if (elem === 'phys' && this.absorb > 0 && n > 0) { const soak = Math.min(this.absorb, n); this.absorb -= soak; n -= Math.round(soak); g.fx.burst(this, '#e6e0c7', 5, 1.4, .7, .4, 2); if (n <= 0) { g.fx.floater(this, 'absorbed', '#e6e0c7'); return; } }
    if (f('mana_shield') > 0 && n > 0) { const part = Math.min(n * this.fx.mana_shield / 100, this.mp / 1.5); this.mp -= part * 1.5; n -= Math.round(part); }
    this.hp -= n; this.hit = .15; g.fx.hurt(n / st.max_hp); g.fx.shake(2 + n / st.max_hp * 20); g.fx.sound('hurt', this); g.fx.floater(this, String(n), col); g.fx.burst(this, '#6a0b0b', 5, 1.5, .8, .4, 2);
    if (attacker && st.thorns > 0 && !attacker.dead) g.damage(attacker, st.thorns, '#c9b99a'); if (this.hp <= 0) { this.hp = 0; g.heroDied(); }
  }

  // --- time ---
  update(dt) {
    this.actT = Math.max(0, this.actT - dt); this.hit = Math.max(0, this.hit - dt); this.chill = Math.max(0, this.chill - dt); this.moving = false; if (this.dead) { this.deadT += dt; return; }
    const g = this.game, st = this.st; if (g.state !== 'play') return;
    this.atkT -= dt; this.swing = Math.max(0, this.swing - dt); this.castT = Math.max(0, this.castT - dt); for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    if (this.buffs.length) { for (const b of this.buffs) b.t -= dt; if (this.buffs.some(b => b.t <= 0)) { this.buffs = this.buffs.filter(b => b.t > 0); this.recalc(); } }
    if (this.lunge) { this.stepLunge(dt); this.map.markSeen(this); return; }
    if (this.poisonT > 0) { this.poisonT -= dt; this.hp -= this.poisonDps * dt; if (this.hp <= 0) { this.hp = 0; g.heroDied(); return; } }
    this.hp = Math.min(st.max_hp, this.hp + (.4 + st.regen * .5 + st.max_hp * (this.fx.regen || 0) / 100) * dt); this.mp = clamp(this.mp + st.max_mp * RESOURCE[this.cls].regen_frac * (1 + (this.fx.rfast || 0) / 100) * dt, 0, st.max_mp); this.buffPowers(dt);
    if (this.target) this.fight(dt);
    else if (this.targetDrop) { const d = this.targetDrop; if (!g.drops.includes(d)) this.targetDrop = null; else if (dist(d, this) < .75) { g.pickup(d); this.targetDrop = null; this.path = []; } }
    else if (this.targetObj) { const o = this.targetObj; if (!g.objects.includes(o)) this.targetObj = null; else if (dist(o, this) < o.range) { this.targetObj = null; this.path = []; this.look(sub(o, this)); g.use(o); return; } }
    if (this.swing <= 0 && this.castT <= 0 && this.path.length) { this.moving = this.follow(st.speed * (this.chill > 0 ? .6 : 1), dt); if (!this.moving) { this.stuck += dt; if (this.stuck > .4) { this.path = []; this.stuck = 0; } } else this.stuck = 0; }
    this.map.markSeen(this);
  }
  fight(dt) {
    const m = this.target; if (m.dead) { this.target = null; return; }
    const id = this.bar[this.attackSlot], s = id && this.skillLevel(id) > 0 ? this.skill(id) : null, melee = !s || s.kind === 'melee';
    if (dist(m, this) <= (melee ? 1 + m.radius : this.reach(s)) && (melee || this.map.los(this, m))) {
      this.path = []; this.look(sub(m, this)); if (this.atkT > 0 || this.castT > 0) return;
      if (!s) this.attack(m);
      else if (!this.useSlot(this.attackSlot, m, m)) { if (this.attackSlot) this.attackSlot = 0; else if (s.kind === 'melee' && this.mp < (s.cost || 0)) this.attack(m); else if (!this.repeats(s)) this.target = null; }
      else if (!this.repeats(s)) this.target = null;
    } else { this.repath -= dt; if (this.repath <= 0 || !this.path.length) { this.path = this.map.findPath(this, m, this.radius); this.repath = .3; } }
  }
  /** Leaps and charges: hits what is in the way (charge) or where it lands. */
  stepLunge(dt) {
    const l = this.lunge, s = l.s, g = this.game; l.t += dt; const p = Math.min(1, l.t / l.len), at = lerp(l.from, l.to, p); this.x = at.x; this.y = at.y;
    if (s.kind === 'leap') this.lift = Math.sin(p * Math.PI) * 1.2; else { g.fx.dust(this, 2); for (const m of [...g.monsters]) if (!l.hit.includes(m) && dist(m, this) <= .8 + m.radius) { l.hit.push(m); this.strike(m, s); } }
    if (p >= 1) { this.lift = 0; this.lunge = null; if (s.kind === 'leap') { g.fx.sound('land', this); this.nova(s, this); g.fx.dust(this, 20); } this.selfBuff(s); }
  }
  /** Flamewake leaves fire where the hero walks; Living Storm strikes a foe now and then. */
  buffPowers(dt) {
    const g = this.game, b = this.fx.blaze || 0, z = this.fx.storm || 0;
    if (b > 0) { this.blazeT -= dt; if (this.path.length && this.blazeT <= 0) { this.blazeT = .3; const s = { src: 'spell', elem: 'fire', dmg: [b * .8, b * 1.2] }, q = V(this.x, this.y); g.effect({ kind: 'cloud', points: [q], color: elemColor('fire'), elem: 'fire', life: 1.6, radius: .6, tick: () => { for (const m of this.within(q, .6)) this.strike(m, s); } }); } }
    if (z > 0) { this.stormT -= dt; if (this.stormT <= 0) { this.stormT = 1.6; const near = g.monsters.filter(m => dist(m, this) < 6 && this.map.los(this, m)); if (near.length) { const m = pick(near); g.effect({ kind: 'chain', sky: true, points: [V(m.x - 2.5, m.y - 2.5), V(m.x, m.y)], color: elemColor('lit'), life: .3 }); g.fx.sound('chain', m); this.strike(m, { src: 'spell', elem: 'lit', dmg: [z * .2, z * 1.8] }); } } }
  }
}

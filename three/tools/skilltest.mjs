// Uses every active skill of every hero once next to a crowd and prints the ones that do nothing.
import { Game } from '../src/game.js';
import { TYPES, CLASS_ORDER, V, dist, seeded } from '../src/data.js';
import { ofHero, isPassive, resolve } from '../src/skills.js';
let bad = 0, n = 0;
for (const cls of CLASS_ORDER) seeded(5, () => {
  const g = new Game(); g.start(cls); const h = g.player; h.level = 40; for (const id of ofHero(cls)) h.skills[id] = 5; h.base.vit = 400; h.base.ene = 400; h.base.str = 200; h.base.dex = 200; h.recalc();
  for (const id of ofHero(cls)) {
    if (isPassive(id)) continue; n++; g.loadArea(1, 'start'); g.monsters = []; h.hp = h.st.max_hp; h.mp = h.st.max_mp; h.cd = 0; h.cooldowns = {}; g.step(.03);
    const at = g.map.spotNear(V(g.map.packs[0].x, g.map.packs[0].y), .5); Object.assign(h, g.map.spotNear(V(at.x, at.y), 1.6)); for (let k = 0; k < 5; k++) { const m = g.spawn(Object.keys(TYPES)[0], g.map.spotNear(at, 1), 6); m.aggro = true; }
    const dead = g.spawn(g.monsters[0].kind, g.map.spotNear(h, 1), 1); g.step(.03); g.kill(dead); for (let k = 0; k < 40; k++) g.step(.03); h.hp = h.st.max_hp; h.mp = h.st.max_mp;
    const t = g.monsters.sort((a, b) => dist(a, h) - dist(b, h))[0], sum = () => g.monsters.reduce((s, m) => s + m.hp, 0), hp = sum(), mp = h.mp, mins = g.minions.length, buffs = JSON.stringify(Object.keys(h.buffs || {})); let err = '', ok = false;
    try { ok = h.useSkill(id, t, t); for (let k = 0; k < 90; k++) g.step(.03); } catch (e) { err = e.stack.split('\n').slice(0, 3).join(' '); }
    const did = [sum() < hp && 'hurt', g.minions.length > mins && 'summoned', (h.mp < mp || h.jumped) && "acted", JSON.stringify(Object.keys(h.buffs || {})) !== buffs && 'buff', g.monsters.some(m => m.fearT > 0 || m.fear > 0 || m.curse || m.slowT > 0 || m.stunT > 0 || m.vulnT > 0 || m.weakT > 0) && 'debuff'].filter(Boolean);
    if (err || !did.length) { bad++; console.log(cls, id, resolve(id, 5, h)?.kind, ok, err || 'did nothing'); }
  }
});
console.log(`SKILLS ${n - bad}/${n} ok`);

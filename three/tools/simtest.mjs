// Plays the rules without a screen: node tools/simtest.mjs [hero] [seconds per area] [seed]
// A simple bot walks each area, fights with everything it knows, and the test prints what happened.
import { Game } from '../src/game.js';
import { AREAS, V, dist, seeded, CLASS_ORDER } from '../src/data.js';
import { ofHero, isPassive } from '../src/skills.js';
import { encode, decode, snapshot } from '../src/save.js';

const [who = 'all', secs = 240, seed = 1] = process.argv.slice(2);
for (const cls of who === 'all' ? CLASS_ORDER : [who]) seeded(+seed, () => {
  const g = new Game(), p = g.player; g.start(cls); const h = g.player, used = {}; let deaths = 0;
  const wear = () => { for (const it of [...h.inv]) { const v = i => (i ? i.def * 2 + (i.dmg[1] || 0) * 6 + i.block + i.value * .4 : 0); if (it.type !== 'charm' && h.canUse(it)) { const slot = { weapon: 'mainhand', shield: 'offhand', ring: 'ring1' }[it.type] || it.type; if (v(it) > v(h.equip[slot])) h.quickEquip(it); } if (h.inv.includes(it) && it.type !== 'charm') h.inv = h.inv.filter(o => o !== it); } };
  const grow = () => { while (h.statPoints > 0) h.addStat(cls === 'ajani' ? ['str', 'vit', 'dex'][h.statPoints % 3] : ['vit', 'ene', 'vit'][h.statPoints % 3]); for (let k = 0; h.skillPoints > 0 && k < 40; k++) { const o = ofHero(cls).filter(id => !h.whyNotLearn(id)); if (!o.length) break; h.learn(o[Math.floor(Math.random() * o.length)]); } };
  for (let a = 1; a < AREAS.length; a++) {
    if (g.area !== a) g.loadArea(a, 'start'); const t0 = g.time; let next = 0, last = V(h.x, h.y), still = 0, mode = 0; const n0 = g.monsters.length; let ms = 0, worst = 0;
    while (g.time - t0 < +secs && g.boss) {
      const s = performance.now(); g.step(1 / 30); const q = performance.now() - s; ms += q; worst = Math.max(worst, q);
      if (g.state === 'dead') { deaths++; g.revive(); g.loadArea(a, 'start'); g.boss ||= null; if (!g.boss) break; continue; }
      if (g.time < next) continue; next = g.time + .3; grow(); wear(); if (h.hp < h.st.max_hp * .45 && h.belt.hp) h.drink('hp'); if (h.mp < h.st.max_mp * .3 && h.belt.mp) h.drink('mp');
      const foe = g.monsters.filter(m => dist(m, h) < 8 && g.map.los(h, m)).sort((x, y) => dist(x, h) - dist(y, h))[0], drop = g.drops.find(d => dist(d, h) < 5);
      if (foe) { const ids = ofHero(cls).filter(id => h.skillLevel(id) && !isPassive(id)), id = ids[Math.floor(Math.random() * ids.length)]; if (id && h.useSkill(id, foe, foe)) used[id] = (used[id] || 0) + 1; else if (!h.target) h.orderAttack(foe); }
      else if (drop && Math.random() < .7) h.orderPickup(drop); else if (!h.path.length) h.orderMove(mode ? g.map.packs[Math.floor(Math.random() * g.map.packs.length)] : g.boss);
      still = dist(h, last) < .1 && !foe ? still + 1 : 0; last = V(h.x, h.y); if (still > 8) { mode ^= 1; still = 0; h.path = []; }
    }
    console.log(`${cls} ${AREAS[a].name}: ${g.boss ? 'boss alive' : 'boss dead'} after ${Math.round(g.time - t0)} s, level ${h.level}, killed ${n0 - g.monsters.length}/${n0}, deaths ${deaths}, step ${(ms / Math.max(1, (g.time - t0) * 30)).toFixed(2)} ms, worst ${worst.toFixed(0)} ms`);
    if (g.boss) g.areas[a].opened = true;
  }
  const text = encode(snapshot(g)), d = decode(text); if (!d || encode(d) !== text) throw new Error('save does not survive a round trip');
  g.resume(d); if (g.player.level !== d.level || g.player.inv.length !== d.inv.length) throw new Error('save loads differently');
  console.log(`${cls}: ${Object.keys(used).length} skills used of ${ofHero(cls).filter(i => !isPassive(i)).length}; save ${text.length} bytes ok`);
});

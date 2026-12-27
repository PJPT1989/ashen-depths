// The skill trees: what a skill is at a level, and how it reads.
import { SKILL as S, fmt } from './data.js';

export const { SKILLS, TABS, ROW_LVL, START, RESOURCE } = S, MAX_POINTS = 20;
export const reqLevel = id => ROW_LVL[SKILLS[id].row], isPassive = id => SKILLS[id].kind === 'passive';
const order = id => SKILLS[id].tab * 100 + SKILLS[id].row * 10 + SKILLS[id].col;
export const ofHero = h => Object.keys(SKILLS).filter(id => SKILLS[id].hero === h).sort((a, b) => order(a) - order(b));
export const ofTab = (h, t) => ofHero(h).filter(id => SKILLS[id].tab === t);

/** The skill at a level: `per` for every level above the first, and synergies from the points in pts. */
export function resolve(id, lvl, pts = {}) {
  const s = structuredClone(SKILLS[id]); s.id = id; s.lvl = lvl;
  if (s.per) grow(s, s.per, Math.max(0, lvl - 1));
  if ('cost' in s) s.cost = Math.max(s.cost_min ?? 0, s.cost);
  s.synBonus = 0; for (const k in s.syn) s.synBonus += s.syn[k] * (pts[k] || 0);
  return s;
}
function grow(s, per, n) {
  for (const k in per) {
    const v = per[k];
    if (Array.isArray(v)) s[k] = [s[k][0] + v[0] * n, s[k][1] + v[1] * n];
    else if (typeof v === 'object') grow(s[k] ||= {}, v, n);
    else if (S.INT_KEYS.includes(k)) s[k] = Math.floor((s[k] || 0) + v * n + .001);
    else s[k] = (s[k] || 0) + v * n;
  }
}

/** What a skill does, line by line. dmg: the damage a hit really deals, or []. */
export function lines(s, dmg) {
  const out = [], has = k => k in s, n1 = v => v.toFixed(1), R = Math.round;
  if (s.src === 'weapon') { out.push(`Damage: ${R(s.pct)}% of weapon damage`); if (s.ar > 0) out.push(`Attack rating: +${R(s.ar)}%`); if (s.hits > 1) out.push(`Strikes ${s.hits} times`); if (s.sure) out.push('Always hits'); }
  if (has('hp_pct')) out.push(`Takes ${R(s.hp_pct)}% of each foe's life`);
  else if (dmg.length) out.push(`${{ fire: 'Fire damage', lit: 'Lightning damage', cold: 'Cold damage', pois: 'Poison damage' }[s.elem] || 'Damage'}: ${dmg[0]}-${dmg[1]}${has('wall') ? ' (per section)' : ''}`);
  if (has('corpse_pct')) out.push(`Plus ${R(s.corpse_pct)}% of the corpse's life`);
  if (s.count > 1 && (s.kind === 'missile' || s.kind === 'blast')) out.push(`${s.count} at once`);
  if (s.kind === 'chain') out.push(`Leaps to ${s.jumps} more foes`);
  if (s.kind === 'corpse') out.push(`Corpses: ${s.corpses}`);
  if (s.kind === 'summon') { out.push(`Up to ${s.max}${s.dur > 0 ? ` for ${R(s.dur)} seconds` : ''}`, `Life x${n1(s.hp)}, damage x${n1(s.dmg)}`); if (s.lifelink > 0) out.push(`Each hit heals you ${n1(s.lifelink)}% of your life`); }
  if (s.kind === 'scavenge' && has('chance')) out.push(`Chance: ${R(s.chance)}%`);
  if (s.kind === 'shield') out.push(`Absorbs ${R(s.absorb)} physical damage`);
  if (has('radius') && ['nova', 'blast', 'cloud', 'curse', 'shout', 'leap', 'corpse', 'scavenge'].includes(s.kind)) out.push(`Radius: ${n1(s.radius)} tiles`);
  if (['leap', 'teleport', 'charge'].includes(s.kind)) out.push(`Distance: ${n1(s.dist)} tiles`);
  if (s.kind === 'beam') out.push(`Length: ${n1(s.length)} tiles`);
  if (!has('debuff')) { if (has('stun')) out.push(`Stuns for ${n1(s.stun)} s`); if (has('slow')) out.push(`Slows for ${n1(s.slow)} s`); }
  if (has('knock')) out.push('Knocks foes back');
  if (has('burn')) out.push(`Burns for another ${R(s.burn)}% over 3 s`);
  if (has('leech')) out.push(`Heals you for ${R(s.leech)}% of the damage`);
  for (const k in s.debuff) if (S.DEBUFF_TEXT[k]) out.push(fmt(S.DEBUFF_TEXT[k], s.debuff[k]));
  for (const k in s.fx) if (S.FX_TEXT[k]) out.push(fmt(S.FX_TEXT[k], s.fx[k]));
  if (s.self) for (const k in s.self.fx) if (S.FX_TEXT[k]) out.push(`${fmt(S.FX_TEXT[k], s.self.fx[k])} for ${n1(s.self.dur)} s`);
  if (s.dur > 0 && ['buff', 'shout', 'curse', 'cloud', 'scavenge'].includes(s.kind)) out.push(`Duration: ${R(s.dur)} seconds`);
  if (s.cd > 0) out.push(`Casting delay: ${n1(s.cd)} s`);
  if (s.cost > 0) out.push(`Mana cost: ${s.cost % 1 > .01 ? n1(s.cost) : R(s.cost)}`);
  return out;
}

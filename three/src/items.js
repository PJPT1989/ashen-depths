// Items: weapons, armour, jewellery and charms with random affixes, Diablo II style.
import { ITEMS as I, Color, RARITY, random, rint, rf, pick, shuffle, clamp, fmt } from './data.js';

export const { EQUIP_SLOTS, SLOT_OF, SLOT_NAMES, TYPE_NAMES, MOD_TEXT, BASES } = I;

export function pickType() { const W = I.DROP_WEIGHTS; let r = rint(0, Object.values(W).reduce((a, b) => a + b) - 1); for (const t in W) { r -= W[t]; if (r < 0) return t; } return 'weapon'; }
/** boost comes from champions and bosses, mf is the hero's magic find. */
export function rollRarity(boost, mf = 0) { const m = boost * (1 + mf / 100), r = random(); return r < .012 * m ? 'unique' : r < .075 * m ? 'rare' : r < .36 * Math.min(m, 2.2) ? 'magic' : 'normal'; }

function jitter(c, k) { const [h, s, v] = Color.of(c).hsv(); return Color.hsv((h + rf(-k, k) * .5 + 1) % 1, clamp(s * rf(.7, 1.4), 0, 1), clamp(v * rf(.82, 1.15), 0, 1)); }
function fresh(type, b, ilvl) {
  const it = {
    type, base: b.n, name: b.n, rarity: 'normal', ilvl, w: b.w, h: b.h, art: b.art, look: b.look ?? type, tint: jitter(b.tint, .15), seed: Math.floor(random() * 4294967296),
    dmg: b.dmg ? [...b.dmg] : [], spd: b.spd ?? 1, def: b.def ? rint(...b.def) : 0, block: b.block ?? 0, potions: b.potions ?? 0, req_lvl: 1, req_str: b.str ?? 0, req_dex: b.dex ?? 0, mods: {}, value: 0,
  };
  if (type === 'charm') it.power = b.power;
  return it;
}
const join = a => a.filter(Boolean).join(' ');

/** A random item of a type at an item level. */
export function make(type, rarity, ilvl) {
  if (['ring', 'amulet', 'charm'].includes(type) && rarity === 'normal') rarity = 'magic';
  if (type === 'charm' && (rarity === 'rare' || rarity === 'unique')) rarity = 'magic';
  if (rarity === 'unique') { const pool = I.UNIQUES.filter(u => u.type === type && u.lvl <= ilvl + 3); if (pool.length) return unique(pick(pool)); rarity = 'rare'; }
  let pool = BASES[type].filter(b => b.lvl <= ilvl); if (!pool.length) pool = [BASES[type][0]];
  pool.sort((a, b) => b.lvl - a.lvl);                     // the best bases first: they are the likelier
  const b = pool[Math.min(pool.length - 1, Math.floor(random() ** 1.8 * pool.length))], it = fresh(type, b, ilvl);
  it.req_lvl = Math.max(1, b.lvl - 2); it.rarity = rarity;
  if (type === 'charm') charm(it);
  else if (rarity === 'magic') { const pre = random() < .6, suf = !pre || random() < .5; it.name = join([pre && affix(it, I.PREFIXES), b.n, suf && affix(it, I.SUFFIXES)]); }
  else if (rarity === 'rare') {
    const n = rint(3, 5); let p = 0, s = 0;
    for (let i = 0; i < n * 3 && Object.keys(it.mods).length < n; i++) if (random() < .5 && p < 3) { if (affix(it, I.PREFIXES)) p++; } else if (s < 3) { if (affix(it, I.SUFFIXES)) s++; }
    it.name = `${pick(I.RARE_FIRST)} ${pick(I.RARE_SECOND[type])}`;
  }
  edef(it); it.value = value(it, b);
  return it;
}
function unique(u) {
  const b = BASES[u.type].find(x => x.n === u.base) || BASES[u.type][0], it = fresh(u.type, b, u.lvl);
  Object.assign(it, { rarity: 'unique', name: u.n, tint: Color.of(u.tint), mods: { ...u.mods }, req_lvl: Math.max(u.lvl, b.lvl) });
  edef(it); it.value = value(it, b) * 2;
  return it;
}
function affix(it, table) {
  const fits = table.filter(a => a.s.includes(it.type) && !(a.k in it.mods) && a.t[0][0] <= it.ilvl); if (!fits.length) return '';
  const a = pick(fits), tiers = a.t.filter(t => t[0] <= it.ilvl), t = tiers[tiers.length - 1 - Math.min(tiers.length - 1, Math.floor(random() ** .6 * tiers.length))];
  it.mods[a.k] = rint(t[1], t[2]); it.req_lvl = Math.max(it.req_lvl, Math.floor(t[0] * .85));
  return t[3];
}
function charm(it) {
  const names = ['', it.base, ''], picks = shuffle([...I.CHARM_AFFIXES]);
  const n = random() < .55 ? 1 : 2;
  for (let i = 0; i < n; i++) { const a = picks[i]; it.mods[a.k] = Math.max(1, Math.round(rf(a.a, a.b) * it.power * (1 + it.ilvl / 12))); names[i ? 2 : 0] = i ? a.suf : a.pre; }
  it.req_lvl = Math.max(1, Math.floor(it.ilvl * .7)); it.name = join(names);
}
function edef(it) { if (it.def > 0 && it.mods.edef) it.def = Math.round(it.def * (1 + it.mods.edef / 100)); if (it.mods.def) it.def += it.mods.def; }
const value = (it, b) => Math.round((4 + b.lvl * 3 + Object.keys(it.mods).length * 6) * { normal: 1, magic: 2, rare: 4, unique: 6 }[it.rarity]);

/** What a weapon shows with its own damage affixes. */
export function weaponDamage(it) { if (!it.dmg.length) return []; const e = 1 + (it.mods.ed || 0) / 100; return [Math.floor(it.dmg[0] * e), Math.floor(it.dmg[1] * e) + (it.mods.maxd || 0)]; }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** An item as HTML for its tooltip; what hero p can't meet turns red. */
export function describe(it, p) {
  const col = RARITY[it.rarity], line = (s, c = '') => `<div class="${c}">${s}</div>`, need = (n, v, have) => v ? line(`${n}: ${v}`, have < v ? 'red' : '') : '';
  let s = `<h4 style="color:${col}">${esc(it.name)}</h4>`;
  if (it.rarity === 'rare' || it.rarity === 'unique') s += `<div style="color:${col}">${esc(it.base)}</div>`;
  if (it.dmg.length) { const w = weaponDamage(it); s += line(`Damage: <b class="${w[0] !== it.dmg[0] || w[1] !== it.dmg[1] ? 'blue' : ''}">${w[0]} to ${w[1]}</b>`) + line(`${it.spd < .95 ? 'Fast' : it.spd > 1.05 ? 'Slow' : 'Normal'} attack speed`, 'dim'); }
  if (it.def > 0) s += line(`Defense: <b class="${it.mods.edef || it.mods.def ? 'blue' : ''}">${it.def}</b>`);
  if (it.block > 0) s += line(`Chance to Block: ${it.block}%`);
  if (it.potions > 0) s += line(`Holds ${it.potions} of each draught`);
  s += need('Required Strength', it.req_str, p.st.str) + need('Required Dexterity', it.req_dex, p.st.dex) + (it.req_lvl > 1 ? need('Required Level', it.req_lvl, p.level) : '');
  for (const k in it.mods) if (k !== 'def') s += line(fmt(MOD_TEXT[k] || '', it.mods[k]), 'blue');
  if (it.type === 'charm') s += line('Works while carried in the pack', 'dim');
  return s + line(`${TYPE_NAMES[it.type]} · item level ${it.ilvl} · sells for ${it.value} gold`, 'dim');
}

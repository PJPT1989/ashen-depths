// Saved heroes, one per planeswalker, kept in the shop account logged in on the page round the game
// (window.parent.tomanoGames, see the shop's js/game-saves.js): the same saves as the Godot game's.
// Outside the shop nothing is saved, except on this computer when the page is opened by itself.
import { CLASS_ORDER, AREAS, clamp } from './data.js';
import { EQUIP_SLOTS } from './items.js';
import { parse, write } from './variant.js';

export const GAME = 'innistrad-horrors', VERSION = 1; const EVERY = 60;

export class Saver {
  constructor(game, api, local) { Object.assign(this, { game, api, local, mode: api ? 'shop' : local ? 'local' : 'none', listed: !api, signedIn: false, email: '', saves: {}, lastSaved: '', error: '', timer: EVERY, onChange: () => {} }); this.refresh(); }
  get canSave() { return this.mode === 'local' || (this.mode === 'shop' && this.signedIn); }

  /** Reads the list of saves again; also notices a login made in another tab. */
  refresh() {
    if (this.mode === 'local') { this.saves = {}; for (const c of CLASS_ORDER) { const d = decode(this.local.getItem(`${GAME}:${c}`)); if (d) this.saves[c] = { data: d }; } this.onChange(); }
    else if (this.mode === 'shop') this.api.list(GAME, text => {
      let r; try { r = JSON.parse(text); } catch { return; } if (!r || typeof r !== 'object') return;
      this.signedIn = !!r.signed_in; this.email = r.email || ''; this.error = r.error || ''; this.saves = {};
      for (const c in r.saves || {}) { const d = CLASS_ORDER.includes(c) && decode(r.saves[c].data); if (d) this.saves[c] = { data: d, time: r.saves[c].updated_at || '' }; }
      this.listed = true; this.onChange();
    });
  }
  now() {
    const g = this.game; if (g.state !== 'play' || g.player.dead || !this.canSave) return;
    this.timer = EVERY; const text = encode(snapshot(g)), c = g.player.cls; this.saves[c] = { data: decode(text), time: new Date().toISOString() };
    if (this.mode === 'local') { try { this.local.setItem(`${GAME}:${c}`, text); this.done(); } catch { this.error = 'Could not write the save.'; this.onChange(); } return; }
    this.api.save(GAME, c, text, t => { let r = null; try { r = JSON.parse(t); } catch { /* not a reply */ } if (r?.ok) { this.done(); return; } this.error = r?.error || 'Saving failed.'; if (r && r.signed_in === false) this.signedIn = false; this.onChange(); });
  }
  done() { this.error = ''; this.lastSaved = new Date().toTimeString().slice(0, 5); this.onChange(); }
  remove(c) { delete this.saves[c]; if (this.mode === 'local') this.local.removeItem(`${GAME}:${c}`); else if (this.mode === 'shop' && this.signedIn) this.api.remove(GAME, c, () => {}); this.onChange(); }
  login() { if (this.mode === 'shop') this.api.login(); }
  update(dt) { this.timer -= dt; if (this.timer > 0) return; this.timer = EVERY; if (this.mode === 'shop' && !this.signedIn) this.refresh(); else this.now(); }
}

/** Everything worth keeping about the hero and the act. The names are the Godot game's. */
export function snapshot(g) {
  const p = g.player, inv = structured(p.inv); if (p.held) inv.push(structured(p.held));
  return { v: VERSION, cls: p.cls, level: p.level, xp: p.xp, gold: p.gold, base: { ...p.base }, stat_points: p.statPoints, skill_points: p.skillPoints, skills: { ...p.skills }, bar: [...p.bar], keys: [...p.keys], equip: structured(p.equip), inv, belt: { ...p.belt }, hp: p.hp, mp: p.mp, area: g.area, bosses_killed: g.bossesKilled, areas: g.areas.map(a => ({ visited: a.visited, waypoint: a.waypoint, opened: a.opened })) };
}
const structured = v => parse(write(v));

/** Puts a snapshot back: the hero, then the act; the hero wakes in town. */
export function restore(g, d) {
  const p = g.player; d = structured(d); p.held = null; p.inv = []; for (const s of EQUIP_SLOTS) p.equip[s] = null; p.level = 1; p.setClass(d.cls);
  Object.assign(p, { level: d.level, xp: d.xp, gold: d.gold, base: d.base, statPoints: d.stat_points || 0, skillPoints: d.skill_points || 0, skills: d.skills, bar: d.bar, keys: d.keys, belt: d.belt });
  for (const s of EQUIP_SLOTS) p.equip[s] = d.equip[s] || null;
  for (const it of d.inv) if ('gx' in it && p.gridFits(it, it.gx, it.gy)) p.inv.push(it); else p.autoPlace(it);
  p.recalc(); p.hp = clamp(d.hp, 1, p.st.max_hp); p.mp = clamp(d.mp, 0, p.st.max_mp); g.bossesKilled = d.bosses_killed || 0; g.resetAct();
  if (d.areas.length === AREAS.length) d.areas.forEach((a, i) => { const s = g.areas[i]; s.visited = !!a.visited; s.waypoint = !!a.waypoint || i === 0; s.opened = !!(a.opened ?? a.killed?.boss); });
  g.map = null; g.state = 'play'; g.loadArea(0, 'waypoint');
}
export const encode = write;
/** Text back into a save, or null when it isn't one. */
export function decode(text) {
  if (typeof text !== 'string' || text.length > 4e6 || /Object\(|Resource\(/.test(text)) return null; let d; try { d = parse(text); } catch { return null; }
  if (!d || typeof d !== 'object' || d.v !== VERSION || !CLASS_ORDER.includes(d.cls)) return null;
  for (const k of ['level', 'xp', 'gold', 'base', 'skills', 'bar', 'keys', 'equip', 'inv', 'belt', 'areas']) if (!(k in d)) return null; return d;
}
export function summary(d) { let far = 0; d.areas.forEach((a, i) => { if (a.visited) far = i; }); return `Level ${d.level} · ${AREAS[clamp(far, 0, AREAS.length - 1)].name}`; }

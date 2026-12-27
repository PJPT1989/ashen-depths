// The game's numbers and names (data.json, dumped from the Godot game by tools/dump_data.gd) and the
// small helpers every rule uses: random numbers, vectors, colours.
import DATA from './data.json' with { type: 'json' };

export const { AREAS, BIOMES } = DATA.act, { TYPES, MODS } = DATA.monster, { CLASSES, CLASS_ORDER } = DATA.player, { RANK_TINTS } = DATA.game, { NPCS, ELDER_LINES } = DATA.main;
export const ITEMS = DATA.items, SKILL = DATA.skills;

export const RARITY = { normal: '#d9d4c7', magic: '#8597ff', rare: '#f2d25c', unique: '#c8a165' };
export const ELEM = { fire: '#ff9a3a', cold: '#8ec8ff', lit: '#fff07a', pois: '#7adf5a' };
export const elemColor = e => ELEM[e] || '#e8e0d0';

// --- chance. Areas are built with the generator seeded; everything else is plain chance ---
let gen = Math.random;
export const random = () => gen();
export function seeded(seed, f) {
  const old = gen; let a = seed >>> 0;
  gen = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return f(); } finally { gen = old; }
}
export const rint = (a, b) => a + Math.floor(gen() * (b - a + 1));
export const rf = (a, b) => a + (b - a) * gen();
export const pick = a => a[Math.floor(gen() * a.length)];
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(gen() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// --- places on the ground: { x, y } in tiles (a tile is a metre) ---
export const V = (x, y) => ({ x, y });
export const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const len = a => Math.hypot(a.x, a.y);
export const norm = a => { const l = Math.hypot(a.x, a.y); return l > 0 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 }; };
export const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const rot = (a, r) => ({ x: a.x * Math.cos(r) - a.y * Math.sin(r), y: a.x * Math.sin(r) + a.y * Math.cos(r) });

/** A colour as saves keep it (Godot's Color). */
export class Color {
  constructor(r, g, b, a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
  static of(c) { return c instanceof Color ? c : typeof c === 'string' ? new Color(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)) : new Color(...c); }
  hex() { return '#' + [this.r, this.g, this.b].map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join(''); }
  hsv() {
    const M = Math.max(this.r, this.g, this.b), m = Math.min(this.r, this.g, this.b), d = M - m;
    const h = d === 0 ? 0 : M === this.r ? ((this.g - this.b) / d + 6) % 6 : M === this.g ? (this.b - this.r) / d + 2 : (this.r - this.g) / d + 4;
    return [h / 6, M ? d / M : 0, M];
  }
  static hsv(h, s, v) { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return new Color(f(5), f(3), f(1)); }
}
export const lighter = (c, k) => { c = Color.of(c); return new Color(c.r + (1 - c.r) * k, c.g + (1 - c.g) * k, c.b + (1 - c.b) * k).hex(); };

/** Monster level for a rank, as the hit formula uses it. */
export const mlvl = rank => 1 + (rank - 1) * 2;
export const hitChance = (ar, def, alvl, dlvl) => clamp(2 * ar / Math.max(1, ar + def) * alvl / (alvl + dlvl), .05, .95);
export const typeName = (kind, rank) => TYPES[kind].names[clamp(Math.floor((rank - 1) / 3), 0, 3)];

/** Fills %d, %s, %.1f, %%. */
export const fmt = (s, ...v) => s.replace(/%(?:\.(\d))?([dsf%])/g, (_, p, k) => k === '%' ? '%' : k === 'd' ? String(Math.trunc(v.shift())) : k === 'f' ? v.shift().toFixed(p ?? 6) : String(v.shift()));

// --- smooth noise with the spread of Godot's FastNoiseLite ---
export function noise(seed, freq) {
  const perm = seeded(seed, () => { const p = shuffle([...Array(256).keys()]); return Uint8Array.from([...p, ...p]); }), F = .3660254037844386, G = .21132486540518713;
  const g = (h, x, y) => { const a = (h & 15) * Math.PI / 8; return x * Math.cos(a) + y * Math.sin(a); };
  const one = (x, y) => {
    const s = (x + y) * F, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G, x0 = x - i + t, y0 = y - j + t, i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, ii = i & 255, jj = j & 255; let n = 0;
    for (const [dx, dy, a, b] of [[x0, y0, 0, 0], [x0 - i1 + G, y0 - j1 + G, i1, j1], [x0 - 1 + 2 * G, y0 - 1 + 2 * G, 1, 1]]) { const q = .5 - dx * dx - dy * dy; if (q > 0) n += q * q * q * q * g(perm[(ii + a + perm[(jj + b) & 255]) & 255], dx, dy); }
    return 99 * n;
  };
  return (x, y) => { let v = 0, a = 1, f = freq; for (let o = 0; o < 5; o++) { v += one(x * f + o * 17.3, y * f - o * 9.1) * a; a *= .5; f *= 2; } return v * .403; };
}

// The current area: which tiles can be walked, what stands on the others, collision, sight and paths.
// Shapes come from area.js.
import { V, dist, lerp, rf, random, BIOMES, AREAS } from './data.js';

export const FLOOR = 0, PATH = 1, WATER = 2, DARK = 3, VOID = 4;
/** Low things that stop walking but not sight or missiles. */
export const LOW = new Set(['fence', 'hay', 'grave', 'stump', 'bush']);

export class GameMap {
  constructor(size, areaIndex) {
    [this.W, this.H] = size; this.area = areaIndex; this.biome = BIOMES[AREAS[areaIndex].biome]; this.outdoor = this.biome.outdoor;
    const n = this.W * this.H;
    this.map = new Uint8Array(n); this.ground = new Uint8Array(n).fill(this.outdoor ? DARK : VOID); this.seen = new Uint8Array(n);
    this.shade = Float32Array.from({ length: n }, random); this.obst = new Map(); this.rooms = []; this.packs = []; this.spots = {}; this.seenVersion = 0;
    this.start = this.entrance = this.exit = this.waypoint = this.bossSpot = V(0, 0); this.exitStyle = 'stairs_down'; this.entranceStyle = 'stairs_up';
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.run = 0;
  }

  idx(x, y) { return y * this.W + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
  isFloor(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H && this.map[y * this.W + x] === 1; }
  walkable(p) { return this.isFloor(Math.floor(p.x), Math.floor(p.y)); }
  /** Where a missile can fly: floor, water and low things. */
  openAir(x, y) {
    x = Math.floor(x); y = Math.floor(y); if (!this.inside(x, y)) return false; const i = y * this.W + x;
    return this.map[i] === 1 || this.ground[i] === WATER || LOW.has(this.obst.get(i));
  }
  free(x, y, r) { r -= .01; const a = Math.floor(x - r), b = Math.floor(x + r), c = Math.floor(y - r), d = Math.floor(y + r); return this.isFloor(a, c) && this.isFloor(b, c) && this.isFloor(a, d) && this.isFloor(b, d); }
  los(a, b) { const n = Math.max(1, Math.ceil(dist(a, b) / .3)); for (let i = 1; i < n; i++) if (!this.openAir(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }
  clear(a, b, r) { const n = Math.max(1, Math.ceil(dist(a, b) / .2)); for (let i = 1; i <= n; i++) if (!this.free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, r)) return false; return true; }

  carve(x, y, g = FLOOR) { if (x > 0 && y > 0 && x < this.W - 1 && y < this.H - 1) { const i = this.idx(x, y); this.map[i] = 1; this.ground[i] = g; this.obst.delete(i); } }
  block(x, y, kind) { if (!this.inside(x, y)) return; const i = this.idx(x, y); this.map[i] = 0; if (this.outdoor && this.ground[i] !== WATER) this.ground[i] = FLOOR; this.obst.set(i, kind); }
  nearFloor(x, y, r) { for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (this.isFloor(i, j)) return true; return false; }

  /** Reveal the tiles round p; true when something new was seen. */
  markSeen(p) {
    const r = this.outdoor ? 13 : 9, cx = Math.floor(p.x), cy = Math.floor(p.y); let fresh = false;
    if (cx === this.lastX && cy === this.lastY) return false; this.lastX = cx; this.lastY = cy;
    for (let j = Math.max(0, cy - r); j <= Math.min(this.H - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(this.W - 1, cx + r); i++) if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + 1 && !this.seen[this.idx(i, j)]) { this.seen[this.idx(i, j)] = 1; fresh = true; }
    if (fresh) this.seenVersion++;
    return fresh;
  }
  isSeen(p) { const x = Math.floor(p.x), y = Math.floor(p.y); return this.inside(x, y) && this.seen[this.idx(x, y)] === 1; }

  /** Path from a to b for a body of radius r, pulled straight wherever it fits; [] when there is none. */
  findPath(a, b, r) {
    const W = this.W, ax = Math.floor(a.x), ay = Math.floor(a.y), bx = Math.floor(b.x), by = Math.floor(b.y);
    if (!this.isFloor(ax, ay) || !this.isFloor(bx, by)) return [];
    if (this.clear(a, b, r)) return [V(b.x, b.y)];
    const s = this.idx(ax, ay), t = this.idx(bx, by), run = ++this.run, { g, from, mark, map } = this, heap = [], key = [];
    const h = i => { const dx = Math.abs(i % W - bx), dy = Math.abs(((i / W) | 0) - by); return Math.max(dx, dy) + .41421356 * Math.min(dx, dy); };
    const push = (i, f) => { let k = heap.length; heap.push(i); key.push(f); while (k) { const q = (k - 1) >> 1; if (key[q] <= f) break; heap[k] = heap[q]; key[k] = key[q]; k = q; } heap[k] = i; key[k] = f; };
    const pop = () => { const top = heap[0], i = heap.pop(), f = key.pop(), n = heap.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= f) break; heap[k] = heap[c]; key[k] = key[c]; k = c; } heap[k] = i; key[k] = f; } return top; };
    g[s] = 0; from[s] = -1; mark[s] = run * 2; push(s, h(s)); let found = s === t;
    while (heap.length) {
      const c = pop(); if (mark[c] === run * 2 + 1) continue; mark[c] = run * 2 + 1; if (c === t) { found = true; break; }
      const E = map[c + 1] === 1, O = map[c - 1] === 1, S = map[c + W] === 1, N = map[c - W] === 1;
      const go = (n, w) => { const v = g[c] + w; if (mark[n] === run * 2 + 1 || (mark[n] === run * 2 && g[n] <= v)) return; g[n] = v; from[n] = c; mark[n] = run * 2; push(n, v + h(n)); };
      if (E) go(c + 1, 1); if (O) go(c - 1, 1); if (S) go(c + W, 1); if (N) go(c - W, 1);
      if (E && S && map[c + W + 1] === 1) go(c + W + 1, 1.41421356); if (O && S && map[c + W - 1] === 1) go(c + W - 1, 1.41421356);
      if (E && N && map[c - W + 1] === 1) go(c - W + 1, 1.41421356); if (O && N && map[c - W - 1] === 1) go(c - W - 1, 1.41421356);
    }
    if (!found) return [];
    const pts = []; for (let i = t; i !== s && i >= 0; i = from[i]) pts.push(V(i % W + .5, ((i / W) | 0) + .5)); pts.reverse();
    if (!pts.length) return this.free(b.x, b.y, r) ? [V(b.x, b.y)] : [];
    if (this.free(b.x, b.y, r)) pts[pts.length - 1] = V(b.x, b.y);
    const out = []; let cur = a, i = 0;
    while (i < pts.length) { let j = i; while (j + 1 < pts.length && j - i < 12 && this.clear(cur, pts[j + 1], r)) j++; out.push(cur = pts[j]); i = j + 1; }
    return out;
  }

  /** p if it can be walked, else the nearest floor tile within three, else null. */
  nearestFloor(p) {
    if (this.walkable(p)) return V(p.x, p.y);
    let best = null, bd = Infinity; const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let j = cy - 3; j < cy + 4; j++) for (let i = cx - 3; i < cx + 4; i++) if (this.isFloor(i, j)) { const d = (i + .5 - p.x) ** 2 + (j + .5 - p.y) ** 2; if (d < bd) { bd = d; best = V(i + .5, j + .5); } }
    return best;
  }
  spotNear(p, r, body = .3) { for (let t = 0; t < 24; t++) { const q = V(p.x + rf(-r, r), p.y + rf(-r, r)); if (this.free(q.x, q.y, body)) return q; } return this.nearestFloor(p) || V(p.x, p.y); }
}
export { lerp };

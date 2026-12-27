// Builds the shape of each area: the walled town, wide outdoor ground with a road, rocks, houses and
// ponds, and dungeons (caves, crypts, the cathedral, the sanctum). One seed gives one shape.
import { AREAS, V, dist, random, rint, rf, pick, shuffle, seeded, noise, clamp, norm } from './data.js';
import { GameMap, FLOOR, PATH, WATER, VOID } from './map.js';

const c = (x, y) => V(x + .5, y + .5), D2 = (x, y, p) => Math.hypot(x - p.x, y - p.y);

export function generate(i, seed) {
  return seeded(seed, () => {
    const a = AREAS[i], d = new GameMap(a.size, i);
    if (a.kind === 'town') town(d); else if (a.kind === 'open') open(d, a.biome); else if (a.biome === 'cave') cave(d); else if (a.biome === 'abbey') abbey(d); else rooms(d, a.biome === 'deep');
    if (i > 0) d.entranceStyle = styleBetween(i, i - 1);
    if (i < AREAS.length - 1) d.exitStyle = styleBetween(i, i + 1);
    if (a.kind !== 'town') packSpots(d);
    d.seed = seed;
    return d;
  });
}

/** What the way from area a to area b looks like. */
export function styleBetween(a, b) {
  const ka = AREAS[a].kind, kb = AREAS[b].kind;
  if (kb === 'dungeon') return ka === 'dungeon' ? (b > a ? 'stairs_down' : 'stairs_up') : AREAS[b].biome === 'cave' ? 'cave' : AREAS[b].biome === 'abbey' ? 'door' : 'stairs_down';
  return ka === 'dungeon' ? 'stairs_up' : 'gate';
}

/** Walking distances from a tile (-1: out of reach). */
export function flood(d, x, y) {
  const out = new Int32Array(d.W * d.H).fill(-1); x = Math.floor(x); y = Math.floor(y);
  if (!d.isFloor(x, y)) return out;
  const q = [d.idx(x, y)]; out[q[0]] = 0;
  for (let h = 0; h < q.length; h++) for (const o of [1, -1, d.W, -d.W]) { const n = q[h] + o; if (d.map[n] === 1 && out[n] < 0) { out[n] = out[q[h]] + 1; q.push(n); } }
  return out;
}
const farthest = (d, f) => { let b = 0; for (let i = 0; i < f.length; i++) if (f[i] > f[b]) b = i; return V(b % d.W, (b / d.W) | 0); };
const openAround = (d, x, y) => { for (let j = y - 1; j < y + 2; j++) for (let i = x - 1; i < x + 2; i++) if (!d.isFloor(i, j)) return false; return true; };
/** A tile about `want` steps away, in the open if there is one. */
function atDistance(d, f, want) { let b = 0, bd = 1e9; for (let i = 0; i < f.length; i++) if (f[i] >= 0) { const e = Math.abs(f[i] - want) * 4 + (openAround(d, i % d.W, (i / d.W) | 0) ? 0 : 50); if (e < bd) { bd = e; b = i; } } return V(b % d.W, (b / d.W) | 0); }
function weighted(k, w) { let r = random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < k.length; i++) { r -= w[i]; if (r <= 0) return k[i]; } return k[0]; }
/** Everything blocked next to the ground gets something to see on it. */
function dressBorder(d, kinds, weights, depth = 3) {
  for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) {
    const i = d.idx(x, y); if (d.map[i] === 1 || d.obst.has(i) || d.ground[i] === WATER) continue;
    if (d.nearFloor(x, y, 1) || (d.nearFloor(x, y, depth) && random() < .55)) { d.obst.set(i, weighted(kinds, weights)); d.ground[i] = FLOOR; }
  }
}
function packSpots(d) {
  const f = flood(d, d.start.x, d.start.y), cands = []; let n = 0;
  for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) { const i = d.idx(x, y); if (d.map[i] === 1) n++; if (f[i] > 10 && openAround(d, x, y)) cands.push(c(x, y)); }
  shuffle(cands); const want = clamp(Math.floor(n / (d.outdoor ? 120 : 70)), 10, 30), gap = d.outdoor ? 8 : 6;
  for (const p of cands) { if (d.packs.length >= want) break; if (dist(p, d.bossSpot) < 9 || dist(p, d.waypoint) < 5) continue; if (d.packs.every(o => dist(o, p) >= gap)) d.packs.push(p); }
}

// --- the town ---
function town(d) {
  const W = d.W, lo = 5, hi = W - 6;
  for (let y = lo; y <= hi; y++) for (let x = lo; x <= hi; x++) d.carve(x, y);
  for (let i = lo - 1; i < hi + 2; i++) for (const [x, y] of [[i, lo - 1], [i, hi + 1], [lo - 1, i], [hi + 1, i]]) d.block(x, y, 'palisade');
  const X = W / 2, Y = W / 2 + 1, gx = W / 2;
  for (let y = 1; y <= lo; y++) for (let x = gx - 1; x < gx + 2; x++) d.carve(x, y, PATH);
  for (let y = lo; y < Y; y++) for (let x = gx - 1; x < gx + 1; x++) d.carve(x, y, PATH);
  for (let x = lo + 2; x < hi - 1; x++) d.carve(x, Y + 4, PATH);
  for (let y = Y - 3; y < Y + 4; y++) for (let x = X - 3; x < X + 4; x++) if (Math.hypot(x - X, y - Y) < 3.3) d.carve(x, y, PATH);
  d.spots.fire = c(X, Y); d.block(X, Y, 'firepit');
  for (const [x, y] of [[-8, -6], [8, -7], [-9, 6], [9, 8], [-2, -11], [12, -1], [-13, -1]]) d.block(X + x, Y + y, 'tent');
  for (let k = 0; k < 10; k++) { const x = rint(lo + 1, hi - 1), y = rint(lo + 1, hi - 1); if (Math.hypot(x - X, y - Y) > 6 && d.ground[d.idx(x, y)] !== PATH) d.block(x, y, pick(['hay', 'stump', 'reeds'])); }
  d.spots.vendor = c(X + 7, Y - 5); d.spots.healer = c(X - 7, Y + 5); d.spots.elder = c(X - 6, Y - 5);
  d.waypoint = c(X - 7, Y); d.start = c(X + 2, Y + 3); d.exit = c(gx, 2); d.entrance = d.bossSpot = V(-100, -100);
  dressBorder(d, ['willow', 'deadtree', 'rock'], [5, 3, 1], 4);
}

// --- wide outdoor areas ---
function open(d, biome) {
  const { W, H } = d, n = noise(rint(0, 1e9), .09), n2 = noise(rint(0, 1e9), .045), n3 = noise(rint(0, 1e9), .03), margin = 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) > margin + n(x, y) * 4) d.carve(x, y);
  // a wandering road from the bottom edge to the top
  const road = [], target = V(0, 1); let p = V(rint(W >> 2, 3 * W >> 2), H - 2), dir = V(0, -1); target.x = rint(W >> 2, 3 * W >> 2);
  while (p.y > 1.5) {
    const want = norm(V(target.x - p.x, target.y - p.y)); dir = norm(V(dir.x + want.x * .22 + rf(-.55, .55), dir.y + want.y * .22)); if (dir.y > -.35) dir = norm(V(dir.x, -.35));
    p = V(clamp(p.x + dir.x, margin + 4, W - margin - 5), p.y + dir.y); const x = Math.floor(p.x), y = Math.floor(p.y), last = road[road.length - 1];
    if (!last || last.x !== x || last.y !== y) road.push(V(x, y));
    for (let oy = -1; oy < 2; oy++) for (let ox = -1; ox < 2; ox++) d.carve(x + ox, y + oy, PATH);
  }
  const near = new Uint8Array(W * H); for (const r of road) for (let oy = -3; oy < 4; oy++) for (let ox = -3; ox < 4; ox++) if (d.inside(r.x + ox, r.y + oy)) near[d.idx(r.x + ox, r.y + oy)] = 1;
  const at = i => c(road[i].x, road[i].y), wp = road[Math.floor(road.length * .3)];
  d.entrance = at(1); d.start = at(Math.min(5, road.length - 1)); d.exit = at(road.length - 2); d.bossSpot = at(Math.floor(road.length * .88)); d.waypoint = c(wp.x + (random() < .5 ? 3 : -3), wp.y);
  const keep = (x, y) => near[d.idx(x, y)] === 1 || D2(x, y, d.start) < 6 || D2(x, y, d.exit) < 6 || D2(x, y, d.waypoint) < 3 || D2(x, y, d.bossSpot) < 5;
  const wet = (x, y) => { d.map[d.idx(x, y)] = 0; d.ground[d.idx(x, y)] = WATER; };
  const each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d.isFloor(x, y) && !keep(x, y)) f(x, y); };
  if (biome === 'moor') {
    each((x, y) => { const w = n3(x, y); if (w > .3) wet(x, y); else if (w > .22 && random() < .25) d.block(x, y, 'reeds'); else if (n2(x, y) > .42 && random() < .6) d.block(x, y, 'rock'); else if (random() < .012) d.block(x, y, 'deadtree'); else if (random() < .008) d.block(x, y, 'willow'); });
    stoneCircle(d, keep); stoneCircle(d, keep);
  } else if (biome === 'fields') {
    for (let k = 0; k < 4; k++) house(d, keep, .25);
    for (let k = 0; k < 14; k++) fenceLine(d, keep);
    each((x, y) => { if (n3(x, y) > .5) wet(x, y); else if (random() < .006) d.block(x, y, 'reeds'); else if (random() < .008) d.block(x, y, random() < .6 ? 'willow' : 'deadtree'); else if (random() < .004) d.block(x, y, 'gallows'); });
  } else if (biome === 'forest') {
    each((x, y) => { if (n3(x, y) > .38) wet(x, y); else if (n2(x, y) > -.05 && random() < .75) d.block(x, y, pick(['willow', 'willow', 'deadtree', 'pine'])); else if (random() < .025) d.block(x, y, pick(['reeds', 'stump', 'deadtree'])); });
  } else {
    for (let k = 0; k < 11; k++) house(d, keep, .4);
    each((x, y) => { if (n2(x, y) > .45) d.ground[d.idx(x, y)] = PATH; if (n3(x, y) > .48) wet(x, y); else if (random() < .01) d.block(x, y, pick(['pillar', 'rock', 'deadtree', 'grave'])); });
    graveyard(d, keep);
  }
  const f = flood(d, d.start.x, d.start.y); for (let i = 0; i < f.length; i++) if (d.map[i] === 1 && f[i] < 0) d.map[i] = 0;
  dressBorder(d, ...{ moor: [['rock', 'deadtree', 'willow'], [5, 3, 2]], fields: [['willow', 'deadtree', 'rock'], [5, 3, 1]], forest: [['willow', 'deadtree'], [3, 2], 4] }[biome] || [['willow', 'rock', 'deadtree'], [3, 3, 1]]);
}
function stoneCircle(d, keep) {
  for (let t = 0; t < 30; t++) {
    const x = rint(12, d.W - 12), y = rint(12, d.H - 12); if (!d.isFloor(x, y) || keep(x, y)) continue;
    for (let k = 0; k < 7; k++) { const a = Math.PI * 2 * k / 7, i = x + Math.round(Math.cos(a) * 3.5), j = y + Math.round(Math.sin(a) * 3.5); if (d.isFloor(i, j) && !keep(i, j)) d.block(i, j, 'stone'); }
    (d.circles ||= []).push(c(x, y)); return;
  }
}
/** A ruined house: stone walls with a doorway and gaps. */
function house(d, keep, broken) {
  tries: for (let t = 0; t < 40; t++) {
    const w = rint(6, 10), h = rint(5, 8), x0 = rint(8, d.W - w - 9), y0 = rint(8, d.H - h - 9);
    for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) if (!d.isFloor(x, y) || keep(x, y)) continue tries;
    const door = rint(1, w - 2);
    for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) {
      if (x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1) { if ((y === y0 + h - 1 && (x === x0 + door || x === x0 + door + 1)) || random() < broken) continue; d.block(x, y, 'wall'); } else d.ground[d.idx(x, y)] = PATH;
    }
    (d.houses ||= []).push([x0, y0, w, h]); return;
  }
}
function fenceLine(d, keep) { let x = rint(8, d.W - 8), y = rint(8, d.H - 8); const h = random() < .5; for (let k = rint(5, 12); k > 0; k--) { if (d.isFloor(x, y) && !keep(x, y) && random() < .9) { d.block(x, y, 'fence'); (d.fenceDir ||= new Map()).set(d.idx(x, y), h); } if (h) x++; else y++; } }
function graveyard(d, keep) {
  tries: for (let t = 0; t < 30; t++) {
    const x0 = rint(10, d.W - 16), y0 = rint(10, d.H - 16);
    for (let y = y0; y < y0 + 7; y++) for (let x = x0; x < x0 + 9; x++) if (!d.isFloor(x, y) || keep(x, y)) continue tries;
    for (let y = y0 + 1; y < y0 + 6; y += 2) for (let x = x0 + 1; x < x0 + 8; x += 2) if (random() < .75) d.block(x, y, 'grave');
    return;
  }
}

// --- dungeons ---
function finish(d) {
  const f = flood(d, d.start.x, d.start.y), far = farthest(d, f); d.exit = c(far.x, far.y);
  let q = atDistance(d, flood(d, far.x, far.y), 5); d.bossSpot = c(q.x, q.y); q = atDistance(d, f, 9); d.waypoint = c(q.x, q.y);
}
function cave(d) {
  const { W, H } = d; let m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = x > 2 && y > 2 && x < W - 3 && y < H - 3 && random() > .44 ? 1 : 0;
  for (let it = 0; it < 5; it++) { const n = m.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let w = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!m[(y + j) * W + x + i]) w++; n[y * W + x] = w >= 5 ? 0 : 1; } m = n; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) d.carve(x, y);
  // keep only the biggest cavern
  const label = new Uint8Array(W * H); let best = 0, bestN = 0;
  for (let i = 0; i < W * H; i++) if (d.map[i] === 1 && !label[i]) { const f = flood(d, i % W, (i / W) | 0); let n = 0; for (let k = 0; k < f.length; k++) if (f[k] >= 0) { label[k] = 1; n++; } if (n > bestN) { bestN = n; best = i; } }
  const keep = flood(d, best % W, (best / W) | 0); for (let i = 0; i < W * H; i++) if (d.map[i] === 1 && keep[i] < 0) { d.map[i] = 0; d.ground[i] = VOID; }
  const a = farthest(d, keep); d.start = d.entrance = c(a.x, a.y); finish(d);
  const s = atDistance(d, flood(d, a.x, a.y), 3); d.start = c(s.x, s.y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d.isFloor(x, y) && random() < .012 && D2(x, y, d.start) > 5 && D2(x, y, d.exit) > 4 && D2(x, y, d.waypoint) > 3 && openAround(d, x, y)) d.block(x, y, 'rock');
  if (flood(d, d.start.x, d.start.y)[d.idx(Math.floor(d.exit.x), Math.floor(d.exit.y))] < 0) for (const [k, v] of [...d.obst]) if (v === 'rock') d.carve(k % W, (k / W) | 0);
}
const mid = r => V(r.x + (r.w >> 1), r.y + (r.h >> 1));
function rooms(d, blobs) {
  const { W, H } = d, want = 11 + rint(0, 4);
  for (let t = 0; t < 900 && d.rooms.length < want; t++) { const w = rint(5, 11), h = rint(5, 11), r = { x: rint(2, W - w - 3), y: rint(2, H - h - 3), w, h }; if (d.rooms.every(o => r.x - 2 >= o.x + o.w || o.x >= r.x + w + 2 || r.y - 2 >= o.y + o.h || o.y >= r.y + h + 2)) d.rooms.push(r); }
  for (const r of d.rooms) { const m = mid(r); for (let i = r.x; i < r.x + r.w; i++) for (let j = r.y; j < r.y + r.h; j++) { if (blobs && Math.hypot((i - m.x) / (r.w * .5), (j - m.y) / (r.h * .5)) > 1 + rf(-.12, .12)) continue; d.carve(i, j); } }
  const done = [d.rooms[0]], rest = d.rooms.slice(1);
  while (rest.length) { let bd = Infinity, bi = 0, b = done[0]; rest.forEach((r, i) => done.forEach(o => { const q = dist(mid(r), mid(o)); if (q < bd) { bd = q; bi = i; b = o; } })); const [r] = rest.splice(bi, 1); corridor(d, r, b); done.push(r); }
  for (let k = 0; k < 2; k++) { const a = pick(d.rooms), b = pick(d.rooms); if (a !== b) corridor(d, a, b); }
  const m = mid(d.rooms[0]); d.start = c(m.x, m.y); d.entrance = V(d.start.x - 1.5, d.start.y - 1); if (!d.walkable(d.entrance)) d.entrance = d.start; finish(d);
  if (!blobs) for (const r of d.rooms) { if (r.w >= 8 && r.h >= 8) { for (let x = r.x + 2; x < r.x + r.w - 2; x += 3) for (const y of [r.y + 1, r.y + r.h - 2]) furnish(d, x, y, 'pillar'); } else if (random() < .4) furnish(d, r.x + 1, r.y + 1, 'grave'); }
}
function furnish(d, x, y, kind) {
  const q = c(x, y); if ([d.start, d.exit, d.waypoint, d.bossSpot].some(p => dist(p, q) < 3) || !openAround(d, x, y)) return;
  d.block(x, y, kind); if (flood(d, d.start.x, d.start.y)[d.idx(Math.floor(d.exit.x), Math.floor(d.exit.y))] < 0) d.carve(x, y);
}
function corridor(d, a, b) {
  const p = mid(a), t = mid(b), first = random() < .5;
  for (let k = 0; k < 2; k++) if ((k === 0) === first) while (p.x !== t.x) { d.carve(p.x, p.y); d.carve(p.x, p.y + 1); p.x += Math.sign(t.x - p.x); } else while (p.y !== t.y) { d.carve(p.x, p.y); d.carve(p.x + 1, p.y); p.y += Math.sign(t.y - p.y); }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d.carve(p.x + x, p.y + y);
}
/** One building split into halls and chambers joined by doorways. */
function abbey(d) {
  const leaves = [], splits = []; split({ x: 2, y: 2, w: d.W - 4, h: d.H - 4 }, 0, leaves, splits);
  for (const r of leaves) { for (let y = r.y + 1; y < r.y + r.h; y++) for (let x = r.x + 1; x < r.x + r.w; x++) d.carve(x, y); d.rooms.push({ x: r.x + 1, y: r.y + 1, w: r.w - 1, h: r.h - 1 }); }
  d.doors = [];
  for (const [axis, at, from, to] of splits) for (let t = 0; t < 30; t++) {
    const u = rint(from + 1, to - 2), v = axis === 0, x = v ? at : u, y = v ? u : at, ox = v ? 1 : 0, oy = 1 - ox;
    if (d.isFloor(x - ox, y - oy) && d.isFloor(x + ox, y + oy) && d.isFloor(x - ox + oy, y - oy + ox) && d.isFloor(x + ox + oy, y + oy + ox)) { d.carve(x, y); d.carve(x + oy, y + ox); d.doors.push([x, y, v]); break; }
  }
  let s = d.rooms[0]; for (const r of d.rooms) if (mid(r).x + mid(r).y > mid(s).x + mid(s).y) s = r;
  const m = mid(s); d.start = c(m.x, m.y); d.entrance = V(d.start.x + 1, d.start.y + 1); if (!d.walkable(d.entrance)) d.entrance = d.start;
  const f = flood(d, d.start.x, d.start.y); for (let i = 0; i < f.length; i++) if (d.map[i] === 1 && f[i] < 0) { d.map[i] = 0; d.ground[i] = VOID; }
  finish(d);
  for (const r of d.rooms) if (r.w >= 9 && r.h >= 7) for (let x = r.x + 2; x < r.x + r.w - 2; x += 3) for (const y of [r.y + 1, r.y + r.h - 2]) furnish(d, x, y, 'pillar');
}
function split(r, depth, leaves, splits) {
  if (depth >= 6 || !(r.w > 15 || r.h > 15) || (depth >= 3 && random() < .2)) { leaves.push(r); return; }
  if (r.w >= r.h) { const s = r.x + Math.floor(r.w * rf(.38, .62)); splits.push([0, s, r.y + 1, r.y + r.h]); split({ x: r.x, y: r.y, w: s - r.x, h: r.h }, depth + 1, leaves, splits); split({ x: s, y: r.y, w: r.x + r.w - s, h: r.h }, depth + 1, leaves, splits); }
  else { const s = r.y + Math.floor(r.h * rf(.38, .62)); splits.push([1, s, r.x + 1, r.x + r.w]); split({ x: r.x, y: r.y, w: r.w, h: s - r.y }, depth + 1, leaves, splits); split({ x: r.x, y: s, w: r.w, h: r.y + r.h - s }, depth + 1, leaves, splits); }
}

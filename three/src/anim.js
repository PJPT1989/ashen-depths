// How everything moves: each clip is a function of time (0..1) that says how far the bones of a model
// (tools/blender) are turned, in degrees. pose() picks the clip for what a figure is doing and eases
// the bones towards it, so one movement flows into the next.
const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const s01 = (t) => t * t * (3 - 2 * t);
/** Value at t through [[time, value], ...], easing in and out of each. */
const key = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * s01((t - a) / (b - a)); } return k[k.length - 1][1]; };
const keys = (t, times, rows) => rows[0].map((_, j) => key(t, times.map((x, i) => [x, rows[i][j]])));

// --- two legs. Angles in degrees; x < 0 swings a limb forward ---

/** Arms at rest for each way of fighting. `w` is where the weapon points: 0 up, 90 forward. */
const HOLD = {
  sword: { armR: [-18, 0, 3], foreR: [-62, 0, 0], w: 44, armL: [-30, 0, -3], foreL: [-55, -48, 0] },
  great: { armR: [-28, 0, 14], foreR: [-58, 0, 0], w: 24, armL: [-34, 0, -20], foreL: [-62, 0, -14] },
  spear: { armR: [-24, 0, 3], foreR: [-58, 0, 0], w: 0, armL: [-28, 0, -3], foreL: [-58, -48, 0] },
  bow: { armR: [-10, 0, 3], foreR: [-40, 0, 0], w: 0, armL: [-34, 0, -2], foreL: [-30, 0, 0] },
  staff: { armR: [-26, 0, 0], foreR: [-60, 0, 0], w: 4, armL: [-30, 0, -3], foreL: [-66, 0, -10] },
  tool: { armR: [-14, 0, 2], foreR: [-70, 0, 0], w: -28, armL: [6, 0, -2], foreL: [-22, 0, 0] },
  gun: { armR: [6, 0, -2], foreR: [-78, 0, 0], w: 28, armL: [-34, 0, -24], foreL: [-62, 0, -30] },
  bars: { armR: [-52, 0, -8], foreR: [-24, 0, 0], w: 60, armL: [-52, 0, 8], foreL: [-24, 0, 0] },
  claw: { armR: [-22, 0, -14], foreR: [-58, 0, 0], w: 50, armL: [-22, 0, 14], foreL: [-58, 0, 0] },
  lance: { armR: [-14, 0, 3], foreR: [-66, 0, 0], w: 18, armL: [-20, 0, -3], foreL: [-60, -40, 0] },
};

function stand(style, t, o = {}) {
  const h = HOLD[style], b = sin(t * TAU), lean = o.lean || 0;
  return {
    pelvis: [0, 0, 0, 0, -.012 + .008 * b, 0], torso: [lean + 2 + 1.2 * b, 0, 0], head: [-lean * .7 - 1.5 * b, 14 * sin(t * TAU) * (o.look ?? .5), 0],
    armR: [h.armR[0] + 1.5 * b, h.armR[1], h.armR[2]], foreR: h.foreR, armL: [h.armL[0] + 1.5 * b, h.armL[1], h.armL[2]], foreL: h.foreL, aim: h.w,
    thighR: [-6, 0, -4], shinR: [8, 0, 3], thighL: [6, 0, 5], shinL: [4, 0, -3], cape: [4 + 2 * b, 0, 0], wing: [8 + 3 * b, 12], jaw: 4 + 3 * b, tail: [0, 8 * b, 0],
  };
}

function stride(style, t, o = {}) {
  const p = stand(style, 0, o), a = t * TAU, L = o.step || 34, f = (q) => ({ thigh: -L * sin(q) - 4, shin: 10 + 52 * Math.max(0, sin(q + 1.15)) ** 1.4 });
  const r = f(a), l = f(a + PI), sw = o.swing ?? .5;
  p.thighR = [r.thigh, 0, 0]; p.shinR = [r.shin, 0, 0]; p.thighL = [l.thigh, 0, 0]; p.shinL = [l.shin, 0, 0];
  p.pelvis = [0, 6 * sin(a), 2 * cos(a), 0, -.03 + .035 * cos(a * 2), 0]; p.torso = [(o.lean || 0) + 7, -11 * sin(a), 0]; p.head = [-(o.lean || 0) * .8 - 5, 5 * sin(a), 0];
  p.armR = [p.armR[0] + 24 * sw * sin(a), 0, p.armR[2]]; p.armL = [p.armL[0] - 24 * sw * sin(a), 0, p.armL[2]]; p.aim += 5 * cos(a * 2);
  p.cape = [20 + 5 * cos(a * 2), 0, 0]; p.wing = [14 + 5 * cos(a * 2), 16];
  return p;
}

const STRIKE = {
  // [time], torso (x, y), armR (x, y, z), foreR, weapon direction, armL x, foreL x, step forward
  sword: [[0, .24, .44, .62, 1], [[0, 10, -18, 0, 3, -62, 38, -30, -55, 0], [-10, 42, -150, 0, -34, -60, -30, -34, -60, 0], [20, -40, -82, 0, 26, -12, 112, 8, -46, 1], [18, -44, -44, 0, 34, -20, 124, 10, -46, 1], [0, 10, -18, 0, 3, -62, 38, -30, -55, 0]]],
  great: [[0, .3, .5, .66, 1], [[0, 0, -28, 0, 14, -58, 24, -34, -62, 0], [-22, 16, -168, 0, 22, -46, -46, -162, -52, 0], [30, -8, -70, 0, 18, -10, 104, -66, -14, 1], [30, -8, -52, 0, 18, -14, 118, -50, -18, 1], [0, 0, -28, 0, 14, -58, 24, -34, -62, 0]]],
  spear: [[0, .22, .42, .6, 1], [[0, 0, -24, 0, 3, -58, 0, -28, -58, 0], [-4, 46, 34, 0, -20, -92, 84, -46, -48, 0], [16, -34, -74, 0, 4, -8, 92, 6, -52, 1], [16, -34, -72, 0, 4, -10, 92, 6, -52, 1], [0, 0, -24, 0, 3, -58, 0, -28, -58, 0]]],
  tool: [[0, .32, .52, .62, 1], [[14, 8, -30, 0, 2, -60, 0, -30, -50, 0], [-8, 24, -160, 0, 6, -50, -40, -120, -50, 0], [36, -10, -66, 0, 14, -8, 108, -56, -18, .4], [35, -10, -64, 0, 14, -10, 106, -54, -20, .4], [14, 8, -30, 0, 2, -60, 0, -30, -50, 0]]],
};
STRIKE.claw = [[0, .22, .42, .6, 1], [[8, 0, -22, 0, -14, -58, 50, -22, -58, 0], [-4, 38, -110, 0, -60, -80, 0, -30, -80, 0], [28, -38, -84, 0, 24, -14, 86, -60, -40, 1], [28, -30, -50, 0, 28, -24, 90, -84, -30, 1], [8, 0, -22, 0, -14, -58, 50, -22, -58, 0]]];
STRIKE.lance = [[0, .25, .45, .7, 1], [[0, 0, -14, 0, 3, -66, 18, -20, -60, 0], [-6, 26, 20, 0, -18, -96, 92, -20, -60, 0], [14, -22, -52, 0, -4, -26, 97, -20, -60, 1], [12, -20, -48, 0, -4, -32, 97, -20, -60, 1], [0, 0, -14, 0, 3, -66, 18, -20, -60, 0]]];

function strike(style, t, o = {}) {
  const p = stand(style === 'tool' ? 'tool' : style, 0, o), [T, R] = STRIKE[style], v = keys(t, T, R), lean = o.lean || 0;
  p.torso = [v[0] + lean, v[1], 0]; p.head = [-v[0] * .6 - lean * .7, -v[1] * .7, 0]; p.armR = [v[2], v[3], v[4]]; p.foreR = [v[5], 0, 0]; p.aim = v[6];
  p.armL = [v[7], 0, p.armL[2]]; p.foreL = [v[8], p.foreL[1], 0];
  const st = v[9]; p.pelvis = [0, 0, 0, 0, -.05 * st - .02, .14 * st];
  p.thighL = [6 - 40 * st, 0, 5]; p.shinL = [4 + 34 * st, 0, -3]; p.thighR = [-6 + 26 * st, 0, -4]; p.shinR = [8 + 8 * st, 0, 3];
  p.cape = [6 + 16 * st, 0, 0]; p.wing = [key(t, [[0, 8], [.25, 34], [.45, -14], [1, 8]]), 10]; p.jaw = 26 * st;
  return p;
}

function shoot(t, o = {}) {
  const p = stand('bow', 0, o), d = key(t, [[0, 0], [.14, .5], [.3, 1], [.36, 1], [.42, .25], [.7, .2], [1, 0]]), up = key(t, [[0, 0], [.18, 1], [.6, 1], [1, 0]]);
  p.torso = [-4 * up, 58 * up, 0]; p.head = [2, -56 * up, 0];
  p.armL = [-34 - 58 * up, 0, 10 + 48 * up]; p.foreL = [-30 + 26 * up, 0, 0]; p.off = [-(-34 - 58 * up) - (-30 + 26 * up), 0, 0].map((v, i) => (i ? 0 : v * .98)); p.off[2] = -58 * up;
  p.armR = [-10 - 66 * up, 0, -8 - 52 * d * up + 30 * up]; p.foreR = [-40 - 84 * d * up, 0, 0];
  p.thighL = [6 - 18 * up, 0, 5 + 6 * up]; p.thighR = [-6 + 14 * up, 0, -4 - 6 * up]; p.jaw = 34 * up;
  return p;
}

/** Crossbows and rifles: up to the shoulder, a kick, down again. */
function aim(t, o = {}) {
  const p = stand('gun', 0, o), up = key(t, [[0, 0], [.2, 1], [.66, 1], [1, 0]]), kick = key(t, [[0, 0], [.31, 0], [.35, 1], [.6, 0]]), h = HOLD.gun;
  p.torso = [6 * up - 9 * kick, -16 * up, 0]; p.head = [4 * up, 12 * up, 5 * up];
  p.armR = [h.armR[0] - 44 * up + 10 * kick, 0, -2 + 14 * up]; p.foreR = [-78 - 22 * up, 0, 0]; p.aim = 28 + 62 * up - 9 * kick;
  p.armL = [-34 - 46 * up + 8 * kick, 0, -24 - 8 * up]; p.foreL = [-62 + 34 * up, 0, -30 + 14 * up];
  p.thighL = [6 - 20 * up, 0, 5]; p.shinL = [4 + 12 * up, 0, -3]; p.thighR = [-6 + 16 * up, 0, -6]; p.pelvis = [0, 0, 0, 0, -.03 * up, -.05 * kick];
  return p;
}

function cast(t, o = {}) {
  const p = stand('staff', 0, o), u = key(t, [[0, 0], [.25, 1], [.42, 1], [1, 0]]), f = key(t, [[.22, 0], [.4, 1], [.62, 1], [1, 0]]);
  p.torso = [-10 * u + 18 * f, 18 * u - 24 * f, 0]; p.armR = [-26 - 96 * u + 20 * f, 0, -10 - 10 * u]; p.foreR = [-60 + 40 * u, 0, 0]; p.aim = 4 - 16 * u + 60 * f;
  p.armL = [-30 - 50 * u, 0, 6 + 30 * u]; p.foreL = [-66 + 40 * u, 0, -10]; p.pelvis = [0, 0, 0, 0, -.02, .06 * f]; p.head = [-8 * u, 0, 0];
  return p;
}

function fall(style, t, o = {}) {
  const p = stand(style, 0, o), k = key(t, [[0, 0], [.22, .22], [.62, 1], [.72, .95], [.82, 1]]), kn = key(t, [[0, 0], [.3, 1], [.7, .3], [1, .15]]);
  p.pelvis = [-84 * k, 10 * k, 8 * k, 0, -(o.sink ?? .8) * k, -.35 * k]; p.torso = [-6 * k + 16 * kn, 14 * k, 0]; p.head = [18 * kn - 8 * k, 22 * k, 0];
  p.thighR = [-46 * kn - 4 * k, 0, -10 * k]; p.shinR = [78 * kn, 0, 0]; p.thighL = [-30 * kn - 22 * k, 0, 12 * k]; p.shinL = [70 * kn + 24 * k, 0, 0];
  p.armR = [-60 * kn - 10, 0, -62 * k]; p.foreR = [-46 + 26 * k, 0, 0]; p.aim = 30 - 30 * k; p.armL = [-50 * kn, 0, 66 * k]; p.foreL = [-40 + 24 * k, 0, 0]; p.cape = [-4 * k, 0, 0]; p.wing = [-6 * k, 30 * k];
  return p;
}

// --- four legs ---

const LEG = { fR: 0, fL: PI, bR: PI, bL: 0 };
function trot(t, o = {}) {
  const a = t * TAU, p = {}, G = o.gallop, S = o.step || 30;
  for (const k in LEG) {
    const q = a + (G ? { fR: 0, fL: .7, bR: PI + .3, bL: PI + 1 }[k] : LEG[k]), back = k[0] === 'b', u = Math.max(0, sin(q + 1.2)) ** 1.3;
    p[k] = [-S * sin(q) - (back ? 2 : 0), 0, 0]; p[k + '2'] = [(back ? 1 : 1) * (6 + u * (o.lift || 58)), 0, 0];
  }
  p.body = [G ? 5 * sin(a + .6) : 1.5 * sin(a * 2), 0, 0, 0, (G ? .07 * sin(a + 1.4) : .03 * cos(a * 2)), 0];
  p.neck = [(o.neck || 0) + (G ? -6 * sin(a + .2) : 3 * sin(a * 2)), 0, 0]; p.head = [(G ? 5 : 2) * sin(a + .5), 0, 0]; p.tail = [G ? 34 : 18, 8 * sin(a), 0]; p.jaw = 10 + 6 * sin(a);
  p.torso = p.rider = [G ? 12 - 5 * sin(a + .6) : 4, 0, 0]; p.rhead = [-6, 0, 0];
  return p;
}
function graze(t, o = {}) {
  const b = sin(t * TAU), p = { body: [0, 0, 0, 0, .006 * b, 0], neck: [(o.neck || 0) + 3 * b, 10 * sin(t * TAU + 1) * .6, 0], head: [2 * b, 0, 0], tail: [0, 14 * b, 6 * b], jaw: 5 + 4 * b };
  for (const k in LEG) { p[k] = [k === 'bL' ? -6 : 0, 0, 0]; p[k + '2'] = [k === 'bL' ? 12 : 0, 0, 0]; }
  p.rider = [1.2 * b, 0, 0]; p.rhead = [0, 14 * b, 0];
  return p;
}
function bite(t, o = {}) {
  const p = graze(0, o), u = key(t, [[0, 0], [.2, -1], [.42, 1], [.58, .9], [1, 0]]), r = Math.max(0, u), c = Math.max(0, -u);
  p.body = [-12 * r + 8 * c, 0, 0, 0, .1 * r - .1 * c, .35 * r - .18 * c]; p.neck = [(o.neck || 0) - 18 * c + 26 * r, 0, 0]; p.head = [-22 * c + 6 * r, 0, 0]; p.jaw = key(t, [[0, 5], [.3, 46], [.46, 4], [1, 5]]);
  p.fR = [-52 * r + 10 * c, 0, 0]; p.fR2 = [50 * r, 0, 0]; p.fL = [-36 * r + 10 * c, 0, 0]; p.fL2 = [44 * r, 0, 0]; p.bR = [22 * r, 0, 0]; p.bL = [26 * r, 0, 0]; p.tail = [30 * r, 0, 0];
  return p;
}
function topple(t, o = {}) {
  const k = key(t, [[0, 0], [.25, .15], [.65, 1], [.76, .94], [.86, 1]]), f = key(t, [[0, 0], [.4, 1], [1, .5]]), p = { body: [6 * f, 0, 82 * k, .2 * k, -(o.drop ?? .72) * k, 0], neck: [(o.neck || 0) + 20 * f, 0, 14 * k], head: [10 * f, 0, 0], tail: [20, 0, 0], jaw: 30 * f };
  for (const q in LEG) { p[q] = [(q[0] === 'f' ? -30 : 24) * f, 0, 0]; p[q + '2'] = [48 * f, 0, 0]; }
  p.rider = [-10, 0, 30 * k]; p.rhead = [0, 0, 20 * k]; p.wing = [40 - 60 * k, 20 * k];
  return p;
}
// --- wings ---

const flap = (p, t, amp = 1, bias = 0) => { p.wing = [bias + 34 * amp * sin(t * TAU), 0]; p.wing2 = [22 * amp * sin(t * TAU - 1.1) + 6, 0]; return p; };
function hover(t, o = {}) {
  const b = sin(t * TAU), p = { body: [-6, 0, 0, 0, -.09 * b, 0], neck: [(o.neck || 0) + 3 * b, 0, 0], head: [2 * b, 0, 0], tail: [24 + 4 * b, 0, 0], jaw: 4, rider: [2 + 2 * b, 0, 0], rhead: [0, 0, 0] };
  for (const k in LEG) { p[k] = [k[0] === 'f' ? -26 + 4 * b : 24 + 5 * b, 0, 0]; p[k + '2'] = [k[0] === 'f' ? 62 : 40, 0, 0]; }
  return flap(p, t * 1, 1, 6);
}
function glide(t, o = {}) {
  const p = hover(t, o), a = t * TAU;
  p.body = [6, 0, 0, 0, -.08 * sin(a), 0]; for (const k in LEG) { p[k] = [k[0] === 'f' ? -44 + 12 * sin(a) : 36 - 10 * sin(a), 0, 0]; p[k + '2'] = [k[0] === 'f' ? 84 : 34, 0, 0]; }
  return flap(p, t, 1.1, 4);
}
function swoop(t, o = {}) {
  const p = hover(t, o), r = key(t, [[0, 0], [.22, -1], [.42, 1], [.6, .8], [1, 0]]);
  p.body = [16 * r, 0, 0, 0, -.2 * Math.max(0, r), .3 * r]; p.neck = [(o.neck || 0) + 22 * r, 0, 0]; p.jaw = key(t, [[0, 4], [.26, 44], [.55, 40], [1, 4]]); p.wing = [r < 0 ? -38 * r : 20 * r, 0]; p.wing2 = [-10 * r, 0];
  return p;
}
// --- heroes' own moves ---

/** The free hand throws a spell while the weapon is held back. */
function spell(t, o = {}) {
  const p = stand(o.hold || 'sword', 0, o), u = key(t, [[0, 0], [.2, 1], [.34, 1], [.6, 0]]), f = key(t, [[.18, 0], [.38, 1], [.7, 1], [1, 0]]);
  p.torso = [-7 * u + 12 * f, -34 * u + 34 * f, 0]; p.head = [-4 * u, 24 * u - 26 * f, 0]; p.armL = [-30 - 30 * u - 62 * f, 0, 26 * u + 4 * f]; p.foreL = [-55 - 45 * u + 45 * f, -48 + 48 * f, 0]; p.armR = [-18 + 34 * f, 0, -16 * f]; p.aim += 26 * f;
  p.pelvis = [0, 0, 0, 0, -.05 * f, .1 * f]; p.thighL = [6 - 30 * f, 0, 5]; p.shinL = [4 + 26 * f, 0, -3]; p.thighR = [-6 + 24 * f, 0, -4]; p.cape = [6 + 22 * f, 0, 0]; p.hair = [10 * f, 0, 0];
  return p;
}
/** Both arms flung wide, head back: shouts, curses, blessings. */
function shout(t, o = {}) {
  const p = stand(o.hold || 'sword', 0, o), u = key(t, [[0, 0], [.25, 1], [.7, 1], [1, 0]]), q = u * sin(t * 60) * 1.2;
  p.torso = [-14 * u + q, 0, 0]; p.head = [-16 * u, 0, 0]; p.armR = [-40 * u - 18, 0, -62 * u]; p.foreR = [-62 + 24 * u, 0, 0]; p.armL = [-40 * u - 30, 0, 62 * u]; p.foreL = [-55 + 26 * u, -48 + 48 * u, 0]; p.aim = 38 - 40 * u; p.jaw = 34 * u;
  p.pelvis = [0, 0, 0, 0, -.05 * u, 0]; p.thighR = [-6 - 8 * u, 0, -14 * u]; p.shinR = [8 + 14 * u, 0, 0]; p.thighL = [6 - 14 * u, 0, 14 * u]; p.shinL = [4 + 16 * u, 0, 0]; p.cape = [30 * u, 0, 0];
  return p;
}
/** Up with the weapon overhead, down onto the target. */
function leap(t, o = {}) {
  const p = stand(o.hold || 'sword', 0, o), up = key(t, [[0, 0], [.18, 1], [.72, 1], [.9, 0]]), hit = key(t, [[.66, 0], [.86, 1], [1, .8]]);
  p.torso = [-12 * up + 40 * hit, 0, 0]; p.head = [-22 * hit, 0, 0]; p.armR = [-160 * up * (1 - hit) - 64 * hit - 18, 0, 14]; p.foreR = [-62 + 40 * hit, 0, 0]; p.aim = 38 - 90 * up * (1 - hit) + 72 * hit; p.armL = [-110 * up * (1 - hit) - 30, 0, 24 * up]; p.foreL = [-55, 0, 0];
  p.thighR = [-62 * up, 0, -6]; p.shinR = [84 * up, 0, 0]; p.thighL = [-28 * up - 40 * hit, 0, 6]; p.shinL = [70 * up + 44 * hit, 0, 0]; p.pelvis = [0, 0, 0, 0, -.16 * hit, 0]; p.cape = [46 * up - 10 * hit, 0, 0];
  return p;
}
/** Shoulder first behind the shield. */
function charge(t, o = {}) { const p = stride(o.hold || 'sword', (t * 2.2) % 1, { ...o, step: 46 }); p.torso = [30, 26, 0]; p.head = [-22, -20, 0]; p.armL = [-52, 0, 12]; p.foreL = [-74, -40, 0]; p.armR = [34, 0, -14]; p.cape = [44, 0, 0]; return p; }
/** Hands clasped, looking about: people of the town. */
function wait(t) { const p = stand('staff', t, { look: 1 }), b = sin(t * TAU); p.armR = [-22 + b, 0, 12]; p.foreR = [-74, 26, 0]; p.armL = [-22 + b, 0, -12]; p.foreL = [-74, -26, 0]; p.torso = [3, 5 * sin(t * TAU + 1), 0]; return p; }

// --- monsters' own moves ---

/** A corpse walks: arms out, one leg dragging, head lolling. */
function shamble(t, o = {}) {
  const a = t * TAU, p = stride('claw', t, { lean: 16, step: 20, ...o }); p.head = [-6, 8 * sin(a), 16]; p.torso = [20 + 3 * cos(a * 2), -9 * sin(a), 5 * sin(a)]; p.armR = [-66 + 7 * sin(a), 0, -6]; p.foreR = [-18, 0, 0]; p.armL = [-52 - 7 * sin(a), 0, 8]; p.foreL = [-30, 0, 0]; p.thighL[0] *= .5; p.shinL[0] = 8 + p.shinL[0] * .3; return p;
}
function sag(t, o = {}) { const b = sin(t * TAU), p = stand('claw', t, { lean: 16, ...o }); p.head = [4 + 3 * b, 12 * sin(t * TAU + 2), 18]; p.torso = [20 + 2 * b, 3 * b, 4 * b]; p.armR = [-26 + 3 * b, 0, -4]; p.foreR = [-22, 0, 0]; p.armL = [-14 - 3 * b, 0, 6]; p.foreL = [-30, 0, 0]; return p; }
/** Hooded things that drift: no legs, the shroud trails. */
function drift(t, o = {}) { const b = sin(t * TAU), go = o.go ? 1 : 0, p = stand('claw', t, { lean: 10 + 16 * go }); p.pelvis = [6 * go, 0, 2 * sin(t * TAU + 1), 0, .16 + .07 * b, 0]; p.armR = [-38 - 26 * go + 5 * b, 0, -16]; p.foreR = [-44 + 14 * go, 0, 0]; p.armL = [-30 - 30 * go - 5 * b, 0, 16]; p.foreL = [-52 + 16 * go, 0, 0]; p.tail = [10 + 22 * go + 6 * b, 6 * sin(t * TAU + 2), 0]; p.tail2 = [8 + 12 * go + 8 * sin(t * TAU - 1), 0, 0]; return flap(p, t, .5, 12); }
function driftStrike(t, o) { const p = drift(0, { go: 1 }), q = strike('claw', t, { lean: 14 }); for (const k of ['torso', 'head', 'armR', 'foreR', 'armL', 'foreL', 'jaw']) p[k] = q[k]; p.pelvis = [14 * q.pelvis[5] / .14, 0, 0, 0, .18, q.pelvis[5] * 2]; return p; }
function driftCast(t) { const p = drift(0), u = key(t, [[0, 0], [.3, 1], [.55, 1], [1, 0]]); p.armR = [-38 - 78 * u, 0, -16 - 14 * u]; p.foreR = [-44 + 34 * u, 0, 0]; p.armL = [-30 - 86 * u, 0, 16 + 14 * u]; p.foreL = [-52 + 42 * u, 0, 0]; p.torso = [10 - 16 * u, 0, 0]; p.pelvis[4] += .12 * u; p.wing = [40 * u, 0]; return p; }
function driftDie(t) { const p = drift(0), k = s01(Math.min(1, t * 1.2)); p.pelvis = [-30 * k, 40 * k, 20 * k, 0, .16 - .9 * k, -.2 * k]; p.torso = [40 * k, 0, 20 * k]; p.head = [50 * k, 0, 0]; p.armR = [-140 * k, 0, -40 * k]; p.armL = [-120 * k, 0, 50 * k]; p.tail = [60 * k, 0, 0]; return p; }
/** Rears up and spits or throws its quills. */
function rear(t, o = {}) { const p = graze(0, o), u = key(t, [[0, 0], [.3, 1], [.42, .9], [.55, -.2], [1, 0]]); p.body = [-30 * u, 0, 0, 0, .1 * Math.max(0, u), -.1 * u]; p.neck = [(o.neck || 0) - 14 * u, 0, 0]; p.jaw = 46 * Math.max(0, u); p.fR = [-40 * u, 0, 0]; p.fL = [-40 * u, 0, 0]; p.bR = [26 * u, 0, 0]; p.bL = [26 * u, 0, 0]; const w = Math.max(0, u); p.shellR = [18 * w, 26 * w, 0]; p.shellL = [18 * w, -26 * w, 0]; return p; }
/** Six legs in two tripods. */
function scuttle(t) { const a = t * TAU, p = { body: [1.5 * sin(a * 2), 3 * sin(a), 0, 0, .012 * cos(a * 2), 0], neck: [0, -4 * sin(a), 0], head: [3 * sin(a * 2), 0, 0], jaw: 12 + 10 * sin(a * 2), tail: [0, 0, 0] }; for (const [k, q] of [['fR', 0], ['mL', 0], ['bR', 0], ['fL', PI], ['mR', PI], ['bL', PI]]) { const s = k[1] === 'R' ? 1 : -1; p[k] = [-16 * sin(a + q), 22 * sin(a + q) * s, 0]; p[k + '2'] = [0, 0, -s * 22 * Math.max(0, cos(a + q))]; } return p; }
function spit(t, o = {}) { const p = stand('claw', 0, o), u = key(t, [[0, 0], [.3, 1], [.4, 1], [.52, -.5], [1, 0]]); p.torso = [(o.lean || 0) - 22 * u, 0, 0]; p.head = [-24 * u, 0, 0]; p.jaw = 44 * Math.abs(u); p.armR = [20 * u - 22, 0, -34 * u - 14]; p.armL = [20 * u - 22, 0, 34 * u + 14]; p.belly = [0, 0, 0, 0, 0, 0, 1 + .1 * u]; p.pelvis = [0, 0, 0, 0, -.04 * Math.abs(u), 0]; return p; }
function slam(t, o = {}) { const p = strike('great', t, o), u = key(t, [[0, 0], [.3, 1], [.5, 0]]); p.armL = [-160 * u - 60 * (1 - u) * Math.min(1, t * 2), 0, 10]; p.foreL = [-40, 0, 0]; p.jaw = 40 * u; return p; }

const T = (hold, attack, o = {}) => ({ idle: t => stand(hold, t, o), walk: t => stride(hold, t, o), attack: attack || (t => strike(hold, t, o)), die: t => fall(hold, t, o), stride: o.stride || 1.5 });
const Q = (o = {}) => ({ idle: t => graze(t, o), walk: t => trot(t, o), attack: t => bite(t, o), die: t => topple(t, o), stride: o.stride || 1 });
const F = attack => ({ idle: drift, walk: t => drift(t, { go: 1 }), attack: attack || driftStrike, die: driftDie, stride: 2.4 });
export const MOVES = {
  hero: { ...T('sword', null, { stride: 1.75 }), cast: spell, shout, leap, charge },
  npc: { idle: wait, walk: wait, attack: wait, die: wait, stride: 1.5 },
  scrabbler: Q({ gallop: 1, step: 34, lift: 40, drop: .16, stride: .8 }), gloomhound: Q({ gallop: 1, step: 40, neck: -8, drop: .34, stride: 1.7 }),
  quillback: { idle: t => ({ ...scuttle(0), jaw: 8 + 8 * sin(t * TAU), head: [2 * sin(t * TAU), 6 * sin(t * TAU + 1), 0] }), walk: scuttle, attack: t => ({ ...scuttle(0), ...rear(t) }), die: t => { const k = key(t, [[0, 0], [.6, 1], [.72, .94], [.85, 1]]), p = scuttle(0); p.body = [0, 0, 172 * k, 0, -.02 * k, 0]; for (const q of ['f', 'm', 'b']) for (const s of ['R', 'L']) p[q + s + '2'] = [0, 0, (s === 'R' ? -1 : 1) * 60 * k]; return p; }, stride: .7 },
  bonewalker: T('sword', null, { lean: 6, step: 30 }), bone_archer: T('bow', t => shoot(t), { lean: 6, step: 28 }), hexcaller: T('staff', t => cast(t), { step: 18, stride: 1.1 }), brute: T('sword', null, { lean: 14, step: 30, swing: .7, stride: 1.9 }), warden: T('great', null, { lean: 8, step: 30, swing: .3, stride: 1.9 }),
  rotling: { ...T('claw', t => strike('claw', t, { lean: 16 }), { lean: 14, stride: .9 }), idle: sag, walk: shamble }, wraith: F(), moonsister: F(driftCast), zealot: T('spear', null, { step: 28 }), reaver: T('sword', null, { lean: 6, step: 36 }),
  spitter: T('claw', t => spit(t, { lean: 4 }), { lean: 4, step: 22, sink: .5, stride: .8 }), thornback: T('claw', t => slam(t, { lean: 26 }), { lean: 26, step: 26, stride: 1.8 }), sheoldred: { idle: t => ({ ...stand('claw', t), ...spider(t * .5, 0) }), walk: t => ({ ...stand('claw', t), ...spider(t, 1) }), attack: t => ({ ...strike('claw', t), ...spider(0, 0) }), die: t => ({ ...fall('claw', t), ...spider(0, 0, s01(t)) }), stride: 1.6 },
};
/** Sheoldred's eight blades of legs, two and two. */
function spider(t, go, dead = 0) { const p = {}, a = t * TAU; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const q = a + i * PI * .5 + (s > 0 ? 0 : PI), k = (s > 0 ? 'legR' : 'legL') + i; p[k] = [0, 16 * go * sin(q) * s, s * ((go ? 16 : 3) * Math.max(0, cos(q)) + 34 * dead)]; p[k + '2'] = [0, 0, -s * ((go ? 20 : 3) * Math.max(0, cos(q)) + 60 * dead)]; } p.pelvis = [30 * dead, 0, 0, 0, .03 * sin(a * 2) * go + .012 * sin(a) - .9 * dead, 0]; return p; }

const D = PI / 180, HALF = { spine: 'torso', chest: 'torso' }, SHARE = { cape1: ['cape', 1], cape2: ['cape', .4], cape3: ['cape', .3] };
/** Turns the bones of `actor` towards pose p; k (0..1) is how much of the way to go. */
export function bend(actor, p, k = 1) {
  const cur = actor.cur ||= {}, arm = (p.armR?.[0] || 0) + (p.foreR?.[0] || 0) + (p.torso?.[0] || 0), armL = (p.armL?.[0] || 0) + (p.foreL?.[0] || 0) + (p.torso?.[0] || 0);
  for (const name in actor.b) {
    if (name === 'root' || name === 'weapon') continue; const b = actor.b[name]; let v = p[name], m = 1;
    if (HALF[name]) { v = p[HALF[name]]; m = .5; } else if (SHARE[name]) { v = p[SHARE[name][0]]; m = SHARE[name][1]; }
    else if (name === 'footR' || name === 'footL') { const s = name[4], q = -((p['thigh' + s]?.[0] || 0) + (p['shin' + s]?.[0] || 0)) * .62 - (p.pelvis?.[0] || 0) * .4; v = [Math.max(-34, Math.min(46, q)), 0, 0]; }
    else if (name === 'wingR' || name === 'wingL' || name === 'wingR2' || name === 'wingL2') { const s = name[4] === 'R' ? 1 : -1, q = (name[5] ? p.wing2 : p.wing) || [0, 0]; v = [0, s * -(q[1] || 0), -s * q[0]]; }
    if (typeof v === 'number') v = [v, 0, 0]; const c = cur[name] ||= [0, 0, 0, 0, 0, 0, 1];
    for (let i = 0; i < 6; i++) c[i] += ((v?.[i] || 0) * (i < 3 ? m : 1) - c[i]) * k; c[6] += ((v?.[6] || 1) - c[6]) * k;
    b.rotation.set(c[0] * D, c[1] * D, c[2] * D, 'YXZ'); b.position.set(b.rest.x + c[3], b.rest.y + c[4], b.rest.z + c[5]); if (c[6] !== 1) b.scale.setScalar(c[6]);
  }
  const held = actor.weapon || actor.b.weapon; if (held) { actor.aim = (actor.aim ?? 0) + ((p.aim ?? 30) - arm - (actor.aim ?? 0)) * k; held.rotation.x = actor.aim * D; if (actor.weapon) held.rotation.z = .5 * Math.max(0, 1 - Math.abs(actor.aim + arm - 44) / 70); }
  if (actor.shield) { actor.sh = (actor.sh ?? 0) + (-armL * .8 - (actor.sh ?? 0)) * k; actor.shield.rotation.x = actor.sh * D; }
}

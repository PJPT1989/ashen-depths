#!/usr/bin/env python3
"""Paints the ground and walls: python3 tools/gen_textures.py  (needs numpy, scipy, Pillow)

Each layer is a height field and a colour picture; normals and hollows come from the height. The
layers are stacked in one tall picture that becomes a texture array (src/world.js names them):
  ground_a.webp colour, ground_n.webp normal x, y, height (for blending one ground into the next).
detail_a/n.webp, the surfaces of the models, come from Planeswalker Arena's tools/gen_textures.py.
"""
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/assets/textures/")
N = 512
Y, X = np.mgrid[0:N, 0:N] / N


def noise(freq, octaves=4, gain=.5, seed=0, stretch=(1, 1)):
    """Tileable smooth noise, about -1..1."""
    r = np.random.RandomState(seed)
    f = np.hypot(np.fft.fftfreq(N, 1 / N)[:, None] / stretch[1], np.fft.fftfreq(N, 1 / N)[None] / stretch[0])
    amp = np.zeros_like(f)
    for o in range(octaves):
        c = freq * 2 ** o
        amp += gain ** o * np.exp(-((f - c) / (c * .45 + .5)) ** 2) / c
    amp[0, 0] = 0
    z = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * amp).real
    return z / (np.abs(z).max() * .75)


def cells(n, seed=0, jitter=.9, grid=None):
    """Tileable Voronoi: distance to nearest, to second nearest, and the nearest cell's number."""
    r = np.random.RandomState(seed)
    gx, gy = grid or (n, n)
    px = (np.arange(gx)[None] + .5 + (r.rand(gy, gx) - .5) * jitter) / gx
    py = (np.arange(gy)[:, None] + .5 + (r.rand(gy, gx) - .5) * jitter) / gy
    from scipy.spatial import cKDTree
    P = np.stack([px.ravel(), py.ravel()], 1)
    A = np.concatenate([P + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    d, k = cKDTree(A).query(np.stack([X.ravel(), Y.ravel()], 1), 2)
    return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (k[:, 0] % len(P)).reshape(N, N)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def normal(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * N / 256
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * N / 256
    n = np.stack([-gx, gy, np.ones_like(h)], 2)
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def hollow(h, r=9, k=2.5):
    """Darkens what lies lower than its surroundings."""
    return np.clip(1 + (h - nd.gaussian_filter(h, r, mode="wrap")) * k, .35, 1.25)


def bricks(rows, cols, gap, seed, shift=.5, vary=.0):
    """Courses of blocks: height 0..1, block number, position inside."""
    r = np.random.RandomState(seed)
    row = np.floor(Y * rows).astype(int)
    off = (row % 2) * shift + r.rand(rows)[row] * vary
    u = X * cols + off
    col = np.floor(u).astype(int) % cols
    fu, fv = u % 1, Y * rows % 1
    ex = np.minimum(fu, 1 - fu) / cols * N
    ey = np.minimum(fv, 1 - fv) / rows * N
    e = np.minimum(ex, ey) + noise(24, 3, seed=seed + 5) * gap * .5
    return smooth(gap * .4, gap * 1.6, e), row * cols + col, fu, fv


def rnd(ids, lo, hi, seed):
    return (np.random.RandomState(seed).rand(ids.max() + 1) * (hi - lo) + lo)[ids]


def ground_layers():
    fine, mid, big = noise(70, 3, .7, 101), noise(18, 4, .6, 102), noise(4, 4, .55, 103)
    L = {}

    def put(name, h, col, strength, k=1.6):
        h = (h - h.min()) / (h.max() - h.min())
        n = normal(h, strength)
        L[name] = (np.clip(col * hollow(h, 7, k)[..., None], 0, 1), np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, h], 2))
    mix = lambda a, b, t: np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]

    def blades(seed, count, length, lo, hi, base):
        """Thousands of short strokes, wrapped round the edges."""
        S = 2
        im = Image.new("RGB", (N * S, N * S), tuple(int(c * 255) for c in base))
        hm = Image.new("L", (N * S, N * S), 40)
        d, e = ImageDraw.Draw(im), ImageDraw.Draw(hm)
        r = np.random.RandomState(seed)
        for i in range(count):
            x, y = r.rand(2) * N * S
            a = -1.57 + r.normal(0, .9)
            l = length * S * r.uniform(.6, 1.3)
            t = np.clip(i / count * .7 + r.rand() * .3, 0, 1)
            c = tuple(int(255 * v) for v in (np.array(lo) * (1 - t) + np.array(hi) * t) * r.uniform(.85, 1.12))
            x2, y2 = x + np.cos(a) * l, y + np.sin(a) * l
            for ox in (0, -N * S, N * S):
                for oy in (0, -N * S, N * S):
                    if -60 < x + ox < N * S + 60 and -60 < y + oy < N * S + 60:
                        d.line([(x + ox, y + oy), (x2 + ox, y2 + oy)], fill=c, width=int(S * 1.6))
                        e.line([(x + ox, y + oy), (x2 + ox, y2 + oy)], fill=int(70 + 170 * t), width=int(S * 1.6))
        f = lambda q: np.asarray(q.resize((N, N), Image.BOX), float) / 255
        return f(im), f(hm)

    def pebbles(seed, grid, amount, size=.32):
        d1, d2, k = cells(0, seed, 1, (grid, grid))
        return smooth(size / grid, 0, d1 - rnd(k, -.004, .012, seed + 1)) * (rnd(k, 0, 1, seed + 2) > amount), k

    # bog: matted grass and moss over black peat
    c, h = blades(1, 15000, 15, (.13, .16, .07), (.38, .38, .17), (.10, .10, .06))
    wet = smooth(.1, .7, big * .7 + mid * .5)
    put("bog", h * (1 - wet * .7) + mid * .15, c * (1 + big * .2 + mid * .1)[..., None] * (1 - wet[..., None] * .55) + wet[..., None] * .55 * np.array((.10, .09, .065)), 2.4, 1.2)
    # mud: churned earth, ruts and stones
    p, k = pebbles(111, 22, .62)
    lump = np.abs(noise(12, 4, .6, 112))
    put("mud", lump * .5 + mid * .25 + p * .4 + fine * .05, mix((.155, .115, .08), (.34, .26, .185), smooth(-.5, .9, big * .5 + mid * .4 + lump * .6)) * (1 + fine * .1)[..., None] * (1 - p[..., None]) + p[..., None] * rnd(k, .26, .42, 113)[..., None] * np.array([1, .95, .87]), 3.0)
    # heath: dry grass gone to straw
    c, h = blades(2, 13000, 17, (.24, .19, .10), (.52, .43, .24), (.17, .13, .08))
    put("heath", h + mid * .12, c * (1 + big * .22)[..., None], 2.3, 1.1)
    # cobble: a street sunk into the mire
    d1, d2, k = cells(0, 211, .55, (13, 13))
    f = smooth(.003, .02, d2 - d1)
    dome = np.clip(1 - (d1 * 13) ** 2 * 1.4, 0, 1)
    moss = smooth(.1, .8, mid * .7 + big * .6) * (1 - f * .6)
    put("cobble", f * (.4 + dome * .4 + rnd(k, 0, .2, 212)) + mid * .06, (mix((.10, .09, .07), (.37, .35, .33), f) * (rnd(k, .68, 1.18, 213) + mid * .1)[..., None]) * (1 - moss[..., None] * .5) + moss[..., None] * .5 * np.array((.17, .19, .09)), 3.8)
    # cave: rock worn smooth, cracked, wet in the hollows
    ridge = np.abs(noise(7, 5, .55, 221))
    crack = smooth(.0, .035, ridge)
    p, k = pebbles(222, 18, .75)
    put("cave", crack * .4 + mid * .3 + big * .3 + p * .22, mix((.10, .095, .09), (.33, .31, .285), smooth(-.6, .9, big * .5 + mid * .5)) * (.55 + .45 * crack + fine * .09)[..., None] * (1 - p[..., None] * .8) + p[..., None] * .8 * rnd(k, .22, .38, 223)[..., None], 3.4)
    # crypt: large worn slabs, some broken
    h, k, fu, fv = bricks(4, 4, 4, 231, .5, .3)
    d1, d2, kk = cells(0, 232, 1, (6, 6))
    br = 1 - (1 - smooth(.0, .008, d2 - d1)) * (rnd(k, 0, 1, 233) > .62)
    put("crypt", h * br * (.8 + rnd(k, 0, .14, 234)) + mid * .06 + fine * .02, mix((.075, .07, .065), (.36, .345, .32), h * br) * (rnd(k, .74, 1.12, 235) + mid * .12 + big * .1)[..., None], 3.2)
    # flags: the abbey's squares, two stones by turns, a cut line within each
    h, k, fu, fv = bricks(4, 4, 3, 241, 0)
    sq = (np.floor(X * 4) + np.floor(Y * 4)) % 2
    e = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv))
    line = 1 - smooth(.012, .02, np.abs(e - .12)) * 1.0
    put("flags", h * (.85 + rnd(k, 0, .1, 242)) - line * .12 + mid * .04, mix((.07, .06, .065), (.40, .37, .36), h) * (np.where(sq > 0, 1.08, .62) * rnd(k, .86, 1.08, 243) + mid * .1 + big * .1 - line * .14)[..., None], 2.8)
    # wall: courses of hewn stone
    h, k, fu, fv = bricks(8, 4, 4, 251, .5, .35)
    chip = smooth(-.2, .7, noise(11, 4, .6, 252))
    moss = smooth(.35, .95, mid * .6 + big * .7)
    put("wall", h * (.65 + rnd(k, 0, .3, 253)) + chip * .12 + mid * .08, (mix((.07, .065, .06), (.38, .355, .325), h) * (rnd(k, .68, 1.18, 254) + mid * .14)[..., None]) * (1 - moss[..., None] * .4) + moss[..., None] * .4 * np.array((.14, .16, .08)), 4)
    # rock: broken faces
    d1, d2, k = cells(0, 261, 1, (6, 9))
    e1, e2, kk = cells(0, 262, 1, (15, 19))
    put("rock", smooth(0, .06, d2 - d1) * (.45 + rnd(k, 0, .4, 263)) + smooth(0, .03, e2 - e1) * rnd(kk, .05, .22, 264) + mid * .25 + fine * .06, np.array((.33, .31, .285)) * (rnd(k, .72, 1.2, 265) * rnd(kk, .88, 1.1, 266) + mid * .16)[..., None], 4)
    # sinew: what Phyrexia grows over stone, for the deepest halls
    d1, d2, k = cells(0, 271, .85, (7, 7))
    seam = smooth(.03, .004, d2 - d1 + noise(20, 3, seed=273) * .008)
    vein = np.abs(noise(9, 4, seed=274))
    put("sinew", (1 - seam) * (.6 + rnd(k, 0, .25, 275)) + vein * .2 + mid * .1, mix((.25, .235, .25), (.24, .06, .055), np.clip(seam + smooth(.08, 0, vein) * .7, 0, 1)) * (rnd(k, .6, 1.15, 276) + mid * .14)[..., None], 3.6)
    # leaves: what lies under the trees
    im = Image.new("RGB", (N * 2, N * 2), (28, 22, 15)); hm = Image.new("L", (N * 2, N * 2), 30); d, q = ImageDraw.Draw(im), ImageDraw.Draw(hm); r = np.random.RandomState(9)
    for i in range(5200):
        x, y, a, s = r.rand() * N * 2, r.rand() * N * 2, r.rand() * 6.28, r.uniform(7, 15); t = i / 5200; c = np.array(((92, 62, 30), (70, 58, 30), (56, 40, 26), (104, 78, 40))[r.randint(4)]) * (.45 + .65 * t)
        pts = [(x + np.cos(a + u) * s * v, y + np.sin(a + u) * s * v) for u, v in ((0, 1), (.7, .55), (2.2, .5), (3.14, .8), (4.1, .5), (5.6, .55))]
        for ox in (0, -N * 2, N * 2):
            for oy in (0, -N * 2, N * 2):
                if -20 < x + ox < N * 2 + 20 and -20 < y + oy < N * 2 + 20:
                    P = [(p + ox, z + oy) for p, z in pts]; d.polygon(P, tuple(int(v) for v in c)); q.polygon(P, int(60 + 180 * t))
    f = lambda z: np.asarray(z.resize((N, N), Image.BOX), float) / 255
    put("litter", f(hm) + mid * .1, f(im) * (1 + big * .2)[..., None], 2.4, 1.2)
    return L


def stack(L, name):
    for i, s in enumerate("an"):
        im = Image.fromarray((np.concatenate([v[i] for v in L.values()]) * 255).round().astype(np.uint8))
        im.save(OUT + f"{name}_{s}.webp", quality=88 if s == "a" else 90, method=4)
    print(name, list(L), [os.path.getsize(OUT + f"{name}_{s}.webp") // 1024 for s in "an"], "KB")


if __name__ == "__main__":
    stack(ground_layers(), "ground")

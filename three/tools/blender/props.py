"""Everything that stands or lies about: trees, stones, tents, gates, loot. python3 props.py [name ...]
One tile is one metre. Gates face +z (the side the hero comes from)."""
import math
import random

import numpy as np

from actor_kit import GLOW, S2, TEAM, TEAMGLOW, cos, run, sin
from monsters import curve, glow, mats


def world(m, **k):
    mats(m, rockm=("#6c6a66", "rock", .85), rockd=("#4b4a49", "rock", .9), moss=("#56603a", "thatch", .95), stone=("#8b867c", "rubble", .85), slab=("#9a958b", "rock", .8), bark=("#5b4a3b", "bark", .9), dbark=("#6e665c", "bark", .92), leaf=("#5f6b38", "thatch", .8), leafd=("#3d4a2a", "thatch", .85),
         log=("#7a5e42", "bark", .9), plank=("#6f5236", "planks", .85), canvas=("#8d7f63", "cloth", .95), canvasd=("#5f5341", "cloth", .95), rope=("#a08a60", "cloth", .95), straw=("#b3954d", "thatch", .95), ember=glow("#ff6a1a"), rune=glow("#6ac8ff"), cloth=("#6b1f22", "cloth", .9), **k)
    return random.Random(sum(map(ord, m.name)) * 7)


def blob(m, r, c, R, mat, k=1.0):
    m.rock(c, R, mat, .28, 2, (r.uniform(.9, 1.2), r.uniform(.7, .95) * k, r.uniform(.9, 1.2)))


def limb(m, r, a, d, L, w, mat, depth, tips, droop=0.0):
    """A bough that forks until it is a twig."""
    a, d = np.array(a, float), np.array(d, float); d /= np.linalg.norm(d); pts = [a]; k = np.array([r.uniform(-1, 1) for _ in range(3)]) * .35
    for i in range(3):
        d = d + k * .5 + np.array((0, -droop, 0)); d /= np.linalg.norm(d); pts.append(pts[-1] + d * L / 3); k = np.array([r.uniform(-1, 1) for _ in range(3)]) * .5
    m.tube([tuple(p) for p in pts], [w, w * .82, w * .66, w * .5 if depth else .004], mat, max(4, 9 - 2 * (3 - depth)) if depth < 3 else 9)
    if depth == 0:
        tips.append((pts[-1], d)); return
    for i in range(2 + (depth > 1 and r.random() < .6)):
        e = d + np.array((r.uniform(-1, 1), r.uniform(-.25, .7), r.uniform(-1, 1))) * .9; limb(m, r, pts[-1] if i else pts[2], e, L * r.uniform(.55, .8), w * .5, mat, depth - 1, tips, droop)


def roots(m, r, w, mat, n=6, R=.7):
    for i in range(n):
        a = i * 360 / n + r.uniform(-20, 20); q = R * r.uniform(.7, 1.1); m.tube([(w * .5 * sin(a), .32, w * .5 * cos(a)), (q * .5 * sin(a + 8), .09, q * .5 * cos(a + 8)), (q * sin(a), -.06, q * cos(a))], [w * .55, w * .4, w * .12], mat, 7)


def willow(m, h=3.6, lean=.3):
    r = world(m); m.tube([(0, -.15, 0), (.04, .4, 0), (lean * .6, h * .3, .05), (lean, h * .52, 0)], [.36, .24, .2, .17], "bark", 11); roots(m, r, .28, "bark"); tips = []
    for i in range(6):
        a = i * 60 + r.uniform(-15, 15); limb(m, r, (lean, h * (.44 + .03 * (i % 3)), 0), (sin(a), .9 if i % 2 else 1.4, cos(a)), h * .27, .095, "bark", 1, tips)
    for p, d in tips:                                     # curtains of leaves
        for j in range(8):
            a = math.degrees(math.atan2(p[0] - lean, p[2])) + r.uniform(-60, 60); q = r.uniform(.12, .42); L = r.uniform(1.0, 2.1) * h / 3.6; s = p + (r.uniform(-.2, .2), r.uniform(-.05, .15), r.uniform(-.2, .2)); w = r.uniform(.03, .06); mt = ("leaf", "leafd", "leaf", "moss")[r.randrange(4)]
            m.lock([tuple(s), tuple(s + (q * sin(a) * .7, -.02, q * cos(a) * .7)), tuple(s + (q * sin(a), -L * .45, q * cos(a))), tuple(s + (q * sin(a) * .95, -L, q * cos(a) * .95))], w, mt, .28, 5, (sin(a), 0, cos(a)))
    return {"ao": .8, "lod": .35}


def deadtree(m, h=3.2, lean=.2, n=5):
    r = world(m); m.tube([(0, -.15, 0), (.02, .35, .02), (lean * .4, h * .28, -.04), (lean, h * .56, .03), (lean * .8, h * .78, 0)], [.3, .19, .15, .115, .05], "dbark", 10); roots(m, r, .22, "dbark", 5, .6); tips = []
    for i in range(n):
        a = i * 137 + r.uniform(-20, 20); y = h * (.4 + .36 * i / n); limb(m, r, (lean * (.6 + .3 * i / n), y, 0), (sin(a), .75, cos(a)), h * .3 * (1 - .35 * i / n), .062, "dbark", 2, tips)
    if n > 4:
        for p, d in tips[::7]:
            m.lock([tuple(p), tuple(p + (0, -.25, 0)), tuple(p + (.03, -.6, 0))], .035, "moss", .4, 4)
    return {"ao": .8, "lod": .3}


def pine(m, h=4.4):
    r = world(m, needle=("#2c3f2c", "thatch", .85), needled=("#20301f", "thatch", .9)); m.tube([(0, -.1, 0), (.03, h * .4, 0), (0, h, 0)], [.17, .11, .015], "bark", 8); roots(m, r, .16, "bark", 5, .45)
    for k in range(9):
        y = h * (.24 + .083 * k); R = (1.15 - .112 * k) * h / 4.4
        for i in range(7):
            a = i * 51.4 + k * 23 + r.uniform(-8, 8); q = R * r.uniform(.8, 1.1); m.lock([(0, y + .12, 0), (q * .35 * sin(a), y + .1, q * .35 * cos(a)), (q * .75 * sin(a), y - .06, q * .75 * cos(a)), (q * sin(a), y - .24 * R, q * cos(a))], .17 * R + .06, "needle" if (i + k) % 3 else "needled", .3, 5, (0, 1, 0))
    return {"ao": .8, "lod": .4}


def rock(m, n):
    r = world(m)
    if n == 0:
        blob(m, r, (0, .34, 0), .56, "rockm", 1.1); blob(m, r, (.36, .14, .3), .27, "rockd"); blob(m, r, (-.38, .1, .26), .2, "rockm")
    elif n == 1:
        blob(m, r, (-.12, .5, -.08), .5, "rockm", 1.6); blob(m, r, (.26, .26, .16), .4, "rockd", 1.2); blob(m, r, (-.32, .1, .36), .2, "rockm")
    else:
        blob(m, r, (.0, .22, .0), .52, "rockd", .8); blob(m, r, (.1, .48, -.12), .36, "rockm", .9); blob(m, r, (.42, .08, -.2), .17, "rockm"); blob(m, r, (-.34, .1, .3), .22, "rockd")
    for i in range(7):
        a = r.uniform(0, 360); q = r.uniform(.2, .46); m.rock((q * sin(a), .52 - q * .55 + .05, q * cos(a)), r.uniform(.1, .17), "moss", .3, 1, (1.3, .35, 1.3))
    return {"ao": .6, "lod": .35, "full": .7}


def reeds(m):
    r = world(m, reed=("#7a7d42", "thatch", .85), head_=("#4a3020", "bark", .9))
    for i in range(34):
        a = r.uniform(0, 360); q = .44 * r.random() ** .6; h = r.uniform(.5, 1.25); l = r.uniform(.05, .32); x, z = q * sin(a), q * cos(a); m.lock([(x, -.03, z), (x + l * .2 * sin(a), h * .5, z + l * .2 * cos(a)), (x + l * sin(a), h, z + l * cos(a))], r.uniform(.016, .028), ("reed", "leaf", "leafd")[i % 3], .35, 4)
        if i % 6 == 0:
            m.tube([(x, 0, z), (x, h + .25, z)], .007, "reed", 4); m.tube([(x, h + .08, z), (x, h + .27, z)], .024, "head_", 6)
    return {"ao": .5, "lod": .5}


def bush(m):
    r = world(m)
    for i in range(46):
        a, e = r.uniform(0, 360), r.uniform(10, 85); L = r.uniform(.35, .62); d = np.array((sin(a) * cos(e), sin(e) * .9, cos(a) * cos(e))); m.lock([(0, .03, 0), tuple(d * L * .5), tuple(d * L + (0, -.05, 0))], r.uniform(.05, .085), ("leaf", "leafd", "moss")[i % 3], .3, 4)
    return {"ao": .4, "lod": .4}


def stump(m):
    r = world(m, ring=("#a58a62", "rock", .85)); m.lathe((0, 0, 0), [(.4, -.08), (.27, .1), (.24, .4), (.22, .43), (0, .44)], "bark", 14); m.lathe((0, .42, 0), [(0, .032), (.2, .028), (.215, .015)], "ring", 14); roots(m, r, .24, "bark", 6, .62)
    m.poly([(-.05, 0), (.0, .26), (.05, .03)], .07, "ring", "z", (.13, .42, -.08), .01); return {"ao": .5}


def hay(m):
    r = world(m); m.lathe((0, 0, 0), [(0, 1.12), (.12, 1.02), (.34, .72), (.46, .34), (.48, 0)], "straw", 16)
    for i in range(60):
        a = r.uniform(0, 360); t = r.random(); y = 1.0 - .95 * t; q = float(np.interp(y, (0, .34, .72, 1.02), (.48, .46, .34, .12))); m.lock([(q * sin(a), y, q * cos(a)), ((q + .05) * sin(a + 9), y - .1, (q + .05) * cos(a + 9)), ((q + .07) * sin(a + 16), y - .27, (q + .07) * cos(a + 16))], .022, "straw", .4, 4)
    m.tube([(0, .9, 0), (.03, 1.45, .02)], .022, "log", 6); return {"ao": .5}


def fence(m):
    """Runs along x, one tile."""
    r = world(m)
    for x in (-.45, .1):
        m.tube([(x, -.1, 0), (x + r.uniform(-.03, .03), .5, 0), (x + r.uniform(-.05, .05), .98 + r.uniform(-.08, .1), r.uniform(-.04, .04))], [.055, .05, .035], "log", 7)
    for y in (.38, .74):
        m.tube([(-.55, y + r.uniform(-.05, .05), .05), (0, y, .055), (.55, y + r.uniform(-.06, .06), .05)], [.032, .038, .03], "dbark", 6)
    return {"ao": .4}


def grave(m, n):
    r = world(m); m.ball((0, -.02, .38), (.27, .13, .42), "rockd", 12, 6) if n < 3 else None
    with m.at((0, 0, 0), (r.uniform(-7, 5), 0, r.uniform(-8, 8))):
        if n == 0:
            m.poly([(-.23, -.1), (-.23, .52), (-.19, .68), (-.1, .78), (0, .81), (.1, .78), (.19, .68), (.23, .52), (.23, -.1)], .13, "slab", "z", (0, 0, -.06), .02); m.poly([(-.03, .3), (-.03, .5), (-.1, .5), (-.1, .56), (-.03, .56), (-.03, .66), (.03, .66), (.03, .56), (.1, .56), (.1, .5), (.03, .5), (.03, .3)], .03, "rockd", "z", (0, 0, .005), .004)
        elif n == 1:
            m.box((0, .45, -.05), (.13, 1.1, .11), "slab", .02); m.box((0, .7, -.05), (.52, .13, .11), "slab", .02); m.lathe((0, .7, -.05), [(.16, -.03), (.21, -.03), (.21, .03), (.16, .03), (.16, -.03)], "slab", 18, "z"); m.box((0, .02, -.05), (.42, .16, .3), "stone", .03)
        else:
            m.box((0, .12, -.05), (.5, .3, .36), "stone", .03); m.box((0, .3, -.05), (.42, .1, .3), "slab", .02); m.box((0, .7, -.05), (.26, .75, .22), "slab", .02, (0, 0, 0), .72); m.lathe((0, 1.07, -.05), [(.13, 0), (.0, .16)], "slab", 4, start=45)
    for i in range(4):
        m.rock((r.uniform(-.3, .3), .02, r.uniform(-.1, .1)), .1, "moss", .3, 1, (1.4, .4, 1.2))
    return {"ao": .4}


def menhir(m, n):
    r = world(m); h = (2.1, 1.75)[n]; W = (.3, .36)[n]
    m.loft([((0, -.15, 0), W * 1.05, .25), ((.02, h * .25, 0), W * 1.0, .25), ((.0, h * .6, .02), W * .9, .22), ((-.03, h * .88, .02), W * .74, .18), ((-.05, h, .02), W * .4, .1)], "slab", 11, 3.2)
    for k, (x, y) in enumerate(((-.05, .75), (.03, 1.05), (-.02, 1.33))[:3 - n]):
        z = .235 - .02 * k; m.tube([(x - .06, y - .08, z), (x, y + .08, z), (x + .06, y - .06, z)], .0085, "rune", 5); m.tube([(x, y + .08, z), (x, y - .1, z)], .0085, "rune", 5)
    for i in range(6):
        m.rock((r.uniform(-.35, .35), .03, r.uniform(-.28, .28)), .13, "moss" if i % 2 else "rockm", .3, 1, (1.3, .5, 1.2))
    return {"ao": .7, "deg": 35}


def pillar(m, n):
    r = world(m); m.box((0, .1, 0), (.84, .22, .84), "slab", .03); m.box((0, .27, 0), (.7, .14, .7), "slab", .03); h = (2.5, 1.15)[n]
    P = [(.3, .33), (.3, .38), (.255, .45), (.25, h * .5 + .2), (.24, h)]; m.lathe((0, 0, 0), P + ([(0, h + .02)] if not n else []), "slab", 16)
    for i in range(12):
        a = i * 30 + 15; m.tube([(.252 * sin(a), .5, .252 * cos(a)), (.242 * sin(a), h - .06, .242 * cos(a))], .021, "stone", 5)
    if n:
        m.rock((.02, h, 0), .24, "slab", .4, 2, (1, .5, 1)); m.lathe((.42, .16, .34), [(.2, -.2), (.2, .2), (0, .22)], "slab", 12, "x", (0, 50, 0))
        for i in range(6):
            a = r.uniform(0, 360); m.rock((.55 * sin(a), .05, .55 * cos(a)), r.uniform(.06, .14), "slab", .3, 1)
    else:
        m.lathe((0, h, 0), [(.24, 0), (.28, .04), (.27, .08), (.36, .22), (.36, .26)], "slab", 16); m.box((0, h + .34, 0), (.8, .18, .8), "slab", .03)
    return {"ao": .7, "deg": 40}


def gallows(m):
    world(m); m.tube([(-.3, -.1, 0), (-.28, 1.5, 0), (-.3, 2.75, 0)], [.085, .075, .065], "log", 8); m.tube([(-.42, 2.62, 0), (.6, 2.7, 0)], [.06, .05], "log", 7); m.tube([(-.29, 2.0, 0), (.12, 2.66, 0)], .04, "log", 6); m.tube([(.45, 2.7, 0), (.45, 2.05, 0)], .012, "rope", 5)
    for k in range(6):                                    # an iron cage and what is left in it
        a = k * 60; m.tube([(.45, 2.05, 0), (.45 + .2 * sin(a), 1.85, .2 * cos(a)), (.45 + .22 * sin(a), 1.3, .22 * cos(a)), (.45 + .08 * sin(a), 1.05, .08 * cos(a))], .011, "rust", 5)
    for y in (1.8, 1.55, 1.3):
        m.tube([(.45 + .215 * sin(a), y, .215 * cos(a)) for a in range(0, 361, 30)], .011, "rust", 5)
    m.ball((.45, 1.68, .02), (.065, .08, .075), "bone_", 10, 8); m.tube([(.45, 1.6, 0), (.46, 1.3, -.02)], .022, "bone_", 6)
    for k in range(4):
        m.tube([(.37, 1.52 - .055 * k, 0), (.45, 1.52 - .055 * k, .09), (.53, 1.52 - .055 * k, 0)], .012, "bone_", 5)
    for i in range(4):
        m.rock((-.3 + .16 * cos(i * 90), .04, .16 * sin(i * 90)), .11, "rockm", .3, 1)
    return {"ao": .7}


def tent(m, n):
    """Canvas over a ridge pole, open at +z."""
    r = world(m, lamp=glow("#ffae52")); W, H, L = (1.15, 1.75, 1.35) if n == 0 else (1.3, 2.05, 1.2); c, d = ("canvas", "canvasd") if n == 0 else ("canvasd", "cloth")
    for s in S2:
        rows = []
        for t in np.linspace(0, 1, 9):                    # from ridge to ground, sagging
            rows.append([(s * W * t ** (.92), H * (1 - t) - .16 * math.sin(math.pi * t) + .035 * math.sin(u * 9 + t * 4) * t, -L + 2 * L * u) for u in np.linspace(0, 1, 13)])
        m.sheet(rows, c, .02); m.sheet([[tuple(np.array(p) + (s * .012, .012, 0)) for p in q] for q in (rows[6], rows[7])], d, .02)
        for u in (0, .33, .66, 1):
            z = -L + 2 * L * u; m.tube([(s * W * .96, .1, z), (s * (W + .34), -.02, z)], .009, "rope", 4); m.tube([(s * (W + .34), -.06, z), (s * (W + .3), .13, z)], .022, "log", 5)
        m.sheet([[(s * W * t * (1 - .55 * k * (1 - t * .3)) + s * .02, H * (1 - t) * (1 - .02 * k) - .05, L + .02 + .13 * k * math.sin(math.pi * t)) for k in np.linspace(0, 1, 5)] for t in np.linspace(0, 1, 9)], c, .015)      # flaps drawn aside
    m.sheet([[(x * W * t, H * (1 - t) - .05, -L + .04) for x in np.linspace(-1, 1, 7)] for t in np.linspace(.02, 1, 7)], c, .015)
    m.tube([(0, H + .02, -L - .15), (0, H - .03, 0), (0, H + .02, L + .2)], .035, "log", 7); m.tube([(0, 0, L + .02), (0, H + .22, L + .02)], .035, "log", 7); m.tube([(0, H - .08, L + .1), (0, H - .28, L + .1)], .006, "rope", 4); m.lathe((0, H - .42, L + .1), [(0, 0), (.05, .01), (.055, .1), (.03, .14), (0, .15)], "lamp", 9)
    m.box((-.4, .06, .1), (.6, .12, 1.4), "cloth", .04); m.box((.5, .16, -.4), (.42, .34, .42), "plank", .02); m.points["lamp"] = (0, H - .35, L + .1)
    return {"ao": .9, "lod": .3}


def firepit(m):
    r = world(m)
    for i in range(11):
        a = i * 32.7; m.rock((.42 * sin(a), .07, .42 * cos(a)), r.uniform(.1, .14), "rockm", .3, 2, (1, .8, 1))
    for i in range(7):
        a = i * 51; m.tube([(.33 * sin(a), .05, .33 * cos(a)), (.04 * sin(a), .3 + .03 * (i % 3), .04 * cos(a))], [.045, .035], "dleather", 7)
    for i in range(14):
        a = r.uniform(0, 360); q = r.uniform(0, .27); m.rock((q * sin(a), .04, q * cos(a)), r.uniform(.03, .06), "ember", .3, 1)
    m.points["fire"] = (0, .2, 0); return {"ao": .4}


def brazier(m):
    world(m)
    for k in range(3):
        a = k * 120; m.tube([(.24 * sin(a), 0, .24 * cos(a)), (.09 * sin(a), .5, .09 * cos(a)), (.22 * sin(a), .95, .22 * cos(a))], .022, "iron", 7)
    m.lathe((0, .82, 0), [(0, 0), (.14, .02), (.24, .12), (.27, .22), (.245, .22), (.2, .12), (0, .1)], "iron", 16); m.tube([(.12 * sin(a), .5, .12 * cos(a)) for a in range(0, 361, 30)], .013, "iron", 5)
    r = random.Random(1)
    for i in range(12):
        a = r.uniform(0, 360); q = r.uniform(0, .18); m.rock((q * sin(a), .98, q * cos(a)), .055, "ember" if i % 3 else "black", .3, 1)
    m.points["fire"] = (0, 1.05, 0); return {"ao": .4}


def sconce(m):
    """Fixed to a wall behind it (-z)."""
    world(m); m.box((0, 1.6, .02), (.1, .3, .04), "iron", .01); m.tube([(0, 1.5, .03), (0, 1.48, .14), (0, 1.6, .2)], .018, "iron", 6); m.lathe((0, 1.6, .2), [(.03, 0), (.06, .08), (.075, .1), (.06, .1)], "iron", 10); m.tube([(0, 1.6, .2), (0, 1.86, .22)], [.024, .03], "log", 7); m.ball((0, 1.88, .22), .04, "ember", 8, 6); m.points["fire"] = (0, 1.92, .22); return {"ao": .3}


def palisade(m, n):
    r = world(m)
    for i in range(3):
        x = -.34 + .335 * i; h = 2.3 + r.uniform(-.2, .3); z = r.uniform(-.05, .05); m.lathe((x, 0, z), [(.17, -.1), (.165, h * .5), (.155, h - .22), (0, h + .12)], "log", 9, start=r.uniform(0, 40))
    for y in (.7, 1.7):
        m.tube([(-.52, y, .17), (.52, y, .17)], .045, "dbark", 6); m.tube([(-.52, y, -.17), (.52, y, -.17)], .045, "dbark", 6)
        m.tube([(-.16, y - .06, .2), (-.19, y + .06, .2)], .022, "rope", 5)
    return {"ao": .6, "deg": 35}


def ruin(m, n):
    """A tile of house wall: courses of stone, broken off at the top."""
    r = world(m); h = (2.1, 1.5, .85)[n]; y = 0; k = 0
    while y < h:
        q = .26; x = -.5
        while x < .5:
            w = min(r.uniform(.26, .46), .5 - x) if .5 - x > .34 else .5 - x
            if y < h - .5 or r.random() < .75:
                m.box((x + w / 2, y + q / 2, 0), (w - .012, q - .012, 1.0 - r.uniform(0, .05)), "slab" if r.random() < .35 else "stone", .03, (0, 0, r.uniform(-1, 1)))
            x += w
        y += q
    for i in range(4):
        a = r.uniform(0, 360); m.rock((.62 * sin(a), .06, .62 * cos(a)), r.uniform(.08, .16), "stone", .3, 1)
    for i in range(4):
        m.rock((r.uniform(-.4, .4), h - .1, r.uniform(-.4, .4)), .17, "moss", .3, 1, (1.4, .35, 1.4))
    return {"ao": .6, "deg": 35}


def waypoint(m):
    world(m, wglow=("#ffffff", "plain", .4, 0, TEAMGLOW), dark=("#33353c", "rock", .7)); m.lathe((0, 0, 0), [(0, .1), (.86, .1), (.92, .07), (.98, 0)], "dark", 32); m.lathe((0, 0, 0), [(.7, .1), (.72, .125), (.8, .125), (.82, .1)], "slab", 32)
    for i in range(8):
        a = i * 45; m.tube([(.36 * sin(a), .108, .36 * cos(a)), (.6 * sin(a + 14), .108, .6 * cos(a + 14))], .014, "wglow", 5); m.tube([(.6 * sin(a + 14), .108, .6 * cos(a + 14)), (.6 * sin(a - 8), .108, .6 * cos(a - 8))], .01, "wglow", 5)
    m.tube([(.34 * sin(a), .108, .34 * cos(a)) for a in range(0, 361, 15)], .013, "wglow", 5)
    for i in range(4):
        a = i * 90 + 45; m.lathe((.98 * sin(a), 0, .98 * cos(a)), [(.13, 0), (.1, .08), (.075, .7), (.0, .86)], "dark", 5); m.lathe((.98 * sin(a), .5, .98 * cos(a)), [(.093, -.03), (.093, .03)], "wglow", 5)
    return {"ao": .5, "deg": 35}


def arch(m, w=1.0, h=2.5, d=.6, mat="slab", n=9):
    """Jambs and wedge stones."""
    R = w
    for s in S2:
        for k in range(5):
            m.box((s * (w + .2), h * .125 * k + h * .0625, 0), (.4 if k % 2 else .46, h * .125 - .015, d if k % 2 else d + .06), mat, .025)
    for k in range(n):
        a0 = -90 + 180 * (k + .5) / n; m.box(((R + .2) * sin(a0), h * .625 + (R + .2) * cos(a0), 0), (math.pi * (R + .2) / n - .012, .42, d + (.08 if k == n // 2 else 0)), mat, .025, (0, 0, -a0))


def gate(m):
    """A road's end: two posts with lanterns and a bar across."""
    r = world(m, lamp=glow("#ffb25a"))
    for s in S2:
        for k in range(6):
            m.box((s * 1.35, .2 + .36 * k, 0), (.62 - .025 * k, .345, .62 - .025 * k), "stone" if k % 2 else "slab", .035, (0, r.uniform(-3, 3), 0))
        m.box((s * 1.35, 2.3, 0), (.7, .12, .7), "slab", .03); m.lathe((s * 1.35, 2.36, 0), [(.3, 0), (.22, .1), (0, .5)], "slab", 4, start=45); m.tube([(s * 1.1, 1.9, .3), (s * .95, 1.95, .5)], .018, "iron", 5); m.lathe((s * .95, 1.62, .5), [(0, 0), (.07, .02), (.08, .2), (0, .3)], "lamp", 8)
        for i in range(3):
            m.rock((s * (1.35 + r.uniform(-.35, .35)), .05, r.uniform(-.4, .4)), .15, "moss", .3, 1, (1.3, .5, 1.3))
    m.tube([(-1.35, 2.62, 0), (0, 2.75, 0), (1.35, 2.62, 0)], .09, "log", 9); m.box((0, 2.42, 0), (1.3, .34, .06), "plank", .015, (0, 0, 2))
    for x in (-.45, .45):
        m.tube([(x, 2.7, 0), (x, 2.5, .02)], .01, "iron", 4)
    m.points["lampL"] = (.95, 1.75, .5); m.points["lampR"] = (-.95, 1.75, .5); return {"ao": .7, "deg": 35}


def cave(m):
    r = world(m); m.sheet([[(1.15 * u, (1.95 - .0) * math.sqrt(max(0, 1 - u * u)) * 1.0 if v == 0 else -.05, -.55) for u in np.linspace(-1, 1, 13)] for v in (0, 1)], "black", .02)
    for i in range(15):
        a = -100 + 200 * i / 14; R = 1.38 + r.uniform(-.06, .1); m.rock((R * sin(a), max(.1, 1.95 * cos(a) * .92 + .25), r.uniform(-.25, .1)), r.uniform(.42, .58), "rockm" if i % 3 else "rockd", .3, 2, (1, 1.05, 1.1))
    for i in range(12):
        a = -95 + 190 * i / 11; m.rock((1.85 * sin(a), max(.1, 2.2 * cos(a) * .8), -.6 + r.uniform(-.2, .2)), r.uniform(.5, .75), "rockd", .3, 2)
    for i in range(7):
        x = -.75 + .25 * i; m.lathe((x, 1.95 * math.sqrt(1 - (x / 1.25) ** 2) + .05, -.1), [(0, -.38 + .25 * abs(x) + r.uniform(-.1, .1)), (.07, 0)], "rockm", 6)
    for i in range(8):
        a = r.uniform(-90, 90); m.rock((1.5 * sin(a), 1.9 * cos(a) + .55, .1), .2, "moss", .3, 1, (1.5, .4, 1.2))
    return {"ao": .9, "full": .6, "lod": .25}


def door(m):
    """A church door, one leaf open on the dark."""
    world(m); arch(m, .95, 2.2, .7, "slab", 9); m.box((0, 1.4, -.3), (1.95, 2.8, .06), "black", 0)
    with m.at((-.94, 0, .1), (0, -62, 0)):
        for k in range(4):
            m.box((.12 + .235 * k, 1.12 + .1 * k * (3 - k) * .5, 0), (.225, 2.2 + .22 * k, .07), "plank", .01)
        for y in (.45, 1.7):
            m.box((.45, y, .045), (.85, .08, .025), "iron", .008)
        m.tube([(.8, 1.1, .06), (.8, 1.0, .1), (.8, .92, .06)], .014, "iron", 6)
    m.box((0, .06, .45), (2.4, .12, .5), "slab", .03); m.lathe((0, 2.95, .1), [(0, .02), (.24, .02), (.28, 0)], "slab", 16, "z"); return {"ao": .8, "deg": 35}


def stairs(m, up):
    """Down: a hole in the floor with steps (the floor leaves out a 1.6 x 2.4 m place). Up: steps to a lit archway."""
    r = world(m)
    if up:
        for k in range(8):
            m.box((0, .11 + .22 * k, .9 - .28 * k), (1.7, .22, .34 if k < 7 else .7), "slab", .025); m.box((0, .11 * k, .76 - .28 * k), (1.66, .22 * k + .01, .3), "stone", 0) if k else None
        for s in S2:
            m.box((s * 1.02, .75, -.1), (.34, 1.5, 2.3), "stone", .03); m.box((s * 1.02, 1.56, -.1), (.42, .12, 2.4), "slab", .03); m.box((s * 1.02, .95, 1.1), (.46, 1.9, .46), "slab", .035)
        with m.at((0, 1.5, -1.3)):
            arch(m, .8, 1.6, .5, "slab", 7); m.box((0, 1.0, -.2), (1.7, 2.1, .04), "black", 0)
    else:
        for k in range(8):
            m.box((0, -.11 - .24 * k, .95 - .3 * k), (1.56, .24, .32), "slab", .02)
        for s in S2:
            m.box((s * .86, -.95, 0), (.12, 2.0, 2.4), "stone", 0); m.box((s * .92, .16, -.02), (.26, .34, 2.6), "slab", .035)
        m.box((0, -.9, -1.25), (1.7, 1.9, .1), "black", 0); m.box((0, .16, -1.28), (2.1, .34, .26), "slab", .035)
        for s in S2:
            m.box((s * .92, .4, 1.2), (.36, .8, .36), "slab", .04); m.ball((s * .92, .92, 1.2), .17, "slab", 12, 8)
        m.box((0, -1.9, -.6), (1.6, .1, 1.4), "black", 0)
    return {"ao": .8, "deg": 35}


def bones(m, n):
    r = world(m)
    for i in range(9 if n else 5):
        a = r.uniform(0, 180); x, z = r.uniform(-.3, .3), r.uniform(-.3, .3); L = r.uniform(.1, .2); m.tube([(x - L * sin(a), .025, z - L * cos(a)), (x, .04 + .02 * (i % 3), z), (x + L * sin(a), .025, z + L * cos(a))], [.02, .012, .02], "bone_", 6)
    for i in range(1 + 2 * n):
        x, z = (.0, .26, -.22)[i], (.05, .15, .18)[i]; m.ball((x, .075, z), (.07, .075, .085), "bone_", 12, 8)
        for s in S2:
            m.ball((x + s * .027, .08, z + .072), (.018, .018, .014), "black", 7, 5)
    if n:
        for k in range(5):
            for s in S2:
                m.tube([(-.05, .03, -.28 + .06 * k), (-.05 + s * .1, .15, -.28 + .06 * k), (-.05 + s * .13, .02, -.27 + .06 * k)], [.012, .012, .006], "bone_", 5)
    return {"ao": .2}


def barrel(m):
    world(m); m.lathe((0, 0, 0), [(.22, 0), (.27, .2), (.285, .38), (.27, .56), (.22, .76), (.2, .76), (.2, .72), (0, .72)], "plank", 16)
    for y, q in ((.1, .254), (.25, .284), (.51, .284), (.66, .254)):
        m.lathe((0, y, 0), [(q, -.022), (q + .008, -.02), (q + .008, .02), (q, .022)], "rust", 16)
    return {"ao": .3}


def crate(m):
    world(m); m.box((0, .28, 0), (.54, .54, .54), "plank", .01)
    for a in range(4):
        with m.at((0, 0, 0), (0, a * 90, 0)):
            for x in (-.24, .24):
                m.box((x, .28, .28), (.075, .56, .03), "log", .006)
            for y in (.04, .52):
                m.box((0, y, .283), (.56, .075, .03), "log", .006)
            m.box((0, .28, .28), (.06, .62, .022), "log", .004, (0, 0, 45))
    return {"ao": .3}


def urn(m):
    world(m, clay=("#7d5a42", "plaster", .7)); m.lathe((0, 0, 0), [(.1, 0), (.12, .03), (.2, .2), (.21, .32), (.14, .46), (.09, .5), (.12, .56), (.1, .56), (.07, .5), (0, .45)], "clay", 16); m.lathe((0, .3, 0), [(.212, -.02), (.218, 0), (.212, .02)], "bone_", 16); return {"ao": .3}


def tomb(m):
    """A sarcophagus along z."""
    world(m); m.box((0, .08, 0), (.92, .16, 1.9), "slab", .03); m.box((0, .38, 0), (.74, .46, 1.7), "slab", .03)
    for s in S2:
        for k in range(4):
            m.box((s * .375, .38, -.6 + .4 * k), (.03, .3, .26), "stone", .02)
    m.box((.05, .68, .03), (.88, .14, 1.84), "slab", .035, (0, 3, 0)); m.loft([((.05, .77, .55), .1, .13), ((.05, .84, .55), .09, .12)], "slab", 10); m.box((.05, .78, -.1), (.3, .08, 1.0), "slab", .035, (0, 3, 0)); return {"ao": .4}


# --- loot -------------------------------------------------------------------------------------------------------------

def potion(m, c, big=False):
    world(m, liquid=glow(c), glass=("#cfd8dc", "plain", .1)); m.lathe((0, 0, 0), [(0, 0), (.07, .005), (.1, .06), (.095, .13), (.045, .18), (.04, .22)], "liquid", 14); m.lathe((0, .2, 0), [(.045, 0), (.052, .03), (.045, .04), (.04, .03)], "glass", 12); m.lathe((0, .23, 0), [(.036, 0), (.04, .06), (0, .065)], "log", 9); return {"ao": .1}


def coins(m):
    r = world(m)
    for i in range(26):
        a = r.uniform(0, 360); q = .2 * r.random() ** .6; y = .012 + .1 * max(0, 1 - q / .17) * r.random(); m.lathe((q * sin(a), y, q * cos(a)), [(0, .006), (.034, .006), (.037, 0), (.034, -.006), (0, -.006)], "gold", 11, "y", (r.uniform(-28, 28), 0, r.uniform(-28, 28)))
    return {"ao": .1}


def loot(m, kind):
    world(m)
    if kind == "armor":
        m.loft([((0, .03, 0), .27, .33), ((0, .1, 0), .28, .34), ((0, .17, 0), .2, .27), ((0, .19, 0), .05, .1)], "teamp", 16, 2.6)
        for s in S2:
            m.ball((s * .27, .09, -.2), (.12, .09, .13), "teamp", 12, 8)
        m.box((0, .15, .1), (.5, .05, .06), "leather", .01); m.box((0, .18, .1), (.08, .05, .09), "brass", .01)
    elif kind == "helm":
        m.lathe((0, .0, 0), [(.15, 0), (.155, .08), (.14, .18), (.08, .26), (0, .28)], "teamp", 18, squash=(1, 1.15)); m.lathe((0, .03, 0), [(.155, -.02), (.168, -.01), (.168, .02), (.155, .03)], "brass", 18, squash=(1, 1.15)); m.box((0, .06, .185), (.03, .15, .02), "brass", .006)
    elif kind in ("boots", "gloves"):
        for s in S2:
            with m.at((s * .1, 0, s * .04), (0, s * 14, 0)):
                if kind == "boots":
                    m.loft([((0, 0, .05), .055, .13), ((0, .05, .04), .055, .12), ((0, .1, -.01), .05, .06), ((0, .26, -.02), .06, .065)], "team", 12); m.lathe((0, .25, -.02), [(.066, 0), (.072, .02), (.066, .04)], "leather", 12)
                else:
                    m.tube([(0, .05, -.12), (0, .055, 0), (0, .04, .08)], [.065, .045, .05], "team", 10)
                    for k in range(4):
                        m.tube([(-.035 + .023 * k, .045, .1), (-.038 + .025 * k, .03, .18)], .013, "team", 6)
    elif kind == "belt":
        m.tube([(.2 * sin(a) * (1 + .1 * sin(3 * a)), .035, .16 * cos(a)) for a in range(0, 361, 15)], .032, "team", 8, .4, (0, 1, 0)); m.box((0, .04, .17), (.1, .07, .03), "brass", .01)
    elif kind == "ring":
        m.tube([(.075 * sin(a), .035, .075 * cos(a)) for a in range(0, 361, 20)], .014, "gold", 8); m.mat("gem", "#ffffff", "plain", .1, 0, TEAMGLOW); m.lathe((0, .045, .08), [(0, -.02), (.028, 0), (0, .03)], "gem", 6)
    elif kind == "amulet":
        m.tube([(.13 * sin(a), .012, .16 * cos(a) - .05) for a in range(0, 361, 15)], .007, "gold", 6); m.mat("gem", "#ffffff", "plain", .1, 0, TEAMGLOW); m.lathe((0, .02, .15), [(0, .035), (.04, .02), (.055, 0), (0, -.01)], "gold", 12); m.lathe((0, .045, .15), [(0, .025), (.032, .0)], "gem", 8)
    else:                                                 # a charm: a carved stone on a thong
        m.mat("gem", "#ffffff", "plain", .25, 0, TEAMGLOW); m.poly([(-.05, -.07), (-.07, .02), (0, .1), (.07, .02), (.05, -.07)], .035, "slab", "y", (0, .03, 0), .01); m.tube([(-.02, .05, -.03), (.02, .05, .0), (-.015, .05, .035)], .007, "gem", 5); m.tube([(0, .03, .1), (.05, .02, .17), (-.03, .02, .2), (0, .03, .1)], .006, "leather", 5)
    return {"ao": .15}


# --- what flies ---------------------------------------------------------------------------------------------------------

def arrow(m):
    world(m, feather=("#c9b98f", "cloth", .9)); m.tube([(0, 0, -.38), (0, 0, .34)], .009, "wood", 6); m.lathe((0, 0, .33), [(0, .11), (.022, .03), (.008, 0)], "steel", 6, "z")
    for a in (0, 120, 240):
        m.poly([(-.38, .008), (-.36, .05), (-.24, .035), (-.22, .008)], .003, "feather", "x", (0, 0, 0), 0, (0, 0, a))
    return {"ao": .1}


def spear(m):
    world(m); m.tube([(0, 0, -.7), (.03, .02, -.3), (0, 0, .2), (0, 0, .8)], [.02, .045, .055, .002], "bone_", 9)
    for k in range(6):
        a = k * 77; z = -.4 + .16 * k; m.tube([(0, 0, z), (.07 * sin(a), .07 * cos(a), z - .06), (.12 * sin(a), .12 * cos(a), z - .17)], [.026, .016, .001], "bone_", 6)
    return {"ao": .1}


def skull(m):
    world(m, eye=("#ffffff", "plain", .4, 0, TEAMGLOW)); m.ball((0, .03, 0), (.1, .11, .125), "bone_", 16, 12); m.box((0, -.07, .06), (.09, .06, .1), "bone_", .02)
    for s in S2:
        m.ball((s * .04, .03, .1), (.029, .027, .025), "black", 9, 7); m.ball((s * .04, .03, .118), .013, "eye", 7, 5)
    for a in range(-3, 4):
        m.box((a * .012, -.05, .112), (.009, .025, .01), "tooth", .002)
    return {"ao": .1}


def bonewall(m):
    """One claw of a bone prison, bent over what it holds (+z)."""
    world(m); m.tube([(0, -.15, 0), (0, .4, -.06), (0, .95, .06), (0, 1.35, .34)], [.09, .07, .055, .003], "bone_", 9); m.tube([(.06, -.1, .05), (.09, .3, .04), (.08, .66, .12)], [.05, .035, .002], "bone_", 7); m.tube([(-.06, -.1, .02), (-.1, .24, -.04), (-.11, .48, .06)], [.045, .03, .002], "bone_", 7); return {"ao": .3}


def shard(m):
    """Ice or stone thrown up by a blow."""
    world(m, ice=("#ffffff", "porcelain", .12, 0, TEAM))
    for x, z, h, w, a in ((0, 0, .8, .13, 0), (.16, .06, .5, .09, -22), (-.14, .05, .42, .085, 24), (.03, -.15, .46, .08, 6)):
        m.lathe((x, -.05, z), [(w * .8, 0), (w, h * .3), (0, h)], "ice", 6, rot=(z * 120, 0, a))
    return {"ao": .3, "deg": 15}


L = lambda f, *a: lambda m: f(m, *a)
ALL = {"willow1": L(willow), "willow2": L(willow, 4.2, -.35), "deadtree1": L(deadtree), "deadtree2": L(deadtree, 2.6, -.25, 4), "deadtree3": L(deadtree, 4.0, .35, 6), "pine1": L(pine), "pine2": L(pine, 5.4), "rock1": L(rock, 0), "rock2": L(rock, 1), "rock3": L(rock, 2), "reeds1": reeds, "reeds2": reeds, "bush1": bush, "stump1": stump, "hay1": hay, "fence1": fence, "fence2": fence,
       "grave1": L(grave, 0), "grave2": L(grave, 1), "grave3": L(grave, 2), "stone1": L(menhir, 0), "stone2": L(menhir, 1), "pillar1": L(pillar, 0), "pillar2": L(pillar, 1), "gallows1": gallows, "tent1": L(tent, 0), "tent2": L(tent, 1), "firepit1": firepit, "brazier": brazier, "sconce": sconce, "palisade1": L(palisade, 0), "palisade2": L(palisade, 1), "wall1": L(ruin, 0), "wall2": L(ruin, 1), "wall3": L(ruin, 2),
       "waypoint": waypoint, "gate": gate, "cave": cave, "door": door, "stairs_up": L(stairs, True), "stairs_down": L(stairs, False), "bones1": L(bones, 0), "bones2": L(bones, 1), "barrel": barrel, "crate": crate, "urn": urn, "tomb": tomb,
       "drop_hp": L(potion, "#ff2a1e"), "drop_mp": L(potion, "#3a6aff"), "drop_gold": coins, **{"drop_" + k: L(loot, k) for k in ("armor", "helm", "boots", "gloves", "belt", "ring", "amulet", "charm")}, "arrow": arrow, "bonespear": spear, "skull": skull, "bonewall": bonewall, "shard": shard}
if __name__ == "__main__":
    run(ALL)

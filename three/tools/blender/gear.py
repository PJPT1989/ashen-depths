"""Everything a hero can wear or hold. python3 gear.py [ajani_* | sword | ...]

Worn pieces are cut to each hero's measure and hang on the same bones. What an item colours is
modelled in white with the TEAM flag ("tint..." below); the game gives each piece its item's colour.
Weapons stand along +y with the grip at the origin and the edge towards +z; shields face +x (outwards
on the left arm) with the strap at the origin.
"""
import math
import random

import numpy as np

from actor_kit import GLOW, S2, TEAM, cos, run, sin

#        shoulders width, x, arm, leg, torso(w, bust, waist, hips), neck/head size
SIZE = {"ajani": dict(w=1.14, x=.355, arm=1.24, leg=1.15, torso=(1.2, 0, 1.08, 1.0), head=1.14), "chandra": dict(w=.95, x=.285, arm=.92, leg=.93, torso=(.9, .75, .92, .98), head=1.02), "liliana": dict(w=.93, x=.27, arm=.82, leg=.88, torso=(.86, 1.0, .84, 1.02), head=1.0)}


def mats(m):
    m.mat("tint", "#ffffff", "cloth", .85, 0, TEAM); m.mat("tleather", "#f4f0ea", "leather", .62, 0, TEAM); m.mat("tmetal", "#ffffff", "plain", .34, .9, TEAM); m.mat("tmetald", "#b9b9bd", "plain", .42, .9, TEAM); m.mat("tdark", "#8a8580", "leather", .7, 0, TEAM)
    m.mat("mail", "#c9cbd0", "leather", .4, .85, TEAM); m.mat("lining", "#2a211c", "cloth", .9); m.mat("strap", "#4a3222", "leather", .65); m.mat("wood", "#6b4a2e", "planks", .75); m.mat("twood", "#d8cfc4", "planks", .75, 0, TEAM)
    m.mat("brass", "#b98a45", "plain", .32, 1); m.mat("steel", "#b9bcc4", "plain", .3, 1); m.mat("iron", "#55545a", "plain", .5, .9); m.mat("slit", "#070608", "plain", .9)


def fit(m, who):
    mats(m); k = SIZE[who]; m.body(k["w"], k["x"]); m.ar = k["arm"]
    m.only = "none"; m.torso("tint", *k["torso"]); m.only = None          # only to learn the body's measure
    return k


def sleeve(m, mat, end=.75, r=1.16, cuff=None):
    """Down to `end` of the upper arm (1 = elbow, 2 = wrist)."""
    for s, n in zip(S2, "RL"):
        x = m.x; A, E, W = (np.array(p) for p in ((s * x * .76, 1.472, 0), (s * (x + .09), 1.22, -.01), (s * (x + .13), .97, .03)))
        at = lambda t: tuple(A + (E - A) * t) if t <= 1 else tuple(E + (W - E) * (t - 1)); rad = lambda t: float(np.interp(t, (0, .2, .5, 1, 1.3, 2), (.083, .083, .073, .058, .058, .04)))
        m.chain(("chest", "arm" + n, "fore" + n, "hand" + n), (.06, .05, .03))
        ts = np.linspace(.0, end, 6); m.tube([(s * x * .5, 1.45, -.003)] + [at(t) for t in ts], [.074 * m.ar * r] + [rad(t) * m.ar * r for t in ts], mat, 16)
        if cuff:
            m.tube([at(end - .05), at(end + .05)], rad(end) * m.ar * r * 1.1, cuff, 16)


def armor_light(m, k):
    """A quilted or leather jerkin with a laced front and short sleeves."""
    m.wear("tleather", 1.555, 1.0, .03, 0, thick=.014, rows=12); m.wear("tleather", 1.02, .64, .034, 6, .16, fold=.012, folds=8, low=.05, soft=(1.0, .5), thick=.012, hem="tdark", hemw=.03)
    sleeve(m, "tleather", .72, 1.17, "tdark"); m.chain(("pelvis", "spine", "chest"), .08)
    for a in range(-150, 181, 30):                        # seams of the quilting
        if abs(a) > 5:
            m.tube([m.wrap(y, a, .046) for y in np.linspace(1.03, 1.47, 9)], .0035, "tdark", 5)
    for y in (1.12, 1.22, 1.32, 1.42):
        m.tube([m.wrap(y, a, .045) for a in range(0, 361, 15)], .0035, "tdark", 5)
        p, q = m.wrap(y + .03, -5, .05), m.wrap(y - .02, 5, .05); m.tube([p, q], .004, "strap", 5); p, q = m.wrap(y + .03, 5, .05), m.wrap(y - .02, -5, .05); m.tube([p, q], .004, "strap", 5)
    m.collar("tdark", .045, .088 * k["head"], 24, .012)


def armor_medium(m, k):
    """Mail under a studded or scaled coat, leather over the shoulders."""
    m.wear("mail", 1.555, 1.0, .03, 0, thick=.014, rows=12); m.wear("mail", 1.02, .56, .036, 0, .2, fold=.01, folds=10, low=.02, soft=(1.0, .48), thick=.014)
    sleeve(m, "mail", 1.05, 1.2); m.chain(("pelvis", "spine", "chest"), .08)
    r = random.Random(3)
    for j, y in enumerate(np.arange(1.0, 1.47, .052)):    # rows of overlapping scales over the chest
        for a in np.arange(-66 + (j % 2) * 6, 67, 12):
            for flip in (0, 180):
                p, q = np.array(m.wrap(y + .03, a + flip, .05)), np.array(m.wrap(y - .03, a + flip, .062)); d = np.array(m.wrap(y, a + flip + 5, .055)) - np.array(m.wrap(y, a + flip - 5, .055))
                m.sheet([[tuple(p - d * .55), tuple(p), tuple(p + d * .55)], [tuple((p + q) / 2 - d * .55), tuple((p + q) / 2 + (0, 0, .004 if flip == 0 else -.004)), tuple((p + q) / 2 + d * .55)], [tuple(q - d * .2), tuple(q - (0, .008, 0)), tuple(q + d * .2)]], "tmetal" if r.random() > .3 else "tmetald", .004)
    for n in "RL":
        m.pauldron(n, "tleather", "tdark", 1.02 * k["arm"], 2)
    m.collar("tleather", .06, .092 * k["head"], 20, .018); m.belt("tdark", 1.0, .035, .055)


def armor_heavy(m, k):
    """Full plate: ridged breastplate, faulds, layered shoulders, arm and thigh plates."""
    m.wear("mail", 1.02, .62, .034, 0, .16, fold=.008, folds=10, soft=(1.0, .48), thick=.012); m.chain(("pelvis", "spine", "chest"), .08)
    G = [[(lambda p, q: (p[0], p[1], p[2] + q))(m.wrap(y, a, .03 + b), .02 * max(0, cos(a)) ** 6) for a in range(0, 361, 12)] for y, b in ((1.13, .0), (1.2, .012), (1.3, .026), (1.4, .03), (1.47, .024), (1.52, .01), (1.55, .0))]
    m.sheet(G, "tmetal", .014)
    for y, o in ((1.13, .032), (1.525, .036)):
        m.tube([m.wrap(y, a, o) for a in range(0, 361, 12)], .008, "brass", 7)
    for s in S2:                                          # raised lines on the breast
        m.tube([(lambda p: (p[0], p[1], p[2] + .008))(m.wrap(1.16 + .34 * t, s * (8 + 34 * t ** 2), .055 + .012 * math.sin(t * 3))) for t in np.linspace(0, 1, 9)], .005, "brass", 6)
    for j in range(4):                                    # faulds: hoops under the breastplate
        y = 1.12 - .042 * j; m.wear("tmetal" if j % 2 else "tmetald", y + .015, y - .04, .034 + .007 * j, 0, .1, thick=.008, rows=3)
    for n, s in zip("RL", S2):
        m.pauldron(n, "tmetal", "brass", 1.2 * k["arm"], 3); x = m.x
        m.chain(("arm" + n, "fore" + n), .03); m.ball((s * (x + .09), 1.22, -.004), (.07 * k["arm"], .062, .07 * k["arm"]), "tmetal", 14, 8)
        m.bone("fore" + n); m.tube([(s * (x + .1), 1.17, 0), (s * (x + .114), 1.09, .012), (s * (x + .127), 1.0, .026)], [.074 * k["arm"], .064 * k["arm"], .052 * k["arm"]], "tmetal", 16)
        m.bone("thigh" + n); X = s * .118 * k["w"]
        m.loft([((X, .56, .02), .094 * k["leg"], .098 * k["leg"]), ((X, .7, .018), .108 * k["leg"], .112 * k["leg"]), ((X * .96, .86, .006), .118 * k["leg"], .124 * k["leg"])], "tmetald", 16)
        m.sheet([[(X * .5 + s * (.04 + .11 * u) * k["w"], 1.0 - .2 * t + .02 * u, (.15 + .02 * t) * k["torso"][3] * cos(18 + 62 * u) + .03) for u in np.linspace(0, 1, 6)] for t in np.linspace(0, 1, 5)], "tmetal", .012)     # tassets
    m.collar("tmetal", .065, .095 * k["head"], 12, .02); m.collar("brass", .012, .097 * k["head"], 12, .0)


def boots(m, k):
    for s, n in zip(S2, "RL"):
        w, r = m.w, k["leg"] * 1.17; X = lambda t: s * (.1 + .03 * t) * w; m.chain(("thigh" + n, "shin" + n, "foot" + n), (.05, .035))
        m.tube([(X(.8), .47, .012), (X(.84), .41, .009), (X(.9), .3, -.004), (X(1), .17, -.004), (X(1), .07, 0)], [v * r for v in (.092, .086, .084, .066, .068)], "tleather", 16); m.tube([(X(.8), .485, .013), (X(.82), .43, .01)], .1 * r, "tdark", 16)
        m.bone("shin" + n)
        for y in (.33, .25):
            m.tube([(X(.92), y, -.004), (X(.93), y - .022, -.004)], (.084 if y > .3 else .078) * r, "strap", 14)
        m.loft([((X(.88), .2, .06 * r), .03, .012), ((X(.86), .33, .072 * r), .042, .02), ((X(.84), .43, .078 * r), .03, .012)], "tdark", 10)
        m.bone("foot" + n); x = X(1)
        m.loft([((x, .016, .058), .064, .146), ((x, .055, .052), .066, .143), ((x, .095, .025), .058, .108), ((x, .13, -.004), .059, .066), ((x, .18, -.006), .064, .067)], "tleather", 16, 2.4); m.loft([((x, 0, .058), .064, .148), ((x, .024, .058), .07, .153)], "strap", 14, 2.5)


def gloves(m, k):
    for s, n in zip(S2, "RL"):
        x = m.x; m.chain(("fore" + n, "hand" + n), .02); m.tube([(s * (x + .1), 1.15, 0), (s * (x + .106), 1.13, .004), (s * (x + .12), 1.04, .018), (s * (x + .13), .97, .03)], [.082 * m.ar, .078 * m.ar, .058 * m.ar, .046 * m.ar], "tleather", 16)
        m.tube([(s * (x + .099), 1.16, -.001), (s * (x + .104), 1.135, .003)], .087 * m.ar, "tdark", 16); m.hand(n, "tleather", m.ar * 1.14)
        m.bone("hand" + n); m.ball((s * (x + .152), .925, .032), (.012, .03, .034), "tmetald", 10, 8)


def belt(m, k):
    m.belt("tleather", 1.055, .075, .062, "brass", .014); m.belt("strap", 1.01, .03, .066, tilt=.12); m.bone("pelvis")
    for a, h in ((66, .1), (-72, .085)):
        p = m.wrap(1.0, a, .09); m.box((p[0], .985, p[2]), (.075, h, .05), "tleather", .014, (0, a, 0)); m.box((p[0] * 1.02, 1.01, p[2] * 1.02), (.08, .035, .056), "tdark", .008, (0, a, 0))


def _crown(m):
    m.bone("head"); m.C = np.array([0, 1.795, .012]); return m.C


def helm_hood(m, k):
    C = _crown(m); q = k["head"]; m.chain(("chest", "head"), .05); G = []
    for j in range(15):
        t = j / 14; r = []
        for i in range(27):
            a = -128 + 256 * i / 26; e = 1.06 + .3 * t - .36 * t * t
            r.append((.132 * q * sin(a) * e * (1 + .32 * max(0, -cos(a)) ** 1.3) * (1 - max(0, t - .75) * 1.6), C[1] - .01 + (.165 if cos(a) > 0 else .26 + .02 * t) * cos(a) * q * (1.02 - .2 * max(0, t - .5)) + .035 * (1 - t) ** 2 * max(0, cos(a)), C[2] + .13 * q - .31 * q * t ** .8 + .02 * (1 - t) * abs(cos(a))))
        G.append(r)
    m.sheet(G, "tleather", .012); m.sheet([[(p[0] * .97, p[1] - .006, p[2] - .003) for p in r] for r in G[:9]], "lining", .004); m.tube(G[0], .008, "tdark", 7)
    m.sheet([[((.115 + .1 * t) * sin(a) * q, 1.61 - .09 * t, (.105 + .06 * t) * q * cos(a) - .01) for a in range(20, 341, 10)] for t in np.linspace(0, 1, 6)], "tleather", .014)


def helm_cap(m, k):
    C = _crown(m); q = k["head"]; y = C[1] + .03
    with m.at((0, y, C[2] - .006), (-4, 0, 0), (q, q, q * 1.14)):
        m.lathe((0, 0, 0), [(.112, -.03), (.114, .02), (.106, .07), (.084, .115), (.045, .143), (0, .152)], "tmetal", 24); m.lathe((0, 0, 0), [(.114, -.034), (.123, -.03), (.123, -.004), (.115, .002)], "brass", 24)
        for a in (0, 90):
            m.tube([(.113 * cos(e) * sin(a), .152 * sin(e), .113 * cos(e) * cos(a)) for e in range(0, 181, 15)], .008, "tmetald", 6)
        m.ball((0, .158, 0), .017, "brass", 10, 8); m.box((0, -.055, .122), (.024, .1, .012), "tmetal", .004)
        for s in S2:
            m.sheet([[(s * (.112 - .01 * t), -.02 - .1 * t, .05 - .07 * u) for u in np.linspace(0, 1, 4)] for t in np.linspace(0, 1, 5)], "tleather", .01)


def helm_great(m, k):
    C = _crown(m); q = k["head"]
    with m.at((0, C[1] - .005, C[2]), (0, 0, 0), (q, q, q * 1.1)):
        m.lathe((0, 0, 0), [(.112, -.15), (.121, -.13), (.124, -.02), (.12, .06), (.105, .115), (.066, .15), (0, .162)], "tmetal", 24)
        for h in (-.142, .035):
            m.lathe((0, 0, 0), [(.12, h - .009), (.13, h - .006), (.13, h + .006), (.12, h + .009)], "brass", 24)
        m.tube([(0, y, .119 + .012 * (1 - abs(y) * 6)) for y in np.linspace(-.13, .13, 8)], .009, "brass", 7)
        for s in S2:
            m.sheet([[(s * .115 * sin(a), h, .115 * cos(a) + .014) for a in np.linspace(8, 52, 6)] for h in (.022, .004)], "slit", .008)
            for i in range(3):
                for j in range(3):
                    a = 16 + i * 13; m.ball((s * .124 * sin(a), -.05 - j * .025, .124 * cos(a)), (.005, .005, .004), "slit", 6, 4)
            m.tube([(s * .1, .08, 0), (s * .15, .115, -.004), (s * .19, .175, -.002), (s * .2, .25, .012), (s * .185, .3, .03)], [.03, .027, .021, .012, .001], "tmetald", 10)          # horns
        m.sheet([[(0, .15 - .12 * t + .05 * math.sin(u * 3.1) * (1 - t), -.02 - .15 * u - .03 * t) for u in np.linspace(0, 1, 7)] for t in np.linspace(0, 1, 4)], "tdark", .02)


# --- in the hand ---

def blade(m, L, w, mat="tmetal", curve=0.0, tip=.16, y0=.07):
    P = lambda t: (curve * t * t * L, y0 + L * t)
    left, right = [], []
    for t in np.linspace(0, 1, 12):
        z, y = P(t); f = w * (1 - .16 * t) * (1 if t < 1 - tip else max(0, (1 - t) / tip) ** .7); left.append((z - f * (1 if curve <= 0 else .8), y)); right.append((z + f, y))
    bm = [[(0, y, z) for z, y in left], [(.0085, y, (a[0] + z) / 2) for (z, y), a in zip(right, left)], [(0, y, z) for z, y in right], [(-.0085, y, (a[0] + z) / 2) for (z, y), a in zip(right, left)]]
    m.grid([[bm[j][i] for j in range(4)] for i in range(12)], mat, True, True)
    m.tube([(0.0065, y0 + .01, 0), (.0085, y0 + L * .62, curve * .38 * L)], .004, "tmetald", 5); m.tube([(-.0065, y0 + .01, 0), (-.0085, y0 + L * .62, curve * .38 * L)], .004, "tmetald", 5)


def sword(m, L=.86, w=.034, curve=0.0, guard=.12):
    mats(m); blade(m, L, w, curve=curve); m.tube([(0, -.1, 0), (0, .07, 0)], .0155, "strap", 10)
    for y in np.arange(-.09, .06, .022):
        m.lathe((0, y, 0), [(.0155, -.004), (.0185, 0), (.0155, .004)], "tdark", 10)
    m.tube([(0, .055 - .02 * abs(t) ** 2, t * guard) for t in np.linspace(-1, 1, 9)], [.009, .0115, .0125, .014, .017, .014, .0125, .0115, .009], "brass", 9); m.ball((0, -.115, 0), .025, "brass", 14, 10); m.ball((0, .062, 0), (.016, .02, .022), "brass", 10, 8)


def shaft(m, y0, y1, r=.0165):
    m.tube([(0, y0, 0), (0, y1, 0)], [r, r * .92], "wood", 10); m.tube([(0, y0 - .008, 0), (0, y0 + .03, 0)], r * 1.3, "iron", 10)
    for y in np.arange(-.08, .09, .025):
        m.lathe((0, y, 0), [(r, -.008), (r * 1.18, 0), (r, .008)], "strap", 10)


def axe(m, double=False):
    mats(m); shaft(m, -.16, .74); m.lathe((0, .64, 0), [(.017, -.07), (.03, -.05), (.03, .05), (.017, .08)], "tmetald", 12); m.lathe((0, .76, 0), [(.018, -.02), (.02, .0), (0, .07)], "tmetal", 10)
    for s in (1, -1) if double else (1,):
        bm = [(s * .02, .6), (s * .08, .57), (s * .15, .5), (s * .2, .42), (s * .232, .56), (s * .235, .68), (s * .2, .82), (s * .14, .74), (s * .08, .695), (s * .02, .68)]
        m.poly(bm, .024, "tmetald", "x", (0, 0, 0), .005); m.poly([(s * .15, .5), (s * .2, .42), (s * .25, .55), (s * .253, .69), (s * .2, .82), (s * .14, .74), (s * .165, .62)], .014, "tmetal", "x", (0, 0, 0), .006)
    if not double:
        m.tube([(0, .64, -.02), (0, .645, -.09), (0, .63, -.15)], [.022, .016, .001], "tmetald", 8)


def pick(m):
    mats(m); shaft(m, -.16, .74); m.box((0, .68, 0), (.05, .09, .07), "tmetald", .01)
    m.tube([(0, .69, .03), (0, .7, .12), (0, .67, .22), (0, .59, .31)], [.026, .024, .016, .001], "tmetal", 8, .7); m.box((0, .685, -.075), (.055, .065, .085), "tmetal", .012, (0, 0, 0)); m.lathe((0, .74, 0), [(.02, -.01), (.016, .02), (0, .09)], "tmetal", 8)


def club(m, spikes=False):
    mats(m); m.tube([(0, -.12, 0), (0, .06, 0), (.004, .3, .004), (-.004, .5, 0), (0, .68, 0), (0, .74, 0)], [.018, .018, .03, .046, .056, .03], "twood", 11)
    for y in (.4, .62):
        m.lathe((0, y, 0), [(.044, -.018), (.056 if y > .5 else .048, -.014), (.056 if y > .5 else .05, .014), (.05, .018)], "iron", 14)
    if spikes:
        for i in range(16):
            a, y = i * 137.5, .43 + i * .017; b = .046 + .008 * i / 16; m.tube([(b * .8 * sin(a), y, b * .8 * cos(a)), ((b + .05) * sin(a), y + .008, (b + .05) * cos(a))], [.009, .0006], "tmetal", 6)


def mace(m):
    mats(m); shaft(m, -.14, .56); m.lathe((0, .62, 0), [(.02, -.09), (.034, -.07), (.045, 0), (.034, .07), (.02, .09), (0, .13)], "tmetald", 14)
    for i in range(7):
        a = i * 360 / 7
        with m.at((0, .62, 0), (0, a, 0)):
            m.poly([(.03, -.075), (.075, -.05), (.104, 0), (.075, .05), (.03, .075)], .013, "tmetal", "x", (0, 0, 0), .003)


def flail(m):
    mats(m); shaft(m, -.18, .46); m.lathe((0, .47, 0), [(.018, -.03), (.024, -.02), (.024, .02), (0, .035)], "iron", 10)
    for i in range(6):                                    # the chain hangs in an arc past the head of the shaft
        t = i / 5; m.lathe((0, .5 + .1 * math.sin(t * 2.4), .02 + .16 * t), [(.012, -.004), (.017, 0), (.012, .004), (.009, 0), (.012, -.004)], "steel", 8, "x" if i % 2 else "y")
    c = np.array((0, .52, .245)); m.ball(tuple(c), .062, "tmetald", 14, 10)
    for i in range(20):
        y = 1 - 2 * (i + .5) / 20; q = math.sqrt(1 - y * y); a = i * 137.5; d = np.array((q * sin(a), y, q * cos(a))); m.tube([tuple(c + d * .055), tuple(c + d * .108)], [.012, .0005], "tmetal", 6)


def hammer(m):
    mats(m); shaft(m, -.18, .78, .018); m.box((0, .72, .0), (.075, .1, .1), "tmetald", .014); m.box((0, .72, .1), (.095, .12, .11), "tmetal", .02); m.box((0, .72, .158), (.08, .1, .012), "tmetald", .004)
    m.tube([(0, .725, -.04), (0, .73, -.12), (0, .7, -.2)], [.04, .028, .001], "tmetal", 8); m.lathe((0, .78, 0), [(.02, -.01), (.018, .02), (0, .08)], "tmetal", 8)
    for z in (.055, -.03):
        m.box((0, .72, z), (.085, .112, .014), "brass", .004)


# --- on the arm ---

def shield(m, outline, boss, mat="twood", dome=.05, trim="tmetal"):
    """outline(angle) gives (z, y); the face bulges towards +x."""
    mats(m); R = [outline(a) for a in np.linspace(0, 360, 49)[:-1]]; F = lambda t, o: [(o + dome * (1 - t * t), y * t, z * t) for z, y in R]
    m.grid([F(t, .02) for t in (.001, .25, .5, .75, .97)], mat, True); m.grid([F(t, .006) for t in (.97, .5, .001)], "strap", True)
    m.tube([(.018 + dome * .06, y, z) for z, y in R + R[:2]], .0125, trim, 8)
    if boss:
        m.lathe((.02 + dome, boss[1], 0), [(0, .05), (.03, .043), (.052, .02), (.06, 0), (.075, -.006)][::-1], trim, 18, "x")
    for z, y in R[::6]:
        m.ball((.03 + dome * .2, y * .9, z * .9), .0085, "brass", 8, 6)
    m.tube([(-.035, .0, -.05), (-.05, 0, 0), (-.035, 0, .05), (.0, 0, .07)], .008, "strap", 6)


def round_(m):
    shield(m, lambda a: (.27 * sin(a), .27 * cos(a)), (0, 0), "twood", .06); f = lambda q, s: (.024 + .06 * (1 - (q / .27) ** 2), 0, 0)
    for a in (45, 135, 225, 315):
        m.tube([(.03 + .06 * (1 - (q / .27) ** 2), q * cos(a), q * sin(a)) for q in np.linspace(.05, .26, 6)], .0075, "tmetald", 6)


def heater(m):
    def o(a):
        x, y = sin(a), cos(a); return (.25 * np.sign(x) * min(1, abs(x) * 1.25) * (1 if y > -.1 else (1 - ((-.1 - y) / .9) ** 1.5)), .3 * min(1, y * 1.6) if y > 0 else .42 * y)
    shield(m, o, None, "tint", .05); _cross(m, .26, -.34, .2)


def kite(m):
    def o(a):
        x, y = sin(a), cos(a); return (.24 * x * (1 if y > 0 else (1 + y * .55 - .4 * y * y) if y > -1 else 0), .27 * y if y > 0 else .56 * abs(y) ** 1.05 * -1)
    shield(m, o, (0, .02), "tmetal", .07, "brass"); m.tube([(.085 - .13 * t * t, .2 - .72 * t, 0) for t in np.linspace(.35, 1, 6)], .009, "brass", 6)


def tower(m):
    def o(a):
        x, y = sin(a), cos(a); q = (abs(x) ** 6 + abs(y) ** 6) ** (-1 / 6); return (.25 * x * q, .42 * y * q - (.07 * (1 - abs(x) * 1.2) if y < -.6 else 0))
    shield(m, o, (0, .08), "tmetal", .07, "tmetald"); _cross(m, .36, -.4, .2)


def _cross(m, top, low, half):
    m.tube([(.076 - .05 * abs(y / .42) ** 2, y, 0) for y in np.linspace(low, top, 9)], .012, "brass", 6); m.tube([(.074 - .05 * abs(z / .25) ** 2, .08, z) for z in np.linspace(-half, half, 9)], .012, "brass", 6)


WORN = dict(armor_light=armor_light, armor_medium=armor_medium, armor_heavy=armor_heavy, boots=boots, gloves=gloves, belt=belt, helm_hood=helm_hood, helm_cap=helm_cap, helm_great=helm_great)


def worn(who, fn):
    return lambda m: (fn(m, fit(m, who)), dict(full=.7, lod=.25))[1]


ALL = {f"{who}_{n}": worn(who, fn) for who in SIZE for n, fn in WORN.items()}
ALL.update(sword=sword, sabre=lambda m: sword(m, .8, .036, .13, .09), greatsword=lambda m: sword(m, 1.0, .042, 0, .15), axe=axe, axe2=lambda m: axe(m, True), pick=pick, club=club, spikeclub=lambda m: club(m, True), mace=mace, flail=flail, hammer=hammer, round=round_, heater=heater, kite=kite, tower=tower)
if __name__ == "__main__":
    run(ALL)

"""The creatures of Act I, Sheoldred and the people of the town. python3 monsters.py [name ...].
Names of bones follow src/anim.js; `weapon` is a bone in the right hand that anim.js keeps aimed."""
import math
import random

import numpy as np

from actor_kit import EYE, GLOW, HAIR, S2, SKIN, TEAM, cos, g2, run, sin

SIDES = tuple(zip(S2, "RL"))


def mats(m, **k):
    """name=(colour, texture, roughness, metal, flag); a flesh-and-blood set is always there."""
    for n, v in {"bone_": ("#cfc3a4", "rock", .7), "dbone": ("#8d7f63", "rock", .8), "tooth": ("#e6dcc0", "plain", .35), "gum": ("#6a1f22", "plain", .3), "gore": ("#7d1a17", "sinew", .28), "iron": ("#5b5a60", "plain", .42, .9), "rust": ("#6d4a34", "rock", .75, .5),
                 "steel": ("#b4b9c2", "plain", .3, 1), "dsteel": ("#4a4c56", "plain", .36, 1), "brass": ("#a8803f", "plain", .34, 1), "gold": ("#e0b050", "plain", .25, 1), "wood": ("#5a4028", "planks", .75), "leather": ("#553a26", "leather", .62), "dleather": ("#2c211b", "leather", .6), "claw": ("#241d1a", "plain", .3), **k}.items():
        v = tuple(v) + (.6, 0, 0)[len(v) - 2:] if len(v) < 5 else v
        m.mat(n, *v)


def glow(c):
    return (c, "plain", .4, 0, GLOW)


def hand_weapon(m):
    """The bone everything held in the right hand hangs on; use `with m.at(grip)` to model along +y."""
    p = (-(m.x + .13) + .024, .97 - .078, .034)
    m.bone("weapon", "handR", p)
    return p


def jawbone(m, y=1.72, z=.02):
    m.bone("jaw", "head", (0, y, z))


def teeth(m, pts, L=.02, r=.005, mat="tooth", down=True):
    for i, (x, y, z) in enumerate(pts):
        k = L * (.75 + .5 * ((i * 7) % 5) / 4)
        m.tube([(x, y, z), (x, y + (-k if down else k) * .6, z + .002), (x, y + (-k if down else k), z)], [r, r * .7, .0005], mat, 5)


def talons(m, k=1.0, mat="claw", length=.09):
    """Long claws on open hands instead of fists."""
    for s, n in SIDES:
        m.bone("hand" + n)
        x, y, z = s * (m.x + .13), .97, .03
        for i in range(4):
            a = -.036 + .024 * i
            m.tube([(x, y - .07 * k, z + a * k), (x - s * .006, y - .13 * k, z + a * 1.5 * k), (x - s * .012, y - (.13 + length) * k, z + (a * 1.7 + .01) * k)], [.012 * k, .011 * k, .0008], mat, 6)


def horn(m, pts, r, mat, rings=0, ring="claw"):
    n = len(pts)
    m.tube(pts, [r * (1 - .92 * (i / (n - 1)) ** 1.3) for i in range(n)], mat, 9)


def curve(a, b, c, n=7):
    a, b, c = map(np.array, (a, b, c))
    return [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c) for t in np.linspace(0, 1, n)]


def hood(m, mat, w=.125, top=.155, front=.13, back=.17, y=1.785, low=1.53, lining="black", peak=.02):
    """A cowl: an arch over the head from shoulder to shoulder, closed behind."""
    m.chain(("chest", "head"), .05)
    for off, c in ((0, mat), (.007, lining)):
        rows = []
        for v in np.linspace(0, 1, 9):
            k = math.sqrt(max(0, 1 - max(0, v * 1.02 - .02) ** 2.6)) * (1 if v else .96)
            z = front - (front + back) * v
            r = []
            for u in np.linspace(-1, 1, 21):
                a = u * 118
                yy = y + top * cos(a) if abs(a) < 90 else y - (abs(a) - 90) / 28 * (y - low)
                xx = w * (sin(a) if abs(a) < 90 else math.copysign(1 + .25 * (abs(a) - 90) / 28, a))
                yy += peak * cos(a * .76) * (1 - v)
                r.append((xx * (.35 + .65 * k) * (1 - off * 4), y + (yy - y) * (k if yy > y else 1) - (off if yy > y else 0), z + .03 * (1 - abs(u)) * (1 - v) - (.02 if off else 0) * (1 - v) + (.05 * v if yy < y else 0)))
            rows.append(r)
        m.sheet(rows, c, .008)


def shroud(m, mat, top=1.5, bottom=-.02, r0=.17, r1=.36, folds=9, depth=.03, bones=("chest", "spine", "pelvis", "tail", "tail2"), tatter=.22, back=.18, thick=.008, n=55, gap=0, off=0, seed=4, squash=.75):
    """A robe without legs under it, trailing behind in rags."""
    R = random.Random(seed)
    jag = [R.uniform(0, tatter) * (1 if i % 2 else .3) for i in range(n)]
    m.chain(bones, tuple([.08, .08, .12, .12][:len(bones) - 1]))
    rows = []
    for t in np.linspace(0, 1, 15):
        r = []
        for i in range(n):
            a = gap + (360 - 2 * gap) * i / (n - 1)
            k = r0 + (r1 - r0) * t ** 1.3 + off + depth * t * math.sin(math.radians(a) * folds + 1.3 * t) + .012 * t * math.sin(a * .31)
            waist = 1 - .22 * math.exp(-((t - .28) / .13) ** 2)
            r.append((k * sin(a) * waist, top + (bottom - top) * t + (jag[i] if t == 1 else jag[i] * .3 * max(0, t * 5 - 4)), k * cos(a) * squash * waist - back * t ** 1.6))
        rows.append(r)
    if not gap:
        for r in rows:
            r[-1] = r[0]
        jag[-1] = jag[0]
    m.sheet(rows, mat, thick)


def wings(m, skin, arm, span=1.0, h=1.35, z=-.14, fingers=4, rag=0.0, up=.55, hang=.75):
    """Two bones a side: arm and fingers with a membrane between them."""
    for s, n in SIDES:
        A, E, T = np.array((s * .08, h, z)), np.array((s * span * .42, h + up * .62, z - .2)), np.array((s * span, h + up * .3, z - .36))
        m.bone("wing" + n, "chest", tuple(A)); m.bone("wing" + n + "2", "wing" + n, tuple(E)); m.chain(("chest", "wing" + n, "wing" + n + "2"), (.04, .1))
        m.tube([tuple(A), tuple((A + E) / 2 + (0, .03, 0)), tuple(E)], [.034, .028, .024], arm, 9); m.tube([tuple(E), tuple((E + T) / 2 + (0, .05, 0)), tuple(T)], [.024, .015, .004], arm, 8); m.tube([tuple(E), tuple(E + (s * .01, .07, .02)), tuple(E + (0, .12, .05))], [.018, .01, .001], "claw", 6)
        tips = [T] + [np.array((s * span * (.92 - .2 * k), h + up * .3 - hang * (.45 + .32 * k) * (1 if k < fingers - 1 else .85), z - .32 + .05 * k)) for k in range(1, fingers)] + [np.array((s * .09, h - hang * .55, z - .03))]
        R = random.Random(3)
        roots = [E] * fingers + [A]
        for tip in tips[1:fingers]:
            m.tube([tuple(E), tuple((E + tip) / 2 + (s * .02, 0, -.03)), tuple(tip)], [.014, .01, .002], arm, 6)
        for (ra, ta), (rb, tb) in zip(zip(roots, tips), zip(roots[1:], tips[1:])):
            rows = []
            for u in np.linspace(0, 1, 8):
                p, q = ra + (ta - ra) * u, rb + (tb - rb) * u
                rows.append([tuple(p + (q - p) * v + np.array((0, (.16 * u * math.sin(math.pi * v) if u > .9 else .10 * u * math.sin(math.pi * v)) * hang + (R.uniform(0, rag) if u > .9 else 0), -.05 * u * math.sin(math.pi * v)))) for v in np.linspace(0, 1, 7)])
            m.sheet(rows, skin, .005)


# --- the dead ---------------------------------------------------------------------------------------------

def skeleton(m, eye):
    """Skull, ribs and long bones hung on the two-legged rig."""
    mats(m, eye=glow(eye), dark=("#1a130f", "plain", .9))
    m.body(.95, .27); b = "bone_"
    m.chain(("pelvis", "spine", "chest", "head"), (.05, .06, .05))
    for i in range(14):
        y = 1.0 + i * .046; z = -.035 - .03 * math.sin((y - 1) * 4.2)
        m.ball((0, y, z), (.026, .02, .026), b, 8, 5); m.tube([(0, y, z - .02), (0, y - .012, z - .055)], [.01, .004], "dbone", 5)
    m.bone("chest")
    for i in range(7):                                    # ribs
        y, w = 1.475 - i * .043, (.095, .125, .142, .15, .148, .138, .118)[i]
        for s in S2:
            end = .012 if i < 5 else .07
            m.tube([(s * .02, y + .02, -.06), (s * w * .75, y + .02, -.075), (s * w, y - .01, -.01), (s * w * .82, y - .045, .07), (s * end * 1.6, y - .05 if i < 5 else y - .07, .1 if i < 5 else .085)], [.011, .0115, .0115, .01, .008], b, 6)
    m.tube([(0, 1.45, .092), (0, 1.36, .102), (0, 1.25, .1)], [.02, .017, .01], b, 7, .5)
    for s, n in SIDES:
        m.tube([(s * .015, 1.475, .08), (s * .1, 1.5, .055), (s * .2, 1.492, 0)], [.013, .012, .015], b, 7)
        m.poly([(s * .06, 1.49), (s * .17, 1.48), (s * .13, 1.36), (s * .08, 1.3)], .014, b, "z", (0, 0, -.095), .004)
        x = m.x; A, E, W = (s * x * .76, 1.472, 0), (s * (x + .09), 1.22, -.01), (s * (x + .13), .97, .03)
        m.bone("arm" + n); m.ball(A, .034, b, 10, 7); L = lambda p, q, t: tuple(a + (c - a) * t for a, c in zip(p, q))
        m.tube([A, L(A, E, .15), L(A, E, .5), L(A, E, .88), L(A, E, .98)], [.026, .019, .0155, .021, .026], b, 8)
        m.bone("fore" + n)
        for d in (-.011, .013):
            m.tube([(E[0], E[1], E[2] + d), (L(E, W, .5)[0] + d * .7, L(E, W, .5)[1], L(E, W, .5)[2] + d * 1.4), (W[0], W[1] + .01, W[2] + d)], [.015, .0095, .013], b, 7)
        m.hand(n, b, .62)
        X = s * .1
        m.bone("thigh" + n); m.ball((X, .98, 0), .036, b, 9, 6); m.tube([(X, .97, 0), (X * 1.15, .9, .006), (X * 1.12, .72, .016), (X * 1.15, .56, .018), (X * 1.15, .53, .018)], [.022, .021, .017, .026, .031], b, 8); m.ball((X * 1.15, .535, .05), (.022, .026, .014), b, 8, 5)
        m.bone("shin" + n); m.tube([(X * 1.15, .5, .015), (X * 1.18, .42, .012), (X * 1.2, .26, 0), (X * 1.22, .11, -.006)], [.03, .019, .0145, .02], b, 8); m.tube([(X * 1.15 + s * .026, .46, 0), (X * 1.2 + s * .022, .28, -.008), (X * 1.22 + s * .016, .11, -.008)], [.009, .007, .01], b, 6)
        m.bone("foot" + n); m.loft([((X * 1.22, .0, .02), .026, .07), ((X * 1.22, .035, .01), .026, .06), ((X * 1.22, .085, -.012), .02, .024)], b, 9)
        for k in range(4):
            m.tube([(X * 1.22 + (k - 1.5) * .014, .03, .06), (X * 1.22 + (k - 1.5) * .019, .022, .115), (X * 1.22 + (k - 1.5) * .02, .006, .148)], [.009, .007, .004], b, 5)
    m.bone("pelvis")
    for s in S2:
        m.tube([(s * .02, .99, -.06), (s * .1, 1.06, -.045), (s * .13, 1.05, .02), (s * .1, .97, .045), (s * .02, .93, .05)], [.022, .03, .026, .02, .016], b, 8, .55)
    m.bone("head"); y = 1.775
    m.loft([((0, y - .045, .03), .044, .05), ((0, y - .012, .022), .064, .074), ((0, y + .03, .008), .078, .096), ((0, y + .075, -.006), .08, .104), ((0, y + .115, -.012), .062, .082), ((0, y + .135, -.014), .025, .035)], b, 20)
    for s in S2:
        m.ball((s * .032, y + .02, .084), (.0225, .021, .02), "dark", 12, 8); m.ball((s * .032, y + .02, .096), .0095, "eye", 8, 6); m.tube([(s * .012, y + .044, .1), (s * .034, y + .049, .096), (s * .058, y + .034, .078)], [.008, .01, .006], b, 6); m.tube([(s * .062, y + .006, .062), (s * .052, y - .012, .086), (s * .03, y - .02, .096)], [.009, .011, .006], b, 6)
    m.poly([(-.011, 0), (0, .028), (.011, 0)], .01, "dark", "z", (0, y - .024, .098), 0)
    teeth(m, [(a * .0085, y - .046, .092 - abs(a) * .004) for a in range(-4, 5)], .017, .005, "tooth")
    jawbone(m, y - .03, .01)
    m.tube([(-.055, y - .035, .0), (-.05, y - .085, .035), (-.025, y - .1, .078), (0, y - .102, .086), (.025, y - .1, .078), (.05, y - .085, .035), (.055, y - .035, .0)], [.012, .015, .015, .016, .015, .015, .012], b, 8)
    teeth(m, [(a * .0085, y - .092, .084 - abs(a) * .004) for a in range(-3, 4)], .018, .0045, "tooth", False)


def bonewalker(m):
    skeleton(m, "#ff3a1e")
    mats(m, eye=glow("#ff3a1e"), rag=("#4b3a30", "cloth", .9), red=("#6e2320", "cloth", .85))
    prof(m)
    m.wear("rag", 1.03, .62, .02, 20, .1, fold=.02, folds=7, soft=(1.0, .6)); m.belt("leather", 1.03, .05, .02, "rust")
    m.pauldron("L", "rust", "iron", .85, 2); m.bone("head"); m.lathe((0, 1.85, -.006), [(0, .085), (.04, .078), (.078, .045), (.092, 0), (.098, -.008), (.088, -.012)], "rust", 18); m.tube([(0, 1.85, .1), (0, 1.8, .108), (0, 1.765, .106)], .009, "rust", 6)
    p = hand_weapon(m)
    with m.at(p):
        m.tube([(0, -.09, 0), (0, .07, 0)], .014, "leather", 8); m.ball((0, -.11, 0), .024, "rust", 8, 6); m.box((0, .08, 0), (.03, .025, .17), "rust", .006)
        m.poly([(-.028, .09), (-.026, .3), (-.034, .33), (-.024, .4), (-.024, .62), (-.012, .66), (.004, .78), (.02, .66), (.03, .5), (.022, .44), (.032, .4), (.03, .09)], .011, "rust", "x", (0, 0, 0), .004)
    m.bone("foreL"); x = m.x + .19
    with m.at((x, 1.08, .02), (0, 0, -8)):                # planks and an iron rim
        m.lathe((0, 0, 0), [(0, .05), (.05, .045), (.07, .02), (.21, .012), (.235, .0), (.2, -.012), (0, -.012)], "wood", 24, "x"); m.lathe((0, 0, 0), [(.215, .02), (.24, .012), (.245, -.012), (.215, -.012)], "rust", 24, "x"); m.lathe((0, 0, 0), [(0, .07), (.035, .06), (.055, .03), (.06, .012)], "rust", 14, "x")
    return {"ao": .3, "full": .75, "lod": .16}


def prof(m, w=.82):
    """Gives bodies without a torso the measure that clothes are cut by."""
    m.prof = np.array([(.93, .15, .1, -.004), (1.0, .155, .105, -.004), (1.08, .14, .1, 0), (1.16, .13, .095, 0), (1.24, .14, .1, 0), (1.33, .16, .115, 0), (1.41, .17, .115, 0), (1.465, .165, .105, 0), (1.505, .14, .095, 0), (1.56, .08, .07, 0)]); m.bust = 0


def bone_archer(m):
    skeleton(m, "#5ab4ff")
    mats(m, eye=glow("#5ab4ff"), rag=("#3b4a45", "cloth", .9), string=("#c9c2a8", "plain", .7), feather=("#7b2f28", "cloth", .8))
    prof(m); m.wear("rag", 1.52, 1.0, .02, 18, thick=.01, fold=.004); m.wear("rag", 1.03, .68, .024, 24, .08, fold=.018, folds=8, soft=(1.0, .6)); m.belt("leather", 1.03, .05, .032, "rust"); m.strap("leather", (1.5, -40), (1.08, 50), .035, .032)
    hood(m, "rag", .115, .14, .1, .15, lining="dleather")
    m.bone("chest")
    with m.at((-.1, 1.36, -.17), (6, 0, -22)):
        m.lathe((0, 0, 0), [(0, -.24), (.05, -.235), (.062, .2), (.054, .2), (.05, .1)], "leather", 12)
        for k in range(6):
            a = k * 60; x, z = .028 * sin(a), .028 * cos(a); m.tube([(x, 0, z), (x * 1.3, .3 + .02 * (k % 3), z * 1.3)], .004, "wood", 5); m.poly([(-.016, 0), (-.016, .06), (0, .08), (.016, .06), (.016, 0)], .004, "feather", "z", (x * 1.3, .23 + .02 * (k % 3), z * 1.3), 0, (0, a, 0))
    m.bone("handL"); x, y, z = m.x + .13, .97 - .078, .034      # the bow stands across the fist
    m.tube([(x, y - .02, z + .55 * -1 + .02), (x, y + .02 - .1, z - .42), (x, y - .06, z - .2), (x, y, z), (x, y - .06, z + .2), (x, y - .08, z + .42), (x, y - .02, z + .53)], [.006, .013, .016, .018, .016, .013, .006], "wood", 8); m.tube([(x, y - .02, z - .53), (x, y + .02, z), (x, y - .02, z + .53)], .0025, "string", 4)
    return {"ao": .3, "full": .75, "lod": .16}


def zombie_head(m, skin, eye, jaw=1.0, **k):
    m.mat("skin", skin, "plain", .6, 0, 0); m.mat("eyewhite", "#1d1512", "plain", .6); m.mat("iris", eye, "plain", .4, 0, GLOW); m.mat("lips", "#4a1f1f", "plain", .4)
    m.head(jaw=jaw, glow=True, brow=None, lash=False, **{**dict(cheek=2.0, brows=1.6, lip=.3, age=2.2, nose=.6, eyes=1.05), **k})


def rotling(m):
    mats(m, flesh=("#7c8a66", "rock", .7), dflesh=("#5b6a4c", "rock", .75), rag=("#5c4a38", "cloth", .95), shirt=("#6a6457", "cloth", .95), hair=("#3a3428", "plain", .9, 0, HAIR))
    m.body(1.0, .29); m.torso("flesh", 1.0, 0, .86, .95, lambda x, y, z: "gore" if (x - .07) ** 2 + (y - 1.2) ** 2 < .0062 and z > 0 else None); m.leg("rag", "dflesh", .95, .4); m.arm("flesh", "dflesh", .98, "dflesh"); talons(m, 1, "claw", .04)
    m.wear("shirt", 1.53, 1.02, .014, 26, thick=.008, fold=.012, folds=11); m.wear("rag", 1.05, .55, .016, 12, .1, fold=.02, folds=8, soft=(1.0, .6), low=-.08); m.belt("leather", 1.04, .035, .028)
    m.chain(("pelvis", "spine", "chest"), .08)
    for i in range(4):
        m.tube([(.03 + .01 * i, 1.29 - i * .036, .105), (.09, 1.285 - i * .036, .118), (.14, 1.29 - i * .036, .07)], [.005, .009, .007], "bone_", 6)
    m.tube([(.05, 1.17, .11), (.09, 1.12, .14), (.05, 1.07, .135), (.085, .99, .14), (.06, .93, .13)], [.013, .017, .016, .014, .009], "gore", 8)
    for i in range(9):
        m.ball((0, 1.1 + i * .045, -.125 - .004 * i), (.018, .014, .014), "bone_", 7, 5)
    zombie_head(m, "#8b9872", "#c9e05a", 1.1); C = m.C; m.flow("hair", 14, 80, 280, .13, .013, .02, .01, .2, .5, .06)
    jawbone(m, C[1] - .06, .02); m.tube([(-.03, C[1] - .075, .098), (0, C[1] - .08, .112), (.03, C[1] - .075, .098)], [.007, .011, .007], "gore", 7); teeth(m, [(a * .009, C[1] - .064, .11 - abs(a) * .003) for a in range(-3, 4)], .012, .004)
    m.bone("armR"); m.tube([(-.27, 1.42, .05), (-.31, 1.35, .055), (-.33, 1.3, .045)], [.01, .016, .008], "gore", 7)
    return {"full": .5, "lod": .13}


def zealot(m):
    """A knight in black plate, violet cloth and a slit of red light."""
    mats(m, plate=("#2c2b33", "plain", .3, 1), edge=("#8c8794", "plain", .3, 1), violet=("#4a2360", "cloth", .85), eye=glow("#ff2a1a"), mail=("#4a4a52", "ribbed", .5, .8))
    m.body(1.08, .33); m.torso("plate", 1.12, .3, .92, 1.0); m.leg("mail", "plate", 1.12, .48, "edge", knee="plate"); m.arm("mail", "plate", 1.12, glove="plate", cuff="edge")
    m.wear("violet", 1.42, 1.02, .016, 0, thick=.01, dip=.04); m.wear("violet", 1.03, .36, .02, 58, .08, fold=.012, folds=6, soft=(1.0, .5), hem="edge"); m.belt("dleather", 1.05, .06, .034, "edge")
    for a in (-62, -96, 62, 96):                          # tassets
        m.skirt(1.02, .7, .5); m.sheet([[m.wrap(1.03 - .23 * t, a + u * (15 - 2 * t), .045 + .03 * t, .1) for u in (-1, -.4, .4, 1)] for t in np.linspace(0, 1, 4)], "plate", .012)
    m.pauldron("L", "plate", "edge", 1.35, 3, "edge"); m.pauldron("R", "plate", "edge", 1.35, 3, "edge")
    m.cape("violet", "dleather", 1.54, .3, .19, .36, -.15, -.3, 4, .024, .08, None, .08)
    m.chain(("chest", "head"), .03); m.tube([(0, 1.54, -.01), (0, 1.7, 0)], [.08, .07], "mail", 14); m.bone("head"); y = 1.795
    m.loft([((0, y - .13, .03), .062, .078), ((0, y - .08, .022), .088, .108), ((0, y, .008), .1, .124), ((0, y + .07, 0), .1, .124), ((0, y + .125, -.006), .078, .1), ((0, y + .155, -.008), .02, .03)], "plate", 26)
    m.sheet([[(.108 * sin(a), y + .02 + dy, .132 * cos(a) + .01) for a in range(-52, 53, 8)] for dy in (-.011, .011)], "black", .004); m.sheet([[(.1095 * sin(a), y + .02 + dy, .1335 * cos(a) + .01) for a in range(-40, 41, 8)] for dy in (-.0045, .0045)], "eye", .003)
    m.tube([(0, y - .12, .112), (0, y - .02, .142), (0, y + .08, .132), (0, y + .15, .06), (0, y + .165, -.05), (0, y + .1, -.13)], [.006, .009, .011, .012, .012, .006], "edge", 7)
    for s in S2:
        for k in range(4):
            m.ball((s * (.03 + .012 * (k % 2)), y - .045 - .016 * k, .128 - .008 * k), .005, "black", 6, 4)
        horn(m, curve((s * .085, y + .1, 0), (s * .2, y + .12, -.02), (s * .16, y + .33, -.02)), .026, "edge")
    p = hand_weapon(m)
    with m.at(p):
        m.tube([(0, -.75, 0), (0, 1.05, 0)], .015, "wood", 9); m.lathe((0, .98, 0), [(.016, -.04), (.03, 0), (.022, .05), (.012, .09)], "edge", 10); m.poly([(-.0, 1.44), (.045, 1.22), (.028, 1.1), (.012, 1.04), (-.012, 1.04), (-.028, 1.1), (-.045, 1.22)], .016, "steel", "x", (0, 0, 0), .006)
        for s in S2:
            m.tube([(0, 1.02, s * .015), (0, 1.03, s * .07), (0, 1.1, s * .1)], [.01, .009, .001], "edge", 6)
        m.sheet([[(.004 * math.sin(v * 7), .97 - .11 * u - .1 * v * u * 0, -.02 - v * .26) for v in np.linspace(0, 1, 7)] for u in (0, .5, 1)], "violet", .006)
    return {"ao": .3, "full": .8, "lod": .17}


# --- vampires ---------------------------------------------------------------------------------------------

def vampire_face(m, skin, eye, **k):
    m.mat("skin", skin, "plain", .45, 0, SKIN); m.mat("lips", "#7a1c26", "plain", .3, 0, SKIN); m.mat("eyewhite", "#2a1414", "plain", .3); m.mat("iris", eye, "plain", .4, 0, GLOW); m.mat("brow", "#141014", "plain", .8, 0, HAIR)
    m.head(glow=True, **{**dict(jaw=.92, cheek=1.8, brows=1.4, age=.5, slant=.2, ears=2, nose=1.05, chin=1.1), **k}); C = m.C
    teeth(m, [(s * .011, C[1] - .069, m.face(s * .011, -.069) + .001) for s in S2], .014, .003)


def hexcaller(m):
    mats(m, robe=("#1c1620", "cloth", .8), crimson=("#7d1626", "cloth", .7), silver=("#b7b2c2", "plain", .25, 1), orb=glow("#b05aff"), hair=("#17131a", "plain", .35, 0, HAIR), vest=("#33202e", "leather", .5))
    m.mat("skin", "#c9c2c8", "plain", .45, 0, SKIN); m.body(.98, .29); m.torso("vest", .96, 0, .88); m.leg("robe", "dleather", .9, .45); m.arm("robe", "robe", .98)
    m.wear("robe", 1.55, 1.0, .02, 20, thick=.012); m.wear("robe", 1.05, .06, .026, 16, .24, fold=.03, folds=9, rows=14, n=45, soft=(1.0, .5), hem="crimson"); m.wear("crimson", 1.04, .12, .012, 0, .2, fold=.02, folds=7, rows=9, soft=(1.0, .5)); m.belt("crimson", 1.06, .09, .034, "silver")
    vampire_face(m, "#c9c2c8", "#c46bff"); C = m.C; m.scalp("hair", lambda s: .078 - .02 * s, 1.07, -.1, .002); m.flow("hair", 16, 120, 240, .2, .02, .004, .01, .1, .4, .06)
    for s, n in SIDES:                                    # hands and wide sleeves
        m.chain(("fore" + n, "hand" + n), .02); x = m.x; m.tube([(s * (x + .095), 1.2, -.008), (s * (x + .12), 1.05, .012), (s * (x + .135), .94, .03)], [.062, .08, .105], "robe", 16); m.tube([(s * (x + .134), .955, .029), (s * (x + .136), .935, .031)], .107, "crimson", 16)
    m.collar("robe", .3, .1, 58, .14, 1.15, "crimson"); m.cape("robe", "crimson", 1.55, .12, .18, .38, -.14, -.3, 5, .026, .08)
    m.bone("chest"); m.ball((0, 1.47, .125), (.018, .024, .012), "orb", 10, 8); m.tube([(s * .09 * abs(s) ** .5, 1.54 - .07 * (1 - abs(s)), .08 + .03 * (1 - abs(s))) for s in np.linspace(-1, 1, 9)], .005, "silver", 5)
    p = hand_weapon(m)
    with m.at(p):
        m.tube([(0, -.85, 0), (0, .2, .004), (0, .82, 0)], .014, "wood", 8)
        for k in range(4):
            a = 45 + 90 * k; m.tube([(0, .78, 0), (.07 * sin(a), .86, .07 * cos(a)), (.075 * sin(a), .97, .075 * cos(a)), (.02 * sin(a), 1.07, .02 * cos(a))], [.012, .012, .009, .001], "silver", 7)
        m.ball((0, .92, 0), .05, "orb", 16, 10)
    m.points["fire"] = (p[0], p[1] + .92, p[2])
    return {"full": .55, "lod": .13}


def reaver(m):
    mats(m, black=("#1b171c", "leather", .5), crimson=("#8a1522", "cloth", .65), plate=("#57525c", "plain", .3, 1), hair=("#e6e2da", "plain", .5, 0, HAIR), blood=("#9a1016", "plain", .2))
    m.body(1.02, .315); m.torso("black", 1.06, .3, .86); m.leg("black", "dleather", 1.0, .5, "plate", knee="plate"); m.arm("crimson", "black", 1.02, glove="dleather", cuff="plate")
    m.wear("crimson", 1.5, 1.02, .018, 34, thick=.012, dip=.05); m.wear("crimson", 1.04, .5, .022, 42, .15, fold=.02, folds=7, soft=(1.0, .55), low=.15); m.belt("black", 1.05, .07, .036, "gold"); m.strap("black", (1.5, 40), (1.1, -52), .04, .034)
    m.pauldron("R", "plate", "gold", 1.25, 3, "plate"); m.pauldron("L", "plate", "gold", 1.0, 2)
    m.cape("black", "crimson", 1.55, .3, .18, .4, -.14, -.32, 5, .028, .08, None, .16); m.collar("crimson", .13, .1, 60, .07, 1.3, "black")
    vampire_face(m, "#d2c4c0", "#ff2a22"); m.scalp("hair", lambda s: .074 - .03 * s, 1.1, -.09, .006); m.flow("hair", 34, 72, 288, .4, .024, .02, .04, .3, .4, .07)
    p = hand_weapon(m)
    with m.at(p):
        m.tube([(0, -.13, 0), (0, .06, 0)], .015, "dleather", 8); m.ball((0, -.15, 0), .024, "gold", 8, 6); m.tube([(0, .06, -.09), (0, .075, 0), (0, .06, .08), (0, .0, .1)], [.005, .014, .01, .004], "gold", 7)
        b = [(.022 + .0 * t - .16 * t * t, .08 + .92 * t) for t in np.linspace(0, 1, 11)]; w = [.058 + .03 * math.sin(t * 2.6) - .085 * t ** 5 for t in np.linspace(0, 1, 11)]
        m.poly([(z, y) for z, y in b] + [(z - k, y - .01) for (z, y), k in reversed(list(zip(b, w)))], .012, "steel", "x", (0, 0, 0), .005); m.poly([(z - .001, y) for z, y in b[4:]] + [(z - .02, y) for z, y in reversed(b[4:])], .0135, "blood", "x")
    return {"full": .55, "lod": .12}


# --- shades -------------------------------------------------------------------------------------------------

def drifter(m, w=1.0, x=.28):
    m.body(w, x); m.bone("tail", "pelvis", (0, .72, -.05)); m.bone("tail2", "tail", (0, .36, -.13))


def wraith(m):
    mats(m, veil=("#77869a", "cloth", .9), dveil=("#3d4759", "cloth", .95), flesh=("#9fb2c4", "rock", .6), eye=glow("#9ce4ff"), chain=("#5c6470", "plain", .4, 1))
    drifter(m, .95, .27); m.torso("dveil", .84, 0, .7, .8)
    shroud(m, "veil", 1.5, -.02, .15, .33, 9, .035, tatter=.3); shroud(m, "dveil", 1.42, .1, .12, .28, 7, .03, tatter=.3, back=.1, seed=9)
    m.arm("veil", "flesh", .74, "flesh"); talons(m, 1.05, "claw", .11)
    for s, n in SIDES:
        m.chain(("arm" + n, "fore" + n), .05); x = m.x; m.tube([(s * x * .8, 1.45, 0), (s * (x + .06), 1.3, -.01), (s * (x + .1), 1.14, -.03), (s * (x + .1), .96, -.07)], [.08, .085, .09, .012], "veil", 12, .7)
    hood(m, "veil", .125, .15, .13, .17, lining="black", peak=.03); m.bone("head")
    m.ball((0, 1.78, .0), (.085, .115, .08), "black", 16, 10); y = 1.785
    for s in S2:
        m.ball((s * .034, y + .012, .078), (.016, .009, .01), "eye", 8, 6)
    jawbone(m, 1.73, .03); m.tube([(-.035, 1.745, .06), (0, 1.72, .08), (.035, 1.745, .06)], [.005, .008, .005], "flesh", 6)
    m.chain(("pelvis", "spine", "chest"), .08)
    for k in range(20):
        a = k * 18; p = (.165 * sin(a) + 0, 1.12 - .045 * (1 + cos(a)) * .5 + .02 * sin(a), .135 * cos(a)); m.lathe(p, [(.016, -.004), (.022, 0), (.016, .004)], "chain", 8, "x" if k % 2 else "y", (0, a, 0))
    return {"full": .8, "lod": .2, "ao": .3}


def moonsister(m):
    mats(m, robe=("#241d30", "cloth", .85), violet=("#4d2f6d", "cloth", .8), flesh=("#b4a4bd", "rock", .55), eye=glow("#b86cff"), hide=("#1c1624", "sinew", .6), silver=("#9d96ac", "plain", .28, 1))
    drifter(m, .94, .275); m.torso("robe", .88, .8, .74, .9)
    shroud(m, "robe", 1.5, .0, .15, .34, 10, .032, tatter=.34, gap=16); shroud(m, "violet", 1.1, .12, .12, .28, 8, .03, tatter=.2, back=.12, seed=6)
    m.arm("robe", "flesh", .78, "flesh"); talons(m, 1.0, "claw", .1); m.belt("silver", 1.07, .035, .025)
    m.collar("robe", .22, .11, 66, .1, 1.3, "violet"); hood(m, "robe", .12, .15, .12, .17, lining="violet", peak=.05); m.bone("head"); m.ball((0, 1.775, .005), (.08, .11, .084), "flesh", 18, 12)
    for s in S2:
        m.ball((s * .032, 1.795, .078), (.022, .015, .012), "black", 10, 6); m.ball((s * .032, 1.795, .086), (.011, .008, .007), "eye", 8, 6)
    jawbone(m, 1.73, .03); m.ball((0, 1.72, .078), (.022, .012, .012), "black", 10, 6); teeth(m, [(a * .008, 1.732, .086) for a in (-2, -1, 1, 2)], .02, .003)
    wings(m, "hide", "robe", .95, 1.38, -.16, 4, .09, .5, .85)
    m.points["fire"] = (0, 1.35, .4)
    return {"full": .8, "lod": .2, "ao": .3}


# --- demons and worse ----------------------------------------------------------------------------------------

def warden(m):
    """An abyssal demon: hide over muscle, great horns, bat's wings, hooves."""
    mats(m, hide=("#4a2420", "rock", .6), dark=("#241414", "rock", .65), belly=("#6e3a2c", "sinew", .6), horn=("#2d241f", "bark", .5), eye=glow("#ff8a1e"), rune=glow("#ff5a14"), wing=("#5a211c", "sinew", .55))
    m.body(1.18, .385); m.torso("hide", 1.36, .9, 1.05, 1.02, lambda x, y, z: "belly" if z > .02 and abs(x) < .1 and y < 1.36 else None); m.arm("hide", "dark", 1.42, "dark"); talons(m, 1.2, "horn", .05)
    for s, n in SIDES:                                    # a goat's legs
        w = m.w; X = s * .115 * w; m.chain(("pelvis", "thigh" + n, "shin" + n, "foot" + n), (.07, .06, .035))
        m.tube([(X * .9, 1.03, 0), (X, .92, .01), (X * 1.05, .74, .05), (X * 1.12, .56, .08), (X * 1.15, .47, .04), (X * 1.18, .33, -.06), (X * 1.18, .24, -.075), (X * 1.18, .12, -.02), (X * 1.18, .07, .0)], [.13, .145, .13, .092, .082, .066, .056, .046, .055], "dark", 14)
        m.bone("foot" + n); m.loft([((X * 1.18, 0, .04), .062, .085), ((X * 1.18, .05, .025), .052, .068), ((X * 1.18, .1, .0), .044, .046)], "horn", 12); m.box((X * 1.18, .04, .12), (.012, .09, .08), "black", .002)
        for k in range(8):
            m.lock([(X * 1.15 + s * .05 * sin(k * 45), .34 - .02 * (k % 3), -.06 + .06 * cos(k * 45)), (X * 1.15 + s * .07 * sin(k * 45), .27, -.07 + .08 * cos(k * 45)), (X * 1.15 + s * .06 * sin(k * 45), .19, -.07 + .07 * cos(k * 45))], .02, "dark", .5, 5)
    m.chain(("pelvis", "spine", "chest"), .08); m.wear("dleather", 1.02, .52, .02, 50, .1, fold=.014, folds=6, soft=(1.0, .6)); m.belt("iron", 1.03, .08, .024, "brass"); m.strap("iron", (1.52, -32), (1.1, 60), .05, .016)
    for a, y0 in ((18, 1.4), (-18, 1.4), (0, 1.3)):
        p = [m.wrap(y0 + dy, a + da, .006) for dy, da in ((.05, 0), (0, 5), (-.05, -2))]; m.tube(p, [.003, .008, .002], "rune", 5)
    for s in S2:
        m.bone("arm" + "RL"[s > 0])
        for k in range(3):
            horn(m, [(s * (.31 + .035 * k), 1.55 - .03 * k, -.03 + .03 * k), (s * (.36 + .05 * k), 1.62 - .03 * k, -.05 + .03 * k), (s * (.38 + .06 * k), 1.7 - .04 * k, -.05 + .03 * k)], .024, "horn")
    m.mat("skin", "#5b2c24", "rock", .55); m.mat("eyewhite", "#180c0a", "plain", .5); m.mat("iris", "#ff8a1e", "plain", .4, 0, GLOW); m.mat("lips", "#2a1010", "plain", .4)
    m.head(jaw=1.35, glow=True, brow=None, lash=False, cheek=2.2, brows=2.6, lip=.6, nose=.7, age=2, chin=1.6, neck=1.45, ears=2, eyes=1.1, slant=.4); C = m.C
    for s in S2:
        horn(m, curve((s * .055, C[1] + .085, .03), (s * .3, C[1] + .1, .02), (s * .26, C[1] + .4, .1), 9), .042, "horn"); horn(m, curve((s * .035, C[1] + .1, .06), (s * .08, C[1] + .16, .08), (s * .06, C[1] + .24, .06), 5), .018, "horn")
        m.tube([(s * .03, C[1] - .08, .108), (s * .036, C[1] - .05, .122), (s * .034, C[1] - .025, .122)], [.008, .006, .0008], "tooth", 6)
    m.tube([(0, C[1] - .115, .07), (0, C[1] - .16, .085), (0, C[1] - .2, .08)], [.018, .012, .001], "horn", 7)
    wings(m, "wing", "dark", 1.3, 1.42, -.17, 4, .03, .75, 1.05)
    m.bone("tail", "pelvis", (0, 1.0, -.12)); m.bone("tail2", "tail", (0, .7, -.42)); m.chain(("pelvis", "tail", "tail2"), .1); m.tube([(0, 1.02, -.08), (0, .92, -.22), (0, .72, -.4), (0, .5, -.6), (0, .42, -.82), (0, .5, -.98)], [.06, .05, .038, .028, .018, .012], "dark", 10); m.poly([(-.06, 0), (0, .16), (.06, 0), (0, .03)], .014, "horn", "z", (0, .48, -.98), .004, (-50, 0, 0))
    p = hand_weapon(m)
    with m.at(p, (0, 0, 0), 1.25):                        # a cleaver as long as a man's leg
        m.tube([(0, -.32, 0), (0, .16, 0)], .02, "dleather", 9); m.ball((0, -.34, 0), .035, "iron", 8, 6)
        m.poly([(-.05, .16), (-.06, .5), (-.05, .9), (.02, 1.04), (.12, .98), (.1, .88), (.17, .8), (.13, .7), (.19, .58), (.14, .5), (.18, .38), (.1, .3), (.06, .16)], .024, "iron", "x", (0, 0, 0), .009); m.poly([(.1, .3), (.18, .38), (.14, .5), (.19, .58), (.13, .7), (.17, .8), (.1, .88), (.12, .98), (.1, .97), (.085, .5)], .027, "steel", "x", (0, 0, 0), 0)
        m.poly([(-.03, .3), (-.01, .5), (-.03, .66), (.0, .8), (.01, .64), (.03, .5), (.0, .4)], .03, "rune", "x")
    return {"full": .75, "lod": .18, "ao": .4}


PORC = dict(porc=("#ded5c4", "porcelain", .3), dporc=("#9b907f", "porcelain", .4), chrome=("#8e949e", "plain", .2, 1), sinew=("#7a201b", "sinew", .35), dsinew=("#451412", "sinew", .4), oil=("#0c0b10", "plain", .06, .3))


def brute(m):
    """A Phyrexian: porcelain grown over red sinew, a blade for an arm, oil running from the joints."""
    mats(m, eye=glow("#ffd23a"), **PORC)
    m.body(1.16, .39); m.torso("sinew", 1.3, .3, .8, .95); m.leg("sinew", "sinew", 1.24, .44, knee="porc", bare=True); m.arm("sinew", "dsinew", 1.36, "dsinew"); talons(m, 1.3, "chrome", .08)
    m.chain(("pelvis", "spine", "chest"), .08)
    for s in S2:                                          # breast plates, then ribs of porcelain
        m.sheet([[m.wrap(1.53 - .2 * t, s * (8 + 62 * u), .03 + .02 * math.sin(math.pi * u)) for u in np.linspace(0, 1, 8)] for t in np.linspace(0, 1, 6)], "porc", .016)
        for k in range(4):
            m.tube([m.wrap(1.3 - .05 * k, s * a, .018) for a in (12, 40, 80, 130)], [.006, .015, .014, .008], "porc" if k % 2 else "dporc", 7, .6)
        m.tube([m.wrap(1.5 - .4 * t, s * (6 + 3 * math.sin(t * 9)), .014) for t in np.linspace(0, 1, 8)], .006, "oil", 6)
        for y, z in ((.86, .1), (.72, .11)):
            m.chain(("pelvis", "thigh" + "RL"[s > 0]), .05); m.ball((s * .13, y, z * .6), (.105, .1, .115), "porc", 12, 8)
        m.chain(("shin" + "RL"[s > 0], "foot" + "RL"[s > 0]), .03); m.loft([((s * .155, .14, .045), .045, .03), ((s * .15, .3, .05), .065, .045), ((s * .145, .44, .06), .05, .03)], "porc", 12)
    m.bone("chest")
    for k in range(7):                                    # spines down the back
        y = 1.56 - k * .075; L = .26 - .05 * abs(k - 2); horn(m, [(0, y, -.13), (0, y + .06, -.13 - L * .5), (0, y + .16, -.13 - L)], .024, "chrome")
        if k < 4:
            for s in S2:
                horn(m, [(s * .13, y - .02, -.1), (s * .18, y + .05, -.1 - L * .4), (s * .2, y + .14, -.1 - L * .8)], .018, "chrome")
    m.pauldron("L", "porc", "chrome", 1.6, 3, "chrome"); m.pauldron("R", "porc", "chrome", 1.45, 2, "chrome")
    m.mat("skin", "#7a201b", "sinew", .35); m.chain(("chest", "head"), .05); m.tube([(0, 1.52, -.02), (0, 1.62, .03), (0, 1.7, .05)], [.09, .078, .07], "sinew", 14)
    m.bone("head"); y = 1.77; m.ball((0, y, .05), (.085, .1, .1), "dsinew", 16, 10)      # a mask without a mouth, horns swept back
    m.sheet([[(sin(a) * (.095 - .035 * max(0, -u) ** 1.5), y + .02 + u * .13, .055 + cos(a) * (.115 - .02 * u * u) + .02 * max(0, -u)) for a in range(-78, 79, 12)] for u in np.linspace(-1, 1, 9)], "porc", .014)
    for s in S2:
        for k in range(2):
            m.tube([(s * .018, y + .022 - .035 * k, .176 - .004 * k), (s * .045, y + .03 - .035 * k, .164), (s * .066, y + .045 - .035 * k, .142)], [.003, .0075, .002], "eye", 6)
        horn(m, curve((s * .07, y + .08, .04), (s * .24, y + .16, -.02), (s * .2, y + .26, -.28), 8), .032, "chrome"); m.tube([(s * .03, y - .06, .15), (s * .034, y - .12, .13), (s * .028, y - .2, .13)], [.005, .007, .002], "oil", 6)
    jawbone(m, y - .07, .06)
    for a in range(-3, 4):
        m.tube([(a * .014, y - .09, .14 - abs(a) * .006), (a * .015, y - .14, .15 - abs(a) * .006), (a * .013, y - .18, .14)], [.007, .005, .0005], "chrome", 5)
    m.bone("weapon", "foreR", (-(m.x + .12), 1.02, .03)); p = (-(m.x + .13), .97, .03)
    with m.at(p):
        m.lathe((0, 0, 0), [(0, -.06), (.06, -.05), (.07, .02), (.04, .08)], "dsinew", 12)
        m.poly([(-.05, .0), (-.07, .3), (-.04, .62), (.05, .98), (.03, .7), (.08, .56), (.045, .5), (.095, .34), (.06, .28), (.09, .1), (.05, 0)], .024, "chrome", "x", (0, 0, 0), .01); m.poly([(-.06, .02), (-.085, .3), (-.06, .56), (-.035, .3), (-.03, .02)], .04, "porc", "x", (0, 0, 0), .008)
    return {"ao": .4, "full": .7, "lod": .16}


def spitter(m):
    """A walking sack of plague: more belly than man."""
    mats(m, hide=("#7b8347", "rock", .5), dhide=("#565f33", "rock", .55), pus=glow("#c8e63a"), sac=("#a3a354", "sinew", .25), rag=("#4c4030", "cloth", .95))
    m.body(1.35, .34); m.torso("hide", 1.12, 0, 1.3, 1.25); m.leg("dhide", "dhide", 1.3, .4, bare=True); m.arm("hide", "dhide", 1.15, "dhide"); talons(m, 1.1, "claw", .04)
    m.bone("belly", "spine", (0, 1.1, .02)); m.ball((0, 1.08, .06), (.31, .29, .28), "hide", 26, 18); m.ball((0, 1.0, .13), (.24, .22, .24), "dhide", 20, 14)
    r = random.Random(8)
    for i in range(26):
        a, e = r.uniform(-120, 120), r.uniform(-45, 60); q = r.uniform(.018, .05); d = (sin(a) * cos(e), sin(e), cos(a) * cos(e)); p = (d[0] * .305, 1.08 + d[1] * .285, .06 + d[2] * .275)
        m.ball(p, q, "pus" if i % 3 == 0 else "sac", 10, 7)
    for s in S2:                                          # ribs that broke outward
        for k in range(4):
            m.tube([(s * .1, 1.36 - .05 * k, .2), (s * .2, 1.38 - .06 * k, .27), (s * (.24 - .02 * k), 1.42 - .07 * k, .36)], [.014, .012, .002], "bone_", 7)
    m.wear("rag", 1.0, .55, .05, 0, .16, fold=.03, folds=8, soft=(1.0, .6)); m.chain(("chest", "arm" + "L"), .06); m.ball((.2, 1.55, -.06), (.13, .1, .12), "hide", 14, 10); m.ball((.22, 1.63, -.05), .045, "pus", 10, 8); m.ball((.13, 1.62, -.1), .035, "sac", 10, 8)
    m.mat("lips", "#3d3a1c", "plain", .3); zombie_head(m, "#8b9152", "#e8ff5a", 1.5, neck=1.45, chin=.6, brows=1.8, long=.95, ears=0, lip=1.2); C = m.C
    jawbone(m, C[1] - .06, .02); m.ball((0, C[1] - .085, .085), (.045, .028, .03), "black", 12, 8); m.tube([(-.03, C[1] - .1, .1), (-.028, C[1] - .16, .118), (-.03, C[1] - .22, .11)], [.008, .007, .002], "pus", 6); teeth(m, [(a * .014, C[1] - .066, .108 - abs(a) * .005) for a in range(-2, 3)], .022, .005); teeth(m, [(a * .014, C[1] - .11, .104 - abs(a) * .005) for a in range(-2, 3)], .02, .005, "tooth", False)
    m.bone("head"); m.ball((-.06, C[1] + .1, .0), .04, "sac", 10, 8); m.ball((.04, C[1] + .12, -.03), .028, "pus", 9, 6)
    m.points["fire"] = (0, C[1] - .08, .2)
    return {"full": .6, "lod": .14}


def thornback(m):
    """A thing out of the deep mire: an angler's maw on a hunched body, with a light to call you closer."""
    mats(m, hide=("#4d5f58", "rock", .4), dhide=("#2f3b3a", "rock", .45), pale=("#a3a88c", "sinew", .4), fin=("#6b4a3c", "sinew", .4), lure=glow("#8affc8"), eye=glow("#ffe27a"))
    m.body(1.2, .4); m.torso("hide", 1.35, .2, 1.25, 1.1, lambda x, y, z: "pale" if z > .02 and abs(x) < .12 else None); m.leg("dhide", "dhide", 1.35, .44, bare=True); m.arm("hide", "dhide", 1.5, "dhide"); talons(m, 1.6, "claw", .1)
    for s, n in SIDES:                                    # webbed feet, fins on the arms
        m.bone("foot" + n); m.sheet([[(s * .155 + (u * (.05 + .08 * t)), .035 - .025 * t, .1 + .17 * t + (.03 if abs(u) in (0, 1) else 0) * t) for u in (-1, -.5, 0, .5, 1)] for t in (0, .5, 1)], "fin", .012)
        m.bone("fore" + n); m.sheet([[(s * (m.x + .14 + .17 * t * math.sin(math.pi * (u * .8 + .1))), 1.24 - .26 * u, -.04 - .06 * t) for u in np.linspace(0, 1, 6)] for t in (0, .5, 1)], "fin", .008)
    m.chain(("pelvis", "spine", "chest", "head"), (.08, .08, .08)); rows = []
    for t in np.linspace(0, 1, 4):                        # the sail down the back
        rows.append([(0, 1.86 - .9 * u + .1 * t, -.02 - .15 * min(1, u * 5) - .3 * t * (math.sin(math.pi * min(1, u * .9 + .12)) ** .7) * (.72 + .28 * (i % 2))) for i, u in enumerate(np.linspace(0, 1, 13))])
    m.sheet(rows, "fin", .01)
    for u in np.linspace(0, 1, 7):
        h = .3 * (math.sin(math.pi * min(1, u * .9 + .12)) ** .7); y, z = 1.86 - .9 * u, -.02 - .15 * min(1, u * 5); m.tube([(0, y, z), (0, y + .06, z - h * .6), (0, y + .12, z - h * 1.08)], [.016, .011, .001], "claw", 6)
    m.chain(("chest", "head"), .08); m.tube([(0, 1.45, 0), (0, 1.6, .06), (0, 1.72, .1)], [.18, .19, .17], "hide", 18)
    m.bone("head"); y = 1.74                              # upper jaw, eyes, then the lower jaw on its own bone
    m.loft([((0, y - .01, .1), .19, .2), ((0, y + .05, .1), .205, .225), ((0, y + .12, .07), .175, .19), ((0, y + .18, .03), .12, .13), ((0, y + .215, .0), .04, .05)], "hide", 22); m.ball((0, y - .02, .1), (.17, .05, .18), "gum", 16, 8)
    for s in S2:
        m.ball((s * .135, y + .1, .18), (.045, .045, .04), "dhide", 12, 8); m.ball((s * .145, y + .105, .207), (.026, .026, .02), "eye", 10, 7); m.ball((s * .15, y + .105, .222), (.007, .02, .008), "black", 6, 5)
        horn(m, [(s * .15, y + .16, .02), (s * .22, y + .23, -.05), (s * .23, y + .3, -.15)], .03, "claw")
    teeth(m, [(.185 * sin(a), y - .015, .1 + .215 * cos(a)) for a in range(-80, 81, 16)], .1, .013)
    m.tube([(0, y + .2, .04), (0, y + .36, .1), (0, y + .42, .24), (0, y + .34, .38), (0, y + .26, .41)], [.016, .011, .009, .007, .006], "dhide", 7); m.ball((0, y + .21, .415), .042, "lure", 12, 8)
    jawbone(m, y - .04, 0); m.loft([((0, y - .2, .08), .06, .07), ((0, y - .16, .1), .15, .17), ((0, y - .1, .12), .2, .225), ((0, y - .06, .13), .205, .24)], "pale", 22); m.ball((0, y - .06, .12), (.17, .03, .2), "gum", 14, 6); teeth(m, [(.185 * sin(a), y - .075, .125 + .225 * cos(a)) for a in range(-88, 89, 16)], .12, .013, "tooth", False)
    m.points["lure"] = (0, y + .21, .415)
    return {"ao": .4, "full": .75, "lod": .18}


# --- beasts ---------------------------------------------------------------------------------------------------

def beast_legs(m, mat, foot, r=1.0, paw=None, toes=3, front=1.0):
    h, w = m.h, m.lw
    for s, n in SIDES:
        for q in "fb":
            k = m._id(q + n); _, _, x, y, z = m.bones[k]; _, _, x2, y2, z2 = m.bones[m._id(q + n + "2")]
            R = r * (front if q == "f" else 1.15); m.chain(("body", q + n, q + n + "2"), (.06 * h / .5, .04 * h / .5)); d = 1 if q == "f" else -1
            m.tube([(x * .7, y + .02 * h, z), (x, y * .92, z), (x * 1.05, (y + y2) / 2, (z + z2) / 2 + d * .01), (x2, y2, z2), (x2, h * .26, z2 - (.02 if q == "f" else .06) * h * 2), (x2, h * .1, z + d * .0 * h), (x2, .03, z + .02 * h)], [v * R * h for v in (.2, .21, .17, .115, .075, .07, .075)], mat, 11)
            m.bone(q + n + "2"); m.loft([((x2, 0, z + .09 * h), .075 * h * r, .13 * h), ((x2, .06 * h, z + .07 * h), .07 * h * r, .11 * h), ((x2, .13 * h, z + .02 * h), .055 * h * r, .06 * h)], paw or mat, 10)
            for t in range(toes):
                u = (t - (toes - 1) / 2) * .055 * h; m.tube([(x2 + u, .05 * h, z + .18 * h), (x2 + u * 1.15, .045 * h, z + .25 * h), (x2 + u * 1.2, .004, z + .3 * h)], [.022 * h, .018 * h, .001], foot, 5)


def scrabbler(m):
    mats(m, fur=("#5e5044", "bark", .9), dfur=("#40362f", "bark", .92), pink=("#b0746a", "sinew", .5), eye=glow("#ff3420"), sore=("#8d9a3c", "sinew", .3))
    m.beast(.24, .4, .085, (0, .015, .03), (0, .015, .1), 3); h = m.h
    m.chain(("body", "neck", "head"), .05)
    m.tube([(0, h - .01, -.26), (0, h + .05, -.2), (0, h + .09, -.08), (0, h + .075, .06), (0, h + .045, .17), (0, h + .035, .26), (0, h + .03, .32)], [.05, .115, .135, .12, .1, .085, .07], "fur", 18)
    beast_legs(m, "dfur", "claw", 1.05, "pink"); r = random.Random(5); m.chain(("body", "neck"), .05)
    for i in range(70):
        z = r.uniform(-.24, .24); a = r.uniform(-85, 85); R = .1 + .03 * math.cos((z + .06) * 7); y = h + .05 + .03 * math.cos((z + .06) * 6); b = np.array((R * sin(a) * .97, y + R * cos(a) * .97, z)); o = np.array((sin(a), cos(a), 0))
        m.lock([tuple(b), tuple(b + o * .02 + (0, 0, -.03)), tuple(b + o * .028 + (0, -.004, -.075))], r.uniform(.011, .018), ("fur", "dfur")[i % 2], .5, 5, tuple(o))
    m.bone("head"); y, z = h + .035, .33
    m.tube([(0, y, z - .03), (0, y + .012, z + .02), (0, y, z + .08), (0, y - .015, z + .14), (0, y - .02, z + .17)], [.068, .07, .052, .03, .014], "fur", 14); m.ball((0, y - .018, z + .176), .012, "pink", 8, 6)
    for s in S2:
        m.lathe((s * .055, y + .07, z), [(0, .004), (.03, .008), (.036, .016), (.03, .0)], "pink", 14, "z", (-14, s * 24, 0)); m.ball((s * .04, y + .028, z + .066), .0115, "eye", 8, 6)
        for k in range(3):
            m.tube([(s * .018, y - .018, z + .145), (s * .07, y - .012 - .012 * k, z + .15), (s * .11, y - .02 - .02 * k, z + .13)], [.0015, .001, .0004], "dfur", 4)
        m.tube([(s * .006, y - .03, z + .15), (s * .006, y - .05, z + .152), (s * .005, y - .068, z + .146)], [.006, .005, .002], "tooth", 5)
    m.bone("jaw"); m.tube([(0, y - .035, z + .02), (0, y - .046, z + .07), (0, y - .042, z + .13)], [.03, .024, .009], "pink", 9)
    m.chain(("body", "tail", "tail2", "tail3"), (.03, .06, .06)); m.tube([(0, h + .02, -.24), (0, h + .02, -.34), (0, h - .02, -.46), (0, h - .07, -.6), (0, h - .09, -.76), (0, h - .06, -.88)], [.026, .021, .017, .013, .008, .003], "pink", 9)
    m.bone("body"); m.ball((.06, h + .16, -.1), (.035, .02, .035), "sore", 9, 6); m.ball((-.08, h + .12, .03), (.025, .025, .03), "gore", 9, 6)
    return {"scale": 1.15, "full": .85, "lod": .2}


def gloomhound(m):
    mats(m, hide=("#33303c", "bark", .8), dark=("#1b1920", "bark", .85), eye=glow("#ff9a26"), skin=("#4a3f48", "sinew", .5))
    m.beast(.68, .74, .125, (0, .06, .06), (0, .12, .2), 2); h = m.h
    m.chain(("body", "neck", "head"), .1)
    m.tube([(0, h + .02, -.44), (0, h + .04, -.34), (0, h - .0, -.14), (0, h - .02, .08), (0, h + .02, .28), (0, h + .08, .42), (0, h + .16, .54), (0, h + .19, .62)], [.08, .125, .12, .155, .175, .135, .1, .085], "hide", 20)
    for s in S2:
        m.bone("body"); m.ball((s * .1, h - .02, .3), (.075, .16, .11), "hide", 12, 8); m.ball((s * .09, h - .02, -.3), (.07, .15, .12), "hide", 12, 8)
        for k in range(5):
            m.tube([(s * .06, h + .1, .16 - .07 * k), (s * (.145 - .004 * k), h + .0, .15 - .07 * k), (s * .07, h - .12 + .012 * k, .16 - .07 * k)], [.004, .011, .004], "skin", 6)
    beast_legs(m, "hide", "claw", .62, "dark"); r = random.Random(2)
    for i in range(80):                                   # bristles from the brow to the rump
        t = r.random() ** .8; z = .6 - 1.0 * t; a = r.uniform(-55, 55) * (1 - .55 * t); y = float(np.interp(z, (-.44, -.14, .08, .28, .54, .62), (h + .1, h + .1, h + .115, h + .17, h + .235, h + .26))) - .05; R = .06 + .05 * (1 - t); L = r.uniform(.09, .2) * (1.15 - .75 * t)
        m.chain(("body", "neck", "head"), .1); b = np.array((R * 1.5 * sin(a), y + R * cos(a) - .02, z)); o = np.array((sin(a) * .7, 1, -.75)); o /= np.linalg.norm(o); m.lock([tuple(b), tuple(b + o * L * .5), tuple(b + o * L + (0, -.02, -.04))], r.uniform(.013, .022), "dark", .5, 5)
    m.bone("head"); y, z = h + .19, .66
    m.tube([(0, y, z - .06), (0, y + .015, z + .0), (0, y - .0, z + .08), (0, y - .022, z + .17), (0, y - .034, z + .25), (0, y - .04, z + .275)], [.095, .098, .078, .055, .042, .022], "hide", 16); m.ball((0, y - .025, z + .275), (.022, .016, .016), "black", 9, 6)
    for s in S2:
        m.loft([((s * .055, y + .07, z - .02), .026, .016), ((s * .07, y + .14, z - .045), .022, .012), ((s * .078, y + .21, z - .09), .003, .003)], "dark", 9); m.ball((s * .05, y + .025, z + .078), (.014, .01, .012), "eye", 9, 6); m.tube([(s * .02, y + .045, z + .1), (s * .055, y + .046, z + .068), (s * .078, y + .03, z + .03)], [.007, .012, .006], "hide", 6)
        for k in range(5):
            m.tube([(s * (.03 - .002 * k + .006), y - .058 + .004 * k, z + .24 - .035 * k), (s * (.034 - .002 * k), y - .085 + .008 * (k > 0), z + .238 - .035 * k), (s * .03, y - (.12 if k == 0 else .088), z + .23 - .035 * k)], [.007, .0055, .0006], "tooth", 5)
    m.ball((0, y - .05, z + .12), (.036, .02, .12), "gum", 10, 6); m.bone("jaw"); m.tube([(0, y - .06, z - .0), (0, y - .1, z + .07), (0, y - .108, z + .16), (0, y - .1, z + .22)], [.055, .042, .032, .016], "hide", 12); m.ball((0, y - .078, z + .13), (.026, .012, .09), "gum", 10, 6)
    for s in S2:
        for k in range(4):
            m.tube([(s * .024, y - .085, z + .21 - .035 * k), (s * .026, y - .06, z + .212 - .035 * k), (s * .024, y - (.036 if k == 0 else .058), z + .214 - .035 * k)], [.006, .005, .0006], "tooth", 5)
    m.chain(("body", "tail", "tail2"), .06); m.tube([(0, h + .05, -.42), (0, h + .0, -.54), (0, h - .12, -.68), (0, h - .18, -.86)], [.045, .036, .026, .006], "dark", 9)
    return {"full": .85, "lod": .2}


def quillback(m):
    mats(m, shell=("#2c4a35", "porcelain", .18, .35), rim=("#7d9440", "porcelain", .22, .3), under=("#30261f", "ribbed", .45), leg=("#1f2a20", "plain", .25, .2), eye=glow("#8dff4a"), quill=("#c7bd8f", "plain", .4))
    m.beast(.3, .5, .16, (0, 0, .06), (0, -.01, .12), 1); h = m.h
    for s, n in SIDES:
        m.bone("m" + n, "body", (s * .18, h * .98, 0)); m.bone("m" + n + "2", "m" + n, (s * .36, h * 1.35, 0))
        for q in "fb":                                    # an insect's legs reach out and up
            k = m._id(q + n + "2"); z = .17 if q == "f" else -.2; b = m.bones[k]; m.bones[k] = (b[0], b[1], s * .34, h * 1.35, z * 1.7)
        for q, z in (("f", .17), ("m", 0), ("b", -.2)):
            m.bone(q + n); zz = z * 1.7; m.tube([(s * .1, h, z), (s * .22, h * 1.22, (z + zz) / 2), (s * .35, h * 1.36, zz)], [.034, .036, .026], "leg", 9)
            m.bone(q + n + "2"); m.tube([(s * .35, h * 1.36, zz), (s * .42, h * .9, zz * 1.25), (s * .49, h * .3, zz * 1.45), (s * .54, 0, zz * 1.55)], [.027, .024, .016, .005], "leg", 9)
            for t in (.35, .6, .85):
                m.tube([(s * (.42 + .07 * t), h * (.95 - .75 * t), zz * (1.25 + .2 * t)), (s * (.47 + .07 * t), h * (.85 - .75 * t), zz * (1.25 + .2 * t) - .02)], [.007, .0005], "quill", 5)
    m.chain(("body", "neck", "head"), .05); m.tube([(0, h, -.36), (0, h + .01, -.24), (0, h + .01, 0), (0, h, .2), (0, h, .34)], [.08, .17, .2, .16, .1], "under", 18, .7, (0, 1, 0))
    r = random.Random(6)
    for s, n in SIDES:                                    # two wing cases that can open
        m.bone("shell" + n, "body", (0, h + .1, .16)); rows = []
        for v in np.linspace(0, 1, 11):
            z = .17 - .62 * v; w = .27 * math.sin(math.pi * (.2 + .74 * v)) ** .6
            rows.append([(s * (.004 + w * sin(a)), h + .02 + (.23 * math.sin(math.pi * (.24 + .66 * v)) ** .8) * cos(a), z) for a in np.linspace(0, 96, 9)])
        m.sheet(rows, "shell", .018); m.tube([x[-1] for x in rows], .013, "rim", 7); m.tube([x[0] for x in rows], .009, "rim", 6)
        for i in range(17):
            v, a = r.uniform(.12, .88), r.uniform(8, 80); w = .27 * math.sin(math.pi * (.2 + .74 * v)) ** .6; H = .23 * math.sin(math.pi * (.24 + .66 * v)) ** .8; p = np.array((s * w * sin(a), h + .02 + H * cos(a), .17 - .62 * v)); o = np.array((s * sin(a), cos(a) * 1.1, -.7)); o /= np.linalg.norm(o); L = r.uniform(.11, .2)
            m.tube([tuple(p), tuple(p + o * L * .5), tuple(p + o * L + (0, 0, -.02))], [.011, .008, .0006], "quill" if i % 3 else "rim", 6)
    m.bone("neck"); m.sheet([[(.23 * sin(a) * (1 - .35 * t), h + .03 + .17 * cos(a) * (1 - .45 * t), .17 + .17 * t) for a in range(-100, 101, 20)] for t in np.linspace(0, 1, 5)], "shell", .018)
    m.bone("head"); m.ball((0, h + .01, .4), (.1, .08, .1), "shell", 14, 9)
    for s in S2:
        m.ball((s * .075, h + .035, .44), (.028, .028, .03), "eye", 9, 7); m.tube([(s * .04, h + .06, .47), (s * .1, h + .16, .58), (s * .17, h + .17, .7)], [.009, .006, .002], "leg", 6)
        m.bone("jaw" if s > 0 else "head"); m.tube([(s * .05, h - .03, .46), (s * .105, h - .04, .55), (s * .085, h - .04, .64), (s * .015, h - .04, .69)], [.026, .024, .016, .002], "rim", 8); m.bone("head")
    m.points["fire"] = (0, h + .25, -.1)
    return {"scale": 1.1, "full": .85, "lod": .2}


# --- Sheoldred -------------------------------------------------------------------------------------------------

def sheoldred(m):
    """A queen of porcelain and oil, grown from the back of a thing with eight blades for legs."""
    mats(m, eye=glow("#ffd23a"), vein=glow("#d8301c"), veil=("#17131a", "cloth", .6), gown=("#2a1a24", "cloth", .6), **PORC)
    B, U = m.bone, .62
    B("pelvis", "root", (0, 1.0 + U, 0)); B("spine", "pelvis", (0, 1.14 + U, 0)); B("chest", "spine", (0, 1.3 + U, 0)); B("head", "chest", (0, 1.62 + U, 0)); x = .28; m.w, m.x = .9, x
    for s, n in SIDES:
        B("arm" + n, "chest", (s * x * .76, 1.472 + U, 0)); B("fore" + n, "arm" + n, (s * (x + .09), 1.22 + U, -.01)); B("hand" + n, "fore" + n, (s * (x + .13), .97 + U, .03))
    with m.at((0, U, 0)):
        m.torso("porc", .88, .9, .78, .95, lambda x, y, z: "sinew" if y < 1.2 and abs(x) < .07 and z > 0 else None); m.arm("sinew", "porc", .84, "porc"); talons(m, 1.1, "chrome", .16)
        m.chain(("pelvis", "spine", "chest"), .08)
        for s in S2:
            m.sheet([[m.wrap(1.5 - .16 * t, s * (4 + 70 * u), .018 + .012 * math.sin(math.pi * u)) for u in np.linspace(0, 1, 8)] for t in np.linspace(0, 1, 5)], "porc", .012)
            for k in range(4):
                m.tube([m.wrap(1.28 - .045 * k, s * a, .012) for a in (14, 40, 80, 120)], [.004, .011, .011, .005], "chrome", 6)
            m.tube([m.wrap(1.52 - .45 * t, s * (5 + 4 * math.sin(t * 8)), .012) for t in np.linspace(0, 1, 9)], .004, "vein", 5)
        m.pauldron("L", "porc", "chrome", 1.15, 3, "chrome"); m.pauldron("R", "porc", "chrome", 1.15, 3, "chrome")
        m.mat("skin", "#d9d2c6", "porcelain", .3); m.mat("lips", "#1a0f12", "plain", .15); m.mat("eyewhite", "#0c0a0d", "plain", .1); m.mat("iris", "#ffd23a", "plain", .4, 0, GLOW)
        m.head(jaw=.9, glow=True, brow=None, cheek=1.7, lip=1.2, nose=.8, ears=0, slant=.25, neck=.85, eyes=1.1); C = m.C
        m.sheet([[(sin(a) * (.1 - .01 * t), C[1] + .03 + .11 * t + .02 * cos(a), C[2] + cos(a) * (.114 - .025 * t)) for a in range(-180, 181, 12)] for t in np.linspace(0, 1, 5)], "porc", .012); m.ball((0, C[1] + .12, C[2]), (.092, .06, .1), "porc", 16, 8)
        for s in S2:                                      # the crown of horns
            for (a, b, c), r in (((.06, .12, .02), (.34, .16, .0), (.42, .62, .02)), .038), (((.05, .14, -.02), (.22, .3, -.06), (.2, .62, -.06)), .028), (((.08, .06, -.02), (.34, -.02, -.06), (.52, .24, -.08)), .026):
                horn(m, curve(*[(s * p[0], C[1] + p[1], C[2] + p[2]) for p in (a, b, c)], 9), r, "chrome" if r < .03 else "dporc")
            m.tube([(s * .034, C[1] - .012, m.face(s * .034, -.012) + .001), (s * .036, C[1] - .05, m.face(s * .036, -.05) + .001), (s * .03, C[1] - .1, m.face(s * .03, -.1) + .001)], [.004, .003, .0008], "oil", 5)
        m.points["fire"] = (0, 1.4 + U, .4)
        m.cape("veil", "gown", 1.6, .72, .13, .42, -.13, -.42, 5, .03, .06, None, .2)
    b = m.bone("abdomen", "pelvis", (0, .98 + 0, -.2)); m.chain(("pelvis", "abdomen"), .16)
    m.tube([(0, 1.72, .02), (0, 1.52, .0), (0, 1.34, -.02), (0, 1.2, -.06)], [.13, .19, .27, .3], "sinew", 20)
    m.tube([(0, 1.12, .34), (0, 1.2, .16), (0, 1.18, -.1), (0, 1.16, -.34)], [.12, .27, .32, .24], "dsinew", 20)
    m.tube([(0, 1.18, -.34), (0, 1.3, -.56), (0, 1.36, -.86), (0, 1.22, -1.14), (0, 1.02, -1.34), (0, .92, -1.46)], [.2, .36, .42, .34, .18, .03], "dsinew", 22)
    for k in range(6):                                    # plates over the swollen back, spines between them
        z = -.42 - .17 * k; R = (.36, .43, .455, .42, .34, .22)[k]; y = (1.26, 1.33, 1.36, 1.32, 1.2, 1.08)[k]
        m.sheet([[((R + .025 * t) * sin(a), y + (R + .03 * t) * cos(a) * .98, z - .2 * t) for a in range(-100, 101, 14)] for t in np.linspace(0, 1, 4)], "porc" if k % 2 == 0 else "dporc", .024); horn(m, [(0, y + R, z - .12), (0, y + R + .16, z - .2), (0, y + R + .3, z - .36)], .034, "chrome")
        for s in S2:
            m.ball((s * R * .93, y - .16, z - .08), (.03, .05, .05), "vein", 9, 7)
    for s in S2:                                          # a maw in front of the lower body
        m.tube([(s * .05, 1.2, .38), (s * .14, 1.14, .42), (s * .13, .98, .46), (s * .02, .86, .48)], [.03, .04, .03, .004], "porc", 10)
        for k in range(5):
            m.tube([(s * (.13 - .008 * k), 1.14 - .05 * k, .42 + .01 * k), (s * .06, 1.12 - .05 * k, .45 + .01 * k), (s * .02, 1.1 - .05 * k, .46 + .01 * k)], [.012, .008, .0008], "chrome", 6)
    m.ball((0, 1.05, .36), (.11, .15, .08), "oil", 14, 9)
    for i in range(4):
        for s, n in SIDES:
            z0 = .26 - .2 * i; ang = (52, 82, 112, 142)[i]; ox, oz = sin(ang), cos(ang)
            K, E = (s * (.24 + .52 * ox), 1.78, z0 + .55 * oz), (s * (.24 + 1.02 * ox), 0, z0 + 1.1 * oz)
            m.bone(f"leg{n}{i}", "root", (s * .22, 1.16, z0)); m.tube([(s * .16, 1.14, z0), (s * (.24 + .24 * ox), 1.42, z0 + .25 * oz), K], [.075, .066, .045], "sinew", 12); m.tube([(s * (.24 + .1 * ox), 1.3, z0 + .1 * oz), (s * (.24 + .3 * ox), 1.56, z0 + .3 * oz), (s * (.24 + .52 * ox), 1.82, z0 + .55 * oz)], [.05, .062, .03], "porc", 10, .6)
            m.bone(f"leg{n}{i}2", f"leg{n}{i}", K); m.ball(K, .062, "chrome", 10, 7); m.tube([K, (s * (.24 + .74 * ox), 1.15, z0 + .8 * oz), (s * (.24 + .92 * ox), .5, z0 + 1.0 * oz), E], [.05, .058, .036, .003], "porc", 10, .55); m.tube([K, (s * (.24 + .7 * ox), 1.28, z0 + .74 * oz), (s * (.24 + .82 * ox), .86, z0 + .88 * oz)], [.03, .034, .008], "oil", 8)
    return {"ao": .5, "full": .55, "lod": .12, "scale": .92}


# --- the town ------------------------------------------------------------------------------------------------------

def folk(m, skin, hair, coat, trim, w=1.0, x=.3, **face):
    mats(m, coat=(coat, "cloth", .9), trim=(trim, "cloth", .85), linen=("#b9ad94", "cloth", .95), hair=(hair, "plain", .8, 0, HAIR))
    m.mat("skin", skin, "plain", .55, 0, SKIN); m.mat("lips", "#935548", "plain", .5, 0, SKIN); m.mat("eyewhite", "#e4ded2", "plain", .2, 0, EYE); m.mat("iris", "#4a3826", "plain", .15, 0, EYE); m.mat("brow", hair, "plain", .85, 0, EYE)
    m.body(1.0, x); m.torso("linen", w, face.pop("bust", 0), face.pop("waist", .98), 1.0); m.leg("dleather", "leather", .95, .4); m.arm("coat", "coat", .95, "skin", cuff="trim")
    m.wear("coat", 1.55, 1.0, .018, 16, thick=.012); m.wear("coat", 1.03, .22, .022, 22, .2, fold=.018, folds=8, rows=11, soft=(1.0, .5), hem="trim"); m.head(**face)


def elder(m):
    folk(m, "#c79f86", "#cfcac0", "#3b4450", "#8b7348", .98, .295, age=2, cheek=1.5, nose=1.25, beard="hair", brows=1.3)
    C = m.C; m.flow("hair", 12, -34, 34, .24, .02, .006, .02, -.4, .6, -.07); m.scalp("hair", lambda s: .07 - .03 * s, 1.08, -.08, .006); m.flow("hair", 18, 90, 270, .2, .02, .01, .015, .1, .4, .03)
    hood(m, "coat", .135, .165, .08, .19, lining="trim", peak=.0); m.belt("leather", 1.05, .05, .034, "brass"); m.cape("coat", None, 1.55, .3, .18, .32, -.14, -.24, 4, .02, .08)
    m.mat("lamp", "#ffb04a", "plain", .4, 0, GLOW); m.bone("chest"); m.tube([(-.08, 1.52, .1), (0, 1.36, .15), (.08, 1.52, .1)], .004, "brass", 5); m.ball((0, 1.34, .155), (.016, .022, .01), "lamp", 8, 6)
    return {"full": .4, "lod": .12}


def healer(m):
    folk(m, "#d9b39a", "#6b3b22", "#586a4a", "#c9bfa2", .88, .275, bust=.9, waist=.86, jaw=.9, lip=1.1, eyes=1.08, neck=.85)
    m.scalp("hair", lambda s: .074 - .04 * s, 1.09, -.09, .006); m.flow("hair", 26, 80, 280, .3, .022, .014, .02, .2, .4, .07); m.belt("leather", 1.06, .05, .034, "brass")
    m.skirt(1.02, .5, .6); m.sheet([[m.wrap(1.04 - .62 * t, a, .05 + .02 * t, .2) for a in range(-30, 31, 10)] for t in np.linspace(0, 1, 7)], "linen", .008)
    m.chain(("pelvis", "spine", "chest"), .08); m.wear("trim", 1.56, 1.36, .036, 10, thick=.014, fold=.01, folds=13, low=.1); m.strap("leather", (1.5, 30), (1.05, -60), .03, .05); p = m.wrap(1.0, -72, .08); m.box((p[0], .96, p[2]), (.08, .16, .18), "leather", .02)
    m.mat("vial", "#ff4a3a", "plain", .3, 0, GLOW); m.mat("vialb", "#4a8aff", "plain", .3, 0, GLOW)
    for a, c in ((38, "vial"), (52, "vialb"), (66, "vial")):
        p = m.wrap(1.02, a, .055); m.lathe((p[0], .97, p[2]), [(0, 0), (.017, .004), (.018, .035), (.008, .05), (.009, .062), (0, .064)], c, 10)
    return {"full": .42, "lod": .12}


def vendor(m):
    folk(m, "#cc9b7c", "#4a3222", "#6a4326", "#a5672e", 1.18, .335, waist=1.5, jaw=1.2, beard="hair", age=1, cheek=1.3, neck=1.35)
    m.bone("spine"); m.ball((0, 1.13, .03), (.2, .18, .15), "linen", 18, 12); m.scalp("hair", lambda s: .078 - .03 * s, 1.07, -.08, .006); m.belt("leather", 1.02, .07, .07, "brass")
    m.skirt(1.02, .5, .6); m.sheet([[m.wrap(1.3 - .75 * t, a * (1 - .15 * t), .06 + .03 * math.sin(math.pi * min(1, t * 1.6)), .2) for a in range(-40, 41, 10)] for t in np.linspace(0, 1, 9)], "leather", .01)
    m.bone("head"); C = m.C; m.lathe((0, C[1] + .06, C[2] - .01), [(0, .12), (.07, .11), (.095, .05), (.098, .0), (.16, -.012), (.165, -.022), (.09, -.012)], "leather", 24, squash=(1, 1.15), rot=(-6, 0, 0)); m.lathe((0, C[1] + .06, C[2] - .01), [(.1, .03), (.104, .02), (.102, .0)], "trim", 24, squash=(1, 1.15), rot=(-6, 0, 0))
    m.bone("chest"); m.loft([((0, 1.02, -.3), .2, .11), ((0, 1.2, -.31), .24, .14), ((0, 1.42, -.29), .22, .13), ((0, 1.52, -.26), .12, .08)], "leather", 18, 3); m.tube([(-.24, 1.58, -.27), (.24, 1.58, -.27)], .07, "trim", 14); m.strap("dleather", (1.52, -34), (1.15, -70), .04, .03); m.strap("dleather", (1.52, 34), (1.15, 70), .04, .03)
    m.mat("lamp", "#ffb04a", "plain", .4, 0, GLOW); m.lathe((.27, 1.12, -.3), [(0, .1), (.03, .09), (.035, .0), (.03, -.01), (0, -.012)], "lamp", 10); m.lathe((.27, 1.12, -.3), [(0, .14), (.045, .1), (.03, .095)], "brass", 10); m.points["lamp"] = (.27, 1.16, -.3)
    return {"full": .42, "lod": .12}


ALL = {f.__name__: f for f in (scrabbler, bonewalker, hexcaller, brute, warden, rotling, gloomhound, quillback, bone_archer, wraith, zealot, reaver, moonsister, spitter, thornback, sheoldred, elder, healer, vendor)}
if __name__ == "__main__":
    run(ALL)

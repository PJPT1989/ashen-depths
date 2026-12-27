"""The three heroes. python3 heroes.py [ajani|ajani_hair|...]. Outer clothes and hair are
models of their own (_over, _hair), so armour and helmets can take their place; gear.py cuts the armour to each hero's measure."""
import math
import random

import numpy as np

from actor_kit import EYE, GLOW, HAIR, S2, SKIN, cos, run, sin

WHO = {"ajani": {"skin": "#d9b880", "hair_col": "#f5f0db", "glow": "#ffeb99"}, "chandra": {"skin": "#edb894", "hair_col": "#ff731a", "glow": "#ff8c26"}, "liliana": {"skin": "#e0c2b3", "hair_col": "#1a141a", "glow": "#b359ff"}}


def person(m, id, skin=None, lips=None, iris="#4a3020", hair=None, brow=None, glow_eyes=False):
    d = WHO[id]
    m.mat("skin", skin or d["skin"], "plain", .5, 0, SKIN)
    m.mat("lips", lips or "#a85a50", "plain", .38, 0, SKIN)
    m.mat("eyewhite", "#e9e4dc", "plain", .16, 0, EYE)
    m.mat("iris", "#%02x%02x%02x" % tuple(int(int(iris[i:i + 2], 16) * (.62 if glow_eyes else 1)) for i in (1, 3, 5)), "plain", .1, 0, GLOW if glow_eyes else EYE)
    m.mat("hair", hair or d["hair_col"], "plain", .5, 0, HAIR)
    m.mat("brow", brow or hair or d["hair_col"], "plain", .75, 0, EYE)
    m.mat("glow", d["glow"], "plain", .4, 0, GLOW)
    m.mat("brass", "#c9954a", "plain", .3, 1); m.mat("gold", "#efbf56", "plain", .22, 1); m.mat("steel", "#c2c7d0", "plain", .28, 1); m.mat("dsteel", "#6d717c", "plain", .38, 1); m.mat("iron", "#3f3d44", "plain", .45, .9)
    m.mat("leather", "#6b4227", "leather", .6); m.mat("dleather", "#35241b", "leather", .6); m.mat("white", "#e9e3d6", "cloth", .85)


def ajani(m):
    person(m, "ajani", skin="#e4cda2", iris="#3f9ad8", hair="#f3ecd8", brow="#cdb98e")
    m.mat("fur", "#dfc698", "bark", .85); m.mat("muzzle", "#f6eedb", "bark", .8); m.mat("nose", "#3a2220", "plain", .35); m.mat("cream", "#eae2cf", "cloth", .85); m.mat("belt", "#7a4c2b", "leather", .6); m.mat("claw", "#3b2c26", "plain", .3)
    m.body(1.14, .355); m.ar = 1.24
    m.torso("fur", 1.2, 0, 1.08, 1.0); m.leg("belt", "belt", 1.15, .4, "gold"); m.arm("fur", "fur", 1.24, "fur", cuff="gold")
    m.tag = "over"
    for n, s in (("R", -1), ("L", 1)):
        m.chain(("fore" + n, "hand" + n), .02); x = m.x
        m.tube([(s * (x + .1), 1.15, 0), (s * (x + .115), 1.06, .012), (s * (x + .127), .99, .026)], [.079, .07, .056], "belt", 14); m.tube([(s * (x + .122), 1.02, .02), (s * (x + .125), 1.0, .024)], .064, "gold", 14)
    m.strap("belt", (1.52, -30), (1.1, 62), .06, .012); m.strap("belt", (1.52, 210), (1.1, 118), .06, .012); m.chain(("pelvis", "spine", "chest"), .08); p = m.wrap(1.34, 12, .03); m.lathe(p, [(0, .012), (.03, .01), (.044, 0)], "gold", 18, "z"); m.lathe(p, [(0, .02), (.014, .016), (.018, .008)], "glow", 12, "z")
    m.belt("belt", 1.05, .09, .024, "gold"); m.wear("cream", 1.03, .5, .02, 0, .12, fold=.016, folds=9, soft=(1.02, .6), hem="gold", hemw=.02)
    m.pauldron("L", "gold", "belt", 1.4, 2); m.pauldron("R", "belt", "gold", 1.25, 1)
    m.cape("cream", None, 1.55, .5, .19, .33, -.14, -.27, 4, .024, .08, "gold")
    m.tag = "body"; m.head("fur", "muzzle", nose=.0, lip=0, jaw=1.25, chin=.6, cheek=.6, brows=1.5, neck=1.4, ears=0, eyes=1.15, slant=.14, brow=None)
    m.bone("head"); C = m.C
    m.loft([((0, C[1] - .098, C[2] + .06), .028, .035), ((0, C[1] - .078, C[2] + .078), .046, .055), ((0, C[1] - .05, C[2] + .09), .05, .06), ((0, C[1] - .028, C[2] + .09), .034, .052), ((0, C[1] - .01, C[2] + .08), .022, .036)], "muzzle", 18)
    m.tube([(0, C[1] + .035, C[2] + .094), (0, C[1] + .0, C[2] + .115), (0, C[1] - .025, C[2] + .146)], [.024, .022, .02], "fur", 12); m.loft([((0, C[1] - .045, C[2] + .148), .006, .005), ((0, C[1] - .033, C[2] + .15), .016, .011), ((0, C[1] - .022, C[2] + .147), .021, .013), ((0, C[1] - .014, C[2] + .143), .012, .008)], "nose", 12)
    m.tube([(0, C[1] - .045, C[2] + .151), (0, C[1] - .06, C[2] + .149)], .0018, "nose", 5)
    for s in S2:
        m.tube([(0, C[1] - .06, C[2] + .149), (s * .014, C[1] - .068, C[2] + .144), (s * .032, C[1] - .064, C[2] + .125), (s * .044, C[1] - .056, C[2] + .1)], .0018, "nose", 5)
        with m.at((s * .072, C[1] + .1, C[2] - .012), (-8, 0, -s * 26)):
            m.loft([((0, -.02, 0), .036, .02), ((0, .02, 0), .032, .016), ((0, .05, -.002), .018, .01), ((0, .066, -.003), .004, .004)], "fur", 12); m.loft([((0, -.01, .012), .022, .008), ((0, .02, .01), .019, .008), ((0, .046, .005), .008, .005)], "muzzle", 10)
        for k in range(3):
            m.tube([(s * .035, C[1] - .042 - k * .009, C[2] + .125), (s * .1, C[1] - .035 - k * .018, C[2] + .12), (s * .15, C[1] - .048 - k * .026, C[2] + .095)], [.0011, .0009, .0003], "hair", 4)
    m.tag = "hair"; r = random.Random(7)
    m.chain(("chest", "head"), .07)
    for i in range(150):                                  # the mane
        a = r.uniform(28, 332); e = r.uniform(-62, 80)
        b = np.array([.092 * sin(a) * cos(e), .125 * sin(e) - .01, .098 * cos(a) * cos(e) - .012]) + C
        L = r.uniform(.12, .2) * (1.25 if e < 0 else .9)
        d = np.array([sin(a) * cos(e) * .9, .35 * sin(e) - .55, cos(a) * cos(e) * .55 - .28]); d /= np.linalg.norm(d); o = np.array([sin(a) * cos(e), sin(e) * .8 + .15, cos(a) * cos(e)])
        m.lock([tuple(b * 1 - o * .01), tuple(b + o * .045 + d * L * .25), tuple(b + o * .055 + d * L * .65), tuple(b + o * .035 + d * L)], r.uniform(.02, .032), "hair" if i % 5 else "muzzle", .45, 6, tuple(o))



def chandra(m):
    person(m, "chandra", lips="#b85c4e", iris="#b06a1c", brow="#8a3410")
    m.mat("red", "#a5281a", "leather", .5); m.mat("dred", "#5d1712", "leather", .55); m.mat("pants", "#4b3428", "cloth", .85); m.mat("flame", "#ff7a1e", "plain", .5, 0, GLOW); m.mat("flamec", "#ffb63c", "plain", .5, 0, GLOW); m.mat("glass", "#ff9a3a", "plain", .08, .3)
    m.body(.95, .285); m.ar = .92
    m.torso("white", .9, .75, .92, .98); m.leg("pants", "dleather", .93, .5, "brass", knee="brass"); m.arm("red", "red", .92, glove="dleather", cuff="brass")
    m.tag = "over"
    m.wear("red", 1.555, 1.0, .02, 24, thick=.012, dip=.03); m.wear("red", 1.02, .6, .026, 40, .16, fold=.012, folds=7, low=.1, hem="brass", hemw=.025)
    for s in S2:                                          # lapels and clasps
        m.chain(("pelvis", "spine", "chest"), .08)
        m.sheet([[m.wrap(y, s * (22 + 16 * t * k), .034 - .008 * t) for t in np.linspace(0, 1, 4)] for y, k in ((1.54, .5), (1.46, 1.3), (1.38, 1), (1.28, .2))], "dred", .006)
        for y in (1.26, 1.19, 1.12):
            p = m.wrap(y, s * 21, .036); m.ball(p, (.012, .012, .008), "brass", 10, 6)
    m.belt("dleather", 1.03, .055, .034, "brass"); m.strap("dleather", (1.5, -38), (1.08, 48), .034, .034)
    for a, k in ((62, 0), (80, 1), (-70, 0)):
        p = m.wrap(1.0, a, .06); m.box((p[0], .985, p[2]), (.06, .085, .05), "leather", .012, (0, a, 0))
    m.pauldron("R", "brass", "gold", 1.0, 3); m.bone("armR"); m.ball((-.29, 1.56, .055), .02, "glow", 10, 8)

    m.tag = "body"; m.head(jaw=.94, nose=.85, cheek=1.1, chin=.95, lip=1.15, eyes=1.1, neck=.86)
    m.chain(("chest", "head"), .05)
    m.sheet([[(.093 * sin(a) * (1 + .1 * t), 1.6 - .06 * t + .008 * math.sin(a * .12), .088 * cos(a) * (1 + .15 * t) - .008) for a in range(0, 361, 15)] for t in np.linspace(-.6, 1, 6)], "dred", .014)
    m.tag = "hair"; m.bone("head")
    m.scalp("hair", lambda s: .072 - .05 * s ** 3, 1.1, -.08, .012)
    r = random.Random(4)
    m.bone("hair", "head", (0, 1.9, -.03)); m.chain(("head", "hair"), .05)
    for i in range(44):                                   # hair that burns
        a, e = r.uniform(0, 360), r.uniform(5, 85)
        b = np.array([.082 * sin(a) * cos(e), .115 * sin(e), .098 * cos(a) * cos(e) - .01]) + m.C
        if b[2] > .06 and b[1] < 1.88:
            continue
        L = r.uniform(.1, .2) * (.6 + .6 * sin(e))
        d = np.array([.6 * sin(a) * cos(e), .75 + .4 * sin(e), .45 * cos(a) * cos(e) - .55])
        d /= np.linalg.norm(d)
        w = np.array([r.uniform(-.03, .03) for _ in range(3)])
        m.lock([tuple(b), tuple(b + d * L * .35 + w), tuple(b + d * L * .7 - w * .5 + (0, .01, 0)), tuple(b + d * L + (0, .03, -.02))], r.uniform(.016, .028), ("hair", "flame", "flame", "flamec")[i % 4], .7)
    m.bone("head")
    m.sheet([[(.0935 * sin(a), m.C[1] + .078 + h - .02 * (1 - cos(a)) / 2, .108 * cos(a) + m.C[2]) for a in range(0, 361, 12)] for h in (-.012, .012)], "dleather", .005)
    for s in S2:                                          # goggles pushed up on the brow
        with m.at((s * .034, m.C[1] + .082, m.C[2] + .104), (-14, s * 16, 0)):
            m.lathe((0, 0, 0), [(.021, -.01), (.029, -.008), (.03, .012), (.025, .017), (.022, .012)], "brass", 18, "z"); m.lathe((0, 0, 0), [(0, .012), (.014, .011), (.0225, .008)], "glass", 16, "z")
    m.points["fire"] = (0, 1.98, -.03)


def liliana(m):
    person(m, "liliana", lips="#7a2038", iris="#a050e0", brow="#171016")
    m.mat("violet", "#3c1a50", "cloth", .55); m.mat("dviolet", "#1c0f26", "cloth", .6); m.mat("silver", "#cdc6d4", "plain", .22, 1); m.mat("veil", "#120d16", "cloth", .7); m.mat("lace", "#26142f", "leather", .5)
    m.body(.93, .27); m.ar = .84
    pick = lambda x, y, z: "skin" if y > 1.475 - .3 * max(0, z) and y > 1.44 else None
    m.torso("violet", .86, 1.0, .84, 1.02, pick); m.leg("dviolet", "dleather", .88, .5, "silver"); m.arm("skin", "lace", .82, glove="lace")
    m.tag = "over"
    for s, n in zip(S2, "RL"):                            # sleeves off the shoulder
        m.chain(("chest", "arm" + n), .06)
        m.tube([(s * .222, 1.455, 0), (s * .255, 1.405, -.002), (s * .287, 1.33, -.004), (s * .305, 1.27, -.006)], [.072, .078, .07, .058], "violet", 16)
    m.wear("lace", 1.36, 1.05, .008, 0, thick=.01, dip=-.02)
    for a in (-60, -30, 0, 30, 60):                       # boning of the bodice
        m.chain(("pelvis", "spine", "chest"), .08); m.tube([m.wrap(y, a * (.9 + .5 * (y - 1.05)), .02) for y in np.linspace(1.06, 1.36, 8)], .0036, "silver", 5)
    m.wear("violet", 1.09, .1, .016, 34, .22, fold=.03, folds=9, rows=15, n=49, low=.02, soft=(1.0, .5), hem="silver", hemw=.016)
    m.wear("dviolet", 1.07, .16, .008, 12, .17, fold=.02, folds=7, rows=13, soft=(1.0, .5))
    m.belt("silver", 1.075, .03, .026, tilt=0); m.bone("pelvis"); p = m.wrap(1.06, 0, .035); m.poly([(0, .04), (.03, .01), (0, -.06), (-.03, .01)], .012, "silver", "z", p, .003); m.ball((p[0], p[1], p[2] + .008), (.012, .017, .008), "glow", 10, 8)

    m.tag = "body"; m.head(jaw=.88, nose=.85, cheek=1.15, chin=.9, lip=1.3, eyes=1.1, neck=.8, slant=.12)
    m.tag = "over"; m.collar("violet", .15, .11, 62, .09, 1.35, "dviolet"); m.collar("silver", .012, .108, 62, .004, 1.0); m.tag = "body"
    m.bone("chest")
    m.tube([(.085 * sin(a), 1.525 - .035 * max(0, cos(a)), .098 * cos(a) + .012) for a in range(-80, 81, 10)], .003, "silver", 5); p = (0, 1.468, .118); m.poly([(0, .02), (.014, 0), (0, -.022), (-.014, 0)], .008, "glow", "z", p, .002)
    m.tag = "hair"; m.bone("hair", "head", (0, 1.72, -.09))
    m.bone("head"); m.scalp("hair", lambda s: .07 - .03 * s ** 2, 1.1, -.09, .006)
    m.chain(("head", "hair"), .08); m.flow("hair", 38, 66, 294, lambda a: .42 + .14 * (1 - abs(cos(a / 2 + 90))), .026, .012, .035, .25, .4, .075)
    m.flow("hair", 5, 40, 66, .3, .017, .012, .02, 0, .5, .08); m.flow("hair", 5, 294, 320, .3, .017, .012, .02, 0, .5, .08)
    m.bone("head"); C = m.C
    for h, w in ((.074, .0045), (.086, .0025)):           # the circlet, rising to a point in front
        m.tube([(.0945 * sin(a), C[1] + h + .02 * max(0, cos(a)) ** 6, .111 * cos(a) + C[2]) for a in range(0, 361, 12)], w, "silver", 6)
    for s in S2:
        for k in range(3):
            a = s * (24 + k * 22); m.tube([(.095 * sin(a), C[1] + .08, .111 * cos(a) + C[2]), (.1 * sin(a), C[1] + .12 - k * .008, .114 * cos(a) + C[2]), (.112 * sin(a), C[1] + .155 - k * .022, .108 * cos(a) + C[2])], [.0045, .0035, .0006], "silver", 6)
    m.ball((0, C[1] + .1, C[2] + .114), (.008, .011, .006), "glow", 10, 8)


def part(fn, tag):
    def make(m):
        m.only = tag
        fn(m)
    return make


ALL = {n + ("" if t == "body" else "_" + t): part(f, t) for n, f in (("ajani", ajani), ("chandra", chandra), ("liliana", liliana)) for t in ("body", "over", "hair")}
if __name__ == "__main__":
    run(ALL)

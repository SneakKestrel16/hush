"""Nibbles: a small green burglar in his Sunday best."""

import numpy as np

from anatomy import Frame, crumple, hand, strands, teeth
from common import cloth_paint, jawed, lay, mask, only, skin_paint, sleeve, top4
from doctor import hang2
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.6
HEAD = (0, 0.7, 0.07)


def build():
    bones = {
        "root": (None, (0, 0.3, 0)), "spine": ("root", (0, 0.35, 0)), "chest": ("spine", (0, 0.45, 0)),
        "neck": ("chest", (0, 0.56, 0.02)), "head": ("neck", (0, 0.61, 0.045)), "jaw": ("head", (0, 0.67, 0.09)), "earL": ("head", (-0.1, 0.71, 0.05)), "earR": ("head", (0.1, 0.71, 0.05)),
    }
    f = Frame(HEAD)
    s = Sculpt("skin", 0.0011)
    s.add(ell(f(0, 0.012, 0), (0.122, 0.1, 0.112)), "head")
    s.add(ell(f(0, -0.04, 0.045), (0.1, 0.062, 0.085)), "head", 0.05)
    s.pair(lambda m: ell(f(m * 0.066, -0.018, 0.078), (0.036, 0.03, 0.03)), "head", 0.03)
    s.add(curve([f(0, 0.022, 0.105, 0.017), f(0, 0.012, 0.15, 0.019), f(0, -0.012, 0.2, 0.021), f(0, -0.042, 0.232, 0.0185)], 8), "head", 0.022)
    s.pair(lambda m: ell(f(m * 0.0165, -0.036, 0.215), (0.011, 0.0115, 0.0145)), "head", 0.008)
    s.pair(lambda m: ell(f(m * 0.0135, -0.047, 0.223), (0.005, 0.006, 0.006)), None, 0.003, None, True)
    s.add(ell(f(0, -0.09, 0.088), (0.026, 0.022, 0.026)), "jaw", 0.03)
    s.cut(curve([f(-0.104, -0.022, 0.082, 0.004), f(-0.07, -0.05, 0.122, 0.0125), f(-0.035, -0.06, 0.142, 0.014), f(0, -0.063, 0.146, 0.0145), f(0.035, -0.06, 0.142, 0.014), f(0.07, -0.05, 0.122, 0.0125), f(0.104, -0.022, 0.082, 0.004)], 8), 0.004, "maw", "jaw")
    s.cut(ell(f(0, -0.055, 0.085), (0.078, 0.022, 0.056)), 0.006, "maw", "head")
    eyes = []
    for m in (-1, 1):
        s.add(curve([f(m * 0.02, 0.05, 0.106, 0.011), f(m * 0.056, 0.072, 0.092, 0.013), f(m * 0.094, 0.056, 0.058, 0.01)], 8), "head", 0.018)
        c = f(m * 0.052, 0.035, 0.09)
        eyes.append(c)
        s.add(ell(c, 0.0325), "head", 0.01)
        s.cut(ell(f(m * 0.053, 0.034, 0.122), (0.027, 0.0225, 0.03)), 0.003)
        L = "L" if m < 0 else "R"
        # ears like a bat's
        def ear(p, m=m):
            q = (p - np.array(f(m * 0.105, 0.012, -0.01), F)) @ turn(0, m * 0.35, m * 0.32)
            x = q[:, 0] * m
            t = np.clip(x / 0.21, 0, 1)
            half = 0.052 * np.sqrt(np.maximum(1 - t, 0)) * (0.65 + 0.55 * t * 1.0) + 0.002
            y = q[:, 1] - 0.028 * t
            bowl = q[:, 2] + 0.026 * (1 - (y / np.maximum(half, 1e-3)) ** 2) * (1 - t * 0.7)
            return np.maximum.reduce([(np.abs(y) - half) * 0.8, np.abs(bowl) * 0.75 - 0.0042 - 0.003 * (1 - t), x - 0.21, -x - 0.02])
        s.add(ear, f"ear{L}", 0.014, "ear")
    s.add(cone((0, 0.52, 0.0), (0, 0.64, 0.05), 0.036, 0.036), "neck", 0.02)
    skin = carve(s, (-0.36, 0.5, -0.12), (0.36, 0.86, 0.34), 9500, 1.25, coarse=1.6)
    names, who = s.looks(skin.p)
    M = lambda *n: mask(names, who, *n)
    v = skin.p
    c = v - np.array(HEAD, F)
    wart = np.clip(step(0.3, 0.62, noise(v, 85, 4)), 0, 1) * step(-0.1, 0.25, noise(v, 14, 6)) * (1 - 0.8 * M("ear"))
    lines = step(0.0, 1.0, 1 - np.abs(np.sin(c[:, 1] * 260 + 1.5 * noise(v, 30, 2))) * 3) * step(0.045, 0.065, c[:, 1]) * step(0, 0.05, c[:, 2])
    vein = step(0.88, 0.98, ridge(v, 20, 2, 8)) * M("ear")
    skin.push(wart * 0.0034 - lines * 0.0016 + vein * 0.0009 + fbm(v, 90, 3, 2) * 0.0006 - step(0.9, 0.99, np.cos(c[:, 2] * 420)) * step(0.13, 0.16, c[:, 2]) * step(0.0, 0.01, c[:, 1] + 0.03) * 0.001).measure()
    rgb = skin_paint(skin, (0.17, 0.24, 0.075), (0.07, 0.12, 0.04), (0.2, 0.13, 0.05), 4, 0.5)
    rgb = lay(rgb, vec(0.33, 0.14, 0.09), np.clip(step(0.15, 0.22, c[:, 2]) * 0.65 + M("ear") * step(-0.2, 0.5, skin.n[:, 2]) * 0.5, 0, 1))
    rgb = lay(rgb, vec(0.25, 0.05, 0.05), vein * 0.7)
    rgb = lay(rgb, vec(0.3, 0.27, 0.11), wart * 0.6)
    rgb = lay(rgb, vec(0.05, 0.006, 0.008), M("maw"))
    eye = np.minimum(*[np.sqrt((((v - np.array(q, F))[:, :2]) ** 2).sum(1)) for q in eyes])
    rgb = lay(rgb, vec(0.07, 0.04, 0.05), step(0.036, 0.026, eye) * step(0.06, 0.09, c[:, 2]) * 0.7)
    skin.paint(rgb, 0.48 - 0.12 * step(0.12, 0.2, c[:, 2]) - 0.25 * M("maw"), 0, 0.8)

    e = Sculpt("eyes", 0.0008)
    for q in eyes:
        e.add(ell(q, 0.0288), "head", 0, "eye")
    ball = carve(e, (-0.09, 0.69, 0.1), (0.09, 0.78, 0.2), 1100, 1.9, coarse=1.2)
    near = np.minimum(*[np.hypot(ball.p[:, 0] - q[0] * 0.96, ball.p[:, 1] - q[1] + 0.002) for q in eyes])
    slit = np.minimum(*[np.maximum(np.abs(ball.p[:, 0] - q[0] * 0.96) * 2.6, np.abs(ball.p[:, 1] - q[1] + 0.002)) for q in eyes])
    rgb = mix(vec(0.75, 0.5, 0.04), vec(0.4, 0.12, 0.01), step(0.006, 0.016, near)[:, None]) * (1 + 0.4 * noise(ball.p, 300, 2))[:, None]
    rgb = lay(rgb, vec(0.5, 0.42, 0.25), step(0.0165, 0.0185, near))
    ball.paint(lay(rgb, vec(0.004, 0.004, 0.003), np.maximum(step(0.0105, 0.0085, slit), step(0.0016, 0, np.abs(near - 0.0172)))), 0.04)

    t = Sculpt("teeth", 0.0009)
    teeth(t, f, -0.046, 0.131, 0.08, 0.06, 17, 0.0155, 0.0054, bone="head", crooked=1.3, sharp=0.75, seed=4)
    teeth(t, f, -0.077, 0.12, 0.072, 0.055, 15, 0.014, 0.005, up=True, bone="jaw", crooked=1.3, sharp=0.75, seed=9)
    bite = carve(t, (-0.11, 0.59, 0.06), (0.11, 0.69, 0.23), 3000, 1.4, coarse=1)
    n1, w1 = t.looks(bite.p)
    b = np.clip(fbm(bite.p, 90, 3, 3) + 0.45, 0, 1)
    bite.paint(lay(mix(vec(0.55, 0.42, 0.13), vec(0.24, 0.13, 0.03), b[:, None]), vec(0.16, 0.03, 0.03), mask(n1, w1, "gum")), 0.2)

    d = Sculpt("suit", 0.0017)
    fold = lambda p: crumple(p, (0.1, 1, 0), 0.004, 20, 5) + 0.004 * noise(p, 16, 2)
    paunch = ell((0, 0.4, 0.0), (0.142, 0.155, 0.128))
    tails = lambda p: np.maximum.reduce([np.abs(np.hypot(p[:, 0], p[:, 2] + 0.0) - 0.135 - 0.18 * np.maximum(0.36 - p[:, 1], 0)) * 0.8 - 0.005, p[:, 2] + 0.02, p[:, 1] - 0.4, 0.13 + 0.5 * np.abs(np.abs(p[:, 0]) - 0.055) - p[:, 1], 0.006 - np.abs(p[:, 0])])
    d.add(lambda p: paunch(p) - fold(p), "spine", 0, "coat")
    d.add(ell((0, 0.51, 0.0), (0.115, 0.07, 0.085)), "chest", 0.05, "coat")
    d.add(tails, "root", 0.004, "coat")
    d.add(lambda p: np.maximum(np.maximum(paunch(p) - fold(p) * 0.5 - 0.004, np.abs(p[:, 0]) - 0.012 - 0.42 * np.maximum(p[:, 1] - 0.3, 0)), 0.02 - p[:, 2]), "spine", 0.001, "vest")
    d.add(ell((0, 0.555, 0.055), (0.062, 0.03, 0.042)), "chest", 0.006, "shirt")
    d.pair(lambda m: curve([(m * 0.008, 0.28, 0.115, 0.005), (m * 0.05, 0.38, 0.13, 0.0085), (m * 0.078, 0.49, 0.095, 0.0105), (m * 0.05, 0.575, 0.03, 0.009)], 8), "chest", 0.004, "silk")
    d.pair(lambda m: ell((m * 0.027, 0.568, 0.1), (0.026, 0.0165, 0.0115), turn(0, 0, m * 0.25)), "chest", 0.002, "bow")
    d.add(ell((0, 0.567, 0.104), 0.0105), "chest", 0.001, "bow")
    for y in (0.33, 0.39, 0.45):
        d.add(ell((0, y, 0.137 - abs(y - 0.4) * 0.13), (0.0085, 0.0085, 0.0045)), "spine", 0, "brass")
    d.add(curve([(0.0, 0.39, 0.143, 0.0024), (0.035, 0.358, 0.14, 0.0024), (0.068, 0.375, 0.124, 0.0024)], 10), "spine", 0, "brass")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        a = np.array([m * 0.115, 0.525, 0.0])
        ee, w = a + q * 0.15, a + q * 0.285
        bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", ee), (f"fore{L}", w)
        d.add(sleeve(a, ee + q * 0.02, 0.04, 0.034, 0, 0.006, 24, 3 + m, False), f"arm{L}", 0.02, "coat")
        d.add(sleeve(ee - q * 0.01, w - q * 0.03, 0.035, 0.032, 0.003, 0.006, 26, 8 + m), f"fore{L}", 0.008, "coat")
        d.add(cone(ee, w, 0.019, 0.0155), f"fore{L}", 0, "hide")
        d.add(ring(w - q * 0.03, 0.026, 0.0055, turn(0, 0, m * ANGLE) @ turn(np.pi / 2)), f"fore{L}", 0.002, "shirt")
        h = Frame(w - q * 0.006, 0.88, turn(0, 0, m * ANGLE))
        h.m = m
        hand(d, h, m, bones, w, long_=1.35, thin=0.95, claw=0.7, curl=0.2, bony=0.9, spread=0.24, look="hide", nail="claw")
        hip, knee, ankle = np.array([m * 0.062, 0.28, 0]), np.array([m * 0.075, 0.16, 0.015]), np.array([m * 0.075, 0.05, -0.005])
        bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
        d.add(sleeve(hip, knee, 0.055, 0.043, 0, 0.006, 20, 4 + m, False), f"leg{L}", 0.02, "trouser")
        d.add(sleeve(knee, ankle + (0, 0.02, 0), 0.043, 0.039, 0, 0.006, 22, 7 + m, False), f"shin{L}", 0.01, "trouser")
        x = m * 0.078
        d.add(curve([(x, 0.032, -0.022, 0.029), (x, 0.032, 0.03, 0.03), (x + m * 0.004, 0.028, 0.095, 0.024), (x + m * 0.006, 0.036, 0.138, 0.011), (x + m * 0.006, 0.054, 0.15, 0.005)], 8), f"foot{L}", 0.008, "shoe")
        d.add(box((x, 0.006, 0.035), (0.028, 0.007, 0.082), 0.005), f"foot{L}", 0.002, "sole")
        d.add(ring((x, 0.05, 0.004), 0.027, 0.006, turn(np.pi / 2 + 0.2)), f"foot{L}", 0.003, "shirt")
    d.cut(lambda p: p[:, 1], 0)
    suit = carve(d, (-0.4, -0.01, -0.24), (0.4, 0.64, 0.2), 14000, 0.85, coarse=1.4)
    n2, w2 = d.looks(suit.p)
    C = lambda *n: mask(n2, w2, *n)
    suit.push(fbm(suit.p, 34, 3, 5) * 0.001).measure()
    v = suit.p
    rgb = cloth_paint(suit, (0.085, 0.022, 0.1), (0.035, 0.012, 0.045), 3, 14, 0.7, (0.04, 0.03, 0.02), 0.2, 0.7)
    patch = step(0.006, 0.0, np.maximum(np.abs((v - vec(-0.08, 0.36, 0))[:, 0] + 0.2 * (v[:, 1] - 0.36)) - 0.022, np.abs(v[:, 1] - 0.36) - 0.022)) * step(0.02, 0.05, v[:, 2]) * C("coat")
    rgb = lay(rgb, vec(0.16, 0.12, 0.04), patch * 0.8)
    brocade = step(0.1, 0.4, np.sin(v[:, 0] * 330) * np.sin(v[:, 1] * 330))
    rgb = lay(rgb, mix(vec(0.2, 0.13, 0.03), vec(0.11, 0.055, 0.02), brocade[:, None]), C("vest"))
    rgb = lay(rgb, vec(0.42, 0.38, 0.28) * (1 + 0.3 * suit.broad)[:, None], C("shirt"))
    rgb = lay(rgb, vec(0.03, 0.01, 0.035), C("silk"))
    rgb = lay(rgb, vec(0.26, 0.015, 0.02), C("bow"))
    rgb = lay(rgb, vec(0.45, 0.29, 0.09), C("brass"))
    rgb = lay(rgb, cloth_paint(suit, (0.09, 0.08, 0.07), (0.045, 0.04, 0.035), 5, 16, 0.5), C("trouser"))
    rgb = lay(rgb, skin_paint(suit, (0.17, 0.24, 0.075), (0.07, 0.12, 0.04), (0.2, 0.13, 0.05), 4, 0.5), C("hide"))
    rgb = lay(rgb, vec(0.05, 0.04, 0.025), C("claw", "sole"))
    rgb = lay(rgb, vec(0.018, 0.013, 0.012), C("shoe"))
    suit.paint(rgb, 0.88 - 0.5 * C("silk", "bow") - 0.68 * C("shoe") - 0.6 * C("brass") - 0.35 * C("hide") - 0.5 * C("claw") - 0.2 * C("vest"), C("brass") * 0.95, 0.6 * C("hide"), 0.6 * C("coat", "trouser", "shirt"))

    g = Sculpt("hat", 0.0013)
    tilt = turn(0.08, 0, -0.16)
    o = np.array(f(0.004, 0.092, -0.012), F)
    loc = lambda fn: (lambda p: fn(((p - o) @ tilt)))
    dent = lambda p: 0.004 * noise(p, 26, 3) + crumple(p, (0, 1, 0), 0.003, 26, 4)
    g.add(loc(lambda p: tube([(0.079, 0.0), (0.075, 0.05), (0.078, 0.12), (0.087, 0.17)], None)(p) - dent(p)), "head", 0, "silk")
    g.add(loc(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2]) - 0.125, np.abs(p[:, 1] - 0.004 - 6 * np.maximum(np.abs(p[:, 0]) - 0.07, 0) ** 2) - 0.0025) - 0.0025), "head", 0.006, "silk")
    g.add(loc(tube([(0.0805, 0.008), (0.079, 0.036)], None)), "head", 0, "band")
    hat = carve(g, (-0.18, 0.74, -0.18), (0.18, 1.02, 0.18), 2600, 0.9, coarse=1.4)
    n3, w3 = g.looks(hat.p)
    hat.measure()
    rgb = mix(vec(0.02, 0.019, 0.022), vec(0.06, 0.05, 0.04), np.clip(fbm(hat.p, 24, 4, 3) + 0.2 + hat.broad * 0.3, 0, 1)[:, None])
    hat.paint(lay(rgb, vec(0.2, 0.012, 0.018), mask(n3, w3, "band")), 0.5, 0, 0, 0.7)
    return bones, [skin, ball, bite, suit, hat], {
        "skin": lambda p: jawed(*s.weights(p, bones, 0.008), p, f, bones, -0.055, -0.075), "eyes": only("head", bones), "teeth": lambda p: t.weights(p, bones, 0.002),
        "suit": lambda p: d.weights(p, bones, 0.01), "hat": only("head", bones),
    }, []


REACH = 0.004
SIZE = 1024
SHOTS = [((0, 0.48, 0), (0.45, 0.75, 1.9), 50), ((0, 0.7, 0.1), (0.1, 0.72, 0.75), 50), ((0, 0.68, 0.08), (0.62, 0.74, 0.5), 50), ((0, 0.45, 0), (-0.9, 0.7, -1.4), 50)]

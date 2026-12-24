"""The Doctor: a surgeon who never left. Goggles, a mask that breathes, a coat stiff with old work."""

import numpy as np

from anatomy import Frame, crumple, drape, hand, skull, teeth
from common import cloth_paint, jawed, lay, mask, only, skin_paint, sleeve, top4
from father import glow, hang, join_glow
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.35
HEAD = (0, 1.86, 0.045)


def build():
    bones = {
        "root": (None, (0, 1.0, 0)), "spine": ("root", (0, 1.15, 0)), "chest": ("spine", (0, 1.36, 0)),
        "neck": ("chest", (0, 1.66, 0)), "head": ("neck", (0, 1.74, 0.015)), "jaw": ("head", (0, 1.81, 0.06)),
    }
    f = Frame(HEAD, 1.14)
    s = Sculpt("skin", 0.0014)
    skull(s, f, gaunt=0.95, nose=0.7, brow=1.2, chin=1.12, mouth=False)
    s.cut(ell(f(0, -0.068, 0.082), f.r(0.03, 0.026, 0.045)), 0.005, "maw", "jaw")
    s.add(cone((0, 1.6, -0.01), (0, 1.77, 0.02), 0.058, 0.05), "neck", 0.03)
    s.pair(lambda m: curve([(m * 0.016, 1.66, 0.055, 0.008), (m * 0.03, 1.72, 0.045, 0.009), (m * 0.055, 1.8, 0.02, 0.01)]), "neck", 0.02)
    skin = carve(s, (-0.16, 1.55, -0.14), (0.16, 2.12, 0.2), 6500, 1.3)
    names, who = s.looks(skin.p)
    c = (skin.p - np.array(HEAD, F)) / f.k
    vein = step(0.9, 0.985, ridge(skin.p, 16, 2, 8))
    skin.push(fbm(skin.p, 70, 3, 2) * 0.0007 + vein * 0.0008 - np.abs(noise(skin.p * vec(0.5, 2.4, 0.5), 30, 3)) * 0.0012).measure()
    rgb = skin_paint(skin, (0.32, 0.28, 0.23), (0.18, 0.165, 0.15), seed=4, vein=(0.09, 0.08, 0.13))
    rgb = lay(rgb, vec(0.05, 0.006, 0.006), mask(names, who, "maw") + 0.8 * step(0.05, 0.03, np.hypot(c[:, 0], c[:, 1] + 0.068)) * step(0.03, 0.06, c[:, 2]))
    skin.paint(rgb, 0.5 - 0.25 * mask(names, who, "maw"), 0, 0.8)

    t = Sculpt("teeth", 0.0009)
    teeth(t, f, -0.049, 0.077, 0.0265, 0.026, 12, 0.014, 0.0036, bone="head", crooked=0.8, sharp=0.6, seed=4)
    teeth(t, f, -0.087, 0.073, 0.024, 0.024, 11, 0.013, 0.0034, up=True, bone="jaw", crooked=0.8, sharp=0.6, seed=6)
    bite = carve(t, (-0.06, 1.72, 0.03), (0.06, 1.85, 0.18), 3200, 1.6, coarse=1)
    n1, w1 = t.looks(bite.p)
    b = np.clip(fbm(bite.p, 110, 3, 3) + 0.42, 0, 1)
    bite.paint(lay(mix(vec(0.42, 0.37, 0.24), vec(0.17, 0.11, 0.05), b[:, None]), vec(0.1, 0.012, 0.012), mask(n1, w1, "gum")), 0.24)

    # things worn on the head: cap, goggles, mask, lamp
    g = Sculpt("gear", 0.0012)
    cap = ell(f(0, 0.058, -0.012), f.r(0.0835, 0.082, 0.102))
    g.add(lambda p: np.maximum(np.abs(cap(p) - crumple(p, (0, 1, 0.3), 0.003, 40, 2)) - 0.0022, (f.at[1] + 0.04 * f.k + 0.006 * noise(p, 30, 1)) - p[:, 1]), "head", 0, "cloth")
    g.add(ring(f(0, 0.043, -0.012), f.r(0.0805), 0.0042, turn(np.pi / 2 - 0.06), 1.2), "head", 0.003, "cloth")
    for m in (-1, 1):
        at = f(m * 0.032, 0.008, 0.074)
        g.add(ring(at, f.r(0.0215), 0.0062, turn(0, m * 0.2)), "head", 0, "brass")
        g.add(ring(f(m * 0.033, 0.008, 0.066), f.r(0.0235), 0.0075, turn(0, m * 0.25)), "head", 0.004, "rubber")
        g.add(ell(f(m * 0.0318, 0.008, 0.0735), f.r(0.0205, 0.0205, 0.008), turn(0, m * 0.2)), "head", 0, "glass")
        g.add(curve([f(m * 0.054, 0.01, 0.06, 0.005), f(m * 0.079, 0.012, 0.01, 0.005), f(m * 0.078, 0.02, -0.05, 0.005), f(m * 0.04, 0.026, -0.1, 0.005), f(0, 0.028, -0.113, 0.005)]), "head", 0, "strap")
        for i in range(6):
            a = i * np.pi / 3
            g.add(ell(f(m * 0.032 + np.cos(a) * 0.0215, 0.008 + np.sin(a) * 0.0215, 0.0795 - m * np.cos(a) * 0.004), 0.0022), "head", 0, "brass")
        # mask ties
        g.add(curve([f(m * 0.046, -0.04, 0.058, 0.003), f(m * 0.076, -0.03, 0.01, 0.003), f(m * 0.074, -0.015, -0.05, 0.003), f(0, -0.01, -0.105, 0.003)]), "head", 0, "cloth")
        g.add(curve([f(m * 0.036, -0.1, 0.055, 0.003), f(m * 0.066, -0.07, 0.0, 0.003), f(m * 0.06, -0.06, -0.05, 0.003), f(0, -0.055, -0.095, 0.003)]), "head", 0, "cloth")
    g.add(curve([f(-0.012, 0.012, 0.079, 0.004), f(0, 0.016, 0.082, 0.004), f(0.012, 0.012, 0.079, 0.004)]), "head", 0.002, "brass")
    veil = ell(f(0, -0.064, 0.05), f.r(0.055, 0.05, 0.056))

    def gauze(p):
        d = np.abs(veil(p) - crumple(p, (0, 1, 0), 0.004, 34, 5)) - 0.0018
        q = (p - f.at) / f.k
        rip = 0.012 + 0.012 * noise(p, 45, 3) - np.hypot(q[:, 0] - 0.012, (q[:, 1] + 0.072) * 1.15)
        return np.maximum(np.maximum(d, (0.035 - q[:, 2]) * f.k + np.abs(q[:, 0]) * 0.12), rip * 0.8)

    g.add(gauze, "jaw", 0, "mask")
    g.add(ring(f(0, 0.047, -0.01), f.r(0.0875), 0.0055, turn(np.pi / 2 - 0.08), 1.2), "head", 0, "strap")
    g.add(curve([f(0, 0.05, 0.094, 0.006), f(0, 0.062, 0.104, 0.006), f(0, 0.072, 0.108, 0.006)]), "head", 0.002, "brass")
    dish = ell(f(0, 0.075, 0.13), f.r(0.048, 0.048, 0.03))
    g.add(lambda p: np.maximum(np.abs(dish(p)) - 0.0018, p[:, 2] - (f.at[2] + 0.118 * f.k)), "head", 0, "mirror")
    g.add(ell(f(0, 0.075, 0.106), f.r(0.011, 0.011, 0.012)), "head", 0.001, "brass")
    gear = carve(g, (-0.18, 1.66, -0.16), (0.18, 2.14, 0.24), 9500, 1.25, coarse=1.4)
    n2, w2 = g.looks(gear.p)
    G = lambda *n: mask(n2, w2, *n)
    gear.push(G("strap") * fbm(gear.p, 90, 3, 2) * 0.001).measure()
    v = gear.p
    rgb = cloth_paint(gear, (0.3, 0.34, 0.3), (0.14, 0.15, 0.12), 6, 18, 0.4)
    mq = (v - f.at) / f.k
    soak = step(0.045, 0.008, np.hypot(mq[:, 0] - 0.008, (mq[:, 1] + 0.08) * 0.8) + 0.018 * noise(v, 38, 5)) * G("mask")
    rgb = lay(rgb, vec(0.11, 0.01, 0.007), soak * 0.92)
    rgb = lay(rgb, vec(0.035, 0.02, 0.012), G("strap", "rubber"))
    rgb = lay(rgb, mix(vec(0.42, 0.29, 0.13), vec(0.1, 0.075, 0.045), np.clip(fbm(v, 40, 3, 1) + 0.4, 0, 1)[:, None]), G("brass"))
    rgb = lay(rgb, vec(0.62, 0.64, 0.64), G("mirror"))
    rgb = lay(rgb, vec(0.006, 0.014, 0.012), G("glass"))
    gear.paint(rgb, 0.9 - 0.4 * soak - 0.5 * G("brass", "strap", "rubber") - 0.72 * G("mirror") - 0.86 * G("glass"), G("brass", "mirror") * 0.95, 0, 0.8 * G("cloth", "mask"))

    # coat, apron, trousers, clogs
    d = Sculpt("coat", 0.0026)
    hem = lambda p: 0.42 + 0.02 * noise(p * vec(1, 0, 1), 9, 2)
    top = lambda p: 1.665 - 0.05 * step(0.02, 0.09, p[:, 2])
    d.add(drape([(0.3, 0.38), (0.265, 0.7), (0.21, 1.02), (0.2, 1.2), (0.215, 1.42), (0.2, 1.56), (0.105, 1.69)], 0.0042, 0.72, 13, (0.005, 0.034), 5, hem, (0, -0.005), top=top), "spine", 0, "coat")
    d.add(ell((0, 1.35, -0.01), (0.165, 0.27, 0.11)), "chest", 0, "shirt")
    d.pair(lambda m: ell((m * 0.185, 1.58, -0.005), (0.062, 0.05, 0.064)), "chest", 0.04, "coat")
    d.pair(lambda m: curve([(m * 0.095, 1.655, 0.02, 0.011), (m * 0.075, 1.63, 0.075, 0.012), (m * 0.03, 1.56, 0.128, 0.011)], 8), "chest", 0.004, "coat")

    def apron(p):
        body = np.hypot(p[:, 0], (p[:, 2] + 0.005) / 0.72)
        r = np.interp(p[:, 1], [0.5, 0.8, 1.05, 1.2, 1.42, 1.5], [0.32, 0.272, 0.228, 0.22, 0.235, 0.235]).astype(F) + crumple(p, (0.2, 1, 0), 0.004, 9, 7) + 0.01 * noise(p * vec(1, 0.3, 1), 9, 8) * step(1.1, 0.6, p[:, 1])
        wide = np.interp(p[:, 1], [0.5, 1.1, 1.18, 1.5], [0.235, 0.2, 0.15, 0.105]).astype(F)
        return np.maximum.reduce([np.abs(body - r) * 0.75 - 0.0035, np.abs(p[:, 0]) - wide, 0.55 + 0.012 * noise(p, 14, 3) - p[:, 1], p[:, 1] - 1.49, 0.0 - p[:, 2]])

    d.add(apron, "spine", 0, "apron")
    d.pair(lambda m: curve([(m * 0.095, 1.48, 0.155, 0.007), (m * 0.085, 1.61, 0.085, 0.007), (m * 0.06, 1.68, 0.01, 0.007)], 6), "chest", 0.001, "apron")
    d.pair(lambda m: curve([(m * 0.19, 1.13, 0.1, 0.008), (m * 0.222, 1.12, 0.0, 0.008), (m * 0.12, 1.12, -0.14, 0.008), (0, 1.12, -0.165, 0.008)], 6), "spine", 0.001, "apron")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        a = np.array([m * 0.21, 1.57, 0.0])
        e, w = a + q * 0.33, a + q * 0.63
        bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", e), (f"fore{L}", w)
        d.add(sleeve(a, e + q * 0.03, 0.068, 0.058, 0, 0.01, 13, 3 + m, False), f"arm{L}", 0.03, "coat")
        d.add(sleeve(e - q * 0.02, e + q * 0.13, 0.06, 0.057, 0, 0.012, 16, 9 + m, False), f"fore{L}", 0.012, "coat")
        d.add(ring(e + q * 0.13, 0.05, 0.0085, turn(0, 0, m * ANGLE) @ turn(np.pi / 2)), f"fore{L}", 0.004, "coat")
        d.add(sleeve(e + q * 0.08, w + q * 0.01, 0.044, 0.034, 0, 0.004, 22, 5 + m, False), f"fore{L}", 0, "glove")
        d.add(ring(e + q * 0.145, 0.042, 0.004, turn(0, 0, m * ANGLE) @ turn(np.pi / 2)), f"fore{L}", 0.002, "glove")
        h = Frame(w, 1.18, turn(0, 0, m * ANGLE))
        h.m = m
        hand(d, h, m, bones, w, long_=1.35, thin=0.92, claw=0.1, curl=0.2 if m < 0 else 0.35, bony=0.45, look="glove", nail="glove")
        hip, knee, ankle = np.array([m * 0.09, 0.98, 0]), np.array([m * 0.1, 0.52, 0.01]), np.array([m * 0.1, 0.09, -0.01])
        bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
        d.add(sleeve(hip, knee, 0.088, 0.07, 0, 0.006, 11, 4 + m, False), f"leg{L}", 0.02, "trouser")
        d.add(sleeve(knee, ankle - (0, 0.03, 0), 0.07, 0.062, 0, 0.009, 12, 7 + m, False), f"shin{L}", 0.015, "trouser")
        d.add(curve([(m * 0.1, 0.05, -0.04, 0.046), (m * 0.103, 0.055, 0.05, 0.05), (m * 0.108, 0.045, 0.15, 0.043)], 8), f"foot{L}", 0.008, "clog")
        d.add(box((m * 0.104, 0.012, 0.055), (0.05, 0.013, 0.14), 0.01), f"foot{L}", 0.003, "clog")
    d.cut(lambda p: p[:, 1], 0)
    # the syringe
    w = np.array(bones["handR"][1], float)
    q = np.array([np.sin(ANGLE), -np.cos(ANGLE), 0.0])
    n0 = w + q * 0.115 + np.array([-0.034, 0, 0.0])
    z = np.array([0, 0, 1.0])
    d.add(cone(n0 - z * 0.055, n0 + z * 0.1, 0.0155), "handR", 0, "glass")
    d.add(cone(n0 - z * 0.12, n0 - z * 0.05, 0.004), "handR", 0, "steel")
    d.add(ell(n0 - z * 0.122, (0.017, 0.017, 0.004)), "handR", 0, "steel")
    d.add(ring(n0 - z * 0.055, 0.019, 0.004), "handR", 0.001, "steel")
    d.add(curve([(*(n0 + z * 0.1), 0.012), (*(n0 + z * 0.115), 0.005), (*(n0 + z * 0.13), 0.0034), (*(n0 + z * 0.25), 0.0026)], 6), "handR", 0, "steel")
    coat = carve(d, (-0.52, -0.02, -0.34), (0.52, 1.74, 0.36), 19000, 0.85, coarse=1.4)
    n3, w3 = d.looks(coat.p)
    C = lambda *n: mask(n3, w3, *n)
    coat.push(fbm(coat.p, 26, 3, 5) * 0.0016 * C("coat", "apron", "trouser")).measure()
    v = coat.p
    rgb = cloth_paint(coat, (0.36, 0.35, 0.29), (0.17, 0.15, 0.1), 3, 6, 0.4, (0.035, 0.028, 0.018), 0.7, 0.8)
    rgb = lay(rgb, mix(vec(0.16, 0.12, 0.075), vec(0.07, 0.05, 0.03), np.clip(fbm(v, 9, 4, 8) + 0.5, 0, 1)[:, None]) * (1 + 0.3 * coat.fine)[:, None], C("apron"))
    front = step(0.0, 0.08, v[:, 2])
    splash = step(0.12, 0.42, fbm(v * vec(1, 0.55, 1), 6.5, 4, 21) + 0.5 * np.exp(-(((v - vec(0.03, 1.12, 0.17)) / vec(0.13, 0.3, 0.3)) ** 2).sum(1)) - 0.1) * front
    run = step(0.35, 0.75, noise(v * vec(1, 0.07, 1), 38, 3)) * step(1.35, 1.0, v[:, 1]) * front * step(0.2, 0.05, np.abs(v[:, 0]))
    old = np.clip(np.maximum(splash, run * 0.75), 0, 1) * C("apron", "coat")
    rgb = lay(rgb, mix(vec(0.085, 0.008, 0.006), vec(0.03, 0.007, 0.004), np.clip(fbm(v, 18, 3, 2) + 0.5, 0, 1)[:, None]), old * 0.93)
    arms_ = step(0.3, 0.42, np.abs(v[:, 0]))
    glove = C("glove")
    rgb = lay(rgb, mix(vec(0.085, 0.11, 0.085), vec(0.035, 0.04, 0.03), np.clip(fbm(v, 30, 3, 2) + 0.4, 0, 1)[:, None]), glove)
    rgb = lay(rgb, vec(0.07, 0.006, 0.005), glove * step(0.1, 0.4, fbm(v, 22, 3, 7) + 0.45 * step(1.1, 0.92, v[:, 1])) * 0.9)
    rgb = lay(rgb, vec(0.05, 0.06, 0.05), C("trouser") * 0.85)
    rgb = lay(rgb, vec(0.1, 0.095, 0.08), C("clog") * 0.8)
    rgb = lay(rgb, vec(0.13, 0.32, 0.045), C("glass"))
    rgb = lay(rgb, vec(0.5, 0.51, 0.52), C("steel"))
    rough = 0.93 - 0.42 * old - 0.42 * C("apron") - 0.6 * glove - 0.5 * C("clog") - 0.85 * C("glass") - 0.7 * C("steel")
    coat.paint(rgb, rough, C("steel") * 0.95, 0, 0.8 * C("coat", "trouser", "shirt"))
    head = only("head", bones)
    lamp = [glow(f(0, 0.075, 0.121), 0.0075, head, "#eafff8")]
    eyes = [glow(f(m * 0.032, 0.006, 0.0795), (0.0036, 0.0036, 0.002), head, "#9fffe0") for m in (-1, 1)]
    return bones, [skin, bite, gear, coat], {
        "skin": lambda p: jawed(*s.weights(p, bones, 0.01), p, f, bones), "teeth": lambda p: t.weights(p, bones, 0.002), "gear": lambda p: g.weights(p, bones, 0.004),
        "coat": lambda p: hang2(*d.weights(p, bones, 0.018), p, bones),
    }, [join_glow(lamp), join_glow(eyes)]


def hang2(top, v, q, bones):
    from common import dense

    order = list(bones)
    w = dense(top, v, len(order))
    trunk = sum(w[:, order.index(b)] for b in ("root", "spine", "chest"))
    y = q[:, 1]
    chest, root = step(1.15, 1.38, y), step(1.18, 1.0, y)
    tail = step(0.98, 0.55, y) * 0.55
    side = step(-0.1, 0.1, q[:, 0])
    w[:, order.index("chest")], w[:, order.index("spine")], w[:, order.index("root")] = trunk * chest, trunk * (1 - chest) * (1 - root), trunk * root * (1 - tail)
    w[:, order.index("legL")] += trunk * root * tail * (1 - side)
    w[:, order.index("legR")] += trunk * root * tail * side
    return top4(w)


SHOTS = [((0, 1.05, 0), (0.9, 1.5, 4.0), 50), ((0, 1.85, 0.08), (0.14, 1.86, 0.85), 60), ((0, 1.83, 0.05), (0.7, 1.88, 0.6), 60), ((0.36, 1.05, 0.05), (0.75, 1.25, 1.0), 50)]

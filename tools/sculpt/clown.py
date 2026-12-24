"""Mr. Giggles: a fat, light-footed clown whose make-up has been on for a very long time."""

import numpy as np

from anatomy import Frame, crumple, hand, lids, skull, strands, teeth
from common import cloth_paint, jawed, lay, mask, only, skin_paint, sleeve, top4
from doctor import hang2
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.75
HEAD = (0, 1.83, 0.03)


def build():
    bones = {
        "root": (None, (0, 0.92, 0)), "spine": ("root", (0, 1.05, 0)), "chest": ("spine", (0, 1.3, 0)),
        "neck": ("chest", (0, 1.58, 0)), "head": ("neck", (0, 1.69, 0.01)), "jaw": ("head", (0, 1.8, 0.05)),
    }
    f = Frame(HEAD, 1.24)
    s = Sculpt("skin", 0.0014)
    skull(s, f, gaunt=0.15, nose=0.7, brow=1.1, chin=1.02, mouth=False)
    s.pair(lambda m: ell(f(m * 0.05, -0.03, 0.05), f.r(0.03, 0.026, 0.027)), "head", 0.02)  # apple cheeks
    s.add(ell(f(0, -0.108, 0.035), f.r(0.045, 0.024, 0.04)), "jaw", 0.025)
    eyes = lids(s, f, 1.0, ball=0.0135)
    s.cut(curve([f(-0.056, -0.042, 0.078, 0.004), f(-0.034, -0.064, 0.09, 0.012), f(0, -0.074, 0.096, 0.0175), f(0.034, -0.064, 0.09, 0.012), f(0.056, -0.042, 0.078, 0.004)], 8), 0.004, "maw", "jaw")
    s.cut(ell(f(0, -0.066, 0.055), f.r(0.036, 0.022, 0.035)), 0.008, "maw", "head")
    s.add(curve([f(-0.062, -0.034, 0.066, 0.004), f(-0.04, -0.048, 0.081, 0.0068), f(0, -0.053, 0.0905, 0.0075), f(0.04, -0.048, 0.081, 0.0068), f(0.062, -0.034, 0.066, 0.004)], 8), "head", 0.005, "lip")
    s.add(curve([f(-0.061, -0.038, 0.066, 0.004), f(-0.036, -0.078, 0.074, 0.0078), f(0, -0.093, 0.08, 0.009), f(0.036, -0.078, 0.074, 0.0078), f(0.061, -0.038, 0.066, 0.004)], 8), "jaw", 0.005, "lip")
    s.add(ell(f(0, -0.022, 0.103), f.r(0.0195)), "head", 0.001, "nose")
    s.add(cone((0, 1.5, -0.01), (0, 1.75, 0.01), 0.08, 0.068), "neck", 0.03)
    skin = carve(s, (-0.2, 1.48, -0.17), (0.2, 2.02, 0.22), 9000, 1.2)
    names, who = s.looks(skin.p)
    c = (skin.p - np.array(HEAD, F)) / f.k
    M = lambda *n: mask(names, who, *n)
    flake = step(0.17, 0.27, fbm(skin.p, 26, 4, 6)) * (1 - M("lip", "nose", "maw"))
    lines = 0
    for m in (-1, 1):
        a = np.arctan2(c[:, 1] - 0.007, (c[:, 0] - m * 0.032) * m)
        d = np.hypot(c[:, 0] - m * 0.032, c[:, 1] - 0.007)
        lines = lines + step(0.5, 1, np.cos(a * 13)) * step(0.9, 0.1, np.abs(a)) * step(0.016, 0.022, d) * step(0.05, 0.03, d) * step(0, 0.03, c[:, 2])
    lines = lines + step(0.0016, 0.0, np.abs(np.sin(c[:, 1] * 210 + 1.3 * noise(c, 26, 2))) * 0.004) * step(0.045, 0.055, c[:, 1]) * step(0.0, 0.04, c[:, 2]) * step(0.055, 0.03, np.abs(c[:, 0]))
    skin.push(-flake * 0.0007 - lines * 0.0011 + fbm(skin.p, 70, 3, 2) * 0.0006).measure()
    v = skin.p
    flesh = skin_paint(skin, (0.34, 0.2, 0.15), (0.2, 0.12, 0.095), (0.33, 0.07, 0.05), 3, 0.6)
    white = mix(vec(0.6, 0.57, 0.5), vec(0.36, 0.32, 0.25), np.clip(fbm(v, 12, 4, 3) + 0.35, 0, 1)[:, None])
    mask_ = step(-0.135, -0.12, c[:, 1] + 0.004 * noise(v, 40, 3)) * step(-0.045, -0.02, c[:, 2])
    rgb = lay(flesh, white, mask_ * (1 - flake * 0.92))
    rgb = lay(rgb, vec(0.06, 0.035, 0.03), lines * 0.6)
    for m in (-1, 1):  # diamonds over the eyes, run by sweat
        dia = np.abs(c[:, 0] - m * 0.032) / 0.021 + np.abs(c[:, 1] - 0.012) / 0.052
        rgb = lay(rgb, vec(0.02, 0.055, 0.17), step(1.05, 0.95, dia + 0.12 * noise(v, 50, 4)) * step(0, 0.03, c[:, 2]) * (1 - flake * 0.7) * 0.93)
        run = step(0.006, 0.001, np.abs(c[:, 0] - m * 0.03 - 0.005 * noise(v, 18, 3 + m))) * step(0.0, -0.02, c[:, 1]) * step(-0.12, -0.05, c[:, 1]) * step(0, 0.03, c[:, 2])
        rgb = lay(rgb, vec(0.01, 0.02, 0.05), run * 0.75)
        rgb = lay(rgb, vec(0.36, 0.03, 0.03), 0.8 * step(1.0, 0.75, np.hypot((c[:, 0] - m * 0.058) / 0.019, (c[:, 1] + 0.024) / 0.019) + 0.1 * noise(v, 60, 5)) * step(0, 0.03, c[:, 2]) * (1 - flake * 0.6))
        rgb = lay(rgb, vec(0.09, 0.02, 0.025), step(0.0195, 0.0155, np.hypot(c[:, 0] - m * 0.032, (c[:, 1] - 0.007) * 1.1)) * step(0.045, 0.055, c[:, 2]) * 0.85)
    red = np.clip(M("lip") + step(0.013, 0.003, np.minimum(*[np.abs(np.hypot(c[:, 0] * 0.75, c[:, 1] + 0.012) - 0.058)] * 2)) * step(-0.028, -0.036, c[:, 1]) * step(0.02, 0.04, c[:, 2]) * 0.75, 0, 1)
    rgb = lay(rgb, vec(0.24, 0.008, 0.01), red * (1 - flake * 0.5))
    rgb = lay(rgb, vec(0.4, 0.012, 0.014), M("nose"))
    rgb = lay(rgb, vec(0.04, 0.004, 0.005), M("maw"))
    rgb = lay(rgb, vec(0.03, 0.02, 0.018), np.clip(-skin.broad, 0, 1) * 0.7)
    skin.paint(rgb, 0.62 - 0.35 * red - 0.5 * M("nose") - 0.35 * M("maw") - 0.15 * flake, 0, 0.6)

    e = Sculpt("eyes", 0.0008)
    for q in eyes:
        e.add(ell(q, f.r(0.0132)), "head", 0, "eye")
    ball = carve(e, (-0.07, 1.8, 0.05), (0.07, 1.88, 0.15), 1000, 2.2, coarse=1)
    near = np.minimum(*[np.hypot(ball.p[:, 0] - q[0], ball.p[:, 1] - q[1]) for q in eyes]) / f.k
    rgb = np.broadcast_to(vec(0.58, 0.5, 0.36), (len(ball.p), 3))
    rgb = lay(rgb, vec(0.35, 0.04, 0.03), step(0.84, 0.97, ridge(ball.p, 170, 2, 3)) * 0.7)
    rgb = lay(rgb, mix(vec(0.5, 0.3, 0.02), vec(0.25, 0.1, 0.01), step(0.002, 0.005, near)[:, None]), step(0.0058, 0.0052, near))
    ball.paint(lay(rgb, vec(0.002, 0.002, 0.002), np.maximum(step(0.0021, 0.0016, near), step(0.0007, 0, np.abs(near - 0.0057)))), 0.04)

    t = Sculpt("teeth", 0.001)
    teeth(t, f, -0.055, 0.082, 0.038, 0.03, 14, 0.0135, 0.0052, bone="head", crooked=0.6, sharp=0.55, seed=4)
    teeth(t, f, -0.09, 0.074, 0.033, 0.028, 12, 0.0125, 0.0046, up=True, bone="jaw", crooked=0.7, sharp=0.6, seed=6)
    bite = carve(t, (-0.08, 1.68, 0.03), (0.08, 1.82, 0.18), 3600, 1.5, coarse=1)
    n1, w1 = t.looks(bite.p)
    b = np.clip(fbm(bite.p, 90, 3, 3) + 0.45, 0, 1)
    bite.paint(lay(mix(vec(0.52, 0.42, 0.18), vec(0.24, 0.13, 0.04), b[:, None]), vec(0.13, 0.015, 0.015), mask(n1, w1, "gum")), 0.2)

    # the suit
    d = Sculpt("suit", 0.0026)
    folds = lambda p: 0.011 * noise(p * vec(1, 0.4, 1), 9, 3) + crumple(p, (0.1, 1, 0.1), 0.006, 9, 5)
    belly = ell((0, 1.14, 0.03), (0.285, 0.33, 0.255))
    d.add(lambda p: belly(p) - folds(p), "spine", 0, "suit")
    d.add(ell((0, 1.42, -0.01), (0.2, 0.17, 0.14)), "chest", 0.09, "suit")
    d.add(ell((0, 0.9, 0.0), (0.21, 0.13, 0.18)), "root", 0.07, "suit")
    for i in range(3):  # pompoms
        y = 1.04 + i * 0.16
        at = np.array([0, y, 0.0])
        zz = np.linspace(0.05, 0.4, 200, dtype=F)
        dist = d.distance(np.stack([np.zeros(200, F), np.full(200, y, F), zz], 1))
        at[2] = zz[np.argmin(np.abs(dist))] + 0.024
        pom = ell(at, 0.043)
        d.add(lambda p, pom=pom: pom(p) - 0.006 * noise(p, 75, 3) - 0.004 * noise(p, 150, 4), "spine" if i < 2 else "chest", 0, "pom")
    for k, (rad, y) in enumerate(((0.215, 1.585), (0.185, 1.612), (0.15, 1.636))):  # ruff

        def ruff(p, rad=rad, y=y, k=k):
            a = np.arctan2(p[:, 2], p[:, 0])
            r = np.hypot(p[:, 0], p[:, 2] - 0.005)
            wave = np.sin(a * (15 + 2 * k) + 2.2 * noise(p, 5, 3 + k)) * 0.019 * step(0.06, rad, r)
            return np.maximum(np.maximum(np.abs(p[:, 1] - y - wave + 0.18 * (r - 0.1) ** 1.0 * 0.6) * 0.6 - 0.0036, r - rad - 0.008 * np.sin(a * 40)), 0.05 - r)

        d.add(ruff, "neck", 0, "ruff")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        a = np.array([m * 0.215, 1.47, 0.0])
        ee, w = a + q * 0.31, a + q * 0.6
        bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", ee), (f"fore{L}", w)
        d.add(sleeve(a, ee + q * 0.03, 0.092, 0.092, 0, 0.014, 10, 3 + m, False), f"arm{L}", 0.05, "suit")
        d.add(sleeve(ee - q * 0.02, w - q * 0.03, 0.094, 0.075, 0, 0.016, 10, 8 + m, False), f"fore{L}", 0.02, "suit")

        def frill(p, w=w, q=q, m=m):
            t_ = (p - (w - q * 0.03).astype(F)) @ q.astype(F)
            o = p - (w - q * 0.03).astype(F) - t_[:, None] * q.astype(F)
            r = np.sqrt((o * o).sum(1))
            a_ = np.arctan2(o[:, 2], o[:, 0] * np.cos(ANGLE) + o[:, 1] * np.sin(ANGLE) * m)
            return np.maximum(np.maximum(np.abs(t_ - np.sin(a_ * 11) * 0.012 * step(0.03, 0.08, r)) * 0.6 - 0.0036, r - 0.092), 0.02 - r)

        d.add(frill, f"fore{L}", 0, "ruff")
        h = Frame(w - q * 0.01, 1.42, turn(0, 0, m * ANGLE))
        h.m = m
        hand(d, h, m, bones, w, long_=1.0, thin=1.28, curl=0.12, bony=0.0, spread=0.22, look="glove", nail="glove")
        hip, knee, ankle = np.array([m * 0.125, 0.86, 0]), np.array([m * 0.14, 0.48, 0.01]), np.array([m * 0.14, 0.13, -0.01])
        bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
        d.add(sleeve(hip, knee, 0.135, 0.115, 0, 0.013, 9, 4 + m, False), f"leg{L}", 0.05, "suit")
        d.add(sleeve(knee, ankle, 0.115, 0.085, 0, 0.016, 9, 7 + m, False), f"shin{L}", 0.03, "suit")
        x = m * 0.14
        d.add(curve([(x, 0.075, -0.04, 0.062), (x, 0.075, 0.06, 0.068), (x + m * 0.02, 0.085, 0.2, 0.082), (x + m * 0.028, 0.088, 0.29, 0.085)], 8), f"foot{L}", 0.02, "shoe")
        d.add(box((x + m * 0.014, 0.014, 0.12), (0.076, 0.014, 0.255), 0.013, turn(0, m * 0.1)), f"foot{L}", 0.004, "sole")
        for i in range(3):
            d.add(curve([(x - 0.04, 0.128 + i * 0.006, 0.02 + i * 0.045, 0.0052), (x, 0.146 + i * 0.006, 0.02 + i * 0.045, 0.0055), (x + 0.04, 0.128 + i * 0.006, 0.02 + i * 0.045, 0.0052)], 5), f"foot{L}", 0, "sole")
    d.cut(lambda p: p[:, 1], 0)
    suit = carve(d, (-0.78, -0.02, -0.3), (0.78, 1.72, 0.44), 20000, 0.8, coarse=1.4)
    n2, w2 = d.looks(suit.p)
    C = lambda *n: mask(n2, w2, *n)
    seam = np.maximum(step(0.006, 0.0, np.abs(suit.p[:, 0])) * step(1.55, 1.5, suit.p[:, 1]), 0) * C("suit")
    suit.push(fbm(suit.p, 24, 3, 5) * 0.0016 * C("suit", "ruff") - seam * 0.002).measure()
    v = suit.p
    left = step(-0.002, 0.002, v[:, 0])[:, None]
    # the legs swap colours
    flip = step(0.93, 0.92, v[:, 1])[:, None]
    side = left * (1 - flip) + (1 - left) * flip
    yellow = cloth_paint(suit, (0.42, 0.29, 0.035), (0.2, 0.12, 0.02), 3, 7, 0.4, (0.04, 0.028, 0.016), 0.6, 0.8)
    plum = cloth_paint(suit, (0.22, 0.025, 0.075), (0.09, 0.012, 0.035), 5, 7, 0.4, (0.035, 0.024, 0.016), 0.6, 0.8)
    rgb = mix(yellow, plum, side)
    a = np.arctan2(v[:, 2], v[:, 0])
    dots = np.stack([np.sin(a * 6) * 0.09, np.mod(v[:, 1] + 0.05 * (np.floor(a * 6 / np.pi) % 2), 0.13) - 0.065], 1)
    star = step(0.027, 0.023, np.hypot(dots[:, 0] * 0.35, dots[:, 1])) * C("suit") * step(0.4, 0.33, np.abs(v[:, 0])) * step(0.8, 0.86, v[:, 1])
    rgb = lay(rgb, mix(plum, yellow, side), star * 0.85)
    rgb = lay(rgb, cloth_paint(suit, (0.5, 0.47, 0.4), (0.24, 0.2, 0.14), 8, 12, 0.5), C("ruff", "glove"))
    rgb = lay(rgb, vec(0.3, 0.012, 0.014) * (1 + 0.5 * suit.fine)[:, None], C("pom"))
    rgb = lay(rgb, mix(vec(0.3, 0.01, 0.012), vec(0.11, 0.008, 0.008), np.clip(fbm(v, 14, 4, 2) + 0.4, 0, 1)[:, None]), C("shoe"))
    rgb = lay(rgb, vec(0.5, 0.45, 0.34) * 0.5, C("sole"))
    stain = step(0.18, 0.45, fbm(v * vec(1, 0.6, 1), 7, 4, 18) + 0.35 * np.exp(-(((v - vec(0, 1.5, 0.15)) / 0.16) ** 2).sum(1))) * step(0.0, 0.06, v[:, 2])
    rgb = lay(rgb, vec(0.075, 0.008, 0.006), stain * 0.85 * (1 - C("pom")))
    rgb = lay(rgb, vec(0.07, 0.006, 0.005), C("glove") * step(1.05, 0.98, v[:, 1] + 0.08 * noise(v, 22, 3)) * 0.8)
    suit.paint(rgb, 0.9 - 0.62 * C("shoe") - 0.4 * stain, 0, 0, 0.8 * (1 - C("shoe", "sole")))

    g = Sculpt("hat", 0.0014)
    tilt = turn(0.05, 0, -0.32)
    o = np.array(f(0.03, 0.115, 0.0), F)
    loc = lambda fn: (lambda p: fn((p - o) @ tilt))
    g.add(loc(tube([(0.075, 0.0), (0.05, 0.09), (0.024, 0.18), (0.007, 0.245)], None)), "head", 0, "felt")
    g.add(loc(ring((0, 0.004, 0), 0.074, 0.0075, turn(np.pi / 2))), "head", 0.003, "trim")
    for y, r in ((0.075, 0.055), (0.15, 0.034)):
        g.add(loc(ell((0, y, r + 0.004), 0.0145)), "head", 0, "trim")
    pom = ell((0, 0.255, 0), 0.03)
    g.add(loc(lambda p: pom(p) - 0.005 * noise(p, 90, 3)), "head", 0, "trim")
    hat = carve(g, (-0.12, 1.9, -0.15), (0.26, 2.32, 0.16), 2600, 0.9, coarse=1.5)
    n3, w3 = g.looks(hat.p)
    hat.push(fbm(hat.p, 16, 3, 2) * 0.004).measure()
    band = step(-0.1, 0.1, np.sin(((hat.p - o) @ tilt)[:, 1] * 75 + np.arctan2(((hat.p - o) @ tilt)[:, 2], ((hat.p - o) @ tilt)[:, 0])))
    rgb = lay(cloth_paint(hat, (0.03, 0.07, 0.22), (0.015, 0.03, 0.1), 3, 14), vec(0.36, 0.26, 0.05), band * 0.8)
    hat.paint(lay(rgb, vec(0.45, 0.4, 0.3), mask(n3, w3, "trim")), 0.9, 0, 0, 0.8)

    r = np.random.default_rng(6)
    ok = np.flatnonzero((np.abs(c[:, 0]) > 0.052) & (c[:, 1] > 0.0) & (c[:, 1] < 0.1) & (c[:, 2] < 0.028) & (skin.p[:, 1] > 1.72) & (np.abs(c[:, 0]) < 0.085))
    back = np.flatnonzero((c[:, 2] < -0.05) & (c[:, 1] > -0.03) & (c[:, 1] < 0.08))
    pick = np.concatenate([r.choice(ok, 330), r.choice(back, 150)])
    solid = Sculpt("solid")
    solid.ops = s.ops
    out = np.sign(c[pick, 0])[:, None] * vec(1.5, 0, 0) + r.normal(0, 0.55, (len(pick), 3)).astype(F) + vec(0, 0.25, 0)
    hair = strands(solid.distance, skin.p[pick], skin.n[pick], r.uniform(0.11, 0.25, len(pick)), only("head", bones), 9, 0.1, (0.014, 0.03), 9, 0.004, 0.03, start=out)
    hair["look"] = "hair:#a8300f"
    return bones, [skin, ball, bite, suit, hat], {
        "skin": lambda p: jawed(*s.weights(p, bones, 0.008), p, f, bones, -0.05, -0.075), "eyes": only("head", bones), "teeth": lambda p: t.weights(p, bones, 0.002),
        "suit": lambda p: d.weights(p, bones, 0.03), "hat": only("head", bones),
    }, [hair]


SHOTS = [((0, 1.0, 0), (0.8, 1.4, 4.0), 50), ((0, 1.83, 0.08), (0.12, 1.84, 0.95), 55), ((0, 1.8, 0.05), (0.7, 1.88, 0.75), 55), ((0.5, 1.1, 0.05), (0.8, 1.3, 1.2), 50)]

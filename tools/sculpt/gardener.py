"""The Gardener: a scarecrow that took root. Sackcloth, straw, a coat gone to moss, shears as long as an arm."""

import numpy as np

from anatomy import Frame, crumple, drape, hand, ribbon, strands
from common import cloth_paint, lay, mask, only, sleeve, top4
from doctor import hang2
from father import glow, join_glow
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.4
HEAD = (0, 2.16, 0.06)


def build():
    bones = {
        "root": (None, (0, 1.05, 0)), "spine": ("root", (0, 1.22, 0)), "chest": ("spine", (0, 1.5, 0)),
        "neck": ("chest", (0, 1.86, 0.01)), "head": ("neck", (0, 1.98, 0.03)), "jaw": ("head", (0, 2.12, 0.08)),
        "blade1": ("chest", (0, 1.4, 0.66)), "blade2": ("chest", (0, 1.4, 0.66)),
    }
    f = Frame(HEAD, 1.3)
    s = Sculpt("sack", 0.0015)
    bag = ell(f(0, 0.01, 0), f.r(0.097, 0.118, 0.1))
    low = ell(f(0, -0.055, 0.012), f.r(0.074, 0.075, 0.075))
    pleat = lambda p: 0.007 * noise((p - np.array(f(0, 0, 0), F)) * vec(1, 0.32, 1), 26, 3) + 0.004 * noise(p, 11, 6)
    s.add(lambda p: bag(p) - pleat(p), "head", 0, "sack")
    s.add(lambda p: low(p) - pleat(p) * 1.3, "head", 0.05, "sack")
    s.add(tube([(0.052, HEAD[1] - 0.2), (0.05, HEAD[1] - 0.15), (0.075, HEAD[1] - 0.11)], None, 1, (0, 0.05)), "head", 0.03, "sack")
    s.add(lambda p: (lambda a, r: np.maximum(np.maximum(np.abs(r - 0.056 - 0.36 * np.maximum(HEAD[1] - 0.17 - p[:, 1], 0) - 0.013 * np.sin(a * 9 + 2 * noise(p, 9, 2))) * 0.6 - 0.0035, HEAD[1] - 0.27 + 0.02 * noise(p, 30, 3) - p[:, 1]), p[:, 1] - HEAD[1] + 0.17))(np.arctan2(p[:, 2] - 0.05, p[:, 0]), np.hypot(p[:, 0], p[:, 2] - 0.05)), "neck", 0.004, "sack")
    for i in range(3):
        s.add(ring((0, HEAD[1] - 0.158 - i * 0.012, 0.05), 0.058 + 0.002 * (i % 2), 0.0068, turn(np.pi / 2, 0, 0.06 * (i - 1))), "head", 0.001, "rope")
    for m in (-1, 1):
        s.cut(ell(f(m * 0.036, 0.022, 0.1), f.r(0.0235, 0.027, 0.035), turn(0, 0, m * -0.25)), 0.006, "hole", "head")
        s.add(curve([f(m * 0.012, 0.045, 0.1, 0.005), f(m * 0.036, 0.062, 0.093, 0.0075), f(m * 0.062, 0.05, 0.076, 0.005)]), "head", 0.012, "sack")
    s.add(curve([f(0, 0.02, 0.1, 0.006), f(0.002, -0.004, 0.107, 0.01), f(0, -0.02, 0.104, 0.007)]), "head", 0.016, "sack")
    wide = curve([f(-0.07, -0.028, 0.076, 0.002), f(-0.042, -0.052, 0.092, 0.0095), f(0, -0.062, 0.1, 0.0125), f(0.042, -0.052, 0.092, 0.0095), f(0.07, -0.028, 0.076, 0.002)], 8)
    s.cut(lambda p: wide(p) - 0.0035 * noise(p, 55, 4), 0.004, "hole", "jaw")
    s.cut(ell(f(0, -0.055, 0.05), f.r(0.06, 0.03, 0.045)), 0.004, "hole", "jaw")
    r = np.random.default_rng(4)
    for i in range(13):  # coarse stitches across the grin
        t = (i - 6) / 6.6
        x, y, z = t * 0.068, -0.0605 + 0.032 * t * t, 0.1055 - 0.03 * t * t
        k = 0.021 - 0.009 * abs(t)
        s.add(curve([f(x + r.normal(0, 0.0015), y + k, z - 0.006, 0.0019), f(x, y + k * 0.4, z + 0.004, 0.0021), f(x, y - k * 0.4, z + 0.003, 0.0021), f(x + r.normal(0, 0.002), y - k, z - 0.008, 0.0019)], 5), "head", 0, "twine")
    s.add(curve([f(0.03, 0.075, 0.083, 0.0025), f(0.05, 0.045, 0.082, 0.0022), f(0.066, 0.0, 0.074, 0.0022)], 8), "head", 0, "twine")
    for i in range(7):
        t = i / 6
        x, y, z = 0.03 + 0.036 * t, 0.075 - 0.075 * t, 0.085 - 0.008 * t
        s.add(curve([f(x - 0.012, y - 0.006, z, 0.0015), f(x, y, z + 0.004, 0.0017), f(x + 0.011, y + 0.006, z - 0.004, 0.0015)], 4), "head", 0, "twine")
    sack = carve(s, (-0.21, 1.86, -0.17), (0.21, 2.36, 0.24), 8500, 1.2, coarse=1.5)
    names, who = s.looks(sack.p)
    M = lambda *n: mask(names, who, *n)
    rope = np.sin((sack.p[:, 1] * 2 + np.arctan2(sack.p[:, 2] - 0.05, sack.p[:, 0]) * 0.06) * 420) * M("rope")
    weave = np.sin(sack.p[:, 0] * 1500) * np.sin(sack.p[:, 1] * 1500) * M("sack")
    sack.push(rope * 0.0014 + weave * 0.00045 + fbm(sack.p, 40, 3, 3) * 0.0012 * M("sack")).measure()
    rgb = cloth_paint(sack, (0.27, 0.19, 0.1), (0.12, 0.08, 0.04), 4, 13, 0.5)
    rgb = rgb * (1 + 0.28 * weave)[:, None]
    rgb = lay(rgb, vec(0.05, 0.07, 0.022), step(0.08, 0.4, fbm(sack.p, 12, 4, 9) + 0.2 * step(2.2, 2.0, sack.p[:, 1])) * 0.6)
    c = (sack.p - np.array(HEAD, F)) / f.k
    weep = np.minimum(*[np.abs(c[:, 0] - m * 0.036 - 0.004 * noise(sack.p, 16, 3)) for m in (-1, 1)])
    rgb = lay(rgb, vec(0.016, 0.014, 0.008), step(0.014, 0.003, weep) * step(0.02, -0.01, c[:, 1]) * step(-0.12, -0.02, c[:, 1]) * step(0, 0.04, c[:, 2]) * 0.75)
    rgb = lay(rgb, vec(0.006, 0.004, 0.003), M("hole"))
    rgb = lay(rgb, vec(0.2, 0.15, 0.075), M("rope"))
    rgb = lay(rgb, vec(0.025, 0.018, 0.012), M("twine"))
    sack.paint(rgb, 0.95, 0, 0, 0.6 * M("rope", "twine") + 0.3)

    g = Sculpt("hat", 0.0024)
    tilt = turn(-0.3, 0, 0.09)
    o = np.array(f(0, 0.097, -0.018), F)
    loc = lambda fn: (lambda p: fn((p - o) @ tilt))

    def straw(p):
        rr = np.hypot(p[:, 0], p[:, 2])
        a = np.arctan2(p[:, 2], p[:, 0])
        q = np.stack([np.cos(a), np.sin(a), np.zeros(len(p))], 1).astype(F)
        dip = -0.3 * np.maximum(rr - 0.13, 0) ** 1.15 + 0.035 * noise(q, 1.6, 4) * step(0.12, 0.36, rr)
        edge = 0.375 + 0.022 * noise(q, 4, 7) + 0.022 * noise(q, 15, 9)
        brim = np.maximum(np.maximum(np.abs(p[:, 1] - dip) * 0.8 - 0.0052, rr - edge), 0.1 - rr)
        dome = np.hypot(rr, np.maximum(p[:, 1] - 0.03, 0) * 1.05) - 0.135 + 0.018 * np.exp(-((p[:, 0] / 0.03) ** 2)) * step(0.08, 0.15, p[:, 1])
        crown = np.maximum(np.abs(dome) * 0.8 - 0.0052, -p[:, 1])
        bite = 0.045 - np.hypot(p[:, 0] - 0.33, p[:, 2] - 0.13) + 0.012 * noise(p, 30, 2)
        return np.maximum(np.minimum(brim, crown), bite)

    g.add(loc(straw), "head", 0, "straw")
    g.add(loc(tube([(0.142, 0.0), (0.14, 0.034)], 0.004)), "head", 0, "band")
    hat = carve(g, (-0.44, 2.05, -0.5), (0.44, 2.6, 0.46), 6500, 0.75, coarse=1.3)
    n1, w1 = g.looks(hat.p)
    q = (hat.p - o) @ tilt
    rr, a = np.hypot(q[:, 0], q[:, 2]), np.arctan2(q[:, 2], q[:, 0])
    st = mask(n1, w1, "straw")
    plait = np.sin(np.where(q[:, 1] > 0.035, q[:, 1] * 1.15, rr) * 560) * 0.6 + np.sin(a * 190 + np.floor(rr * 90) * 1.7) * 0.5
    hat.push(st * plait * 0.0012).measure()
    rgb = mix(vec(0.34, 0.24, 0.09), vec(0.12, 0.08, 0.03), np.clip(fbm(hat.p, 9, 4, 3) + 0.42 - plait * 0.22, 0, 1)[:, None])
    rgb = lay(rgb, vec(0.045, 0.06, 0.02), step(0.12, 0.4, fbm(hat.p, 8, 4, 14)) * 0.65)
    hat.paint(lay(rgb, vec(0.07, 0.016, 0.012), mask(n1, w1, "band")), 0.92, 0, 0, 0.5)

    d = Sculpt("coat", 0.0028)
    hem = lambda p: 0.36 + 0.09 * noise(p * vec(1, 0, 1), 5, 2) + 0.06 * noise(p * vec(1, 0, 1), 15, 5)
    top = lambda p: 1.87 - 0.07 * step(0.0, 0.1, p[:, 2])
    main = drape([(0.37, 0.3), (0.32, 0.7), (0.255, 1.08), (0.235, 1.3), (0.265, 1.58), (0.25, 1.75), (0.12, 1.9)], 0.0048, 0.75, 12, (0.007, 0.05), 6, hem, (0, -0.005), top=top)
    slit = lambda p: np.maximum(np.abs(p[:, 0] - 0.01) - 0.01 - 0.16 * np.maximum(1.2 - p[:, 1], 0), np.maximum(-p[:, 2], p[:, 1] - 1.6))
    d.add(lambda p: np.maximum(main(p), -slit(p)), "spine", 0, "coat")
    d.add(lambda p: ell((0, 1.42, -0.01), (0.2, 0.46, 0.145))(p) - 0.012 * noise(p * vec(1, 0.4, 1), 20, 3), "chest", 0, "stuffing")
    d.pair(lambda m: ell((m * 0.225, 1.76, -0.005), (0.085, 0.06, 0.08)), "chest", 0.05, "coat")
    d.pair(lambda m: curve([(m * 0.1, 1.87, 0.03, 0.013), (m * 0.09, 1.82, 0.11, 0.015), (m * 0.035, 1.68, 0.178, 0.014), (m * 0.024, 1.55, 0.182, 0.01)], 8), "chest", 0.006, "coat")
    for i in range(4):
        d.add(ell((0.045, 1.27 + i * 0.1, 0.182 + (0.012 if i > 1 else 0)), (0.0135, 0.0135, 0.006)), "spine", 0.001, "button")
    d.add(cone((0, 1.8, 0), (0, 2.02, 0.05), 0.042, 0.04), "neck", 0.01, "wood")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        a = np.array([m * 0.25, 1.74, 0.0])
        ee, w = a + q * 0.4, a + q * 0.76
        bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", ee), (f"fore{L}", w)
        d.add(sleeve(a, ee + q * 0.03, 0.087, 0.072, 0, 0.013, 11, 3 + m, False), f"arm{L}", 0.04, "coat")
        d.add(sleeve(ee - q * 0.02, w - q * 0.05, 0.075, 0.062, 0.0045, 0.013, 12, 8 + m), f"fore{L}", 0.012, "coat")
        d.add(cone(ee, w, 0.03, 0.026), f"fore{L}", 0, "wood")
        for i in range(4):
            u = np.random.default_rng(i + 7 * (m + 1)).uniform(-1, 1, 3) * 0.02
            d.add(curve([(*(ee + q * 0.05 + u), 0.012), (*(ee + q * 0.2 + u * 1.4), 0.013), (*(w + u * 0.7), 0.01)], 5), f"fore{L}", 0.012, "wood")
        h = Frame(w - q * 0.01, 1.32, turn(0, 0, m * ANGLE))
        h.m = m
        hand(d, h, m, bones, w, long_=1.55, thin=0.95, claw=0.85, curl=0.2, bony=1.0, spread=0.24, look="wood", nail="thorn")
        hip, knee, ankle = np.array([m * 0.12, 1.0, 0]), np.array([m * 0.135, 0.55, 0.01]), np.array([m * 0.14, 0.14, -0.01])
        bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
        d.add(sleeve(hip, knee, 0.105, 0.085, 0, 0.01, 11, 4 + m, False), f"leg{L}", 0.03, "trouser")
        d.add(sleeve(knee, ankle, 0.085, 0.078, 0, 0.012, 12, 7 + m, False), f"shin{L}", 0.015, "trouser")
        x = m * 0.14
        d.add(tube([(0.078, 0.08), (0.08, 0.2), (0.09, 0.3)], 0.006, 1.05, (x, -0.01)), f"shin{L}", 0.006, "boot")
        d.add(curve([(x, 0.065, -0.05, 0.062), (x, 0.07, 0.04, 0.066), (x + m * 0.01, 0.06, 0.16, 0.06), (x + m * 0.012, 0.055, 0.21, 0.05)], 8), f"foot{L}", 0.015, "boot")
        d.add(box((x + m * 0.004, 0.015, 0.07), (0.064, 0.017, 0.175), 0.012), f"foot{L}", 0.004, "boot")
    d.cut(lambda p: p[:, 1], 0)
    coat = carve(d, (-0.66, -0.02, -0.42), (0.66, 2.04, 0.44), 20000, 0.8, coarse=1.35)
    n2, w2 = d.looks(coat.p)
    C = lambda *n: mask(n2, w2, *n)
    v = coat.p
    bark = ridge(v * vec(1, 0.4, 1), 32, 3, 4)
    coat.push(C("wood", "thorn") * (bark - 0.7) * 0.0075 + fbm(v, 24, 4, 5) * 0.003 * C("coat", "trouser") + C("stuffing") * noise(v * vec(1, 0.15, 1), 95, 3) * 0.004).measure()
    v = coat.p
    rgb = cloth_paint(coat, (0.085, 0.092, 0.052), (0.04, 0.036, 0.022), 3, 6, 0.45, (0.026, 0.019, 0.012), 0.95, 0.85)
    moss = step(0.02, 0.32, fbm(v, 7, 4, 11) + 0.3 * np.clip(coat.n[:, 1], 0, 1) + 0.12 * coat.fine) * C("coat")
    rgb = lay(rgb, mix(vec(0.05, 0.085, 0.018), vec(0.1, 0.14, 0.03), np.clip(fbm(v, 60, 3, 4) + 0.5, 0, 1)[:, None]), moss * 0.85)
    rgb = lay(rgb, mix(vec(0.15, 0.1, 0.06), vec(0.035, 0.022, 0.013), np.clip((bark - 0.55) * 2.6, 0, 1)[:, None]), C("wood"))
    rgb = lay(rgb, vec(0.03, 0.02, 0.012), C("thorn"))
    rgb = lay(rgb, vec(0.3, 0.21, 0.08), C("stuffing") * 0.9)
    rgb = lay(rgb, vec(0.06, 0.04, 0.028), C("trouser") * 0.7)
    rgb = lay(rgb, vec(0.03, 0.021, 0.015), C("boot"))
    rgb = lay(rgb, vec(0.22, 0.17, 0.09), C("button"))
    coat.paint(rgb, 0.93 - 0.35 * C("boot") - 0.5 * C("button") - 0.12 * C("wood"), 0, 0, 0.7 * C("coat", "trouser", "stuffing"))

    # shears, held low in both hands, points up
    k = Sculpt("shears", 0.0014)
    o2 = np.array([0, 1.4, 0.66])
    for i, m in enumerate((-1, 1)):
        b = f"blade{i + 1}"
        zz = m * 0.0055

        def blade(p, m=m, zz=zz):
            x, y, z = (p[:, 0] - o2[0]) * m, p[:, 1] - o2[1], p[:, 2] - o2[2] - zz
            t = np.clip(y / 0.62, 0, 1)
            back, edge = 0.05 * (1 - t) ** 0.7 + 0.004, 0.012
            flat = np.abs(z) - np.maximum(0.0045 * step(-0.012, 0.02, x) + 0.0012, 0.0008)
            return np.maximum.reduce([x - back, -x - edge, -y - 0.02, y - 0.62, flat])

        k.add(blade, b, 0, "steel")
        k.add(curve([(m * -0.004, o2[1] - 0.01, o2[2] + zz, 0.012), (m * -0.03, o2[1] - 0.1, o2[2] + zz, 0.0105), (m * -0.055, o2[1] - 0.17, o2[2] + zz, 0.0095)], 6), b, 0.006, "steel")
        k.add(cone((m * -0.055, o2[1] - 0.17, o2[2] + zz), (m * -0.085, o2[1] - 0.44, o2[2] + zz), 0.0185, 0.021), b, 0.001, "grip")
        k.add(ell((m * -0.085, o2[1] - 0.44, o2[2] + zz), 0.023), b, 0.002, "grip")
        k.add(ring((m * -0.057, o2[1] - 0.185, o2[2] + zz), 0.019, 0.0035, turn(np.pi / 2, 0, m * -0.11)), b, 0.001, "steel")
    k.add(ell(o2, (0.017, 0.017, 0.0165)), "blade1", 0, "bolt")
    shears = carve(k, (-0.15, 0.9, 0.6), (0.15, 2.06, 0.72), 4500, 0.9, coarse=1.0)
    n3, w3 = k.looks(shears.p)
    S = lambda *n: mask(n3, w3, *n)
    shears.push(fbm(shears.p, 60, 3, 3) * 0.0007).measure()
    v = shears.p
    rust = step(-0.02, 0.3, fbm(v, 16, 4, 3) + 0.25 * step(1.75, 1.35, v[:, 1]))
    rgb = mix(vec(0.46, 0.46, 0.45), vec(0.17, 0.07, 0.03), rust[:, None])
    gore = step(0.0, 0.3, fbm(v * vec(1, 0.5, 1), 14, 3, 8) + 0.5 * step(1.6, 1.95, v[:, 1]) - 0.1)
    rgb = lay(rgb, vec(0.075, 0.007, 0.006), gore * S("steel") * 0.85)
    rgb = lay(rgb, mix(vec(0.17, 0.085, 0.035), vec(0.06, 0.03, 0.015), np.clip(noise(v * vec(1, 0.12, 1), 110, 2) + 0.5, 0, 1)[:, None]), S("grip"))
    shears.paint(rgb, 0.3 + 0.45 * rust + 0.1 * S("grip") - 0.08 * gore, (1 - S("grip")) * (1 - rust * 0.75) * (1 - gore * 0.8))

    # straw at every opening, and leaves over the shoulders
    r = np.random.default_rng(8)
    tufts = []

    def tuft(at, dirs, n, l, bone, w=(0.012, 0.024)):
        p = np.array(at)[None] + r.normal(0, 1, (n, 3)) * np.array([0.03, 0.012, 0.03])
        v = np.array(dirs)[None] + r.normal(0, 0.38, (n, 3))
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        t = np.linspace(0, 1, 5)[None, :, None]
        ln = r.uniform(0.55, 1.1, n)[:, None, None] * l
        line = p[:, None] + v[:, None] * t * ln + np.array([0, -1, 0]) * (t**2) * ln * 0.35
        nn = np.cross(v, r.normal(0, 1, (n, 3)))
        nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        tufts.append(ribbon(line.astype(F), np.repeat(nn[:, None], 5, 1).astype(F), r.uniform(*w, n), r.integers(0, 8, n), only(bone, bones), 0, None, r))

    for i in range(16):
        a = i / 16 * np.pi * 2
        tuft((np.cos(a) * 0.07, HEAD[1] - 0.22, 0.05 + np.sin(a) * 0.07), (np.cos(a) * 0.9, -0.55, np.sin(a) * 0.9), 5, 0.13, "neck")
        tuft((np.cos(a) * 0.12, HEAD[1] + 0.09 + 0.03 * np.sin(a), 0.04 + np.sin(a) * 0.12), (np.cos(a) * 0.8, -0.7, np.sin(a) * 0.8), 3, 0.1, "head")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        w = np.array(bones[f"hand{L}"][1], float)
        for i in range(10):
            a = i / 10 * np.pi * 2
            o3 = np.array([np.cos(a) * np.cos(ANGLE), np.cos(a) * np.sin(ANGLE) * m, np.sin(a)]) * 0.05
            tuft(w - q * 0.07 + o3, q * 1.0 + o3 * 8, 5, 0.13, f"fore{L}")
            tuft((m * 0.14 + np.cos(a) * 0.07, 0.3, np.sin(a) * 0.07), (np.cos(a) * 0.7, 0.55, np.sin(a) * 0.7), 4, 0.1, f"shin{L}")
    for y in (1.6, 1.5, 1.35, 1.2):
        tuft((0.01, y, 0.18), (0, -0.2, 1), 8, 0.09, "chest" if y > 1.4 else "spine")
    hair = join_glow(tufts)
    hair["look"] = "hair:#b08a3c"
    eyes = join_glow([glow(f(m * 0.036, 0.02, 0.068), 0.0085, only("head", bones), "#9dff4a") for m in (-1, 1)])
    return bones, [sack, hat, coat, shears], {
        "sack": lambda p: s.weights(p, bones, 0.01), "hat": only("head", bones), "coat": lambda p: hang2(*d.weights(p, bones, 0.02), p, bones), "shears": lambda p: k.weights(p, bones, 0.0001),
    }, [hair, eyes]


SHOTS = [((0, 1.2, 0.1), (1.1, 1.7, 4.6), 50), ((0, 2.15, 0.1), (0.12, 2.12, 1.25), 55), ((0, 2.1, 0.1), (0.95, 2.1, 0.9), 55), ((0.4, 1.2, 0.2), (0.9, 1.5, 1.5), 50)]

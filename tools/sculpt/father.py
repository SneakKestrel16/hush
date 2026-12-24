"""Father: a black suit, white gloves too long in the fingers, and a longcase clock where a face should be."""

import numpy as np

from anatomy import Frame, crumple, hand, teeth
from common import cloth_paint, lay, mask, only, sleeve, top4
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.3
HEAD = (0, 2.36, 0.05)
DIAL = 2.36, 0.108  # height and depth of the face


def digits(x, y):
    """Roman numerals as strokes: distance to the nearest one."""
    best = np.full(len(x), 9, F)
    names = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
    for i, n in enumerate(names):
        a = i * np.pi / 6
        # turned so that the feet of every numeral point at the middle
        u = x * np.cos(a) - y * np.sin(a)
        v = x * np.sin(a) + y * np.cos(a) - 0.132
        w = {"I": 0.0075, "V": 0.015, "X": 0.015}
        at = -sum(w[c] for c in n) / 2
        for c in n:
            m = at + w[c] / 2
            seg = {"I": [((0, -0.014), (0, 0.014))], "V": [((-0.0055, 0.014), (0, -0.014)), ((0.0055, 0.014), (0, -0.014))], "X": [((-0.0055, 0.014), (0.0055, -0.014)), ((0.0055, 0.014), (-0.0055, -0.014))]}[c]
            for k, (p, q) in enumerate(seg):
                p, q = np.array(p) + (m, 0), np.array(q) + (m, 0)
                d = q - p
                t = np.clip(((u - p[0]) * d[0] + (v - p[1]) * d[1]) / (d @ d), 0, 1)
                np.minimum(best, np.hypot(u - p[0] - t * d[0], v - p[1] - t * d[1]) - (0.0019 if k == 0 else 0.0009), out=best)
            at += w[c]
    return best


def build():
    bones = {
        "root": (None, (0, 1.2, 0)), "spine": ("root", (0, 1.36, 0)), "chest": ("spine", (0, 1.62, 0)),
        "neck": ("chest", (0, 2.02, 0)), "head": ("neck", (0, 2.14, 0.02)), "jaw": ("head", (0, 2.3, 0.1)),
        "hour": ("head", (0, *DIAL)), "minute": ("head", (0, *DIAL)),
    }
    s = Sculpt("suit", 0.0021)
    # frock coat
    folds = lambda p: noise(p * vec(1, 0.35, 1), 11, 4) * 0.012 * step(1.5, 0.9, p[:, 1]) + crumple(p, (0.15, 1, 0), 0.004, 12, 6)
    coat = tube([(0.27, 0.8), (0.235, 1.05), (0.165, 1.33), (0.2, 1.62), (0.232, 1.86), (0.19, 2.0), (0.075, 2.07)], None, 0.62, (0, -0.005))
    s.add(lambda p: coat(p) - folds(p), "spine", 0, "coat")
    s.cut(lambda p: np.maximum(np.abs(p[:, 0]) - 0.012 - 0.3 * np.maximum(1.2 - p[:, 1], 0), np.maximum(-p[:, 2], p[:, 1] - 1.32)), 0.01)
    s.cut(tube([(0.24, 0.7), (0.21, 1.0), (0.1, 1.2)], None, 0.6, (0, -0.005)), 0.01, "lining")
    s.pair(lambda m: ell((m * 0.205, 1.955, -0.005), (0.075, 0.055, 0.075)), "chest", 0.05, "coat")
    # lapels, shirt, tie, waistcoat
    s.cut(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 0.075 * step(1.42, 2.0, p[:, 1]) - 0.004, 1.42 - p[:, 1]), 0.055 - p[:, 2]), 0.004, "shirt", "chest")
    s.add(ell((0, 1.7, 0.02), (0.15, 0.4, 0.1)), "chest", 0.003, "vest")
    for m in (-1, 1):
        s.add(curve([(m * 0.012, 1.42, 0.127, 0.006), (m * 0.055, 1.62, 0.137, 0.013), (m * 0.098, 1.83, 0.122, 0.016), (m * 0.06, 2.01, 0.066, 0.012)], 8), "chest", 0.012, "silk")
        s.add(curve([(m * 0.02, 2.055, 0.068, 0.01), (m * 0.065, 2.075, 0.03, 0.012), (m * 0.06, 2.085, -0.04, 0.012)]), "neck", 0.006, "shirt")
    s.add(curve([(0, 2.035, 0.083, 0.017), (0, 1.99, 0.107, 0.012), (0, 1.86, 0.128, 0.019), (0, 1.74, 0.126, 0.024), (0, 1.7, 0.122, 0.006)], 8), "chest", 0.004, "tie")
    s.add(ell((0, 2.035, 0.085), (0.021, 0.019, 0.014)), "chest", 0.003, "tie")
    for y in (1.36, 1.44, 1.52, 1.6):
        s.add(ell((0, y, 0.133 if y > 1.45 else 0.122), (0.0105, 0.0105, 0.006)), "chest", 0.001, "brass")
    s.add(curve([(0.0, 1.52, 0.137, 0.0032), (0.045, 1.475, 0.139, 0.0032), (0.085, 1.5, 0.125, 0.0032), (0.1, 1.56, 0.115, 0.0032)], 12), "chest", 0, "brass")
    s.add(cone((0, 1.98, 0.0), (0, 2.24, 0.02), 0.042, 0.04), "neck", 0.01, "wood")
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        d = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
        a = np.array([m * 0.235, 1.95, 0.0])
        e, w = a + d * 0.5, a + d * 1.0
        bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", e), (f"fore{L}", w)
        s.add(sleeve(a, e + d * 0.02, 0.068, 0.054, 0, 0.009, 13, 3 + m, False), f"arm{L}", 0.03, "coat")
        s.add(sleeve(e - d * 0.02, w - d * 0.02, 0.054, 0.043, 0, 0.007, 14, 8 + m, False), f"fore{L}", 0.012, "coat")
        s.add(cone(w - d * 0.05, w + d * 0.012, 0.036, 0.034), f"fore{L}", 0.002, "shirt")
        s.add(ell(w - d * 0.02 + np.array([m * 0.036, 0, 0]), 0.0075), f"fore{L}", 0, "brass")
        f = Frame(w + d * 0.01, 1.25, turn(0, 0, m * ANGLE))
        f.m = m
        hand(s, f, m, bones, w, long_=1.75, thin=0.8, claw=0.2, curl=0.1, spread=0.2, bony=0.75, look="glove", nail="glove")
        # legs
        hip, knee, ankle = np.array([m * 0.09, 1.16, 0]), np.array([m * 0.1, 0.64, 0.015]), np.array([m * 0.105, 0.12, 0.0])
        bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
        s.add(sleeve(hip, knee, 0.088, 0.066, 0, 0.006, 11, 14 + m, False), f"leg{L}", 0.02, "coat")
        s.add(sleeve(knee - (0, -0.02, 0), ankle - (0, 0.03, 0), 0.064, 0.058, 0, 0.007, 12, 18 + m, False), f"shin{L}", 0.015, "coat")
        s.add(curve([(m * 0.105, 0.055, -0.035, 0.044), (m * 0.107, 0.052, 0.05, 0.046), (m * 0.112, 0.04, 0.16, 0.038), (m * 0.114, 0.034, 0.21, 0.026)], 8), f"foot{L}", 0.012, "shoe")
        s.add(box((m * 0.109, 0.011, 0.08), (0.044, 0.011, 0.155), 0.01), f"foot{L}", 0.003, "sole")
        s.add(box((m * 0.105, 0.016, -0.04), (0.041, 0.018, 0.04), 0.008), f"foot{L}", 0.002, "sole")
        for i in range(4):
            s.add(curve([(m * 0.109 - 0.02, 0.092 - i * 0.008, 0.06 + i * 0.02, 0.0024), (m * 0.109, 0.1 - i * 0.008, 0.06 + i * 0.02, 0.0026), (m * 0.109 + 0.02, 0.092 - i * 0.008, 0.06 + i * 0.02, 0.0024)], 4), f"foot{L}", 0, "sole")
    s.cut(lambda p: p[:, 1], 0)

    suit = carve(s, (-0.72, -0.02, -0.26), (0.72, 2.2, 0.28), 17000)
    names, who = s.looks(suit.p)
    v = suit.p
    M = lambda *n: mask(names, who, *n)
    suit.push(fbm(v, 30, 3, 5) * 0.0011 * M("coat", "vest", "tie")).measure()
    rgb = cloth_paint(suit, (0.022, 0.021, 0.025), (0.011, 0.0105, 0.012), 3, 8, 0.9, (0.055, 0.045, 0.034), 0.45, 0.6)
    pin = step(0.86, 0.97, np.cos(np.arctan2(v[:, 2], v[:, 0]) * 62)) * M("vest", "coat") * step(0.27, 0.2, np.abs(v[:, 0]))
    rgb = lay(rgb, vec(0.06, 0.058, 0.06), pin * 0.35)
    rgb = lay(rgb, vec(0.1, 0.012, 0.014), M("vest") * 0.55)
    rgb = lay(rgb, vec(0.34, 0.31, 0.24) * (1 - 0.35 * np.clip(-suit.broad, 0, 1))[:, None], M("shirt") * 0.94)
    rgb = lay(rgb, vec(0.17, 0.012, 0.016), M("tie") * 0.95)
    rgb = lay(rgb, vec(0.014, 0.013, 0.015), M("silk"))
    rgb = lay(rgb, vec(0.42, 0.26, 0.09), M("brass"))
    glove = M("glove")
    gt = np.clip(fbm(v, 24, 4, 2) + 0.35, 0, 1)[:, None]
    rgb = lay(rgb, mix(vec(0.4, 0.37, 0.3), vec(0.2, 0.16, 0.11), gt) * (1 - 0.6 * np.clip(-suit.broad, 0, 1))[:, None], glove)
    rgb = lay(rgb, vec(0.012, 0.01, 0.009), M("shoe"))
    rgb = lay(rgb, vec(0.02, 0.014, 0.01), M("sole", "lining"))
    rgb = lay(rgb, vec(0.05, 0.022, 0.011), M("wood"))
    rough = 0.88 - 0.55 * M("silk") - 0.7 * M("shoe") - 0.55 * M("brass") - 0.25 * M("tie")
    suit.paint(rgb, rough, M("brass") * 0.95, 0, 0.7 * (1 - M("shoe", "brass", "silk")))

    # the clock
    c = Sculpt("clock", 0.0012)
    y, z = DIAL
    back = turn(0, 0, 0)
    disc = lambda r, a, b, soft=0.004: (lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1] - y) - r, np.abs(p[:, 2] - (a + b) / 2) - (b - a) / 2) - soft)
    c.add(disc(0.2, -0.06, 0.085, 0.012), "head", 0, "wood")
    c.add(ring((0, y, 0.095), 0.196, 0.02, back), "head", 0.006, "wood")
    c.add(ring((0, y, 0.11), 0.176, 0.0085, back), "head", 0.001, "brass")
    c.add(ring((0, y, 0.106), 0.192, 0.004, back), "head", 0.001, "brass")
    for i in range(24):
        a = i * np.pi / 12
        c.add(ell((np.cos(a) * 0.208, y + np.sin(a) * 0.208, 0.098), 0.0072), "head", 0.002, "brass")
    c.cut(disc(0.168, 0.088, 0.2, 0), 0.001, "dial")
    # carved crest and side scrolls
    for m in (-1, 1):
        c.add(curve([(0, y + 0.225, 0.05, 0.02), (m * 0.055, y + 0.232, 0.05, 0.018), (m * 0.11, y + 0.205, 0.05, 0.015), (m * 0.15, y + 0.215, 0.05, 0.011), (m * 0.155, y + 0.19, 0.055, 0.008), (m * 0.138, y + 0.19, 0.058, 0.007)], 8), "head", 0.01, "wood")
        c.add(curve([(m * 0.2, y - 0.08, 0.04, 0.012), (m * 0.232, y - 0.03, 0.04, 0.014), (m * 0.226, y + 0.03, 0.04, 0.013), (m * 0.205, y + 0.05, 0.045, 0.008)], 8), "head", 0.01, "wood")
        # eyes: two winding holes gone deep, something lit behind them
        c.cut(ell((m * 0.062, y + 0.042, 0.1), (0.027, 0.034, 0.05)), 0.004, "hole")
        c.add(ring((m * 0.062, y + 0.042, 0.103), 0.0285, 0.0038, back, 1.24), "head", 0.002, "brass")
    c.add(ell((0, y + 0.24, 0.055), (0.026, 0.034, 0.018)), "head", 0.008, "brass")
    # a mouth split into the enamel
    jag = lambda p: 0.0065 * noise(p * vec(1, 1, 0), 60, 9)
    hole = ell((0, y - 0.078, 0.11), (0.083, 0.05, 0.075))
    c.cut(lambda p: hole(p) + jag(p), 0.002, "hole")
    c.cut(disc(0.16, 0.02, 0.076, 0), 0.0)
    c.add(disc(0.175, -0.05, 0.0, 0), "head", 0, "hole")
    clock = carve(c, (-0.27, 2.1, -0.09), (0.27, 2.68, 0.16), 9000, 1.5, coarse=1.7)
    n2, w2 = c.looks(clock.p)
    K = lambda *n: mask(n2, w2, *n)
    v = clock.p
    dx, dy = v[:, 0], v[:, 1] - y
    crack = step(0.02, 0.005, np.abs(noise(v * vec(1, 1, 0), 9, 3) + 0.2 * noise(v, 40, 5))) * step(0.2, 0.05, np.hypot(dx, (dy + 0.078) * 1.3)) * K("dial")
    grain = noise(v * vec(1, 0.16, 1), 75, 3) * 0.5 + 0.5 * noise(v * vec(1, 0.1, 1), 160, 6)
    clock.push(-crack * 0.0015 + K("wood") * grain * 0.0007).measure()
    old = np.clip(fbm(v, 9, 4, 5) + 0.42, 0, 1)[:, None]
    rgb = mix(vec(0.085, 0.034, 0.014), vec(0.026, 0.011, 0.006), np.clip(0.5 + grain * 0.8, 0, 1)[:, None])
    face = mix(vec(0.56, 0.48, 0.33), vec(0.3, 0.2, 0.1), old * 0.85)
    r = np.hypot(dx, dy)
    face = lay(face, vec(0.12, 0.07, 0.03), step(0.12, 0.17, r + 0.02 * noise(v, 30, 2)) * 0.6)
    ink = step(0.0006, -0.0004, digits(dx, dy))
    for i in range(60):
        a = i * np.pi / 30
        u, w = dx * np.cos(a) - dy * np.sin(a), dx * np.sin(a) + dy * np.cos(a)
        ink = np.maximum(ink, step(0.0014 if i % 5 else 0.0022, 0.0006, np.abs(u)) * step(0.0055, 0.0045, np.abs(w - 0.159)))
    ink = np.maximum(ink, step(0.0011, 0.0005, np.abs(r - 0.1535)))
    face = lay(face, vec(0.012, 0.009, 0.007), ink * (0.75 + 0.25 * old[:, 0]))
    face = lay(face, vec(0.02, 0.012, 0.008), crack)
    seep = step(0.03, 0.0, np.abs(np.abs(dx) - 0.04 - 0.01 * noise(v, 18, 2)) * 0.8 + 0.012 * noise(v * vec(4, 0.5, 1), 22, 7) + 0.006) * step(0.03, -0.02, dy + 0.1)
    face = lay(face, vec(0.09, 0.008, 0.006), np.maximum(seep * 0.8, step(0.02, 0.0, hole(v)) * 0.85) * K("dial"))
    rgb = lay(rgb, face, K("dial"))
    rgb = lay(rgb, mix(vec(0.5, 0.31, 0.11), vec(0.12, 0.08, 0.035), np.clip(old[:, 0] - clock.broad * 0.8, 0, 1)[:, None]), K("brass"))
    rgb = lay(rgb, vec(0.02, 0.003, 0.003), K("hole"))
    rgb = lay(rgb, vec(0.008, 0.005, 0.004), np.clip(-clock.broad, 0, 1) * 0.7 * (1 - K("dial")))
    clock.paint(rgb, 0.36 + 0.2 * old[:, 0] - 0.12 * K("brass") + 0.3 * crack, K("brass") * 0.95)

    t = Sculpt("teeth", 0.0011)
    r = np.random.default_rng(3)
    for up in (0, 1):
        for i in range(13):
            q = (i - 6) / 6.6
            x = q * 0.078
            edge = 0.05 * np.sqrt(max(0, 1 - q * q)) + 0.004
            yy = y - 0.078 + (edge if not up else -edge)
            l = (0.034 + 0.014 * r.random()) * (1.1 - abs(q) * 0.4)
            t.add(curve([(x, yy, 0.095, 0.0066), (x * 0.96, yy + (l * 0.6 if up else -l * 0.6), 0.104, 0.0054), (x * 0.92 + r.normal(0, 0.002), yy + (l if up else -l), 0.108, 0.0009)], 5), "jaw" if up else "head", 0.001, "tooth")
    bite = carve(t, (-0.1, y - 0.16, 0.07), (0.1, y + 0.0, 0.13), 3600, 1.5, coarse=1)
    bite.measure()
    b = np.clip(fbm(bite.p, 90, 3, 3) + 0.4 - bite.broad * 0.4, 0, 1)
    bite.paint(mix(vec(0.5, 0.4, 0.2), vec(0.17, 0.09, 0.035), b[:, None]), 0.22)

    h = Sculpt("hands", 0.0009)
    for name, l, w in (("hour", 0.078, 0.007), ("minute", 0.128, 0.0052)):
        zz = z + (0.006 if name == "hour" else 0.011)
        h.add(curve([(0, y - 0.022, zz, w * 0.5), (0, y + l * 0.55, zz, w * 0.42), (0, y + l, zz, 0.0012)], 6), name, 0, "iron")
        h.add(ring((0, y + l * 0.62, zz), w * 1.6, w * 0.4, back), name, 0.001, "iron")
        h.add(ell((0, y + l * 0.8, zz), (w * 1.25, w * 2.6, 0.0016)), name, 0.002, "iron")
        h.add(ell((0, y, zz), (0.0125, 0.0125, 0.0035)), name, 0.001, "iron")
    pointers = carve(h, (-0.05, y - 0.05, z - 0.01), (0.05, y + 0.16, z + 0.03), 1500, 1.2, coarse=1)
    pointers.paint(vec(0.012, 0.012, 0.015), 0.35, 0.6)

    hat = Sculpt("hat", 0.0016)
    top = tube([(0.128, 2.555), (0.122, 2.6), (0.121, 2.7), (0.134, 2.85)], None, 0.92, (0, -0.01))
    tilt = turn(-0.09, 0, 0.07)
    place = lambda fn: (lambda p: fn(((p - vec(0, 2.56, -0.01)) @ tilt) + vec(0, 2.56, -0.01)))
    hat.add(place(lambda p: top(p) - 0.004), "head", 0, "silk")
    brim = lambda p: np.maximum(np.hypot(p[:, 0], (p[:, 2] + 0.01) / 0.94) - 0.215, np.abs(p[:, 1] - 2.556 - 3.2 * np.maximum(np.abs(p[:, 0]) - 0.12, 0) ** 2) - 0.003) - 0.003
    hat.add(place(brim), "head", 0.008, "silk")
    hat.add(place(tube([(0.128, 2.562), (0.1255, 2.605)], None, 0.92, (0, -0.01))), "head", 0, "band")
    topper = carve(hat, (-0.26, 2.48, -0.26), (0.26, 2.92, 0.25), 3000, 0.9)
    n3, w3 = hat.looks(topper.p)
    topper.push(fbm(topper.p, 13, 3, 2) * 0.004).measure()
    band = mask(n3, w3, "band")
    rgb = mix(vec(0.02, 0.019, 0.022), vec(0.05, 0.043, 0.036), np.clip(fbm(topper.p, 11, 4, 3) + 0.2 + topper.broad * 0.3, 0, 1)[:, None])
    topper.paint(lay(rgb, vec(0.11, 0.01, 0.013), band), 0.52 - 0.15 * band, 0, 0, 0.8)

    lamp = []
    for m in (-1, 1):
        lamp.append(glow((m * 0.062, y + 0.042, 0.076), 0.0065, only("head", bones), "#ff3a18"))
    return bones, [suit, clock, bite, pointers, topper], {
        "suit": lambda q: hang(*s.weights(q, bones, 0.018), q, bones), "clock": only("head", bones), "teeth": lambda q: t.weights(q, bones, 0.001),
        "hands": lambda q: h.weights(q, bones, 0.0001), "hat": only("head", bones),
    }, [join_glow(lamp)]


def hang(top, v, q, bones):
    """Coat tails follow the hips, not the ribs, and swing a little with the legs."""
    from common import dense

    order = list(bones)
    w = dense(top, v, len(order))
    trunk = sum(w[:, order.index(b)] for b in ("root", "spine", "chest"))
    y = q[:, 1]
    chest, root = step(1.4, 1.66, y), step(1.4, 1.2, y)
    tail = step(1.15, 0.8, y) * 0.5
    side = step(-0.08, 0.08, q[:, 0])
    w[:, order.index("chest")], w[:, order.index("spine")], w[:, order.index("root")] = trunk * chest, trunk * (1 - chest) * (1 - root), trunk * root * (1 - tail)
    w[:, order.index("legL")] += trunk * root * tail * (1 - side)
    w[:, order.index("legR")] += trunk * root * tail * side
    return top4(w)


def glow(at, r, weigh, colour, rings=7, seg=10):
    a, b = np.meshgrid(np.linspace(0, np.pi, rings), np.linspace(0, 2 * np.pi, seg, endpoint=False), indexing="ij")
    n = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3).astype(F)
    r = np.array(r if np.ndim(r) else (r, r, r), F)
    i = np.arange(rings * seg).reshape(rings, seg)
    j = np.roll(i, -1, 1)
    tri = np.concatenate([np.stack([i[:-1], j[:-1], i[1:]], -1).reshape(-1, 3), np.stack([j[:-1], j[1:], i[1:]], -1).reshape(-1, 3)])
    p = n * r + np.array(at, F)
    joints, w = weigh(p)
    return {"p": p, "n": n, "uv": np.zeros((len(p), 2), F), "tri": tri, "joints": joints, "weights": w, "look": f"glow:{colour}"}


def join_glow(list_):
    base = np.cumsum([0] + [len(q["p"]) for q in list_])
    out = {k: np.concatenate([q[k] for q in list_]) for k in ("p", "n", "uv", "joints", "weights")}
    return out | {"tri": np.concatenate([q["tri"] + b for q, b in zip(list_, base)]), "look": list_[0]["look"]}


SHOTS = [((0, 1.4, 0), (1.2, 1.9, 5.0), 50), ((0, 2.38, 0.1), (0.1, 2.38, 1.1), 60), ((0, 2.1, 0.05), (0.9, 2.2, 1.2), 50), ((0.52, 0.95, 0.02), (0.8, 1.1, 0.95), 50)]

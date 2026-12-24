"""Mother: too tall, sewn eyes, a mouth that opens too far."""

import math

import numpy as np

from anatomy import Frame, arm, crumple, drape, leg, skull, strands, teeth
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, threaded, turn, vec
from studio import carve

HEAD = (0, 2.36, 0.075)
ANGLE = 0.62


def skeleton():
    b = {
        "root": (None, (0, 1.12, 0)), "spine": ("root", (0, 1.3, -0.01)), "chest": ("spine", (0, 1.62, -0.02)),
        "neck": ("chest", (0, 2.03, -0.03)), "head": ("neck", (0, 2.24, 0.02)), "jaw": ("head", (0, 2.34, 0.06)),
    }
    return b


def body(bones):
    s = Sculpt("skin", 0.0016)
    f = Frame(HEAD, 1.32)
    # torso: only what shows above the gown, but shaped all the way for the cloth to hang on
    s.add(ell((0, 1.72, -0.03), (0.135, 0.24, 0.095)), "chest")
    s.add(ell((0, 1.35, -0.01), (0.105, 0.2, 0.075)), "spine", 0.08)
    s.add(ell((0, 1.12, -0.01), (0.135, 0.12, 0.09)), "root", 0.06)
    s.pair(lambda m: curve([(m * 0.02, 1.915, 0.045, 0.011), (m * 0.08, 1.93, 0.04, 0.0105), (m * 0.185, 1.955, -0.015, 0.012)]), "chest", 0.02)  # collarbones
    s.pair(lambda m: curve([(0, 2.06, -0.055, 0.03), (m * 0.08, 1.98, -0.05, 0.028), (m * 0.19, 1.94, -0.025, 0.04)]), "chest", 0.05)
    for i in range(6):  # ribs
        y = 1.88 - i * 0.045
        s.pair(lambda m: curve([(m * 0.02, y - 0.03, 0.062 - i * 0.004, 0.006), (m * 0.08, y - 0.012, 0.055, 0.0075), (m * 0.125, y + 0.012, 0.005, 0.007), (m * 0.1, y + 0.05, -0.075, 0.007)]), "chest", 0.02)
    s.add(cone((0, 1.92, -0.035), (0, 2.27, 0.03), 0.05, 0.043), "neck", 0.05)
    s.pair(lambda m: curve([(m * 0.018, 1.925, 0.05, 0.008), (m * 0.03, 2.05, 0.028, 0.009), (m * 0.062, 2.26, 0.02, 0.01)]), "neck", 0.022)  # neck cords
    s.add(curve([(0, 1.98, 0.022, 0.012), (0, 2.1, 0.03, 0.013), (0, 2.2, 0.05, 0.012)]), "neck", 0.02)
    for i in range(7):
        s.add(ell((0, 1.93 + i * 0.045, -0.085 + i * 0.012), 0.013), "neck", 0.02)

    skull(s, f, gaunt=1.0, nose=0.45, brow=1.35, chin=1.28, mouth=False)
    # sockets closed by stretched skin that sinks in
    for m in (-1, 1):
        s.add(ell(f(m * 0.032, 0.005, 0.062), f.r(0.0185, 0.016, 0.0085)), "head", 0.004 * f.k, "lid")
        s.cut(curve([f(m * 0.016, 0.003, 0.0745, 0.0009), f(m * 0.032, 0.0, 0.0762, 0.0012), f(m * 0.048, 0.004, 0.0705, 0.0009)]), 0.004 * f.k)
    # the mouth: a torn hole from nose to chin with a thick rolled edge
    s.add(ring(f(0, -0.07, 0.066), f.r(0.0285), f.r(0.0075), turn(-0.16), 1.45), "jaw", 0.013 * f.k, "lip")
    s.cut(ell(f(0, -0.072, 0.075), f.r(0.0265, 0.041, 0.05), turn(-0.14)), 0.006 * f.k, "maw", "jaw")
    s.cut(ell(f(0, -0.06, 0.03), f.r(0.03, 0.035, 0.045)), 0.012 * f.k, "maw", "head")
    s.pair(lambda m: curve([f(m * 0.03, -0.045, 0.062, 0.003), f(m * 0.042, -0.03, 0.055, 0.002), f(m * 0.052, -0.02, 0.042, 0.001)]), "head", 0.008)
    for m in (-1, 1):
        fr = arm(s, bones, m, (m * 0.185, 1.93, -0.02), ANGLE, 0.44, 0.46, r=(0.036, 0.027, 0.0175), bony=1.0, hand_scale=1.22, long_=1.75, thin=0.78, claw=0.55, spread=0.2, curl=0.13)
        leg(s, bones, m, (m * 0.075, 1.1, 0), (m * 0.085, 0.6, 0.01), (m * 0.09, 0.095, -0.01), r=(0.055, 0.036, 0.024), foot=1.08)
    return s, f


def stitches(f):
    s = Sculpt("thread", 0.0008)
    r = np.random.default_rng(2)
    for m in (-1, 1):
        for i in range(8):
            x = m * (0.0165 + i * 0.0046)
            zz = 0.0772 - (i - 3) ** 2 * 0.00028
            a, b = r.normal(0, 0.0011, 2)
            s.add(curve([f(x + a, 0.0115 + r.normal(0, 0.0014), zz - 0.0032, 0.00062), f(x, 0.004, zz + 0.0012, 0.00068), f(x + b, -0.0055 + r.normal(0, 0.0014), zz - 0.0036, 0.00062)], 4), "head", 0, "thread")
        s.add(curve([f(m * 0.05, 0.002, 0.071, 0.0006), f(m * 0.054, -0.012, 0.0705, 0.0006), f(m * 0.051, -0.03, 0.0685, 0.0005), f(m * 0.054, -0.044, 0.062, 0.0004)], 5), "head", 0, "thread")
    return s


def mouth(f):
    s = Sculpt("mouth", 0.001)
    teeth(s, f, -0.032, 0.0705, 0.0245, 0.026, 13, 0.0125, 0.0031, bone="head", crooked=0.9, sharp=0.72, seed=5)
    teeth(s, f, -0.111, 0.066, 0.0215, 0.024, 12, 0.0125, 0.003, up=True, bone="jaw", crooked=0.9, sharp=0.72, seed=8)
    teeth(s, f, -0.036, 0.052, 0.02, 0.024, 9, 0.013, 0.0026, bone="head", crooked=1.1, sharp=0.85, seed=15)
    teeth(s, f, -0.106, 0.049, 0.018, 0.022, 9, 0.013, 0.0026, up=True, bone="jaw", crooked=1.1, sharp=0.85, seed=18)
    s.add(curve([f(0, -0.09, 0.01, 0.013), f(0.002, -0.094, 0.035, 0.012), f(0.004, -0.099, 0.055, 0.008), f(0.007, -0.103, 0.068, 0.004)]), "jaw", 0.004, "gum")
    return s


def gown():
    s = Sculpt("gown", 0.003)

    def hem(p):
        a = np.arctan2(p[:, 2], p[:, 0])
        q = np.stack([np.cos(a), np.sin(a), np.zeros(len(p))], 1).astype(F)
        return 0.17 + 0.16 * np.abs(noise(q, 2.2, 3)) + 0.13 * np.maximum(noise(q, 6, 5), 0) + 0.05 * noise(q, 21, 9)

    def neckline(p):
        return 1.945 - 0.1 * step(0.0, 0.09, p[:, 2]) * (1 - step(0.05, 0.13, np.abs(p[:, 0]))) - 0.035 * np.exp(-((p[:, 0] / 0.07) ** 2)) + 0.012 * noise(p, 22, 4)

    main = drape([(0.4, 0.1), (0.365, 0.45), (0.27, 0.9), (0.19, 1.22), (0.158, 1.42), (0.172, 1.62), (0.19, 1.8), (0.175, 1.9), (0.12, 1.99)], thick=0.0036, squash=0.78, folds=17, depth=(0.007, 0.062), seed=2, hem=hem, top=neckline, centre=(0, -0.018))

    def torn(p):
        d = main(p)
        rip = fbm(p * vec(1, 0.42, 1), 7.5, 3, 11) - 0.36 - 0.12 * step(0.9, 0.3, p[:, 1])
        return np.maximum(d, -np.abs(rip) * np.sign(-rip) * 0.05 if False else rip * 0.05)

    s.add(torn, "spine", 0, "cloth")
    for m in (-1, 1):
        d = np.array([m * math.sin(ANGLE), -math.cos(ANGLE), 0])
        a = np.array([m * 0.165, 1.915, -0.02])

        def sleeve(p, a=a, d=d, m=m):
            t = (p - a.astype(F)) @ d.astype(F)
            q = p - a.astype(F) - t[:, None] * d.astype(F)
            wide = 0.056 + 0.03 * step(0.1, 0.42, t) + crumple(p, d, 0.007, 15, 7 + m)
            shell = np.abs(length_(q) - wide) * 0.75 - 0.0036
            end = 0.36 + 0.09 * noise(p, 13, 21 + m) + 0.05 * noise(p, 34, 22)
            return np.maximum(np.maximum(shell, t - end), -0.03 - t)

        s.add(sleeve, f"arm{'L' if m < 0 else 'R'}", 0.012, "cloth")
    return s


def length_(q):
    return np.sqrt(np.einsum("ij,ij->i", q, q))


BLOOD = vec(0.09, 0.006, 0.004)


def build():
    bones = skeleton()
    s, f = body(bones)
    k = f.k
    skin = carve(s, (-0.95, -0.02, -0.3), (0.95, 2.62, 0.35), 17000)
    names, who = s.looks(skin.p)
    is_ = lambda n: (who == names.index(n)).astype(F)
    face = np.array(f(0, -0.02, 0.05), F)
    near = np.exp(-(((skin.p - face) / 0.17) ** 2).sum(1))
    hands = step(0.42, 0.62, np.abs(skin.p[:, 0]))
    arms_ = step(0.24, 0.34, np.abs(skin.p[:, 0]))
    # loose skin: long creases on the neck, fine crackle everywhere, tendons already in the shape
    crease = -np.abs(noise(skin.p * vec(0.5, 2.6, 0.5), 26, 3)) * 0.0022 * near
    pull = curve([f(0, -0.07, 0.07, 0.03)] * 2) if False else None
    rad = (skin.p - np.array(f(0, -0.07, 0.07), F)) / k
    ang = np.arctan2(rad[:, 1], rad[:, 0])
    dist = np.hypot(rad[:, 0], rad[:, 1] / 1.4)
    ray = np.sin(ang * 23 + noise(skin.p, 40, 6) * 1.6) * step(0.026, 0.034, dist) * step(0.075, 0.036, dist) * step(0.01, 0.04, rad[:, 2] + 0.03)
    vein = step(0.9, 0.985, ridge(skin.p * vec(1, 0.7, 1), 13, 2, 8)) * (0.35 + arms_)
    skin.push(crease + ray * 0.0011 * k + vein * 0.0009 + fbm(skin.p, 90, 3, 2) * 0.0007 + fbm(skin.p, 16, 3, 5) * 0.0018)
    skin.measure()
    v = skin.p
    tone = fbm(v, 11, 4, 1)[:, None]
    rgb = mix(vec(0.34, 0.3, 0.255), vec(0.2, 0.19, 0.185), np.clip(tone * 1.4 + 0.4, 0, 1))
    rgb = mix(rgb, vec(0.24, 0.11, 0.1), np.clip(fbm(v, 34, 3, 9) * 1.2 - 0.1, 0, 0.5)[:, None])  # blotches
    rgb = mix(rgb, vec(0.1, 0.105, 0.15), (vein * 0.55)[:, None])
    rgb = mix(rgb, vec(0.055, 0.045, 0.04), (np.clip(-skin.broad * 0.9 - skin.fine * 0.35, 0, 1) * 0.75)[:, None])
    eye = np.maximum(*[np.exp(-(((v - np.array(f(m * 0.032, 0.003, 0.07), F)) / (0.024 * k)) ** 2).sum(1)) for m in (-1, 1)])
    rgb = mix(rgb, vec(0.13, 0.035, 0.045), np.clip(eye * 1.5, 0, 0.82)[:, None])
    drip = step(0.0, 1.0, 1 - np.abs(np.abs(rad[:, 0]) - 0.034 - 0.003 * noise(v, 60, 1)) / 0.012) * step(0.01, -0.01, rad[:, 1] - 0.07) * step(0.0, 0.02, rad[:, 2] + 0.03) * (0.4 + 0.6 * step(-0.2, 0.3, noise(v * vec(6, 0.6, 6), 30, 2)))
    rgb = mix(rgb, vec(0.06, 0.008, 0.008), (drip * 0.7 * step(-0.06, 0.02, rad[:, 1]))[:, None])
    gore = np.clip(is_("lip") + step(0.05, 0.026, dist) * step(-0.05, 0.0, rad[:, 2]) * 0.8 + step(0.03, -0.03, rad[:, 1] + 0.05) * step(0.045, 0.0, np.abs(rad[:, 0]) + 0.012 * noise(v, 50, 3)) * near * 0.9, 0, 1)
    gore *= 0.55 + 0.45 * step(-0.35, 0.2, noise(v * vec(1, 0.35, 1), 55, 4))
    rgb = mix(rgb, BLOOD * 1.3, gore[:, None])
    inside = is_("maw")
    rgb = mix(rgb, vec(0.035, 0.004, 0.005), inside[:, None])
    soil = np.clip(hands * 0.55 + step(0.5, 0.0, v[:, 1]) * 0.8 + is_("nail"), 0, 1) * (0.55 + 0.45 * step(-0.4, 0.3, fbm(v, 26, 3, 14)))
    rgb = mix(rgb, vec(0.022, 0.016, 0.013), np.clip(soil, 0, 0.92)[:, None])
    crown = step(0.035, 0.06, ((v - np.array(HEAD, F)) / k)[:, 1] + 0.012 * noise(v, 60, 5) + np.maximum(0.03 - ((v - np.array(HEAD, F)) / k)[:, 2], 0) * 0.9) * step(2.25, 2.32, v[:, 1])
    rgb = mix(rgb, vec(0.012, 0.009, 0.008), (crown * 0.95)[:, None])  # stubble under the hair
    wet = np.clip(gore + inside + eye * 0.5, 0, 1)
    rough = 0.56 + 0.12 * tone[:, 0] - skin.broad * 0.07 - wet * 0.36 - is_("nail") * 0.2
    skin.paint(rgb, rough, 0, 0.75 * (1 - inside), 0)

    cloth = carve(gown(), (-0.66, 0.0, -0.5), (0.66, 2.06, 0.5), 15000, 0.62, coarse=1.35)
    v = cloth.p
    cloth.push(fbm(v, 21, 3, 6) * 0.0022 + crumple(v, (0.3, 1, 0.1), 0.0022, 17, 5) * step(1.1, 1.45, v[:, 1])).measure()
    v = cloth.p
    stain = np.clip(fbm(v * vec(1, 0.5, 1), 5.5, 4, 3) * 1.5 + 0.35, 0, 1)
    low = step(1.25, 0.25, v[:, 1] + 0.22 * fbm(v * vec(2, 0.5, 2), 4, 3, 8))
    rgb = mix(vec(0.31, 0.285, 0.225), vec(0.15, 0.115, 0.07), stain[:, None] * 0.75)
    rgb = mix(rgb, vec(0.028, 0.022, 0.016), (low * 0.93)[:, None])
    rgb = mix(rgb, vec(0.045, 0.035, 0.024), (np.clip(-cloth.broad, 0, 1) * 0.7)[:, None])
    rgb = rgb * (1 + 0.35 * np.clip(cloth.fine, -1, 1))[:, None]
    bib = step(0.16, 0.02, np.abs(v[:, 0]) + 0.05 * noise(v * vec(1, 0.3, 1), 15, 2)) * step(1.12, 1.75, v[:, 1] + 0.14 * noise(v * vec(3, 0.3, 3), 13, 4)) * step(0.0, 0.05, v[:, 2])
    rgb = mix(rgb, vec(0.05, 0.007, 0.005), (bib * 0.85)[:, None])
    cloth.paint(rgb, 0.93 - 0.42 * bib - 0.1 * low, 0, 0, 0.9)

    m = mouth(f)
    bite = carve(m, (-0.09, 2.18, 0.0), (0.09, 2.36, 0.24), 5200, 1.9, coarse=1)
    names2, who2 = m.looks(bite.p)
    bite.measure()
    gum = (who2 == names2.index("gum")).astype(F)
    t = fbm(bite.p, 160, 3, 1)[:, None]
    rgb = mix(vec(0.36, 0.27, 0.13), vec(0.13, 0.075, 0.03), np.clip(t + 0.45, 0, 1))
    rgb = mix(rgb, vec(0.09, 0.012, 0.012), np.clip(gum + np.clip(-bite.broad, 0, 1) * 0.8, 0, 1)[:, None])
    bite.paint(rgb, 0.24 + 0.1 * gum, 0, 0, 0)

    th = stitches(f)
    thread = carve(th, (-0.1, 2.28, 0.1), (0.1, 2.42, 0.22), 3000, 1.6, coarse=1)
    thread.paint(vec(0.018, 0.012, 0.011), 0.7, 0, 0, 1)

    parts = [skin, cloth, bite, thread]
    weigh = {
        "skin": lambda q: jawed(*s.weights(q, bones, 0.012), q, f, bones), "mouth": lambda q: m.weights(q, bones, 0.004), "thread": lambda q: th.weights(q, bones, 0.01),
        "gown": lambda q: cloth_weights(q, bones),
    }

    # hair: from the crown and the back of the skull, long enough to reach the ribs
    g = Sculpt("solid")
    g.ops = s.ops + [(1, (lambda c: (lambda q: np.abs(c(q)) if False else c(q)))(drape_solid), "chest", 0.02, "cloth", None)]
    r = np.random.default_rng(3)
    hp, hn = skin.p, skin.n
    loc = (hp - np.array(HEAD, F)) / k
    scalp = np.flatnonzero((np.abs(loc) < 0.14).all(1) & (loc[:, 1] > 0.052 - 0.75 * np.maximum(0.045 - loc[:, 2], 0)) & (loc[:, 1] > -0.045) & (np.abs(who - names.index("maw")) > 0))
    pick = r.choice(scalp, 420, replace=False)
    lengths = r.uniform(0.42, 0.95, len(pick))
    part_ = np.sign(loc[pick, 0] + r.normal(0, 0.006, len(pick)))[:, None] * vec(1, 0, 0) * 0.75
    front = (loc[pick, 2] > 0.02)[:, None]
    hair = strands(g.distance, hp[pick], hn[pick], lengths, lambda q: hair_weights(q, bones), seed=5, start=vec(0, -0.4, -0.12) + part_ * np.where(front, 1.5, 0.4), width=(0.014, 0.032), lift=0.007)
    hair["look"] = "hair:#120d0b"
    return bones, parts, weigh, [hair]


def jawed(top, v, q, f, bones):
    """The lower half of the face follows the jaw, however the solids were assigned."""
    order = list(bones)
    w = np.zeros((len(q), len(order)), F)
    np.put_along_axis(w, top, v.astype(F), 1)
    head, jaw = order.index("head"), order.index("jaw")
    c = (q - f.at) / f.k
    both = w[:, head] + w[:, jaw]
    low = step(-0.035, -0.1, c[:, 1]) * step(-0.03, 0.02, c[:, 2])
    w[:, jaw], w[:, head] = both * low, both * (1 - low)
    return top4(w)


def drape_solid(p):
    y = np.array([0.1, 0.9, 1.42, 1.8, 1.95], F)
    r = np.array([0.4, 0.27, 0.16, 0.19, 0.12], F)
    return (np.hypot(p[:, 0], (p[:, 2] + 0.018) / 0.78) - np.interp(p[:, 1], y, r).astype(F)) * 0.8 + 10 * np.maximum(p[:, 1] - 1.95, 0)


def cloth_weights(q, bones):
    order = list(bones)
    w = np.zeros((len(q), len(order)), F)
    y = q[:, 1]
    put = lambda b, v: w.__setitem__((slice(None), order.index(b)), v)
    out = step(0.17, 0.24, np.abs(q[:, 0])) * step(1.42, 1.62, y)
    trunk = 1 - out
    put("chest", trunk * step(1.38, 1.6, y))
    put("spine", trunk * step(1.12, 1.3, y) * (1 - step(1.38, 1.6, y)))
    low = trunk * (1 - step(1.12, 1.3, y))
    leg_ = low * step(1.1, 0.5, y) * 0.62
    right = step(-0.16, 0.16, q[:, 0])
    put("legL", leg_ * (1 - right))
    put("legR", leg_ * right)
    put("root", low - leg_)
    put("armL", out * (q[:, 0] < 0))
    put("armR", out * (q[:, 0] > 0))
    return top4(w)


def hair_weights(q, bones):
    order = list(bones)
    w = np.zeros((len(q), len(order)), F)
    t = step(2.2, 1.85, q[:, 1])
    w[:, order.index("head")] = 1 - t
    w[:, order.index("chest")] = t * 0.75
    w[:, order.index("neck")] = t * 0.25
    return top4(w)


def top4(w):
    top = np.argsort(-w, 1)[:, :4]
    v = np.take_along_axis(w, top, 1)
    return top, v / np.maximum(v.sum(1, keepdims=True), 1e-6)


SHOTS = [((0, 1.35, 0), (0.9, 1.7, 4.6), 50), ((0, 2.32, 0.08), (0.16, 2.3, 0.95), 60), ((0, 2.3, 0.05), (0.85, 2.35, 0.55), 60), ((0.62, 1.2, 0.03), (0.95, 1.35, 0.95), 50)]

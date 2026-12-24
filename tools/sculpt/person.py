"""The players: patched-up puppets in raincoats. The head is cut right round at the mouth and flips open.

`evil` builds the same puppet's other head, for the thing that borrows your friends' faces.
"""

import numpy as np

from anatomy import Frame, crumple, hand
from common import cloth_paint, dense, lay, mask, only, sleeve, top4
from doctor import hang2
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ANGLE = 0.45
C0 = (0, 1.64, 0)  # middle of the head
CUT = 1.592


def head_shape(p):
    q = p - vec(*C0)
    a = ell((0, 0.012, 0), (0.172, 0.178, 0.166))(q)
    b = ell((0, -0.075, 0.018), (0.158, 0.1, 0.156))(q)
    h = np.maximum(0.09 - np.abs(a - b), 0) / 0.09
    return np.minimum(a, b) - h * h * 0.0225


def paint_head(head, names, who, evil):
    f = Frame(C0)
    M = lambda *n: mask(names, who, *n)
    v = head.p
    out = head_shape(v) > -0.008
    felt = M("felt", "nose", "ear", "rim") * out
    seam = step(0.0045, 0.0, np.abs(v[:, 0])) * step(C0[1] + 0.07, C0[1] + 0.08, v[:, 1]) * felt
    fuzz = noise(v, 260, 3) * 0.6 + noise(v, 520, 4) * 0.4
    head.push(felt * (fuzz * 0.0007 + fbm(v, 20, 3, 2) * 0.0022) - seam * 0.003).measure()
    v = head.p
    tone = np.clip(fbm(v, 13, 4, 3) + 0.4, 0, 1)
    base, dark = ((0.36, 0.33, 0.28), (0.15, 0.13, 0.11)) if evil else ((0.56, 0.34, 0.2), (0.34, 0.19, 0.11))
    rgb = mix(vec(*base), vec(*dark), tone[:, None]) * (1 + 0.28 * fuzz + 0.25 * np.clip(head.broad, -1, 1))[:, None]
    for m in (-1, 1):
        rgb = lay(rgb, vec(0.5, 0.12, 0.09), 0.55 * np.exp(-(((v - np.array(f(m * 0.105, -0.012, 0.12), F)) / 0.034) ** 2).sum(1)) * (0 if evil else 1))
    rgb = lay(rgb, vec(*(0.05, 0.02, 0.02) if evil else (0.5, 0.13, 0.09)) * (1 + 0.3 * fuzz)[:, None], M("nose") * 0.85)
    rgb = lay(rgb, vec(0.025, 0.018, 0.015), M("rim"))
    inside = np.clip(M("gum", "tongue") + (~out) * M("felt"), 0, 1)
    rgb = lay(rgb, mix(vec(0.2, 0.016, 0.02), vec(0.07, 0.006, 0.01), tone[:, None]), inside)
    rgb = lay(rgb, vec(0.42, 0.075, 0.08), M("tongue") * 0.8)
    rgb = lay(rgb, mix(vec(0.5, 0.42, 0.24), vec(0.2, 0.1, 0.04), np.clip(fbm(v, 80, 3, 5) + 0.45, 0, 1)[:, None]), M("tooth"))
    rgb = lay(rgb, vec(0.03, 0.02, 0.016), seam * 0.85)
    if evil:
        weep = np.minimum(*[np.abs(v[:, 0] - m * 0.062 - 0.006 * noise(v, 14, 3)) for m in (-1, 1)])
        rgb = lay(rgb, vec(0.012, 0.004, 0.004), step(0.022, 0.003, weep) * step(C0[1] + 0.05, C0[1], v[:, 1]) * step(0.05, 0.1, v[:, 2]) * felt * 0.9)
        rgb = lay(rgb, vec(0.08, 0.006, 0.006), step(0.03, 0.0, np.abs(v[:, 1] - CUT) + 0.012 * noise(v, 30, 7)) * felt * 0.9)
    head.paint(rgb, 0.95 - 0.68 * inside - 0.7 * M("tooth") - 0.35 * M("rim"), 0, 0, felt)


def build(evil=False):
    bones = {
        "root": (None, (0, 0.88, 0)), "spine": ("root", (0, 0.98, 0)), "chest": ("spine", (0, 1.18, 0)),
        "neck": ("chest", (0, 1.4, 0)), "head": ("neck", (0, 1.47, 0)), "lid": ("head", (0, CUT, -0.13)),
    }
    f = Frame(C0)
    wall = 0.02

    def shell(lower):
        def fn(p):
            d = np.maximum(head_shape(p), -(head_shape(p) + wall))
            wave = CUT + 0.0035 * noise(p, 14, 3) + 0.006 * step(0.0, 0.14, p[:, 2])
            return np.maximum(d, (p[:, 1] - wave + 0.0022) if lower else (wave + 0.0022 - p[:, 1]))

        return fn

    s = Sculpt("head", 0.0013)
    s.add(shell(True), "head", 0, "felt")
    s.add(shell(False), "lid", 0, "felt")
    s.add(lambda p: np.maximum(head_shape(p) + 0.004, np.abs(p[:, 1] - CUT + 0.03) - 0.006), "head", 0.01, "gum")
    tongue = curve([(0, CUT - 0.035, -0.09, 0.03), (0, CUT - 0.022, 0.0, 0.04), (0.004, CUT - 0.024, 0.075, 0.035), (0.006, CUT - 0.03, 0.115, 0.024)], 8)
    s.add(lambda p: tongue(p * vec(0.62, 1.5, 1) + vec(0, -0.5 * (CUT - 0.024), 0)) * 0.62, "head", 0.004, "tongue")
    s.add(lambda p: np.maximum(head_shape(p) + 0.004, np.abs(p[:, 1] - CUT - 0.05) - 0.006), "lid", 0.01, "gum")
    if evil:
        r = np.random.default_rng(5)
        for up, bone in ((0, "lid"), (1, "head")):
            for ring_, (rad, n, l) in enumerate(((0.148, 30, 0.05), (0.122, 22, 0.042))):
                for i in range(n):
                    a = np.radians(-28 + 236 * (i + 0.5) / n)
                    d = np.array([np.cos(a), 0, np.sin(a)])
                    base = d * rad + np.array([0, CUT + (-0.006 if up else 0.006), 0])
                    k = l * r.uniform(0.7, 1.3) * (0.7 + 0.45 * max(0, np.sin(a))) * (1 if up else -1)
                    s.add(curve([(*(base - (0, np.sign(k) * 0.016, 0)), 0.0075), (*(base + (0, k * 0.5, 0) + d * 0.004), 0.0058), (*(base + (r.normal(0, 0.004), k, 0) - d * 0.006), 0.0007)], 5), bone, 0.002, "tooth")
    # ears, and a nose somebody stuffed too full
    s.add(ell(f(0, 0.004, 0.172), (0.0275, 0.0235, 0.024)), "lid", 0.004, "nose")
    for m in (-1, 1):
        s.add(ell(f(m * 0.178, 0.006, -0.004), (0.014, 0.034, 0.026), turn(0, m * -0.3)), "lid", 0.006, "ear")
        s.cut(ell(f(m * 0.19, 0.006, 0.004), (0.008, 0.02, 0.014)), 0.006)
        at = f(m * 0.062, 0.046, 0.142)
        s.add(ring(at, 0.041, 0.0068, turn(-0.16, m * 0.4)), "lid", 0.004, "rim")
    # the crossed seams that hold it together
    sew = Sculpt("thread", 0.0011)
    r = np.random.default_rng(3)
    for i in range(15):
        a = np.pi * (0.06 + 0.88 * i / 14)
        d = np.array([np.cos(a), 0, np.sin(a)])
        for y, bone in ((CUT + 0.014, "lid"), (CUT - 0.014, "head")):
            z = np.linspace(0.1, 0.2, 80, dtype=F)
            at = d * float(z[np.argmin(np.abs(head_shape((d[None] * z[:, None] + vec(0, y, 0)).astype(F))))]) + (0, y, 0)
            t = np.array([-d[2], 0, d[0]])
            sew.add(curve([(*(at - t * 0.006 - d * 0.004 - (0, 0.006, 0)), 0.0015), (*(at + d * 0.0022), 0.0017), (*(at + t * 0.006 - d * 0.004 + (0, 0.006, 0)), 0.0015)], 5), bone, 0, "thread")
    for i in range(9):
        y = C0[1] + 0.085 + i * 0.012
        z = np.linspace(0.02, 0.2, 200, dtype=F)
        at = float(z[np.argmin(np.abs(head_shape(np.stack([np.zeros(200, F), np.full(200, y, F), z], 1))))])
        sew.add(curve([(-0.0085, y - 0.002, at - 0.003, 0.0014), (0, y, at + 0.0025, 0.0016), (0.0085, y + 0.002, at - 0.003, 0.0014)], 5), "lid", 0, "thread")
    def half(name, bone):
        q = Sculpt(name, s.voxel)
        q.ops = [o for o in s.ops if o[2] in (bone, None)]
        lo, hi = ((-0.23, 1.42, -0.2), (0.23, 1.68, 0.22)) if bone == "head" else ((-0.23, 1.5, -0.2), (0.23, 1.84, 0.22))
        head = carve(q, lo, hi, 5500 if evil else 4500, 1.3, coarse=1.5)
        paint_head(head, *q.looks(head.p), evil)
        return head

    thread = carve(sew, (-0.2, 1.5, -0.06), (0.2, 1.84, 0.21), 3200, 1.0, coarse=1.4)
    thread.paint(vec(0.022, 0.016, 0.014), 0.8, 0, 0, 1)

    e = Sculpt("eyes", 0.0011)
    for m in (-1, 1):
        e.add(ell(f(m * 0.062, 0.046, 0.139), 0.0385), "lid", 0, "eye")
    ball = carve(e, (-0.12, 1.64, 0.08), (0.12, 1.74, 0.2), 1600, 1.6, coarse=1.2)
    c = [np.array(f(m * 0.062, 0.046, 0.139), F) for m in (-1, 1)]
    look_ = [np.array([m * -0.1, -0.02, 1.0]) for m in (-1, 1)]
    ang = np.full(len(ball.p), 9, F)
    for at, l in zip(c, look_):
        d = ball.p - at
        near = np.sqrt((d * d).sum(1)) < 0.05
        a = np.arccos(np.clip((d @ (l / np.linalg.norm(l)).astype(F)) / np.maximum(np.sqrt((d * d).sum(1)), 1e-6), -1, 1))
        ang = np.where(near, np.minimum(ang, a), ang)
    if evil:
        rgb = np.broadcast_to(vec(0.012, 0.008, 0.008), (len(ball.p), 3))
        rgb = lay(rgb, vec(0.6, 0.58, 0.5), step(0.12, 0.09, ang))
    else:
        rgb = np.broadcast_to(vec(0.62, 0.59, 0.52), (len(ball.p), 3))
        rgb = lay(rgb, vec(0.42, 0.08, 0.06), step(0.88, 0.98, ridge(ball.p, 60, 2, 3)) * 0.35 * step(0.5, 1.0, ang))
        rgb = lay(rgb, vec(0.006, 0.006, 0.008), step(0.46, 0.42, ang))
    ball.paint(rgb, 0.05)

    parts = [half("upper", "lid"), half("lower", "head"), thread, ball]
    weigh = {"upper": only("lid", bones), "lower": only("head", bones), "thread": lambda q: rigid(q, bones, sew), "eyes": only("lid", bones)}
    tints = {}
    d = Sculpt("coat", 0.0024)
    if not evil:
        hem = lambda p: 0.655 + 0.008 * noise(p, 9, 3)
        fold = lambda p: noise(p * vec(1, 0.3, 1), 12, 4) * 0.015 * step(1.2, 0.75, p[:, 1]) + crumple(p, (0.15, 1, 0), 0.0045, 12, 6)
        skirt = tube([(0.285, 0.6), (0.255, 0.78), (0.215, 0.98), (0.222, 1.15), (0.205, 1.3), (0.13, 1.42), (0.1, 1.47)], None, 0.82)
        d.add(lambda p: np.maximum(np.maximum(skirt(p) - fold(p), -(skirt(p) - fold(p) + 0.014)) if False else skirt(p) - fold(p), hem(p) - p[:, 1]), "spine", 0, "coat")
        d.cut(tube([(0.27, 0.5), (0.238, 0.78), (0.17, 0.9)], None, 0.82), 0.004, "inside")
        d.pair(lambda m: ell((m * 0.18, 1.315, 0), (0.075, 0.062, 0.075)), "chest", 0.05, "coat")
        # placket, toggles, pockets, belt, hood lying on the back
        d.add(lambda p: np.maximum(np.maximum(np.maximum(np.abs(p[:, 0] - 0.012) - 0.026, skirt(p) - fold(p) - 0.0075), 0.665 - p[:, 1]), np.maximum(-p[:, 2], p[:, 1] - 1.4)), "spine", 0.003, "coat")
        for y in (0.82, 1.0, 1.14, 1.28):
            zz = np.linspace(0.08, 0.3, 200, dtype=F)
            at = float(zz[np.argmin(np.abs(d.distance(np.stack([np.full(200, 0.012, F), np.full(200, y, F), zz], 1))))])
            d.add(ell((0.012, y, at + 0.003), (0.0155, 0.0155, 0.0065)), "spine", 0.001, "button")
            d.cut(ell((0.012, y, at + 0.0115), (0.0095, 0.0095, 0.004)), 0.001)
        for m in (-1, 1):
            d.add(lambda p, m=m: np.maximum.reduce([np.abs(p[:, 0] - m * 0.142) - 0.052, np.abs(p[:, 1] - 0.835) - 0.05, skirt(p) - fold(p) - 0.0085, -p[:, 2]]), "root", 0.003, "coat")
            d.add(lambda p, m=m: np.maximum.reduce([np.abs(p[:, 0] - m * 0.142) - 0.056, np.abs(p[:, 1] - 0.877) - 0.017, skirt(p) - fold(p) - 0.0135, -p[:, 2]]), "root", 0.002, "coat")
        d.add(curve([(-0.115, 1.42, 0.05, 0.027), (-0.12, 1.43, -0.05, 0.032), (0, 1.41, -0.135, 0.045), (0.12, 1.43, -0.05, 0.032), (0.115, 1.42, 0.05, 0.027), (0.03, 1.395, 0.125, 0.02)], 8), "chest", 0.02, "coat")
        d.add(ell((0, 1.31, -0.175), (0.115, 0.1, 0.05), turn(0.25)), "chest", 0.03, "coat")
        d.add(ring((0, 1.415, 0), 0.128, 0.013, turn(np.pi / 2), 0.92), "chest", 0.004, "scarf")
        # satchel for the dolls, on a strap across the chest
        for a, b in (((-0.165, 1.385, 0.02), 1), ((-0.1, 1.3, 0.165), 1), ((0.05, 1.12, 0.2), 1), ((0.2, 0.92, 0.1), 1)):
            pass
        d.add(lambda p: np.maximum(np.abs((p[:, 0] * 0.64 + (p[:, 1] - 1.16) * 0.77)) - 0.015, np.abs(skirt(p) - fold(p) - 0.0045) - 0.0045) + 0 * np.maximum(p[:, 1] - 1.4, 0) + 5 * np.maximum(p[:, 1] - 1.39, 0) + 5 * np.maximum(0.86 - p[:, 1], 0), "chest", 0.001, "leather")
        d.add(box((0.262, 0.83, 0.0), (0.036, 0.088, 0.105), 0.018, turn(0, 0, 0.12)), "root", 0.004, "leather")
        d.add(box((0.286, 0.86, 0.0), (0.02, 0.064, 0.109), 0.012, turn(0, 0, 0.12)), "root", 0.002, "leather")
        d.add(box((0.309, 0.8, 0.0), (0.006, 0.02, 0.014), 0.004, turn(0, 0, 0.12)), "root", 0.001, "brass")
        for m in (-1, 1):
            L = "L" if m < 0 else "R"
            q = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0.0])
            a = np.array([m * 0.205, 1.305, 0.0])
            ee, w = a + q * 0.27, a + q * 0.5
            bones[f"arm{L}"], bones[f"fore{L}"], bones[f"hand{L}"] = ("chest", a), (f"arm{L}", ee), (f"fore{L}", w)
            d.add(sleeve(a, ee + q * 0.03, 0.072, 0.063, 0, 0.009, 13, 3 + m, False), f"arm{L}", 0.03, "coat")
            d.add(sleeve(ee - q * 0.02, w - q * 0.01, 0.065, 0.058, 0, 0.01, 14, 8 + m, False), f"fore{L}", 0.012, "coat")
            d.add(ring(w - q * 0.012, 0.052, 0.0105, turn(0, 0, m * ANGLE) @ turn(np.pi / 2)), f"fore{L}", 0.006, "coat")
            h = Frame(w - q * 0.012, 1.22, turn(0, 0, m * ANGLE))
            h.m = m
            hand(d, h, m, bones, w, long_=0.92, thin=1.3, curl=0.16, bony=0.0, spread=0.16, look="mitt", nail="mitt")
            hip, knee, ankle = np.array([m * 0.092, 0.84, 0]), np.array([m * 0.1, 0.47, 0.01]), np.array([m * 0.105, 0.12, -0.01])
            bones[f"leg{L}"], bones[f"shin{L}"], bones[f"foot{L}"] = ("root", hip), (f"leg{L}", knee), (f"shin{L}", ankle)
            d.add(sleeve(hip, knee, 0.088, 0.074, 0, 0.008, 12, 4 + m, False), f"leg{L}", 0.02, "trouser")
            d.add(sleeve(knee, ankle + (0, 0.1, 0), 0.074, 0.066, 0, 0.009, 12, 7 + m, False), f"shin{L}", 0.012, "trouser")
            x = m * 0.105
            d.add(tube([(0.07, 0.06), (0.069, 0.2), (0.077, 0.33)], None, 1.05, (x, -0.008)), f"shin{L}", 0.004, "boot")
            d.add(ring((x, 0.325, -0.008), 0.073, 0.0085, turn(np.pi / 2), 1.05), f"shin{L}", 0.003, "sole")
            d.add(curve([(x, 0.06, -0.05, 0.055), (x, 0.066, 0.04, 0.061), (x + m * 0.008, 0.06, 0.14, 0.058), (x + m * 0.01, 0.055, 0.175, 0.05)], 8), f"foot{L}", 0.02, "boot")
            d.add(box((x + m * 0.004, 0.014, 0.055), (0.062, 0.015, 0.15), 0.012), f"foot{L}", 0.003, "sole")
        d.cut(lambda p: p[:, 1], 0)
        coat = carve(d, (-0.56, -0.02, -0.28), (0.56, 1.5, 0.3), 14000, 0.8, coarse=1.4)
        n2, w2 = d.looks(coat.p)
        K = lambda *n: mask(n2, w2, *n)
        v = coat.p
        knit = np.sin(np.arctan2(v[:, 2], v[:, 0]) * 70) * K("scarf")
        coat.push(fbm(v, 26, 3, 5) * 0.0012 + knit * 0.0016).measure()
        v = coat.p
        paint = cloth_paint(coat, (0.86, 0.86, 0.86), (0.6, 0.59, 0.57), 3, 6, 0.3, (0.12, 0.09, 0.06), 0.75, 0.6)
        edge = np.clip(coat.fine * 0.9 + coat.broad * 0.5 - 0.35, 0, 1) * step(-0.1, 0.2, noise(v, 40, 6))
        rgb = lay(paint, vec(0.55, 0.52, 0.46), edge * 0.6)
        rgb = lay(rgb, vec(0.055, 0.05, 0.05), K("inside"))
        rgb = lay(rgb, cloth_paint(coat, (0.075, 0.07, 0.085), (0.035, 0.032, 0.04), 4, 9, 0.5, (0.04, 0.03, 0.02), 0.5, 0.6), K("trouser"))
        rgb = lay(rgb, mix(vec(0.03, 0.028, 0.027), vec(0.09, 0.07, 0.05), np.clip(fbm(v, 12, 4, 8) + step(0.2, 0.0, v[:, 1]) * 0.6, 0, 1)[:, None]), K("boot"))
        rgb = lay(rgb, vec(0.06, 0.055, 0.05), K("sole"))
        rgb = lay(rgb, mix(vec(0.17, 0.08, 0.035), vec(0.06, 0.028, 0.014), np.clip(fbm(v, 14, 4, 4) + 0.4 - coat.broad * 0.4, 0, 1)[:, None]), K("leather"))
        rgb = lay(rgb, vec(0.42, 0.27, 0.09), K("brass"))
        rgb = lay(rgb, vec(0.09, 0.055, 0.03), K("button"))
        rgb = lay(rgb, mix(vec(0.4, 0.22, 0.13), vec(0.22, 0.12, 0.07), np.clip(fbm(v, 18, 4, 6) + 0.4, 0, 1)[:, None]) * (1 + 0.2 * noise(v, 300, 3))[:, None], K("mitt"))
        rgb = lay(rgb, vec(0.42, 0.38, 0.3) * (1 + 0.35 * knit)[:, None], K("scarf"))
        coat.paint(rgb, 0.42 + 0.2 * np.clip(fbm(v, 9, 3, 4) + 0.5, 0, 1) + 0.45 * K("mitt", "scarf", "trouser") - 0.1 * K("boot") + 0.1 * K("leather"), K("brass") * 0.9, 0, 0.8 * K("mitt", "scarf", "trouser"))
        parts.append(coat)
        weigh["coat"] = lambda q: hang2(*d.weights(q, bones, 0.018), q + vec(0, 0.12, 0), bones)
        tints["coat"] = lambda q: mask(*d.looks(q), "coat")
    return bones, parts, weigh, [], tints


def rigid(q, bones, sculpt):
    top, v = sculpt.weights(q, bones, 0.0005)
    w = np.zeros_like(v)
    w[:, 0] = 1
    return top, w


APART = {"lower": 1}  # the halves lie tooth in tooth
SHOTS = [((0, 0.95, 0), (0.9, 1.35, 3.7), 50), ((0, 1.64, 0.05), (0.2, 1.68, 1.05), 60), ((0, 1.6, 0.0), (0.85, 1.7, 0.6), 60), ((0, 1.0, 0), (-1.6, 1.5, -2.9), 50)]

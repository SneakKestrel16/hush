"""The Digger: a blind burrowing thing, all throat and arms, that only half leaves the ground."""

import numpy as np

from anatomy import Frame, hand
from common import dense, lay, mask, only, skin_paint, top4
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, tube, turn, vec
from studio import carve

ARMS = 6


def build():
    bones = {"root": (None, (0, 0, 0)), "neck": ("root", (0, 0.1, 0)), "head": ("neck", (0, 0.75, 0.0)), "jaw": ("head", (0, 1.1, 0.0)), "mound": ("root", (0, 0, 0))}
    s = Sculpt("skin", 0.0021)
    # a wrinkled trunk that ends in one round mouth, facing forward
    path = [(0, -0.25, -0.12, 0.2), (0, 0.15, -0.13, 0.19), (0, 0.5, -0.13, 0.17), (0, 0.82, -0.07, 0.16), (0, 1.02, 0.07, 0.165), (0, 1.07, 0.2, 0.15)]
    s.add(curve(path, 8), "neck", 0)
    s.ops[-1] = (1, s.ops[-1][1], "neck", 0.0, "skin", None)
    mouth = np.array([0, 1.08, 0.3])
    lean = turn(0.12)
    s.add(ring(mouth - (0, 0, 0.02), 0.135, 0.044, lean), "head", 0.06, "lip")
    s.cut(ell(mouth + (0, 0, 0.03), (0.125, 0.125, 0.2), lean), 0.02, "maw", "head")
    s.cut(cone(mouth - (0, 0, 0.1), mouth - (0, 0.05, 0.3), 0.085, 0.05), 0.03, "maw", "head")
    for i in range(18):  # feelers round the lip, like a star-nosed mole
        a = i / 18 * np.pi * 2
        r = np.random.default_rng(i)
        l = 0.11 + 0.05 * r.random()
        d = np.array([np.cos(a), np.sin(a), 0.35])
        o = mouth + np.array([np.cos(a) * 0.155, np.sin(a) * 0.155, 0.0])
        bend = np.array([0, -0.03 - 0.03 * r.random(), 0.04])
        s.add(curve([(*o, 0.02), (*(o + d * l * 0.5 + bend * 0.3), 0.0125), (*(o + d * l + bend), 0.006)], 6), "head", 0.016, "feeler")
    for m in (-1, 1):  # eyes that never opened
        s.add(ell((m * 0.105, 1.17, 0.1), (0.022, 0.018, 0.02)), "head", 0.025, "lid")
    # arms out of the ground around it: thin, too many joints, hands like spades
    for i in range(ARMS):
        a = (i + 0.5) / ARMS * np.pi * 2
        out = np.array([np.sin(a), 0, np.cos(a)])
        side = np.array([np.cos(a), 0, -np.sin(a)])
        o = out * 0.5
        e, w = o + out * 0.17 + np.array([0, 0.4, 0]), o + out * 0.12 + np.array([0, 0.8, 0])
        bones[f"arm{i}"], bones[f"fore{i}"], bones[f"hand{i}"] = ("root", o), (f"arm{i}", e), (f"fore{i}", w)
        s.add(cone(o - np.array([0, 0.3, 0]), e, 0.043, 0.031), f"arm{i}", 0.0, "arm")
        s.add(ell(o + (e - o) * 0.5, (0.04, 0.13, 0.04)), f"arm{i}", 0.03, "arm")
        s.add(ell(e, 0.037), f"fore{i}", 0.02, "arm")
        s.add(cone(e, w, 0.03, 0.021), f"fore{i}", 0.015, "arm")
        s.add(ell(e + (w - e) * 0.3, (0.03, 0.1, 0.034)), f"fore{i}", 0.02, "arm")
        # hand: points up, palm towards the middle
        rot = np.stack([out, np.array([0, -1.0, 0]), side], 1)
        rot[:, 2] *= np.sign(np.linalg.det(rot))
        f = Frame(w, 1.3, rot.astype(F))
        one = {}
        hand(s, f, 1, one, w, long_=1.35, thin=0.95, claw=1.0, curl=0.24, bony=1.0, spread=0.3, look="arm", nail="claw", parent=f"hand{i}")
        ren = {b: f"f{i}{b[1:3]}" for b in one}
        for b, (up, at) in one.items():
            bones[ren[b]] = (ren.get(up, up), at)
        s.ops = [(q[0], q[1], ren.get(q[2], q[2]) if q[2] else q[2], *q[3:]) for q in s.ops]
    skin = carve(s, (-0.95, -0.28, -0.95), (0.95, 1.42, 0.95), 24000)
    names, who = s.looks(skin.p)
    M = lambda *n: mask(names, who, *n)
    v = skin.p
    trunk = 1 - M("arm", "claw")
    # rings round the trunk, like an earthworm's, but loose
    path_y = v[:, 1] - 0.8 * np.clip(v[:, 2] + 0.05, 0, 1) * step(0.75, 1.0, v[:, 1])
    worm = np.abs(np.sin(path_y * 58 + 1.6 * noise(v, 7, 3)))
    muscle = np.sin(np.arctan2(v[:, 1] - 1.08, v[:, 0]) * 34) * step(0.1, 0.16, np.hypot(v[:, 0], v[:, 1] - 1.08)) * step(0.16, 0.24, v[:, 2])
    skin.push(trunk * (1 - M("maw")) * ((1 - worm) ** 2.2 * -0.012 + noise(v, 26, 5) * 0.003) + muscle * 0.0025 + fbm(v, 80, 3, 2) * 0.001 + step(0.9, 0.98, ridge(v, 12, 2, 8)) * 0.0016 * M("arm")).measure()
    v = skin.p
    rgb = skin_paint(skin, (0.36, 0.19, 0.16), (0.2, 0.1, 0.09), (0.3, 0.06, 0.06), 5, 0.6, (0.14, 0.05, 0.08))
    rgb = lay(rgb, mix(vec(0.27, 0.2, 0.15), vec(0.14, 0.1, 0.08), np.clip(fbm(v, 14, 4, 2) + 0.5, 0, 1)[:, None]) * (1 + 0.4 * skin.broad)[:, None], M("arm"))
    rgb = lay(rgb, vec(0.42, 0.13, 0.12), M("feeler") * 0.8)
    rgb = lay(rgb, vec(0.33, 0.055, 0.05), M("lip") * 0.75)
    rgb = lay(rgb, vec(0.09, 0.008, 0.009), M("maw"))
    rgb = lay(rgb, vec(0.02, 0.005, 0.005), step(0.1, -0.15, v[:, 2]) * M("maw"))
    rgb = lay(rgb, vec(0.05, 0.036, 0.024), M("claw"))
    soil = step(0.05, 0.5, fbm(v, 13, 4, 12) + 0.7 * step(0.75, 0.0, v[:, 1]) + 0.35 * M("claw", "arm") * step(0.65, 0.95, v[:, 1])) * (1 - M("maw", "lip"))
    rgb = lay(rgb, mix(vec(0.045, 0.03, 0.02), vec(0.09, 0.062, 0.04), np.clip(fbm(v, 60, 3, 3) + 0.5, 0, 1)[:, None]), soil * 0.9)
    slime = np.clip(M("maw", "lip", "feeler") + trunk * step(0.55, 1.0, v[:, 1]) * 0.7, 0, 1)
    skin.paint(rgb, 0.7 - 0.52 * slime * (1 - soil * 0.6) + 0.2 * soil, 0, 0.8 * (1 - slime), 0.3 * soil)

    t = Sculpt("teeth", 0.0014)
    r = np.random.default_rng(9)
    for row, (rad, zz, n, l) in enumerate(((0.122, 0.0, 26, 0.062), (0.104, -0.05, 22, 0.05), (0.085, -0.1, 18, 0.042), (0.068, -0.15, 14, 0.034))):
        for i in range(n):
            a = (i + 0.5 * (row % 2)) / n * np.pi * 2 + r.normal(0, 0.03)
            c = np.array([np.cos(a), np.sin(a), 0])
            o = mouth + c * rad + (0, 0, zz)
            k = l * r.uniform(0.7, 1.15)
            t.add(curve([(*o, 0.0098), (*(o - c * k * 0.6 + (0, 0, 0.012)), 0.0066), (*(o - c * k + (0, 0, -0.004)), 0.0008)], 5), "head", 0.001, "tooth")
    bite = carve(t, (-0.16, 0.9, 0.05), (0.16, 1.25, 0.36), 6500, 1.1, coarse=1.2)
    bite.measure()
    inner = np.hypot(bite.p[:, 0], bite.p[:, 1] - 1.08)
    b = np.clip(fbm(bite.p, 60, 3, 3) + 0.2 + step(0.06, 0.12, inner) * 0.6, 0, 1)
    bite.paint(mix(vec(0.52, 0.42, 0.24), vec(0.16, 0.06, 0.035), b[:, None]), 0.2)

    g = Sculpt("mound", 0.0045)

    def heap(p):
        d = np.hypot(p[:, 0], p[:, 2])
        h = 0.2 * np.exp(-((d / 0.42) ** 2)) + 0.055 * np.exp(-(((d - 0.5) / 0.14) ** 2)) - 0.03 * step(0.6, 0.95, d) + fbm(p, 6, 4, 3) * 0.07 * step(0.98, 0.5, d) - 0.012
        return (p[:, 1] - h) * 0.72

    g.add(lambda p: np.maximum(np.maximum(heap(p), np.hypot(p[:, 0], p[:, 2]) - 0.98), -0.06 - p[:, 1]), "mound", 0, "soil")
    r = np.random.default_rng(12)
    for i in range(64):
        a, d, k = r.uniform(0, 6.283), 0.25 + 0.68 * r.random() ** 0.7, 0.018 + 0.05 * r.random() ** 2.4
        h = 0.2 * np.exp(-((d / 0.42) ** 2)) + 0.055 * np.exp(-(((d - 0.5) / 0.14) ** 2)) - 0.03 * float(step(0.6, 0.95, d))
        c = (np.sin(a) * d, h + k * 0.35, np.cos(a) * d)
        stone = box(c, (k, k * r.uniform(0.5, 0.9), k * r.uniform(0.6, 1)), k * 0.3, turn(*r.uniform(-1, 1, 3)))
        g.add(stone, "mound", 0.008, "stone")
    for i in range(9):  # old bones it has turned up
        a, d = r.uniform(0, 6.283), r.uniform(0.35, 0.75)
        o = np.array([np.sin(a) * d, 0.09, np.cos(a) * d])
        q = np.array([np.cos(a * 3), r.uniform(-0.2, 0.7), np.sin(a * 3)]) * r.uniform(0.05, 0.09)
        g.add(cone(o - q, o + q, 0.0085), "mound", 0, "bone")
        for e in (-1, 1):
            g.add(ell(o + q * e + (0.007, 0, 0), 0.0125), "mound", 0.005, "bone").add(ell(o + q * e - (0.007, 0, 0), 0.0125), "mound", 0.005, "bone")
    earth = carve(g, (-1.02, -0.07, -1.02), (1.02, 0.34, 1.02), 9000, 0.55, coarse=1.4)
    n2, w2 = g.looks(earth.p)
    v = earth.p
    earth.push(fbm(v, 34, 4, 6) * 0.011 * (1 - mask(n2, w2, "bone"))).measure()
    rgb = mix(vec(0.075, 0.05, 0.032), vec(0.026, 0.018, 0.012), np.clip(fbm(v, 9, 4, 2) + 0.45 - earth.fine * 0.35, 0, 1)[:, None])
    rgb = lay(rgb, vec(0.13, 0.12, 0.105) * (1 + 0.3 * fbm(v, 30, 3, 1))[:, None], mask(n2, w2, "stone") * 0.8)
    rgb = lay(rgb, vec(0.3, 0.25, 0.17), mask(n2, w2, "bone") * 0.9)
    earth.paint(lay(rgb, vec(0.008, 0.006, 0.004), np.clip(-earth.broad, 0, 1) * 0.8), 0.94, 0, 0, 0.6)

    def trunk_weights(q):
        order = list(bones)
        top, w = s.weights(q, bones, 0.012)
        d = dense(top, w, len(order))
        n, h, root = order.index("neck"), order.index("head"), order.index("root")
        both = d[:, n] + d[:, h] + d[:, root]
        up = step(0.55, 1.0, q[:, 1])
        base = step(0.35, 0.0, q[:, 1])
        d[:, h], d[:, n], d[:, root] = both * up, both * (1 - up) * (1 - base), both * (1 - up) * base
        return top4(d)

    return bones, [skin, bite, earth], {"skin": trunk_weights, "teeth": only("head", bones), "mound": only("mound", bones)}, []


REACH = 0.008
SHOTS = [((0, 0.55, 0), (0.9, 1.35, 3.0), 50), ((0, 1.08, 0.2), (0.16, 1.12, 1.35), 55), ((0, 0.8, 0.0), (1.4, 1.1, 1.1), 50), ((0.2, 0.75, 0.4), (0.6, 0.95, 1.4), 55)]

"""The lost dolls: porcelain faces, glass eyes, and dresses somebody loved once."""

import numpy as np

from anatomy import Frame, drape, lids, skull, strands
from common import cloth_paint, lay, mask, only, top4
from shapes import F, Sculpt, cone, curve, ell, fbm, mix, noise, ridge, ring, step, turn, vec
from studio import carve

HEAD = (0, 0.345, 0.0)


def build():
    bones = {"root": (None, (0, 0.13, 0)), "head": ("root", (0, 0.285, 0)), "jaw": ("head", (0, 0.33, 0.02)), "armL": ("root", (-0.045, 0.25, 0)), "armR": ("root", (0.045, 0.25, 0)), "legL": ("root", (-0.025, 0.1, 0)), "legR": ("root", (0.025, 0.1, 0))}
    s = Sculpt("skin", 0.0008)
    f = Frame(HEAD, 0.66)
    # a child's proportions: big round skull, small features low on it
    s.add(ell(f(0, 0.035, -0.005), f.r(0.104, 0.1, 0.102)), "head")
    s.add(ell(f(0, -0.035, 0.022), f.r(0.08, 0.064, 0.078)), "head", 0.03)
    s.pair(lambda m: ell(f(m * 0.05, -0.038, 0.058), f.r(0.03, 0.027, 0.026)), "head", 0.02)
    s.add(ell(f(0, -0.082, 0.062), f.r(0.02, 0.014, 0.018)), "head", 0.018)
    s.add(ell(f(0, -0.022, 0.101), f.r(0.0085, 0.008, 0.0095)), "head", 0.01)
    s.add(curve([f(-0.013, -0.0505, 0.0925, 0.0025), f(0, -0.0475, 0.0985, 0.0042), f(0.013, -0.0505, 0.0925, 0.0025)]), "head", 0.004, "lip")
    s.add(curve([f(-0.011, -0.055, 0.0925, 0.002), f(0, -0.058, 0.097, 0.0046), f(0.011, -0.055, 0.0925, 0.002)]), "head", 0.004, "lip")
    for m in (-1, 1):
        s.cut(ell(f(m * 0.038, 0.004, 0.104), f.r(0.021, 0.017, 0.018)), 0.01)
        s.add(ell(f(m * 0.1, -0.012, -0.004), f.r(0.007, 0.018, 0.012)), "head", 0.004)
    eyes = lids(s, f, 1.05, x=0.038, y=0.002, z=0.0815, ball=0.0165)
    s.add(cone((0, 0.235, 0), (0, 0.3, 0), 0.02, 0.022), "head", 0.01)
    s.add(ell((0, 0.2, 0), (0.05, 0.065, 0.036)), "root", 0.012)
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        s.add(curve([(m * 0.048, 0.25, 0, 0.0155), (m * 0.085, 0.2, 0.004, 0.0135), (m * 0.112, 0.155, 0.014, 0.011)]), f"arm{L}", 0.004)
        s.add(ell((m * 0.118, 0.142, 0.018), (0.012, 0.016, 0.009)), f"arm{L}", 0.006)
        for i in range(4):
            s.add(curve([(m * (0.112 + i * 0.0042), 0.132, 0.02, 0.0033), (m * (0.113 + i * 0.0052), 0.118, 0.023, 0.0028)], 3), f"arm{L}", 0.003)
        s.add(curve([(m * 0.108, 0.144, 0.022, 0.0036), (m * 0.105, 0.132, 0.031, 0.003)], 3), f"arm{L}", 0.004)
        s.add(cone((m * 0.028, 0.12, 0), (m * 0.03, 0.03, 0), 0.02, 0.0145), f"leg{L}", 0.004)
        s.add(curve([(m * 0.03, 0.02, -0.006, 0.0165), (m * 0.032, 0.014, 0.018, 0.0155), (m * 0.034, 0.013, 0.036, 0.014)]), f"leg{L}", 0.004, "shoe")
        s.add(ring((m * 0.03, 0.036, 0.004), 0.0155, 0.0028, turn(1.35)), f"leg{L}", 0.001, "shoe")
    skin = carve(s, (-0.15, -0.01, -0.1), (0.15, 0.45, 0.1), 7000, 1.0, coarse=1.6)
    names, who = s.looks(skin.p)
    c = (skin.p - np.array(HEAD, F)) / f.k
    crack = step(0.028, 0.008, np.abs(noise(skin.p, 22, 6) + 0.2 * noise(skin.p, 80, 3))) * step(-0.02, 0.05, c[:, 0] * 1.2 + c[:, 1] * 0.7)
    skin.push(-crack * 0.0008).measure()
    v = skin.p
    old = np.clip(fbm(v, 18, 4, 2) + 0.4, 0, 1)
    rgb = mix(vec(0.58, 0.5, 0.43), vec(0.42, 0.33, 0.25), old[:, None])
    for m in (-1, 1):
        rgb = lay(rgb, vec(0.5, 0.1, 0.09), 0.62 * np.exp(-(((c - vec(m * 0.055, -0.032, 0.075)) / vec(0.021, 0.017, 0.05)) ** 2).sum(1)))
        rgb = lay(rgb, vec(0.03, 0.02, 0.016), step(0.026, 0.0205, np.hypot(c[:, 0] - m * 0.038, (c[:, 1] - 0.003) * 1.2)) * step(0.05, 0.065, c[:, 2]) * 0.75)
        rgb = lay(rgb, vec(0.07, 0.04, 0.025), step(0.004, 0.0015, np.abs(c[:, 1] - 0.042 + 7 * (c[:, 0] - m * 0.04) ** 2)) * step(0.022, 0.018, np.abs(c[:, 0] - m * 0.04)) * step(0.04, 0.06, c[:, 2]))
    rgb = lay(rgb, vec(0.34, 0.03, 0.035), mask(names, who, "lip"))
    rgb = lay(rgb, vec(0.05, 0.035, 0.025), np.clip(-skin.broad, 0, 1) * 0.75)
    rgb = lay(rgb, vec(0.012, 0.009, 0.008), crack)
    shoe = mask(names, who, "shoe")
    rgb = lay(rgb, vec(0.02, 0.015, 0.014), shoe)
    rgb = lay(rgb, vec(0.04, 0.025, 0.015), step(0.05, 0.075, c[:, 1] + np.maximum(0.03 - c[:, 2], 0)))
    skin.paint(rgb, 0.16 + 0.22 * old + 0.5 * crack + 0.1 * shoe)

    e = Sculpt("eyes", 0.0006)
    for q in eyes:
        e.add(ell(q, f.r(0.0162)), "head", 0, "eye")
    ball = carve(e, (-0.05, 0.32, 0.03), (0.05, 0.37, 0.08), 1000, 2.2, coarse=1)
    near = np.minimum(*[np.hypot(ball.p[:, 0] - q[0], ball.p[:, 1] - q[1]) for q in eyes]) / f.k
    rays = 0.6 + 0.4 * noise(ball.p, 900, 4)
    rgb = np.broadcast_to(vec(0.62, 0.6, 0.55), (len(ball.p), 3))
    rgb = lay(rgb, vec(0.1, 0.26, 0.42), step(0.0102, 0.0094, near) * (0.55 + 0.45 * rays))
    rgb = lay(rgb, vec(0.004, 0.004, 0.005), np.maximum(step(0.005, 0.0042, near), step(0.0011, 0.0, np.abs(near - 0.0099))))
    ball.paint(rgb, 0.04)

    g = Sculpt("dress", 0.0011)
    top = lambda p: 0.262 + 0.004 * noise(p, 60, 2)
    hem = lambda p: 0.052 + 0.01 * noise(p, 40, 3) + 0.004 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 26)
    g.add(drape([(0.118, 0.03), (0.1, 0.08), (0.062, 0.165), (0.052, 0.19), (0.057, 0.22), (0.05, 0.25), (0.036, 0.275)], 0.0016, 0.86, 30, (0.001, 0.011), 3, hem, top=top), "root", 0, "dress")
    g.add(ring((0, 0.185, 0), 0.055, 0.0052, turn(np.pi / 2)), "root", 0.002, "ribbon")
    g.add(curve([(-0.03, 0.262, 0.03, 0.006), (-0.012, 0.253, 0.043, 0.006), (0.012, 0.253, 0.043, 0.006), (0.03, 0.262, 0.03, 0.006)]), "root", 0.003, "lace")
    for m in (-1, 1):  # puffed sleeves and a bow
        L = "L" if m < 0 else "R"
        g.add(ell((m * 0.057, 0.243, 0.0), (0.024, 0.021, 0.022)), f"arm{L}", 0.004, "dress")
        g.add(ring((m * 0.073, 0.224, 0.002), 0.0135, 0.0035, turn(np.pi / 2, 0, m * 0.65)), f"arm{L}", 0.001, "lace")
        g.add(ell((m * 0.017, 0.186, 0.052), (0.015, 0.0095, 0.006), turn(0, 0, m * 0.35)), "root", 0.002, "ribbon")
        g.add(curve([(m * 0.004, 0.182, 0.052, 0.004), (m * 0.012, 0.165, 0.062, 0.0045), (m * 0.017, 0.148, 0.069, 0.005)], 4), "root", 0.001, "ribbon")
    dress = carve(g, (-0.15, 0.02, -0.14), (0.15, 0.29, 0.14), 7000, 0.8, coarse=1.4)
    n2, w2 = g.looks(dress.p)
    dress.push(fbm(dress.p, 60, 3, 3) * 0.0012).measure()
    lace = mask(n2, w2, "lace")
    trim = step(0.074, 0.066, dress.p[:, 1])
    rgb = cloth_paint(dress, (0.62, 0.62, 0.62), (0.36, 0.34, 0.32), 5, 20, 0.45, (0.05, 0.04, 0.03), 0.1, 0.5)
    rgb = lay(rgb, vec(0.5, 0.46, 0.38), np.maximum(lace, trim * step(0.2, 0.6, np.sin(dress.p[:, 1] * 1700))))
    rgb = lay(rgb, vec(0.3, 0.27, 0.22), mask(n2, w2, "ribbon") * 0.6)
    dress.paint(rgb, 0.92, 0, 0, 0.8)

    r = np.random.default_rng(6)
    ok = np.flatnonzero((c[:, 1] > 0.085 - 1.1 * np.maximum(0.05 - c[:, 2], 0)) & (c[:, 2] < 0.05) & (c[:, 1] > -0.03) & (skin.p[:, 1] > 0.3))
    pick = r.choice(ok, 240, replace=False)
    both = Sculpt("solid")
    both.ops = s.ops + g.ops
    n = skin.n[pick]
    hair = strands(both.distance, skin.p[pick], n, r.uniform(0.09, 0.19, len(pick)), only("head", bones), 9, start=vec(0, -0.5, -0.1) + np.sign(c[pick, 0])[:, None] * vec(2.2, 0.2, -0.9) * step(-0.05, 0.03, c[pick, 2])[:, None], width=(0.008, 0.016), lift=0.003, wave=0.007, steps=9)
    hair["look"] = "hair:#6b3d1c"
    paint_ = lambda q: 1 - np.maximum(mask(*g.looks(q), "lace"), 0)
    return bones, [skin, ball, dress], {"skin": lambda q: s.weights(q, bones, 0.004), "eyes": lambda q: e.weights(q, bones), "dress": lambda q: g.weights(q, bones, 0.01)}, [hair], {"dress": paint_}


REACH = 0.0025
SIZE = 1024
SHOTS = [((0, 0.21, 0), (0.18, 0.3, 0.95), 50), ((0, 0.34, 0.02), (0.05, 0.35, 0.36), 60), ((0, 0.33, 0.02), (0.27, 0.36, 0.26), 60), ((0, 0.2, 0), (-0.5, 0.35, -0.6), 50)]

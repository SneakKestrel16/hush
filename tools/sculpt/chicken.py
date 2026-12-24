"""The chicken: rubber, old, and much too surprised."""

import numpy as np

from anatomy import Frame
from common import lay, mask, only, top4
from shapes import F, Sculpt, cone, curve, ell, fbm, mix, noise, ring, step, turn, vec
from studio import carve


def build():
    bones = {"root": (None, (0, 0.12, 0)), "neck": ("root", (0, 0.2, 0.09)), "head": ("neck", (0, 0.36, 0.12))}
    s = Sculpt("rubber", 0.0009)
    s.add(ell((0, 0.13, -0.005), (0.088, 0.095, 0.135)), "root", 0, "body")
    s.add(ell((0, 0.15, 0.075), (0.066, 0.075, 0.06)), "root", 0.05, "body")
    s.add(curve([(0, 0.17, 0.09, 0.05), (0, 0.24, 0.115, 0.036), (0, 0.31, 0.12, 0.031), (0, 0.37, 0.125, 0.034)], 8), "neck", 0.02, "body")
    s.add(ell((0, 0.405, 0.132), (0.038, 0.042, 0.044)), "head", 0.015, "body")
    s.add(curve([(0, 0.2, -0.12, 0.034), (0, 0.24, -0.165, 0.026), (0, 0.275, -0.18, 0.012)], 6), "root", 0.03, "body")
    s.pair(lambda m: curve([(m * 0.012, 0.22, -0.13, 0.02), (m * 0.03, 0.255, -0.17, 0.016), (m * 0.045, 0.28, -0.18, 0.007)], 6), "root", 0.012, "body")
    for m in (-1, 1):
        s.add(ell((m * 0.085, 0.14, -0.01), (0.018, 0.05, 0.082), turn(0.25, m * 0.1, 0)), "root", 0.008, "body")
        for i in range(4):
            s.add(curve([(m * 0.1, 0.15 - i * 0.018, 0.02 - i * 0.012, 0.009), (m * 0.107, 0.14 - i * 0.02, -0.04 - i * 0.012, 0.0085), (m * 0.098, 0.135 - i * 0.02, -0.09 - i * 0.008, 0.004)], 6), "root", 0.006, "body")
        s.add(ell((m * 0.029, 0.418, 0.152), (0.0135, 0.0165, 0.0135)), "head", 0.002, "eye")
        s.add(ring((m * 0.031, 0.418, 0.154), 0.0145, 0.0032, turn(0, m * 0.9)), "head", 0.003, "body")
        s.add(curve([(m * 0.04, 0.07, 0.01, 0.019), (m * 0.045, 0.035, 0.02, 0.011), (m * 0.046, 0.016, 0.02, 0.0085)], 6), "root", 0.012, "foot")
        for a in (-0.5, 0, 0.5):
            s.add(curve([(m * 0.046, 0.013, 0.02, 0.009), (m * 0.046 + np.sin(a) * 0.05, 0.011, 0.02 + np.cos(a) * 0.05, 0.0075), (m * 0.046 + np.sin(a) * 0.068, 0.007, 0.02 + np.cos(a) * 0.068, 0.003)], 5), "root", 0.006, "foot")
        s.add(ell((m * 0.011, 0.352, 0.168), (0.0095, 0.023, 0.0085)), "head", 0.004, "comb")
    s.add(curve([(0, 0.412, 0.168, 0.0155), (0, 0.408, 0.195, 0.0095), (0, 0.398, 0.217, 0.002)], 6), "head", 0.004, "beak")
    s.add(curve([(0, 0.386, 0.163, 0.013), (0, 0.375, 0.185, 0.0075), (0, 0.366, 0.2, 0.002)], 6), "head", 0.004, "beak")
    s.cut(ell((0, 0.394, 0.188), (0.0125, 0.0055, 0.03), turn(0.18)), 0.002, "mouth", "head")
    for i, (z, h) in enumerate(((0.165, 0.018), (0.142, 0.026), (0.118, 0.028), (0.096, 0.02))):
        s.add(ell((0, 0.445 + h * 0.4, z), (0.0072, h, 0.0125)), "head", 0.008, "comb")
    skin = carve(s, (-0.14, -0.005, -0.21), (0.14, 0.5, 0.24), 7000, 1.0, coarse=1.6)
    names, who = s.looks(skin.p)
    M = lambda *n: mask(names, who, *n)
    v = skin.p
    pim = step(0.2, 0.45, noise(v, 150, 3)) * M("body")
    mold = step(0.0016, 0.0, np.abs(v[:, 0])) * M("body")
    skin.push(pim * 0.0007 + mold * 0.0009 + fbm(v, 30, 3, 3) * 0.0008).measure()
    t = np.clip(fbm(v, 17, 4, 2) + 0.35 - skin.broad * 0.3, 0, 1)
    rgb = mix(vec(0.7, 0.42, 0.045), vec(0.38, 0.19, 0.025), t[:, None])
    rgb = lay(rgb, mix(vec(0.5, 0.02, 0.014), vec(0.2, 0.012, 0.01), t[:, None]), M("comb"))
    rgb = lay(rgb, vec(0.6, 0.2, 0.02), M("beak", "foot"))
    rgb = lay(rgb, vec(0.09, 0.008, 0.008), M("mouth"))
    rgb = lay(rgb, vec(0.66, 0.63, 0.54), M("eye"))
    pupil = np.hypot(v[:, 1] - 0.417, v[:, 2] - 0.158)
    rgb = lay(rgb, vec(0.004, 0.004, 0.004), M("eye") * step(0.0062, 0.0052, pupil))
    rgb = lay(rgb, vec(0.05, 0.035, 0.022), step(0.15, 0.5, fbm(v, 14, 4, 9)) * 0.45)
    skin.paint(rgb, 0.34 + 0.2 * t - 0.26 * M("eye"), 0, 0.2)
    return bones, [skin], {"rubber": lambda q: s.weights(q, bones, 0.02)}, []


REACH = 0.003
SIZE = 1024
SHOTS = [((0, 0.23, 0.02), (0.35, 0.36, 0.95), 50), ((0, 0.4, 0.13), (0.16, 0.42, 0.5), 60), ((0, 0.25, 0.02), (0.8, 0.3, 0.1), 50), ((0, 0.23, 0), (-0.45, 0.4, -0.8), 50)]

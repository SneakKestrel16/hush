"""The Still One: a shop mannequin of cracked porcelain, jointed like a doll, with a smile somebody added."""

import numpy as np

from anatomy import Frame, arm, leg, lids, skull, teeth
from common import jawed, lay, mask, skin_paint, top4
from shapes import F, Sculpt, cone, curve, ell, fbm, mix, noise, ridge, ring, step, turn, vec
from studio import carve

HEAD = (0, 1.715, 0.022)
ANGLE = 0.42


def build():
    bones = {
        "root": (None, (0, 0.95, 0)), "spine": ("root", (0, 1.08, 0)), "chest": ("spine", (0, 1.27, 0)),
        "neck": ("chest", (0, 1.54, -0.01)), "head": ("neck", (0, 1.61, 0.0)), "jaw": ("head", (0, 1.69, 0.03)),
    }
    s = Sculpt("skin", 0.0014)
    f = Frame(HEAD, 1.04)
    s.add(ell((0, 1.36, -0.01), (0.145, 0.165, 0.098)), "chest")
    s.pair(lambda m: ell((m * 0.062, 1.385, 0.062), (0.052, 0.05, 0.04)), "chest", 0.04)
    s.pair(lambda m: ell((m * 0.075, 1.4, -0.075), (0.06, 0.085, 0.03)), "chest", 0.05)
    s.pair(lambda m: curve([(0, 1.53, -0.02, 0.036), (m * 0.09, 1.495, -0.015, 0.034), (m * 0.17, 1.465, -0.008, 0.042)]), "chest", 0.05)
    s.pair(lambda m: curve([(m * 0.014, 1.482, 0.062, 0.007), (m * 0.09, 1.497, 0.05, 0.007), (m * 0.15, 1.49, 0.015, 0.008)]), "chest", 0.02)
    s.add(cone((0, 1.27, -0.005), (0, 1.09, 0.0), 0.093, 0.088), "spine", 0.05)
    s.add(ell((0, 0.96, -0.005), (0.142, 0.115, 0.098)), "root", 0.05)
    s.pair(lambda m: ell((m * 0.058, 0.93, -0.06), (0.068, 0.075, 0.058)), "root", 0.04)
    s.add(cone((0, 1.5, -0.012), (0, 1.64, 0.006), 0.052, 0.046), "neck", 0.03)
    skull(s, f, gaunt=0.35, nose=0.8, brow=0.55, chin=1.0)
    eyes = lids(s, f, 0.75)
    for m in (-1, 1):
        arm(s, bones, m, (m * 0.195, 1.45, -0.008), ANGLE, 0.29, 0.26, r=(0.043, 0.034, 0.024), bony=0.1, long_=1.05, thin=0.86, curl=0.1, spread=0.1)
        leg(s, bones, m, (m * 0.078, 0.88, 0), (m * 0.085, 0.49, 0.008), (m * 0.085, 0.085, -0.012), r=(0.076, 0.05, 0.032))
        # ball joints: a groove either side of a sphere
        for b, c, r in ((f"arm{'L' if m < 0 else 'R'}", (m * 0.195, 1.45, -0.008), 0.05), (f"fore{'L' if m < 0 else 'R'}", None, 0.036), (f"hand{'L' if m < 0 else 'R'}", None, 0.026), (f"leg{'L' if m < 0 else 'R'}", (m * 0.078, 0.88, 0), 0.08), (f"shin{'L' if m < 0 else 'R'}", None, 0.052), (f"foot{'L' if m < 0 else 'R'}", None, 0.036)):
            at = np.array(bones[b][1], float)
            up = at - np.array(bones[bones[b][0]][1], float)
            low = [k for k, q in bones.items() if q[0] == b and k[0] != "f" or k == {"hand": "x"}.get(b[:4])]
            d = np.array([m * np.sin(ANGLE), -np.cos(ANGLE), 0]) if b[:3] in ("arm", "for", "han") else np.array([0, -1.0, 0])
            tilt = turn(np.pi / 2, 0, 0) if d[0] == 0 else turn(0, 0, m * ANGLE) @ turn(np.pi / 2, 0, 0)
            if b[:3] == "leg":
                continue
            for o in (-0.55, 0.62):
                s.cut(ring(at + d * r * o, r * 0.99, r * 0.13, tilt), r * 0.05, "joint")
            s.add(ell(at, r * 0.9), b, 0, "joint")
    skin = carve(s, (-0.62, -0.02, -0.2), (0.62, 1.96, 0.24), 15000)
    names, who = s.looks(skin.p)
    v0 = skin.p
    c = (v0 - np.array(HEAD, F)) / f.k
    # cracks: deep dark lines, thickest round one eye, plus chips broken right out
    line = np.abs(noise(v0, 7.5, 3) + 0.22 * noise(v0, 26, 8))
    some = step(-0.08, 0.25, noise(v0, 2.6, 12) + 0.9 * np.exp(-(((c - vec(0.045, 0.02, 0.07)) / 0.06) ** 2).sum(1)))
    crack = step(0.016, 0.004, line) * some
    eye = np.exp(-(((c - vec(0.036, 0.014, 0.075)) / vec(0.02, 0.022, 0.05)) ** 2).sum(1))
    web = step(0.1, 0.02, np.abs(np.sin(np.arctan2(c[:, 1] - 0.012, c[:, 0] - 0.034) * 4.5 + noise(v0, 45, 5) * 1.3))) * step(0.075, 0.03, np.hypot(c[:, 0] - 0.034, c[:, 1] - 0.012)) * step(0.02, 0.05, c[:, 2])
    crack = np.maximum(crack, web)
    chip = step(0.42, 0.5, fbm(v0, 9, 3, 30) + 0.12 * noise(v0, 50, 2))
    skin.push(-crack * 0.0016 - chip * 0.0022 + fbm(v0, 6, 2, 3) * 0.0006).measure()
    v = skin.p
    old = np.clip(fbm(v, 5, 4, 6) + 0.4, 0, 1)
    rgb = mix(vec(0.52, 0.48, 0.41), vec(0.33, 0.27, 0.19), old[:, None] * 0.8)
    craze = step(0.955, 0.99, ridge(v, 60, 1, 4)) * 0.45
    rgb = lay(rgb, vec(0.12, 0.09, 0.06), craze)
    rgb = lay(rgb, vec(0.16, 0.12, 0.08), chip * 0.85)
    rgb = lay(rgb, vec(0.035, 0.025, 0.02), np.clip(-skin.broad, 0, 1) * 0.8 + mask(names, who, "joint") * 0.55)
    rgb = lay(rgb, vec(0.008, 0.006, 0.005), crack)
    # painted face, faded: cheeks, lashes, and tears of old varnish from the eyes
    for m in (-1, 1):
        rgb = lay(rgb, vec(0.36, 0.1, 0.08), 0.5 * np.exp(-(((c - vec(m * 0.045, -0.025, 0.06)) / vec(0.018, 0.014, 0.05)) ** 2).sum(1)))
        run = step(0.0075, 0.0015, np.abs(c[:, 0] - m * 0.031 - 0.004 * noise(v, 20, 3))) * step(0.004, -0.004, c[:, 1]) * step(-0.115, -0.04, c[:, 1] + 0.02 * noise(v, 30, 9)) * step(0.0, 0.03, c[:, 2])
        rgb = lay(rgb, vec(0.012, 0.007, 0.007), run * 0.92)
        lash = step(0.0195, 0.0155, np.hypot(c[:, 0] - m * 0.032, (c[:, 1] - 0.007) * 1.25)) * step(0.045, 0.055, c[:, 2])
        rgb = lay(rgb, vec(0.02, 0.014, 0.014), lash * 0.8)
        rgb = lay(rgb, vec(0.06, 0.04, 0.03), step(0.0035, 0.0015, np.abs(c[:, 1] - 0.038 + 6 * (c[:, 0] - m * 0.032) ** 2)) * step(0.021, 0.017, np.abs(c[:, 0] - m * 0.032)) * step(0.04, 0.05, c[:, 2]) * 0.8)
    rgb = lay(rgb, vec(0.24, 0.02, 0.02), mask(names, who, "lip") * 0.9)
    # the smile: cut from ear to ear and stitched
    bow = -0.0605 + 9.5 * c[:, 0] ** 2
    grin = step(0.0028, 0.001, np.abs(c[:, 1] - bow)) * step(0.066, 0.06, np.abs(c[:, 0])) * step(0.0, 0.02, c[:, 2])
    sew = step(0.35, 0.8, np.cos(c[:, 0] * 640)) * step(0.0075, 0.0055, np.abs(c[:, 1] - bow)) * step(0.063, 0.058, np.abs(c[:, 0])) * step(0.014, 0.022, np.abs(c[:, 0])) * step(0.0, 0.02, c[:, 2])
    rgb = lay(rgb, vec(0.1, 0.008, 0.008), np.clip(step(0.011, 0.002, np.abs(c[:, 1] - bow)) * step(0.068, 0.05, np.abs(c[:, 0])) * step(0, 0.02, c[:, 2]) * 0.6, 0, 1))
    rgb = lay(rgb, vec(0.02, 0.003, 0.003), grin)
    rgb = lay(rgb, vec(0.006, 0.005, 0.005), sew)
    low = step(0.5, 0.0, v[:, 1] + 0.2 * fbm(v, 6, 3, 2))
    rgb = lay(rgb, vec(0.05, 0.04, 0.03), low * 0.5)
    skin.push(-grin * 0.0022 + sew * 0.0009)
    skin.paint(rgb, 0.17 + 0.25 * old + 0.45 * chip + 0.5 * crack + 0.35 * low + craze * 0.2 + mask(names, who, "joint") * 0.3, 0, 0, 0)

    e = Sculpt("eyes", 0.0008)
    for c0 in eyes:
        e.add(ell(c0, f.r(0.0122)), "head", 0, "eye")
    ball = carve(e, (-0.06, 1.68, 0.04), (0.06, 1.76, 0.13), 1200, 2.4, coarse=1)
    near = np.minimum(*[np.hypot(ball.p[:, 0] - q[0], ball.p[:, 1] - q[1]) for q in eyes]) / f.k
    rgb = np.broadcast_to(vec(0.5, 0.47, 0.4), (len(ball.p), 3))
    rgb = lay(rgb, vec(0.3, 0.05, 0.04), step(0.85, 0.97, ridge(ball.p, 190, 2, 3)) * 0.55)
    rgb = lay(rgb, vec(0.05, 0.09, 0.12), step(0.0056, 0.0049, near))
    rgb = lay(rgb, vec(0.003, 0.003, 0.003), np.maximum(step(0.0028, 0.0022, near), step(0.0006, 0.0, np.abs(near - 0.0054))))
    ball.paint(rgb, 0.05)
    return bones, [skin, ball], {"skin": lambda q: stiff(*s.weights(q, bones, 0.003)), "eyes": lambda q: e.weights(q, bones)}, []


def stiff(top, v):
    """Porcelain does not bend: every point belongs to one bone."""
    w = np.zeros_like(v)
    w[:, 0] = 1
    return top, w


SHOTS = [((0, 0.95, 0), (0.7, 1.3, 3.6), 50), ((0, 1.7, 0.03), (0.12, 1.72, 0.72), 60), ((0, 1.7, 0.03), (0.55, 1.75, 0.5), 60), ((0.36, 1.0, 0.02), (0.6, 1.15, 0.85), 50)]

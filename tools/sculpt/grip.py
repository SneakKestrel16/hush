"""Your own hands, in the camera's axes: the right one round a torch, the left one open under what you found."""

import numpy as np

from anatomy import Frame, hand
from common import cloth_paint, lay, mask, only
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ring, step, tube, turn, vec
from studio import carve

R, L = np.array((0.3, -0.27, -0.5)), np.array((-0.32, -0.32, -0.55))


def frame(at, d, thumb, side, palm):
    """d: where the fingers point; thumb: roughly where the thumb points; palm: (reach, drop) to what it holds."""
    d = np.array(d, float) / np.linalg.norm(d)
    t = np.array(thumb, float) - d * (np.array(thumb) @ d)
    t /= np.linalg.norm(t)
    rot = np.stack([np.cross(-d, t), -d, t], 1)
    f = Frame((0, 0, 0), 1.0, rot.astype(F))
    f.m = side
    f.at = (np.array(at) - rot @ np.array((-palm[0] * side, -palm[1], 0))).astype(F)
    return f


def build():
    bones = {"right": (None, R), "left": (None, L)}
    s = Sculpt("mitts", 0.001)
    tilt = turn(-0.12)
    ax = tilt @ vec(0, 0, -1)
    f = frame(R + ax * 0.0, (-0.86, -0.5, -0.1), ax, -1, (0.034, 0.066))
    own = {}
    hand(s, f, -1, own, None, long_=0.95, thin=1.28, curl=0.72, bony=0.7, spread=0.03, look="mitt", nail="mitt", parent="right")
    wr = np.array(f(0, 0, 0))
    s.add(curve([(*wr, 0.027), (*(wr + (0.02, -0.01, 0.045)), 0.031), (*(wr + (0.05, -0.05, 0.16)), 0.04)], 8), "right", 0.03, "mitt")
    f2 = frame(L, (0.12, 0.05, -1), (-1, 0.1, 0), 1, (0.03, 0.07))
    hand(s, f2, 1, own, None, long_=0.95, thin=1.28, curl=0.28, bony=0.0, spread=0.16, look="mitt", nail="mitt", parent="left")
    wl = np.array(f2(0, 0, 0))
    s.add(curve([(*wl, 0.034), (*(wl + (-0.015, -0.012, 0.05)), 0.036), (*(wl + (-0.05, -0.05, 0.17)), 0.04)], 8), "left", 0.03, "mitt")
    # every finger is still: one bone per hand is enough
    s.ops = [(q[0], q[1], "right" if (q[2] or "").endswith("L") or q[2] == "right" else "left", *q[3:]) for q in s.ops]
    for a, b, c in ((wr + (0.024, -0.016, 0.06), wr + (0.11, -0.13, 0.36), "right"), (wl + (-0.02, -0.018, 0.065), wl + (-0.1, -0.13, 0.36), "left")):
        d = np.array(b) - np.array(a)
        l = np.linalg.norm(d)
        d = d / l

        def slv(p, a=np.array(a, F), d=d.astype(F), l=l):
            t = (p - a) @ d
            q = p - a - t[:, None] * d
            fold = (1 - np.abs(noise((p - t[:, None] * d) * 0.42 + t[:, None] * d, 24, 3)) * 1.5) * 0.008
            r = 0.05 + 0.05 * np.clip(t / l, 0, 1) + fold
            return np.maximum(np.maximum(np.abs(np.sqrt((q * q).sum(1)) - r) * 0.75 - 0.0035, -t), t - l)

        s.add(slv, c, 0, "coat")
        up = np.array([0, 1, 0]) - d * d[1]
        x = np.cross(up / np.linalg.norm(up), d)
        rot = np.stack([x, np.cross(d, x), d], 1).astype(F)
        s.add(ring(np.array(a) + d * 0.006, 0.053, 0.0085, rot), c, 0.006, "coat")
        s.add(ring(np.array(a) + d * 0.03, 0.0555, 0.0035, rot), c, 0.004, "coat")
    mitts = carve(s, (-0.62, -0.62, -0.75), (0.62, -0.08, 0.02), 13000, 1.0, coarse=1.6)
    names, who = s.looks(mitts.p)
    M = lambda *n: mask(names, who, *n)
    v = mitts.p
    fuzz = noise(v, 260, 3) * 0.6 + noise(v, 520, 4) * 0.4
    mitts.push(M("mitt") * (fuzz * 0.0006 + fbm(v, 30, 3, 2) * 0.0014)).measure()
    tone = np.clip(fbm(v, 18, 4, 6) + 0.4, 0, 1)[:, None]
    rgb = mix(vec(0.46, 0.27, 0.16), vec(0.24, 0.13, 0.075), tone) * (1 + 0.28 * fuzz + 0.3 * np.clip(mitts.broad, -1, 1))[:, None]
    rgb = lay(rgb, cloth_paint(mitts, (0.86, 0.86, 0.86), (0.55, 0.54, 0.52), 3, 9, 0.35, (0.1, 0.08, 0.06), -2, 0), M("coat"))
    mitts.paint(rgb, 0.9, 0, 0, M("mitt"))

    t = Sculpt("torch", 0.0009)
    at = lambda z, x=0.0, y=0.0: R + tilt @ vec(x, y, -z)
    rod = lambda a, b, ra, rb: cone(at(a), at(b), ra, rb)

    def lathe(profile, look, k=0.0, extra=None):
        z, r = np.array(profile, F).T

        def fn(p):
            q = (p - R.astype(F)) @ tilt
            zz = -q[:, 2]
            rad = np.hypot(q[:, 0], q[:, 1]) - np.interp(zz, z, r).astype(F)
            if extra:
                rad = rad - extra(q, zz)
            return np.maximum(np.maximum(rad * 0.85, z[0] - zz), zz - z[-1])

        t.add(fn, "right", k, look)

    knurl = lambda q, z: 0.0009 * np.maximum(np.sin(np.arctan2(q[:, 1], q[:, 0]) * 22 + z * 700), np.sin(np.arctan2(q[:, 1], q[:, 0]) * 22 - z * 700)) * step(-0.095, -0.085, z) * step(0.055, 0.045, z)
    lathe([(-0.12, 0.0205), (-0.117, 0.0235), (-0.1, 0.0235), (-0.098, 0.0215), (0.06, 0.0215), (0.064, 0.0235), (0.078, 0.024), (0.081, 0.0215), (0.09, 0.022), (0.118, 0.0375), (0.15, 0.0385), (0.153, 0.0365)], "steel", 0, knurl)
    for i in range(12):
        a = i * np.pi / 6
        t.add(ell(at(0.137, np.cos(a) * 0.0385, np.sin(a) * 0.0385), 0.0042), "right", 0.002, "steel")
    t.cut(cone(at(0.146), at(0.2), 0.033, 0.034), 0.001, "lens")
    t.add(box(at(0.045, 0, 0.0235), (0.0085, 0.004, 0.016), 0.003, tilt), "right", 0.002, "steel")
    t.add(box(at(0.049, 0, 0.0285), (0.0062, 0.003, 0.0075), 0.002, tilt), "right", 0.001, "red")
    t.add(ring(at(-0.123), 0.008, 0.0022, tilt @ turn(0, np.pi / 2)), "right", 0.001, "steel")
    torch = carve(t, (0.2, -0.36, -0.72), (0.4, -0.18, -0.3), 5500, 1.3, coarse=1.4)
    n2, w2 = t.looks(torch.p)
    T = lambda *n: mask(n2, w2, *n)
    torch.push(fbm(torch.p, 90, 3, 2) * 0.0003).measure()
    wear = np.clip(torch.fine * 1.2 + torch.broad * 0.8 - 0.25 + 0.5 * fbm(torch.p, 45, 4, 3), 0, 1)
    rgb = lay(np.broadcast_to(vec(0.05, 0.052, 0.058), (len(torch.p), 3)), vec(0.42, 0.42, 0.43), wear * 0.85)
    rgb = lay(rgb, vec(0.015, 0.012, 0.01), np.clip(-torch.broad, 0, 1) * 0.8)
    rgb = lay(rgb, vec(0.45, 0.02, 0.015), T("red"))
    torch.paint(lay(rgb, vec(0.9, 0.86, 0.7), T("lens")), 0.4)
    side = lambda q: rigid(q, bones)
    return bones, [mitts, torch], {"mitts": side, "torch": only("right", bones)}, [], {"mitts": lambda q: mask(*s.looks(q), "coat")}


def rigid(q, bones):
    t = np.zeros((len(q), 4), np.int64)
    t[:, 0] = (q[:, 0] < 0).astype(int)
    w = np.zeros((len(q), 4), F)
    w[:, 0] = 1
    return t, w


LOOKS = True
REACH = 0.003
SHOTS = [((0.3, -0.27, -0.5), (0, 0, 0), 70), ((0.3, -0.27, -0.5), (0.12, -0.05, -0.12), 40), ((0.3, -0.27, -0.5), (0.0, -0.1, -0.85), 40), ((-0.32, -0.33, -0.5), (-0.1, -0.02, -0.15), 40)]

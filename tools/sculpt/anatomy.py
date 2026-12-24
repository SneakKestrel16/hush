"""Skulls, faces, hands, limbs, cloth and hair, as parts any body here can borrow."""

import math

import numpy as np

from shapes import F, box, cone, curve, ell, fbm, noise, ring, spline, step, threaded, turn, vec


class Frame:
    """Local coordinates: `at` plus a turn and a scale."""

    def __init__(self, at, scale=1.0, rot=None, mirror=1):
        self.at, self.k, self.rot, self.m = vec(*at), scale, np.eye(3, dtype=F) if rot is None else rot, mirror

    def __call__(self, x, y, z, r=None):
        q = self.at + self.rot @ (vec(x * self.m, y, z) * self.k)
        return (*q, r * self.k) if r is not None else tuple(q)

    def r(self, *v):
        return tuple(q * self.k for q in v) if len(v) > 1 else v[0] * self.k


def skull(s, f, bone="head", jaw="jaw", gaunt=0.5, nose=1.0, ears=True, brow=1.0, chin=1.0, look="skin", mouth=True, eyes=True):
    """A human head about 23 cm tall, centre between the ears. f is its Frame."""
    a = lambda solid, k, b=bone, l=look: s.add(solid, b, k * f.k, l)
    R = f.rot
    a(ell(f(0, 0.042, -0.018), f.r(0.074, 0.083, 0.094), R), 0)
    a(ell(f(0, 0.05, 0.02), f.r(0.066, 0.062, 0.062), R), 0.03)
    a(ell(f(0, -0.02, 0.022), f.r(0.055 - gaunt * 0.004, 0.07, 0.06), R), 0.03)
    for m in (-1, 1):
        a(ell(f(m * 0.05, -0.012, 0.045), f.r(0.018, 0.012, 0.024), R), 0.022)  # cheekbone
        a(cone(f(m * 0.052, 0.0, 0.0), f(m * 0.052, -0.05, 0.0), *f.r(0.016, 0.013)), 0.02, jaw)
        a(cone(f(m * 0.052, -0.05, 0.0), f(m * 0.022, -0.096 * chin, 0.056), *f.r(0.013, 0.013)), 0.022, jaw)
        a(curve([f(m * 0.058, 0.02, 0.045, 0.006), f(m * 0.036, 0.031, 0.067, 0.0085 * brow), f(m * 0.012, 0.024, 0.075, 0.007 * brow), f(0, 0.022, 0.074, 0.006)]), 0.014)
    a(ell(f(0, -0.1 * chin, 0.062), f.r(0.017, 0.013, 0.013), R), 0.02, jaw)
    a(ell(f(0, -0.055, 0.052), f.r(0.03, 0.026, 0.03), R), 0.025, jaw)  # the muzzle under the lips
    for m in (-1, 1):  # hollow cheeks and temples
        s.cut(ell(f(m * 0.062, -0.048, 0.043), f.r(0.014 + gaunt * 0.008, 0.024, 0.024), R), 0.03 * f.k)
        s.cut(ell(f(m * 0.081, 0.03, 0.035), f.r(0.012 + gaunt * 0.004, 0.024, 0.024), R), 0.03 * f.k)
        if eyes:
            s.cut(ell(f(m * 0.032, 0.006, 0.083), f.r(0.0195, 0.0145 + gaunt * 0.003, 0.02 + gaunt * 0.005), R), 0.014 * f.k)
    if nose:
        n = nose
        a(curve([f(0, 0.018, 0.072, 0.006), f(0, 0.0, 0.082 + 0.002 * n, 0.0065), f(0, -0.02, 0.088 + 0.008 * n, 0.0078)]), 0.012)
        a(ell(f(0, -0.026, 0.088 + 0.008 * n), f.r(0.0092, 0.0082, 0.0095), R), 0.006)
        for m in (-1, 1):
            a(ell(f(m * 0.0105, -0.028, 0.083 + 0.004 * n), f.r(0.0062, 0.0062, 0.0085), R), 0.006)
            s.cut(ell(f(m * 0.0062, -0.0345, 0.0865 + 0.006 * n), f.r(0.0034, 0.005, 0.005), R), 0.003 * f.k)
    if mouth:
        a(curve([f(-0.025, -0.0585, 0.071, 0.0018), f(-0.01, -0.0545, 0.0815, 0.0042), f(0, -0.0555, 0.083, 0.0038), f(0.01, -0.0545, 0.0815, 0.0042), f(0.025, -0.0585, 0.071, 0.0018)]), 0.006, bone, "lip")
        a(curve([f(-0.024, -0.0615, 0.071, 0.0018), f(-0.009, -0.0665, 0.081, 0.0052), f(0.009, -0.0665, 0.081, 0.0052), f(0.024, -0.0615, 0.071, 0.0018)]), 0.006, jaw, "lip")
        s.cut(curve([f(-0.026, -0.0595, 0.077, 0.0005), f(-0.01, -0.0602, 0.089, 0.0009), f(0.01, -0.0602, 0.089, 0.0009), f(0.026, -0.0595, 0.077, 0.0005)]), 0.003 * f.k)
    if ears:
        for m in (-1, 1):
            s.add(ell(f(m * 0.078, 0.0, -0.018), f.r(0.006, 0.026, 0.016), R @ turn(0.25, m * -0.45, m * 0.12)), bone, 0.008 * f.k, look)
            s.add(curve([f(m * 0.077, -0.02, -0.004, 0.0035), f(m * 0.086, -0.018, -0.02, 0.004), f(m * 0.094, 0.006, -0.032, 0.0042), f(m * 0.092, 0.026, -0.024, 0.0042), f(m * 0.083, 0.028, -0.008, 0.0038), f(m * 0.078, 0.012, 0.0, 0.003)]), bone, 0.004 * f.k, look)
            s.cut(ell(f(m * 0.088, 0.002, -0.013), f.r(0.005, 0.011, 0.008), R), 0.005 * f.k)
    return s


def lids(s, f, open_=0.5, bone="head", look="skin", x=0.032, y=0.007, z=0.0635, ball=0.0125):
    """Eyelids around an eyeball; returns the eyeball centres."""
    out = []
    for m in (-1, 1):
        c = f(m * x, y, z)
        out.append(c)
        s.add(ell(c, f.r(ball * 1.17)), bone, 0.007 * f.k, look)
        s.cut(ell(f(m * x, y - 0.0005, z + 0.014), f.r(ball * 0.98, 0.0002 + ball * 0.75 * open_, 0.016), f.rot), 0.0018 * f.k)
    return out


def teeth(s, f, y, z, wide, deep, n, long_, thick=0.0042, up=False, bone="head", look="tooth", crooked=0.3, sharp=0.0, seed=3, k=0.0):
    """A row of teeth on a horseshoe; `long_` is how far they stick out of the gum."""
    r = np.random.default_rng(seed)
    d = 1 if up else -1
    for i in range(n):
        t = (i + 0.5) / n * 2 - 1
        a = t * 1.35
        x, zz = math.sin(a) * wide, z - (1 - math.cos(a)) * deep
        big = 1.25 - abs(t) * 0.45
        l = long_ * big * r.uniform(0.75, 1.2)
        lean = r.normal(0, crooked) * 0.006
        wide_ = thick * big * (1 - 0.15 * r.random())
        root, tip = f(x, y - d * 0.004, zz), f(x + lean, y + d * l, zz + 0.002)
        if sharp:
            s.add(curve([(*root, f.r(wide_)), (*f(x + lean * 0.3, y + d * l * 0.5, zz + 0.003), f.r(wide_ * 0.8)), (*tip, f.r(wide_ * (1 - sharp) + 0.0004))], 3), bone, k, look)
        else:
            mid = [(p + q) / 2 for p, q in zip(root, tip)]
            s.add(box(mid, f.r(wide_, l / 2 + 0.003, wide_ * 0.62), 0.0021 * f.k, f.rot @ turn(0, a, lean * 14)), bone, k, look)
    s.add(curve([f(math.sin(q) * wide, y - d * 0.006, z - (1 - math.cos(q)) * deep - 0.001, 0.0052) for q in np.linspace(-1.4, 1.4, 9)]), bone, 0.004 * f.k, "gum")


FINGERS = ((0.031, 0.92), (0.0105, 1.0), (-0.0105, 0.94), (-0.031, 0.76))


def hand(s, f, side, bones, wrist, long_=1.0, thin=1.0, claw=0.0, spread=0.12, curl=0.18, bony=0.5, look="skin", nail="nail", parent=None):
    """Hangs down its Frame's -y with the palm facing the body. Adds its own finger bones."""
    L = "L" if side < 0 else "R"
    parent = parent or f"hand{L}"
    A = lambda solid, k, b=parent, l=look: s.add(solid, b, k * f.k, l)
    A(box(f(0, -0.048, 0), f.r(0.0125 * thin, 0.038, 0.034), 0.011 * f.k, f.rot), 0.012)
    A(ell(f(0.0, -0.02, 0), f.r(0.014 * thin, 0.026, 0.026), f.rot), 0.014)
    A(ell(f(-0.007, -0.04, 0.022), f.r(0.011 * thin, 0.024, 0.014), f.rot), 0.012)  # ball of the thumb
    for i, (z, l) in enumerate(FINGERS):
        l *= 0.082 * long_
        r = 0.0082 * thin * (0.9 if i == 3 else 1)
        lean = z / 0.031 * spread
        out, p, a = [], np.array([0.002, -0.084 + abs(z) * 0.12, z]), 0.0
        joints = [p.copy()]
        for part in (0.46, 0.3, 0.24):
            a += curl * (1 + 0.6 * len(out))
            p = p + np.array([-math.sin(a) * math.cos(lean), -math.cos(a) * math.cos(lean), math.sin(lean) * math.cos(a)]) * l * part
            joints.append(p.copy())
            out.append(a)
        b0, b1 = f"f{i}a{L}", f"f{i}b{L}"
        bones[b0] = (parent, f(*joints[0]))
        bones[b1] = (b0, f(*joints[1]))
        bulge = 1 + 0.26 * bony
        A(cone(f(0, -0.03, z * 0.62), f(*joints[0]), *f.r(0.0075 * thin, 0.0088 * thin)), 0.008)
        A(cone(f(*joints[0]), f(*joints[1]), *f.r(r, r * 0.84)), 0.006, b0)
        A(ell(f(*joints[0]), f.r(r * 1.12 * bulge)), 0.005)
        A(ell(f(*joints[1]), f.r(r * 0.93 * bulge)), 0.004, b1)
        A(cone(f(*joints[1]), f(*joints[2]), *f.r(r * 0.82, r * 0.72)), 0.004, b1)
        A(ell(f(*joints[2]), f.r(r * 0.8 * bulge)), 0.003, b1)
        A(cone(f(*joints[2]), f(*joints[3]), *f.r(r * 0.72, r * (0.62 - 0.2 * min(claw, 1)))), 0.004, b1)
        d = (joints[3] - joints[2]) / np.linalg.norm(joints[3] - joints[2])
        back = np.array([-d[1], d[0], 0])
        back = back / max(np.linalg.norm(back), 1e-6) * (1 if -d[1] > 0 else -1)
        root = joints[3] - d * 0.006 + back * r * 0.42
        tip = joints[3] + d * (0.006 + 0.03 * claw) - back * r * (0.1 + 0.4 * claw)
        A(curve([(*f(*root), f.r(r * 0.5)), (*f(*((root + tip) / 2 + back * r * 0.12)), f.r(r * (0.5 - 0.12 * claw))), (*f(*tip), f.r(r * (0.34 - 0.24 * min(claw, 1))))], 4), 0.0012, b1, nail)
    # thumb
    j = [np.array(q) * (1, 1, 1) for q in ((-0.004, -0.028, 0.03), (-0.012, -0.058, 0.05), (-0.017, -0.058 - 0.026 * long_, 0.059), (-0.021, -0.058 - 0.047 * long_, 0.061))]
    b0, b1 = f"f4a{L}", f"f4b{L}"
    bones[b0] = (parent, f(*j[0]))
    bones[b1] = (b0, f(*j[1]))
    r = 0.0092 * thin
    A(cone(f(*j[0]), f(*j[1]), *f.r(r * 1.1, r)), 0.012, b0)
    A(ell(f(*j[1]), f.r(r * (1 + 0.15 * bony))), 0.004, b1)
    A(cone(f(*j[1]), f(*j[2]), *f.r(r * 0.92, r * 0.88)), 0.004, b1)
    A(cone(f(*j[2]), f(*j[3]), *f.r(r * 0.88, r * 0.66)), 0.004, b1)
    A(curve([(*f(*(j[2] * 0.4 + j[3] * 0.6 + np.array([0.004, 0, 0.003]))), f.r(r * 0.5)), (*f(*(j[3] + (j[3] - j[2]) * (0.25 + claw) + np.array([0.002, 0, 0.002]))), f.r(r * (0.36 - 0.24 * min(claw, 1))))], 4), 0.0012, b1, nail)


def arm(s, bones, side, shoulder, angle, upper, fore, r=(0.045, 0.034, 0.024), bony=0.6, look="skin", parent="chest", bend=0.0, hand_scale=1.0, **hands):
    """Arm in the rest pose, `angle` away from straight down. Returns the hand's Frame."""
    L = "L" if side < 0 else "R"
    d = np.array([side * math.sin(angle), -math.cos(angle), 0.0])
    a = np.array(shoulder, float)
    e = a + d * upper
    w = e + np.array([d[0], d[1], bend]) * fore
    bones[f"arm{L}"] = (parent, a)
    bones[f"fore{L}"] = (f"arm{L}", e)
    bones[f"hand{L}"] = (f"fore{L}", w)
    front = np.array([0, 0, 1.0])
    s.add(cone(a, e, r[0], r[1]), f"arm{L}", 0.03, look)
    s.add(ell(a, r[0] * 1.18), f"arm{L}", 0.04, look)
    s.add(ell(a + d * upper * 0.5 + front * r[1] * 0.4, (r[1] * 0.85, upper * 0.26, r[1] * 0.85), turn(0, 0, side * angle)), f"arm{L}", 0.03, look)
    s.add(cone(e, w, r[1] * 0.92, r[2]), f"fore{L}", 0.016, look)
    s.add(ell(e + d * fore * 0.24, (r[1] * (1.05 - bony * 0.2), fore * 0.2, r[1] * (1.12 - bony * 0.2)), turn(0, 0, side * angle)), f"fore{L}", 0.03, look)
    s.add(ell(e - front * r[1] * 0.45, r[1] * (0.62 + bony * 0.12)), f"fore{L}", 0.012, look)
    s.add(ell(w - d * 0.012 - front * r[2] * 0.75 + np.array([side * r[2] * 0.3, 0, 0]), r[2] * 0.42), f"fore{L}", 0.008, look)  # the knob of the wrist
    if bony > 0.4:
        for z in (-0.35, 0.3):  # two bones showing through
            s.add(cone(e + d * fore * 0.12 + front * r[1] * z, w - d * fore * 0.04 + front * r[2] * z * 1.5, r[2] * 0.5, r[2] * 0.42), f"fore{L}", 0.014, look)
    f = Frame(w, hand_scale, turn(0, 0, side * angle), 1)
    f.m = side  # palm faces the body
    hand(s, f, side, bones, w, look=look, bony=bony, **hands)
    return f


def leg(s, bones, side, hip, knee, ankle, r=(0.07, 0.045, 0.03), look="skin", bony=0.5, foot=1.0, bare=True, parent="root"):
    L = "L" if side < 0 else "R"
    hip, knee, ankle = (np.array(q, float) for q in (hip, knee, ankle))
    bones[f"leg{L}"] = (parent, hip)
    bones[f"shin{L}"] = (f"leg{L}", knee)
    bones[f"foot{L}"] = (f"shin{L}", ankle)
    s.add(cone(hip, knee, r[0], r[1]), f"leg{L}", 0.04, look)
    s.add(cone(knee, ankle, r[1] * 0.9, r[2]), f"shin{L}", 0.02, look)
    s.add(ell(knee + (0, 0, r[1] * 0.45), (r[1] * 0.72, r[1] * 0.95, r[1] * 0.6)), f"shin{L}", 0.014, look)
    c = knee + (ankle - knee) * 0.28
    s.add(ell(c - (0, 0, r[1] * 0.45), (r[1] * 0.85, np.linalg.norm(ankle - knee) * 0.2, r[1] * 0.8)), f"shin{L}", 0.035, look)
    for m in (-1, 1):
        s.add(ell(ankle + (m * r[2] * 0.75, 0, 0), r[2] * 0.42), f"foot{L}", 0.01, look)
    if bare:
        f = Frame(ankle, foot)
        g = -ankle[1] / foot
        b = f"foot{L}"
        s.add(ell(f(0, g * 0.55, -0.03), f.r(0.026, 0.032, 0.03)), b, 0.02, look)
        s.add(curve([f(0, -0.01, 0.01, 0.026), f(0.0, g * 0.55, 0.06, 0.024), f(side * 0.004, g + 0.02, 0.115, 0.018)]), b, 0.02, look)
        s.add(box(f(0, g + 0.014, 0.045), f.r(0.03, 0.013, 0.085), 0.012 * foot), b, 0.024, look)
        for i in range(5):
            x = side * (0.028 - i * 0.0145) * -1
            r0 = 0.0125 if i == 0 else 0.0085 - i * 0.0004
            z = 0.135 - (0 if i < 2 else (i - 1) * 0.008)
            s.add(curve([f(x, g + 0.017, z - 0.02, r0 * 0.9), f(x, g + 0.017, z + 0.006, r0), f(x, g + 0.009, z + 0.022, r0 * 0.9)], 4), b, 0.005, look)
            s.add(ell(f(x, g + 0.0145, z + 0.026), f.r(r0 * 0.62, 0.0028, 0.006), turn(0.5)), b, 0.001, "nail")


def drape(profile, thick=0.0035, squash=0.8, folds=14, depth=(0.004, 0.03), seed=1, hem=None, centre=(0, 0), sway=1.0, top=None):
    """Hanging cloth: a shell of revolution whose folds deepen towards the hem.

    profile: (radius, y), rising in y. hem(theta, points) -> y below which there is no cloth.
    """
    r, y = np.array(profile, F).T
    lo, hi = float(y[0]), float(y[-1])

    def f(p):
        x, z = p[:, 0] - centre[0], (p[:, 2] - centre[1]) / squash
        rad = np.hypot(x, z)
        inv = 1 / np.maximum(rad, 1e-5)
        fall = np.clip((hi - p[:, 1]) / (hi - lo), 0, 1)
        q = np.stack([x * inv * folds * 0.17, p[:, 1] * 0.55 * sway, z * inv * folds * 0.17], 1).astype(F)
        a = noise(q, 1.0, seed) * 0.75 + noise(q * vec(2, 1.4, 2), 1.0, seed + 5) * 0.32
        a = np.sign(a) * np.abs(a) ** 0.8
        here = np.interp(p[:, 1], y, r).astype(F) + a * (depth[0] + (depth[1] - depth[0]) * fall**1.3)
        d = np.abs(rad - here) * 0.72 - thick
        low = np.full(len(p), lo, F) if hem is None else hem(p)
        d = np.maximum(d, low - p[:, 1])
        return np.maximum(d, p[:, 1] - (hi if top is None else top(p))).astype(F)

    return f


def crumple(p, across, amount, freq=26, seed=0):
    """Wrinkles running round a sleeve: noise squeezed along the limb's direction."""
    d = np.asarray(across, F)
    d = d / np.linalg.norm(d)
    along = (p @ d)[:, None] * d
    q = (p - along) * 0.42 + along
    n = noise(q, freq, seed) + 0.5 * noise(q, freq * 2.1, seed + 3)
    return (1 - np.abs(n) * 1.5) * amount


# --- hair ---


def strands(distance, roots, normals, lengths, bones_of, seed=0, gravity=0.55, width=(0.012, 0.028), steps=11, lift=0.009, wave=0.012, start=None, down=(0, -1, 0)):
    """Ribbons that leave the scalp, fall, and slide over the body instead of through it."""
    r = np.random.default_rng(seed)
    n = len(roots)
    p = roots.astype(F).copy()
    down = np.array(down, F)
    v = normals * 0.6 + (start if start is not None else down * 0.6)
    v = (v / np.linalg.norm(v, axis=1, keepdims=True)).astype(F)
    stride = (lengths / steps).astype(F)[:, None]
    line, norm = [p.copy()], [normals.astype(F).copy()]
    e = 0.004

    def grad(q):
        d = threaded(distance, q)
        g = np.stack([threaded(distance, q + vec(*(e if i == j else 0 for j in range(3)))) - d for i in range(3)], 1) / e
        return d, g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-5)

    phase = r.uniform(0, 6.28, (n, 1))
    for i in range(steps):
        v = v + down * gravity + np.stack([noise(p, 9, seed + 40), np.zeros(n), noise(p, 9, seed + 41)], 1) * 0.16
        v = v / np.linalg.norm(v, axis=1, keepdims=True)
        p = (p + v * stride).astype(F)
        layer = lift * (0.6 + 1.6 * r.random((n, 1)) if i == 0 else layers)
        if i == 0:
            layers = layer / lift
        for _ in range(3):
            d, g = grad(p)
            push = np.maximum(layer[:, 0] - d, 0)[:, None]
            p = (p + g * push).astype(F)
        v = p - line[-1]
        v = v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-5)
        line.append(p.copy())
        far = np.clip(d[:, None] / 0.08, 0, 1)
        norm.append(g * (1 - far) + norm[-1] * far)
    line = np.stack(line, 1)
    norm = np.stack(norm, 1)
    norm /= np.maximum(np.linalg.norm(norm, axis=2, keepdims=True), 1e-5)
    return ribbon(line, norm, r.uniform(*width, n), r.integers(0, 8, n), bones_of, wave, phase, r)


def ribbon(line, norm, width, column, bones_of, wave=0.0, phase=None, r=None):
    n, m = line.shape[:2]
    along = np.gradient(line, axis=1)
    along /= np.maximum(np.linalg.norm(along, axis=2, keepdims=True), 1e-6)
    side = np.cross(along, norm)
    side /= np.maximum(np.linalg.norm(side, axis=2, keepdims=True), 1e-6)
    t = np.linspace(0, 1, m)
    if wave and phase is not None:
        line = line + side * (np.sin(t * 9 + phase) * wave * t)[..., None]
    w = width[:, None] * (0.75 + 0.45 * np.sin(np.pi * np.clip(t * 0.9 + 0.1, 0, 1)))[None]
    p = np.stack([line - side * w[..., None] / 2, line + side * w[..., None] / 2], 2)
    nn = np.stack([norm - side * 0.45, norm + side * 0.45], 2)
    nn /= np.linalg.norm(nn, axis=3, keepdims=True)
    u = np.stack([np.broadcast_to((column / 8 + 0.004)[:, None], (n, m)), np.broadcast_to(((column + 1) / 8 - 0.004)[:, None], (n, m))], 2)
    v = np.broadcast_to((1 - t)[None, :, None], (n, m, 2))
    idx = np.arange(n * m * 2).reshape(n, m, 2)
    a, b, c, d = idx[:, :-1, 0], idx[:, :-1, 1], idx[:, 1:, 0], idx[:, 1:, 1]
    tri = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, d, c], -1).reshape(-1, 3)])
    q = p.reshape(-1, 3).astype(F)
    joints, weights = bones_of(q)
    return {"p": q, "n": nn.reshape(-1, 3).astype(F), "uv": np.stack([u, v], -1).reshape(-1, 2).astype(F), "tri": tri, "joints": joints, "weights": weights, "look": "hair"}


def hair_sheet(size=(1024, 512), seed=4):
    """Eight locks side by side: brightness and coverage. The game tints it."""
    h, w = size
    r = np.random.default_rng(seed)
    rgb, alpha = np.zeros((h, w), F), np.zeros((h, w), F)
    cell = w // 8
    y = np.arange(h)
    t = 1 - y / h  # rows go up: the root is at the top
    for c in range(8):
        n = 34 + c * 5
        for i in range(n):
            x0 = r.normal(0.5, 0.17)
            pull = r.uniform(0.25, 1.0)
            x = 0.5 + (x0 - 0.5) * (1 - pull * t**1.5 * 0.75) + 0.03 * np.sin(t * r.uniform(3, 11) + r.uniform(0, 6)) * t
            end = 1 - abs(r.normal(0, 0.24)) - (0.12 if i % 3 else 0)
            thick = r.uniform(0.7, 1.7) * np.clip((end - t) * 9, 0, 1) ** 0.6
            shade = r.uniform(0.35, 1.0)
            px = (c + np.clip(x, 0.03, 0.97)) * cell
            for dx in range(-2, 3):
                col = np.clip(np.round(px).astype(int) + dx, c * cell + 1, (c + 1) * cell - 2)
                a = np.clip(thick - np.abs(col - px) + 0.35, 0, 1)
                over = a > 0.25
                rgb[y[over], col[over]] = shade * (0.8 + 0.2 * (1 - np.abs(col - px)[over] / 2.5))
                alpha[y, col] = np.maximum(alpha[y, col], a)
    known = alpha > 0.1
    rgb[~known] = rgb[known].mean()
    return np.repeat(rgb[..., None], 3, 2), alpha

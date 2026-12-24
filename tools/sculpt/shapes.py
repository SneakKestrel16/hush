"""Bodies as blended shapes: a list of solids, meshed at millimetre detail.

Game axes throughout: x to the side, y up, +z forward, metres. Numpy and Blender's own openvdb only.
"""

from concurrent.futures import ThreadPoolExecutor

import numpy as np

F = np.float32


def vec(*v):
    return np.array(v, F)


def turn(rx=0.0, ry=0.0, rz=0.0):
    """Rotation matrix, radians, applied x then y then z."""
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    x = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (z @ y @ x).astype(F)


def length(p):
    return np.sqrt(np.einsum("ij,ij->i", p, p))


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


# --- solids: functions from points (n, 3) to signed distance (n,) ---


def cone(a, b, ra, rb=None):
    a, b = vec(*a), vec(*b)
    rb = ra if rb is None else rb
    ba = b - a
    bb = max(float(ba @ ba), 1e-12)

    def f(p):
        t = np.clip(((p - a) @ ba) / bb, 0, 1)
        return length(p - a - t[:, None] * ba) - (ra + (rb - ra) * t)

    return f


def ell(c, r, rot=None):
    c, r = vec(*c), vec(*(r if np.ndim(r) else (r, r, r)))

    def f(p):
        q = p - c
        if rot is not None:
            q = q @ rot
        k0, k1 = length(q / r), length(q / (r * r))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

    return f


def box(c, half, soft=0.0, rot=None):
    c, half = vec(*c), vec(*half) - F(soft)

    def f(p):
        q = p - c
        if rot is not None:
            q = q @ rot
        q = np.abs(q) - half
        return length(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - soft

    return f


def ring(c, big, small, rot=None, squash=1.0):
    """Torus lying in x-y (its axis is z)."""
    c = vec(*c)

    def f(p):
        q = p - c
        if rot is not None:
            q = q @ rot
        return np.hypot(np.hypot(q[:, 0], q[:, 1] / squash) - big, q[:, 2]) - small

    return f


def tube(profile, hollow=None, squash=1.0, centre=(0, 0)):
    """Surface of revolution about y. profile: (radius, y) pairs, rising in y. Optionally a shell."""
    r, y = np.array(profile, F).T
    r = r.copy()

    def f(p):
        d = np.hypot(p[:, 0] - centre[0], (p[:, 2] - centre[1]) / squash)
        here = np.interp(p[:, 1], y, r).astype(F)
        side = (d - here) * 0.85
        if hollow:
            side = np.abs(side) - hollow
        ends = np.maximum(y[0] - p[:, 1], p[:, 1] - y[-1])
        return np.maximum(side, ends).astype(F)

    return f


def spline(points, n=8):
    """Catmull-Rom through points of any dimension."""
    p = np.array(points, F)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    out.append(p[-2])
    return np.array(out, F)


def curve(points, n=6):
    """Tube through (x, y, z, r) points."""
    s = spline(points, n)
    a, b = s[:-1], s[1:]
    ba = b[:, :3] - a[:, :3]
    bb = np.maximum(np.einsum("ij,ij->i", ba, ba), 1e-12)

    def f(p):
        best = np.full(len(p), 9, F)
        for i in range(len(a)):
            q = p - a[i, :3]
            t = np.clip((q @ ba[i]) / bb[i], 0, 1)
            np.minimum(best, length(q - t[:, None] * ba[i]) - (a[i, 3] + (b[i, 3] - a[i, 3]) * t), out=best)
        return best

    return f


def join(*fs):
    return lambda p: np.minimum.reduce([f(p) for f in fs])


# --- noise ---

_G = np.random.default_rng(7).normal(size=(4096, 3)).astype(F)
_G /= np.linalg.norm(_G, axis=1, keepdims=True)


def noise(p, freq, seed=0):
    """Gradient noise, about -1..1."""
    q = p * F(freq) + F(seed * 17.31)
    i = np.floor(q).astype(np.int64)
    f = (q - i).astype(F)
    w = f * f * f * (f * (f * 6 - 15) + 10)
    total = np.zeros(len(p), F)
    for cx in (0, 1):
        for cy in (0, 1):
            for cz in (0, 1):
                h = ((i[:, 0] + cx) * 73856093) ^ ((i[:, 1] + cy) * 19349663) ^ ((i[:, 2] + cz) * 83492791)
                g = _G[(h ^ (h >> 13)) & 4095]
                d = (f[:, 0] - cx) * g[:, 0] + (f[:, 1] - cy) * g[:, 1] + (f[:, 2] - cz) * g[:, 2]
                wx = w[:, 0] if cx else 1 - w[:, 0]
                wy = w[:, 1] if cy else 1 - w[:, 1]
                wz = w[:, 2] if cz else 1 - w[:, 2]
                total += d * wx * wy * wz
    return total * 1.6


def fbm(p, freq, octaves=4, seed=0):
    total, amp = np.zeros(len(p), F), 0.5
    for o in range(octaves):
        total += amp * noise(p, freq * 2**o, seed + o)
        amp *= 0.5
    return total


def ridge(p, freq, octaves=3, seed=0):
    """Thin raised lines, for veins and cracks: near 1 on the line."""
    total, amp, norm = np.zeros(len(p), F), 1.0, 0.0
    for o in range(octaves):
        total += amp * (1 - np.abs(noise(p, freq * 2**o, seed + o * 3)))
        norm += amp
        amp *= 0.5
    return total / norm


def threaded(fn, p, chunk=60000):
    if len(p) <= chunk:
        return fn(p)
    parts = [p[i : i + chunk] for i in range(0, len(p), chunk)]
    with ThreadPoolExecutor(12) as pool:
        return np.concatenate(list(pool.map(fn, parts)))


class Sculpt:
    """An ordered list of solids; each blends into what came before it."""

    def __init__(self, name, voxel=0.002):
        self.name, self.voxel, self.ops = name, voxel, []
        self.carve = None  # optional f(points, distance) -> distance

    def add(self, solid, bone, k=0.0, look="skin", group=None):
        self.ops.append((1, solid, bone, k, look, group))
        return self

    def cut(self, solid, k=0.0, look=None, bone=None):
        self.ops.append((-1, solid, bone, k, look, None))
        return self

    def pair(self, make, bone, k=0.0, look="skin", cut=False):
        """make(s) for s = -1, 1. '?' in the bone's name becomes L (s = -1) or R."""
        for s in (-1, 1):
            b = bone.replace("?", "L" if s < 0 else "R") if bone else bone
            if cut:
                self.cut(make(s), k, look, b)
            else:
                self.add(make(s), b, k, look)
        return self

    def distance(self, p, near=None):
        d = np.full(len(p), 9, F)
        for i, (sign, solid, _, k, _, _) in enumerate(self.ops):
            if near is not None and not near[i]:
                continue
            e = solid(p)
            if sign < 0:
                e = -e
                if k:
                    h = np.maximum(k - np.abs(d - e), 0) / k
                    d = np.maximum(d, e) + h * h * k * 0.25
                else:
                    d = np.maximum(d, e)
            elif k:
                h = np.maximum(k - np.abs(d - e), 0) / k
                d = np.minimum(d, e) - h * h * k * 0.25
            else:
                d = np.minimum(d, e)
        return self.carve(p, d) if self.carve else d

    def mesh(self, lo, hi, coarse=1.0):
        import openvdb

        v, n = self.voxel * coarse, 32
        lo = np.floor(np.array(lo) / v / n).astype(int)
        hi = np.ceil(np.array(hi) / v / n).astype(int)
        blocks = np.stack(np.meshgrid(*[np.arange(a, b) for a, b in zip(lo, hi)], indexing="ij"), -1).reshape(-1, 3)
        reach, band = v * n * 0.87, v * 3
        centres = ((blocks + 0.5) * n * v).astype(F)
        rough = threaded(self.distance, centres)
        keep = np.abs(rough) < reach * 1.7 + 0.03
        blocks, centres = blocks[keep], centres[keep]
        near = np.stack([threaded(op[1], centres) for op in self.ops], 1) < reach * 1.35 + band + np.array([op[3] for op in self.ops]) + 0.006
        cell = np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing="ij"), -1).reshape(-1, 3)
        grid = openvdb.FloatGrid(band)
        grid.gridClass = openvdb.GridClass.LEVEL_SET
        grid.transform = openvdb.createLinearTransform(v)

        def one(i):
            p = ((blocks[i] * n + cell) * v).astype(F)
            return np.clip(self.distance(p, near[i]), -band, band)

        with ThreadPoolExecutor(12) as pool:
            for b, d in zip(blocks, pool.map(one, range(len(blocks)))):
                if d.min() < band:
                    grid.copyFromArray(d.reshape(n, n, n), ijk=tuple(int(q) for q in b * n))
        grid.signedFloodFill()
        points, quads = grid.convertToQuads(0.0)
        return points.astype(F), quads[:, ::-1].astype(np.int64)

    def looks(self, p):
        """Which look every point belongs to, by the nearest solid."""
        names = sorted({op[4] for op in self.ops if op[4]})

        def fn(q):
            best, who = np.full(len(q), 9, F), np.zeros(len(q), np.int32)
            for _, solid, _, _, look, _ in self.ops:
                if look:
                    d = np.abs(solid(q))
                    m = d < best
                    best[m] = d[m]
                    who[m] = names.index(look)
            return who

        return names, threaded(fn, p)

    def weights(self, p, bones, soft=0.02):
        """Skin weights: near solids pull, and only a bone's own family may share a vertex."""
        d = np.full((len(p), len(bones)), 9, F)
        order = list(bones)
        for sign, solid, bone, _, _, _ in self.ops:
            if bone and sign > 0:
                j = order.index(bone)
                d[:, j] = np.minimum(d[:, j], threaded(solid, p))
        return share(d, bones, soft)


def share(d, bones, soft):
    order = list(bones)
    kin = np.eye(len(order), dtype=bool)
    for j, b in enumerate(order):
        parent = bones[b][0]
        if parent:
            kin[j, order.index(parent)] = kin[order.index(parent), j] = True
    first = d.argmin(1)
    w = np.exp(-np.maximum(d - d.min(1, keepdims=True), 0) / soft) * kin[first]
    top = np.argsort(-w, 1)[:, :4]
    v = np.take_along_axis(w, top, 1)
    if top.shape[1] < 4:  # the game always reads four bones per point
        gap = ((0, 0), (0, 4 - top.shape[1]))
        top, v = np.pad(top, gap), np.pad(v, gap)
    return top, v / v.sum(1, keepdims=True)

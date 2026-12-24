"""The Moth: a man-sized body in filthy fur, eyes like brake lights, wings painted with somebody's stare."""

import numpy as np

from anatomy import Frame, ribbon, strands
from common import dense, lay, mask, only, top4
from father import join_glow
from shapes import F, Sculpt, cone, curve, ell, fbm, mix, noise, ridge, ring, spline, step, turn, vec
from studio import carve

Y = 2.02
HEAD = (0, Y + 0.1, 0.3)


def build():
    bones = {"root": (None, (0, Y, 0)), "head": ("root", (0, Y + 0.06, 0.2)), "jaw": ("head", (0, Y + 0.05, 0.36)), "tail1": ("root", (0, Y - 0.1, -0.08)), "tail2": ("tail1", (0, Y - 0.34, -0.16)), "wingL": ("root", (-0.1, Y + 0.08, -0.05)), "wingR": ("root", (0.1, Y + 0.08, -0.05)), "hindL": ("root", (-0.09, Y - 0.02, -0.08)), "hindR": ("root", (0.09, Y - 0.02, -0.08))}
    for m in (-1, 1):
        L = "L" if m < 0 else "R"
        for i in range(3):
            bones[f"leg{i}{L}"] = ("root", (m * 0.09, Y - 0.08, 0.12 - i * 0.1))
            bones[f"shin{i}{L}"] = (f"leg{i}{L}", (m * (0.24 + 0.05 * i), Y - 0.22, 0.2 - i * 0.16))
    s = Sculpt("body", 0.0018)
    f = Frame(HEAD, 1.15)
    s.add(ell((0, Y, 0), (0.17, 0.18, 0.21)), "root", 0, "fur")
    s.add(ell((0, Y + 0.03, 0.14), (0.14, 0.14, 0.12)), "root", 0.06, "fur")
    seg = spline([(0, Y - 0.1, -0.08, 0.15), (0, Y - 0.26, -0.15, 0.15), (0, Y - 0.44, -0.18, 0.125), (0, Y - 0.62, -0.15, 0.08), (0, Y - 0.72, -0.1, 0.035)], 3)
    for i, q in enumerate(seg[:-1]):
        s.add(ell(q[:3], (q[3], 0.062, q[3] * 0.95), turn(0.3 - i * 0.05)), "tail1" if i < 5 else "tail2", 0.012, "plate" if i % 2 else "fur")
    s.add(ell(HEAD, (0.13, 0.115, 0.115)), "head", 0.04, "fur")
    s.add(ell(f(0, -0.05, 0.06), f.r(0.06, 0.05, 0.05)), "head", 0.03, "face")
    for m in (-1, 1):
        s.add(ell(f(m * 0.075, 0.022, 0.05), f.r(0.066, 0.074, 0.062), turn(0, m * 0.5)), "head", 0.004, "eye")
        L = "L" if m < 0 else "R"
        for i in range(3):
            a, k = np.array(bones[f"leg{i}{L}"][1]), np.array(bones[f"shin{i}{L}"][1])
            e = k + np.array([m * -0.08, -0.4 - 0.05 * i, 0.03])
            s.add(curve([(*a, 0.024), (*((a + k) / 2 + (0, 0.03, 0)), 0.019), (*k, 0.0165)], 5), f"leg{i}{L}", 0.012, "leg")
            s.add(curve([(*k, 0.0165), (*((k + e) / 2 + (m * 0.03, 0, 0)), 0.011), (*e, 0.0065), (*(e + (m * -0.02, -0.035, 0.03)), 0.0022)], 5), f"shin{i}{L}", 0.006, "leg")
            for j in range(7):
                p = k + (e - k) * (0.15 + 0.12 * j) + np.array([m * 0.03 * np.sin((0.15 + 0.12 * j) * np.pi), 0, 0])
                s.add(cone(p, p + (m * 0.026, -0.018, 0.01), 0.004, 0.0007), f"shin{i}{L}", 0.003, "leg")
    # mandibles
    for m in (-1, 1):
        for i, (x, l) in enumerate(((0.045, 0.15), (0.026, 0.11), (0.01, 0.08))):
            s.add(curve([f(m * x, -0.06, 0.088, 0.0125), f(m * (x + 0.018), -0.06 - l * 0.5, 0.115, 0.0085), f(m * x * 0.55, -0.06 - l, 0.1, 0.0012)], 7), "jaw", 0.008, "fang")
    body = carve(s, (-0.52, 1.1, -0.5), (0.52, 2.35, 0.55), 15000, 1.0, coarse=1.7)
    names, who = s.looks(body.p)
    M = lambda *n: mask(names, who, *n)
    v = body.p
    body.push(M("fur") * (noise(v * vec(1, 0.35, 1), 70, 3) * 0.005 + noise(v * vec(1, 0.3, 1), 160, 5) * 0.0025))
    # facets on the eyes: a hexagon field on two angles
    c = np.where(v[:, :1] < 0, np.array(f(-0.075, 0.022, 0.05), F), np.array(f(0.075, 0.022, 0.05), F))
    d = v - c
    d = d / np.maximum(np.sqrt((d * d).sum(1)), 1e-6)[:, None]
    u, w = np.arctan2(d[:, 0], d[:, 2]) * 19, np.arcsin(np.clip(d[:, 1], -1, 1)) * 19
    hexes = np.cos(u * 2) + np.cos(u + w * 1.732) + np.cos(u - w * 1.732)
    body.push(M("eye") * step(-1.0, 1.5, hexes) * 0.0022).measure()
    v = body.p
    rgb = mix(vec(0.075, 0.05, 0.036), vec(0.2, 0.15, 0.1), np.clip(fbm(v * vec(1, 0.5, 1), 13, 4, 3) + 0.35 + body.fine * 0.4, 0, 1)[:, None])
    rgb = lay(rgb, vec(0.03, 0.02, 0.018), M("plate") * 0.85)
    rgb = lay(rgb, vec(0.03, 0.021, 0.018), M("leg") * 0.85)
    rgb = lay(rgb, vec(0.12, 0.055, 0.045), M("face") * 0.8)
    rgb = lay(rgb, mix(vec(0.42, 0.016, 0.008), vec(0.09, 0.003, 0.003), step(0.9, -0.8, hexes)[:, None]), M("eye"))
    rgb = lay(rgb, mix(vec(0.05, 0.022, 0.014), vec(0.36, 0.25, 0.12), step(Y - 0.14, Y + 0.02, v[:, 1])[:, None]), M("fang"))
    body.paint(rgb, 0.9 - 0.8 * M("eye") - 0.55 * M("plate", "leg", "fang"), 0, 0, 0.7 * M("fur"))

    # fur, feathered feelers
    r = np.random.default_rng(4)
    ok = np.flatnonzero(M("fur") > 0)
    pick = r.choice(ok, 1150, replace=False)
    out = strands(s.distance, body.p[pick], body.n[pick], r.uniform(0.06, 0.13, len(pick)), lambda q: s.weights(q, bones, 0.03), 7, 0.1, (0.018, 0.034), 4, 0.006, 0.0, start=body.n[pick] * 0.5 + vec(0, -0.75, -0.35))
    combs = []
    for m in (-1, 1):
        stem = spline([(m * 0.04, HEAD[1] + 0.09, 0.34, 0), (m * 0.13, HEAD[1] + 0.24, 0.42, 0), (m * 0.27, HEAD[1] + 0.33, 0.45, 0), (m * 0.38, HEAD[1] + 0.31, 0.45, 0)], 14)[:, :3]
        n = len(stem)
        t = np.linspace(0, 1, 5)[None, :, None]
        way = np.gradient(stem, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        for side in (-1, 1):
            off = np.cross(way, vec(0, 0, 1)) * side
            l = 0.085 * np.sin(np.linspace(0.35, 2.9, n))[:, None, None]
            line = stem[:, None] + (off[:, None] + way[:, None] * 0.55) * t * l
            combs.append(ribbon(line.astype(F), np.broadcast_to(vec(0, 0, 1), line.shape).astype(F), np.full(n, 0.014), r.integers(0, 8, n), only("head", bones), 0, None, r))
        combs.append(ribbon(stem[None].astype(F), np.broadcast_to(vec(0, 0, 1), (1, n, 3)).astype(F), np.array([0.02]), np.array([2]), only("head", bones), 0, None, r))
    out["look"] = "hair:#4a3626"
    comb = join_glow(combs)
    comb["look"] = "hair:#6b5038"
    return bones, [body], {"body": lambda q: s.weights(q, bones, 0.02)}, [out, comb, wings(bones)]


def wings(bones):
    """Two pairs of sheets, bent a little and veined by the picture in wing.webp."""
    out = []
    for name, u0, sx, sy, at, tilt in (("wing", 0.0, 1.35, 0.95, (0.1, Y + 0.1, -0.05), 0.0), ("hind", 0.5, 0.95, 0.95, (0.09, Y + 0.0, -0.1), 0.0)):
        for m in (-1, 1):
            n = 12
            a, b = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing="ij")
            x, y = a * sx, (b - (0.42 if name == "wing" else 0.86)) * sy
            z = -0.14 * a**2 * sx + 0.045 * np.sin(b * 5 + a * 3) * a - (0.03 if name == "hind" else 0)
            p = np.stack([(x + at[0]) * m, y + at[1], z + at[2]], -1)
            gx, gy = np.gradient(p, axis=0), np.gradient(p, axis=1)
            nn = np.cross(gx, gy) * m
            nn /= np.linalg.norm(nn, axis=2, keepdims=True)
            i = np.arange(n * n).reshape(n, n)
            q = [i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]]
            tri = np.concatenate([np.stack([q[0], q[1], q[2]], -1).reshape(-1, 3), np.stack([q[1], q[3], q[2]], -1).reshape(-1, 3)])
            if m < 0:
                tri = tri[:, ::-1]
            L = "L" if m < 0 else "R"
            j, w = only(f"{name}{L}", bones)(p.reshape(-1, 3))
            out.append({"p": p.reshape(-1, 3).astype(F), "n": nn.reshape(-1, 3).astype(F), "uv": np.stack([u0 + a * 0.5, b], -1).reshape(-1, 2).astype(F), "tri": tri, "joints": j, "weights": w, "look": "wing"})
    return join_glow(out)


def wing_sheet(size=1024):
    """Forewing on the left half, hindwing on the right: colour in linear light and coverage."""
    h, w = size, size * 2
    y, x = np.mgrid[0:h, 0:w].astype(F)
    rgb, alpha = np.zeros((h, w, 3), F), np.zeros((h, w), F)
    for k in (0, 1):
        sl = slice(k * size, (k + 1) * size)
        a, b = (x[:, sl] - k * size) / size, y[:, sl] / size
        p = np.stack([a.ravel(), b.ravel(), np.full(a.size, k * 3.0, F)], 1).astype(F)
        n1, n2 = fbm(p, 5, 4, 3).reshape(a.shape), fbm(p, 26, 4, 7).reshape(a.shape)
        edge = 0.012 * np.sin(b * 90) + 0.02 * noise(p, 16, 5).reshape(a.shape)
        if k == 0:
            top = 0.42 + 0.56 * np.sin(np.clip(a * 1.25, 0, 1.2) * 1.35) ** 0.7 - 0.25 * np.maximum(a - 0.75, 0)
            low = 0.42 - 0.38 * np.sin(np.clip(a, 0, 1) * 2.9) ** 0.8
            inside = np.minimum(np.minimum(top - b, b - low + edge), 0.985 - a + edge * 1.4 - 0.12 * np.abs(b - 0.72))
            eye = (0.66, 0.66)
        else:
            r = np.hypot((a - 0.42) / 0.55, (b - 0.52) / 0.46)
            inside = np.maximum((1 - r) * 0.45, np.minimum(0.07 - np.abs(b - 0.86 + a * 0.35), 0.4 - a)) + edge * 1.5
            eye = (0.5, 0.48)
        # veins fan out from the shoulder
        o = (0.0, 0.42 if k == 0 else 0.86)
        ang, rad = np.arctan2(b - o[1], a - o[0] + 0.06), np.hypot(a - o[0], b - o[1])
        vein = step(0.94, 1.0, np.cos(ang * 17 + 0.5 * n1)) * step(0.02, 0.2, rad)
        band = 0.5 + 0.5 * np.sin(rad * 26 + n1 * 4)
        col = mix(vec(0.2, 0.13, 0.075), vec(0.06, 0.038, 0.024), np.clip(band * 0.7 + n1 * 0.8 + 0.1, 0, 1)[..., None])
        col = mix(col, vec(0.36, 0.27, 0.16), (np.clip(n2 * 1.4 - 0.1, 0, 1) * 0.5)[..., None])
        d = np.hypot(a - eye[0], (b - eye[1]) * 1.12) + 0.004 * n2
        for rr, c in ((0.165, (0.015, 0.009, 0.007)), (0.135, (0.42, 0.24, 0.05)), (0.105, (0.03, 0.012, 0.01)), (0.092, (0.4, 0.03, 0.015)), (0.055, (0.006, 0.004, 0.004))):
            col = mix(col, vec(*c), step(rr + 0.008, rr - 0.004, d)[..., None])
        col = mix(col, vec(0.8, 0.76, 0.62), step(0.017, 0.011, np.hypot(a - eye[0] + 0.02, b - eye[1] - 0.022))[..., None])
        col = mix(col, vec(0.02, 0.013, 0.01), (vein * 0.65)[..., None])
        col = col * (0.45 + 0.55 * step(0.0, 0.05, inside))[..., None]
        tear = fbm(p, 9, 3, 21).reshape(a.shape) - 0.33 - 0.3 * step(0.25, 0.0, rad)
        alpha[:, sl] = step(-0.002, 0.003, np.minimum(inside, -tear * 0.2))
        rgb[:, sl] = col
    return rgb, alpha


SHOTS = [((0, 1.75, 0), (0.7, 1.9, 3.2), 45), ((0, Y + 0.06, 0.3), (0.12, Y + 0.05, 1.25), 55), ((0, Y, 0.2), (0.9, Y + 0.1, 0.95), 50), ((0, 1.75, 0), (-1.6, 2.1, -2.2), 45)]

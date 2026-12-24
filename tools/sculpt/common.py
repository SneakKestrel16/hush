"""Paint and rig helpers shared by the bodies."""

import math

import numpy as np

from anatomy import Frame, crumple
from shapes import F, box, cone, curve, ell, fbm, mix, noise, ridge, ring, step, threaded, tube, turn, vec


def dense(top, v, count):
    w = np.zeros((len(top), count), F)
    np.put_along_axis(w, top, v.astype(F), 1)
    return w


def top4(w):
    top = np.argsort(-w, 1)[:, :4]
    v = np.take_along_axis(w, top, 1)
    return top, v / np.maximum(v.sum(1, keepdims=True), 1e-6)


def jawed(top, v, q, f, bones, hi=-0.045, lo=-0.075):
    """The lower half of a face follows the jaw, however the solids were assigned."""
    order = list(bones)
    w = dense(top, v, len(order))
    head, jaw = order.index("head"), order.index("jaw")
    c = ((q - f.at) @ f.rot) / f.k
    both = w[:, head] + w[:, jaw]
    low = step(hi, lo, c[:, 1]) * step(-0.03, 0.02, c[:, 2])
    w[:, jaw], w[:, head] = both * low, both * (1 - low)
    return top4(w)


def only(bone, bones):
    j = list(bones).index(bone)

    def fn(q):
        t = np.zeros((len(q), 4), np.int64)
        t[:, 0] = j
        w = np.zeros((len(q), 4), F)
        w[:, 0] = 1
        return t, w

    return fn


def mask(names, who, *wanted):
    m = np.zeros(len(who), F)
    for n in wanted:
        if n in names:
            m[who == names.index(n)] = 1
    return m


def lay(rgb, colour, amount):
    """Paints a colour over, by a mask."""
    return mix(rgb, np.asarray(colour, F), np.clip(amount, 0, 1)[:, None])


def human(h=1.75, hip=0.95, chest=1.35, neck=1.5, head=1.63, back=-0.01):
    k = h / 1.75
    return {
        "root": (None, (0, hip * k, 0)), "spine": ("root", (0, (hip + 0.14) * k, back)), "chest": ("spine", (0, chest * k - 0.05, back)),
        "neck": ("chest", (0, neck * k, back)), "head": ("neck", (0, head * k - 0.06, 0.0)), "jaw": ("head", (0, head * k - 0.02, 0.03)),
    }


def limbs(side, a, b, ra, rb):
    return cone(a, b, ra, rb)


def folds(p, d, amount, freq=14, seed=0):
    return crumple(p, d, amount, freq, seed)


def sleeve(a, b, ra, rb, thick=0.004, wrinkle=0.006, freq=16, seed=0, open_=True):
    """Cloth round a limb from a to b, with wrinkles running round it."""
    a, b = vec(*a), vec(*b)
    d = b - a
    l = float(np.linalg.norm(d))
    d = d / l

    def f(p):
        t = (p - a) @ d
        q = p - a - t[:, None] * d
        r = ra + (rb - ra) * np.clip(t / l, 0, 1) + crumple(p, d, wrinkle, freq, seed) * (0.6 + 0.4 * np.clip(t / l, 0, 1))
        e = (np.sqrt(np.einsum("ij,ij->i", q, q)) - r) * 0.75
        if open_:
            e = np.abs(e) - thick
        return np.maximum(np.maximum(e, t - l), -0.02 - t).astype(F)

    return f


def cloth_paint(part, base, dark, seed=0, scale=7.0, edge=0.35, dirt=(0.03, 0.022, 0.016), dirt_top=0.6, dirt_amount=0.75):
    """Woven, worn cloth: stains, bright rubbed edges, grime in folds and towards the ground."""
    v = part.p
    t = np.clip(fbm(v, scale, 4, seed) * 1.4 + 0.45, 0, 1)
    rgb = mix(np.asarray(base, F), np.asarray(dark, F), t[:, None])
    rgb = lay(rgb, np.asarray(dark, F) * 0.35, np.clip(-part.broad, 0, 1) * 0.75)
    rgb = rgb * (1 + edge * np.clip(part.fine + part.broad * 0.4, -1, 1))[:, None]
    low = step(dirt_top, 0.0, v[:, 1] + 0.18 * fbm(v * vec(2, 0.6, 2), 5, 3, seed + 4))
    return lay(rgb, dirt, low * dirt_amount)


def skin_paint(part, base, dark, blood=(0.24, 0.1, 0.09), seed=0, blotch=0.4, vein=None):
    v = part.p
    tone = np.clip(fbm(v, 12, 4, seed + 1) * 1.4 + 0.42, 0, 1)
    rgb = mix(np.asarray(base, F), np.asarray(dark, F), tone[:, None])
    rgb = lay(rgb, blood, np.clip(fbm(v, 34, 3, seed + 9) * 1.2 - 0.05, 0, blotch))
    if vein is not None:
        rgb = lay(rgb, vein, step(0.9, 0.985, ridge(v, 13, 2, seed + 8)) * 0.5)
    return lay(rgb, np.asarray(dark, F) * 0.22, np.clip(-part.broad * 0.9 - part.fine * 0.4, 0, 1) * 0.75)


def straps(points, half=0.012, thick=0.003):
    """A flat band along points, lying on whatever is below it."""
    return curve([(*p, half) for p in points])

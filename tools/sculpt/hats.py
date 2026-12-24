"""What the players may wear. One atlas, one piece per hat; origin at the middle of the head, 0.17 below its crown."""

import numpy as np

from anatomy import crumple
from common import cloth_paint, lay, mask, only
from person import C0, head_shape
from shapes import F, Sculpt, box, cone, curve, ell, fbm, mix, noise, ring, step, tube, turn, vec
from studio import carve

FLAT = turn(np.pi / 2)


def snug(p, gap=0.007):
    """Follows the head it sits on."""
    return head_shape(p + vec(*C0)) - gap


def pieces():
    out = []

    def new(voxel=0.0016):
        s = Sculpt(f"hat{len(out)}", voxel)
        out.append(s)
        return s

    # 0 beanie: ribs, a turned-up edge and a pompom
    s = new()
    edge = lambda p: p[:, 1] - 0.1 + 0.25 * np.minimum(p[:, 2], 0)
    rib = lambda p: 0.0032 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 46)
    s.add(lambda p: np.maximum(np.abs(snug(p, 0.009) - rib(p)) - 0.0065, -edge(p)), "hat", 0, "tint")
    s.add(lambda p: np.maximum(np.abs(snug(p, 0.012) - rib(p) * 1.3) - 0.0095, np.abs(edge(p) - 0.018) - 0.022), "hat", 0.004, "tint")
    pom = ell((0, 0.225, -0.012), 0.036)
    s.add(lambda p: pom(p) - 0.007 * noise(p, 85, 3) - 0.004 * noise(p, 170, 5), "hat", 0.004, "wool")
    # 1 party hat
    s = new()
    s.add(tube([(0.103, 0.145), (0.052, 0.3), (0.006, 0.43)]), "hat", 0, "paper")
    s.add(ring((0, 0.147, 0), 0.103, 0.0052, FLAT), "hat", 0.002, "gold")
    for i in range(15):
        a = i * 0.4189
        s.add(curve([(0, 0.42, 0, 0.004), (np.cos(a) * 0.025, 0.452, np.sin(a) * 0.025, 0.0032), (np.cos(a) * 0.05, 0.44 + 0.012 * (i % 3), np.sin(a) * 0.05, 0.0022)], 5), "hat", 0.003, "gold")
    # 2 traffic cone
    s = new()
    s.add(box((0, 0.158, 0), (0.17, 0.013, 0.17), 0.011), "hat", 0, "rubber")
    s.add(tube([(0.125, 0.165), (0.108, 0.2), (0.032, 0.54), (0.028, 0.55)]), "hat", 0.012, "rubber")
    s.cut(tube([(0.018, 0.4), (0.018, 0.7)]), 0.003, "hole")
    for y, r in ((0.31, 0.083), (0.43, 0.0565)):
        s.add(tube([(r + 0.0108, y - 0.035), (r - 0.0048, y + 0.035)]), "hat", 0.001, "white")
    # 3 chef
    s = new()
    s.add(lambda p: tube([(0.143, 0.115), (0.146, 0.225)])(p) - 0.0022 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 40), "hat", 0, "linen")
    puff = ell((0, 0.31, 0), (0.205, 0.105, 0.2))
    s.add(lambda p: puff(p) - 0.022 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 11 + 3 * noise(p, 5, 2)) * step(0.4, 0.24, p[:, 1]) - 0.012 * noise(p, 13, 3), "hat", 0.03, "linen")
    # 4 top hat
    s = new()
    s.add(lambda p: tube([(0.142, 0.13), (0.134, 0.2), (0.134, 0.3), (0.149, 0.41)])(p) - 0.003 * noise(p, 14, 2), "hat", 0, "silk")
    s.add(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2]) - 0.235, np.abs(p[:, 1] - 0.13 - 3.4 * np.maximum(np.abs(p[:, 0]) - 0.13, 0) ** 2) - 0.003) - 0.003, "hat", 0.008, "silk")
    s.add(tube([(0.1445, 0.137), (0.1385, 0.182)]), "hat", 0, "ribbon")
    # 5 propeller cap (the blades are a separate piece)
    s = new()
    cap = lambda p: snug(p, 0.007)
    s.add(lambda p: np.maximum(np.abs(cap(p)) - 0.006, 0.088 - p[:, 1]), "hat", 0, "panels")
    s.add(lambda p: np.maximum(np.maximum(np.abs(np.hypot(p[:, 0] / 1.02, p[:, 2] - 0.08) - 0.0) - 0.165, np.abs(p[:, 1] - 0.098 + 0.9 * p[:, 0] ** 2) - 0.0025), 0.09 - p[:, 2]) - 0.0025, "hat", 0.006, "blue")
    s.add(cone((0, 0.19, 0), (0, 0.245, 0), 0.0065), "hat", 0.004, "gold")
    s.add(ell((0, 0.25, 0), 0.0125), "hat", 0.001, "red")
    # 6 pumpkin
    s = new(0.002)
    gourd = ell((0, 0.21, 0), (0.205, 0.145, 0.205))
    s.add(lambda p: gourd(p) + 0.022 * np.exp(-((np.mod(np.arctan2(p[:, 2], p[:, 0]) + 0.3, np.pi / 5) - np.pi / 10) ** 2) / 0.006) * step(0.0, 0.1, np.hypot(p[:, 0], p[:, 2])) + 0.05 * np.exp(-((np.hypot(p[:, 0], p[:, 2]) / 0.05) ** 2)) * (p[:, 1] > 0.2), "hat", 0, "pumpkin")
    s.cut(ell((0, 0.06, 0), (0.165, 0.09, 0.165)), 0.01, "flesh")
    s.add(curve([(0, 0.3, 0, 0.03), (0.004, 0.35, 0.004, 0.018), (0.02, 0.39, 0.012, 0.015), (0.045, 0.405, 0.02, 0.0165)], 8), "hat", 0.015, "stem")
    # 7 halo (glows by itself)
    s = new()
    s.add(ring((0, 0.33, 0), 0.15, 0.0135, FLAT), "hat", 0, "gold")
    # 8 crown
    s = new(0.0013)
    top = lambda p: 0.215 + 0.075 * np.abs(((np.arctan2(p[:, 2], p[:, 0]) * 7 / (2 * np.pi)) % 1) * 2 - 1) ** 1.3
    s.add(lambda p: np.maximum.reduce([np.abs(np.hypot(p[:, 0], p[:, 2]) - 0.142 - 0.12 * (p[:, 1] - 0.13)) - 0.0042, 0.125 - p[:, 1], (p[:, 1] - top(p)) * 0.6]), "hat", 0, "gold")
    for y, r in ((0.131, 0.1445), (0.178, 0.1505)):
        s.add(ring((0, y, 0), r, 0.0056, FLAT), "hat", 0.002, "gold")
    for i in range(7):
        a = (i + 0.0) * 2 * np.pi / 7
        d = np.array([np.cos(a), 0, np.sin(a)])
        s.add(ell(d * 0.1645 + (0, 0.297, 0), 0.0115), "hat", 0.002, "gold")
        s.add(ell(d * 0.1525 + (0, 0.155, 0), 0.0125), "hat", 0.001, "red" if i % 2 else "blue")
        s.add(ell(d * 0.158 + (0, 0.222, 0), (0.008, 0.014, 0.008)), "hat", 0.001, "red")
    # 9: the chicken, which has a file of its own. Then the blades of 5.
    s = Sculpt("blades", 0.0014)
    for m in (-1, 1):
        s.add(ell((m * 0.105, 0.256, 0), (0.105, 0.0045, 0.028), turn(m * 0.4)), "hat", 0.004, "red" if m < 0 else "yellow")
    out.append(s)
    return out


def build():
    bones = {"hat": (None, (0, 0, 0))}
    parts, weigh = [], {}
    box_ = lambda n: ((-0.26, 0.02, -0.26), (0.26, 0.6, 0.28))
    for s in pieces():
        q = carve(s, *box_(s.name), {"blades": 900, "hat7": 900, "hat0": 3800, "hat8": 3400}.get(s.name, 2400), 1.0, coarse=1.5)
        names, who = s.looks(q.p)
        M = lambda *n: mask(names, who, *n)
        v = q.p
        q.push(fbm(v, 45, 3, 3) * 0.0006).measure()
        a = np.arctan2(v[:, 2], v[:, 0])
        t = np.clip(fbm(v, 13, 4, 5) + 0.4 - q.broad * 0.3, 0, 1)[:, None]
        rgb = cloth_paint(q, (0.8, 0.8, 0.8), (0.52, 0.52, 0.5), 3, 14, 0.4)
        c = lambda hi, lo: mix(vec(*hi), vec(*lo), t)
        rgb = lay(rgb, c((0.6, 0.56, 0.47), (0.38, 0.34, 0.27)), M("wool", "linen"))
        stripe = step(-0.12, 0.12, np.sin(v[:, 1] * 60 + a * 2))[:, None]
        rgb = lay(rgb, mix(c((0.62, 0.045, 0.25), (0.35, 0.03, 0.14)), c((0.7, 0.5, 0.06), (0.42, 0.28, 0.04)), stripe), M("paper"))
        rgb = lay(rgb, c((0.75, 0.13, 0.012), (0.4, 0.07, 0.012)), M("rubber"))
        rgb = lay(rgb, c((0.62, 0.6, 0.54), (0.33, 0.31, 0.27)), M("white"))
        rgb = lay(rgb, c((0.028, 0.026, 0.03), (0.055, 0.048, 0.042)), M("silk"))
        rgb = lay(rgb, vec(0.2, 0.012, 0.018), M("ribbon"))
        rgb = lay(rgb, c((0.62, 0.4, 0.1), (0.24, 0.14, 0.04)), M("gold"))
        k = np.floor((a + np.pi) / (np.pi / 3)).astype(int) % 4
        pan = np.stack([vec(0.45, 0.03, 0.03), vec(0.6, 0.4, 0.04), vec(0.03, 0.12, 0.42), vec(0.04, 0.3, 0.08)])[k]
        rgb = lay(rgb, pan * (1 - 0.45 * t), M("panels"))
        rgb = lay(rgb, vec(0.03, 0.1, 0.4), M("blue"))
        rgb = lay(rgb, vec(0.5, 0.02, 0.025), M("red"))
        rgb = lay(rgb, vec(0.65, 0.42, 0.04), M("yellow"))
        rgb = lay(rgb, c((0.62, 0.2, 0.018), (0.3, 0.075, 0.012)), M("pumpkin"))
        rgb = lay(rgb, vec(0.6, 0.35, 0.08), M("flesh"))
        rgb = lay(rgb, c((0.13, 0.14, 0.05), (0.06, 0.05, 0.02)), M("stem"))
        rgb = lay(rgb, vec(0.02, 0.01, 0.008), M("hole"))
        gem = M("red", "blue") if s.name == "hat8" else 0 * t[:, 0]
        rough = 0.9 - 0.62 * M("gold") - 0.4 * M("silk") - 0.45 * M("pumpkin", "rubber", "red", "yellow") - 0.2 * M("paper", "ribbon", "white") - 0.35 * gem + 0.12 * t[:, 0]
        q.paint(rgb, rough, M("gold") * 0.95, 0, 0.8 * M("tint", "wool", "linen"))
        parts.append(q)
        weigh[s.name] = only("hat", bones)
    return bones, parts, weigh, [], {"hat0": lambda p: np.ones(len(p), F) * (p[:, 1] < 0.19)}


APART = {f"hat{i}": i for i in range(9)} | {"blades": 9}  # they all sit in the same spot
LOOKS = True  # every piece keeps its own name in the file
REACH = 0.003
SIZE = 1024
SHOTS = [((0, 0.25, 0), (0.3, 0.55, 1.1), 50)] * 4

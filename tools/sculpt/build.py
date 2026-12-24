"""Sculpts, bakes and writes the bodies in models/.

blender -b --factory-startup --python tools/sculpt/build.py -- mother [doll ...] [--look] [--size=2048] [--hair] [--wings]
--look only renders the heavy sculpt to shots/, which takes seconds instead of a minute.
"""

import importlib
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import numpy as np

import studio

args = sys.argv[sys.argv.index("--") + 1 :]
flags = [a for a in args if a.startswith("--")]
size = next((int(a.split("=")[1]) for a in flags if a.startswith("--size=")), 0)
SHOTS = HERE.parents[1] / "shots"

if "--hair" in flags:
    from anatomy import hair_sheet

    rgb, alpha = hair_sheet()
    studio.reset()
    studio.save("hair", rgb, alpha=alpha)

if "--wings" in flags:
    from moth import wing_sheet

    rgb, alpha = wing_sheet()
    studio.reset()
    studio.save("wing", rgb, srgb=True, alpha=alpha)

for name in (a for a in args if not a.startswith("--")):
    studio.reset()
    studio._material.clear()
    mod = importlib.import_module(name)
    bones, parts, weigh, extra, *tints = mod.build()
    texels = size or getattr(mod, "SIZE", 2048)
    tints = tints[0] if tints else {}
    studio.log(name, "sculpted", [(p.name, len(p.faces)) for p in parts])
    if "--look" in flags:
        obs = [p.high for p in parts]
        for q in extra:
            if q["look"].startswith("hair"):
                o = studio.to_mesh("ribbon", q["p"], q["tri"])
                c = q["look"].split("#")[1]
                rgb = np.array([(int(c[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)], np.float32)
                studio.set_attr(o, "rgb", np.broadcast_to(rgb, (len(q["p"]), 3)))
                studio.set_attr(o, "orm", np.broadcast_to(np.array([1, 0.5, 0], np.float32), (len(q["p"]), 3)))
                obs.append(o)
        studio.render(obs, mod.SHOTS, str(SHOTS / f"m-{name}"))
        studio.log("looked")
        continue
    for p in parts:
        p.light()
    studio.unwrap(parts, texels)
    studio.log(name, "unwrapped", [(p.name, len(p.low.data.polygons)) for p in parts])
    studio.bake(parts, name, texels, getattr(mod, "REACH", 0.005), apart=getattr(mod, "APART", {}))
    pieces = [studio.piece(p, weigh[p.name], p.name if getattr(mod, "LOOKS", False) else "atlas", bones, tints.get(p.name)) for p in parts]
    studio.write(name, pieces + extra, bones, getattr(mod, "EXTRA", None))

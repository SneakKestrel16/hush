# Models

Every body is sculpted by a Python script, painted, and baked in Blender onto a light mesh with a
skeleton. Nothing is downloaded or bought: the scripts in `tools/sculpt/` are the source, and the
files in `models/` are what they make.

## How a body is made

1. **Sculpt.** `shapes.py` describes solids as signed distances (round cones, ellipsoids, tubes,
   curves) that blend into each other. Each solid names the bone it follows and the look it has.
2. **Mesh.** Blender's own `openvdb` turns that into 0.1 to 2 million polygons at 0.8 to 2.8 mm.
3. **Paint.** Points are pushed for wrinkles and pores, then coloured from noise, height, and how
   hollow each spot is (`studio.Part`). Skin, cloth and hair recipes are in `anatomy.py` and `common.py`.
4. **Lighten and bake.** A coarser copy is reduced to a few thousand triangles, and Cycles bakes the
   heavy one onto it: normals, colour, roughness and metal, and soft shadow.
5. **Write.** `<name>.bin` holds geometry, skin weights and bones; three `.webp` files hold the maps.
   `src/bodies.js` reads them, `src/monsters.js` moves them.

The heaviest body has about 49,000 triangles including hair; players have about 30,000.

## Rebuild one

From Git Bash, with Blender 5.2 (it takes 20 s to 3 min per body on an RTX 5070):

```
"/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --python tools/sculpt/build.py -- mother
```

Add `--look` to only render four quick pictures into `shots/m-mother-*.png`. `--hair` and `--wings`
also repaint those two shared pictures.

## Add one

Write `tools/sculpt/<name>.py` with `build()`, returning bones, parts, a weight function per part and
extra ribbons. Optional: `SIZE` (texture width, 2048 unless set), `REACH` (how far a bake ray looks),
`APART` (parts that lie inside each other), `LOOKS` (keep parts as separate pieces). Then add its
movement to `src/monsters.js`, and its name to `always` there if every place needs it.

## Loading

The bodies every place needs are about 17 MB and load while people type their names. The resident of a
place is another 2 to 3 MB; the host's `soon` message makes everybody fetch it at the same time, and a
guest keeps the host's messages until it is there. `release()` frees residents of other places,
because each body takes about 60 MB of graphics memory (calculated from its texture sizes, not measured).

Traps are in [Gotchas](gotchas.md#models).

"""The Blender side: high meshes, light meshes, unwrapping, baking and writing the game's files."""

import json
import math
import struct
import time
from pathlib import Path

import bpy
import numpy as np

from shapes import F

OUT = Path(__file__).resolve().parents[2] / "models"
T0 = time.time()


def log(*a):
    print(f"[sculpt {time.time() - T0:6.1f}]", *a, flush=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            s.cycles.device = "GPU"
            break
        except TypeError:
            continue
    s.view_settings.view_transform = "Standard"
    return s


def to_mesh(name, points, faces, smooth=True):
    m = bpy.data.meshes.new(name)
    n = faces.shape[1]
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.astype(F).ravel())
    m.loops.add(len(faces) * n)
    m.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, len(faces) * n, n, dtype=np.int32))
    m.update(calc_edges=True)
    if smooth:
        m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    ob = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(ob)
    return ob


def points_of(ob):
    a = np.empty(len(ob.data.vertices) * 3, F)
    ob.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def normals_of(ob):
    a = np.empty(len(ob.data.vertices) * 3, F)
    ob.data.vertex_normals.foreach_get("vector", a)
    return a.reshape(-1, 3)


def cavity(points, faces, normals, rounds=(2, 12)):
    """Signed curvature at two scales: negative in creases, positive on edges. Roughly -1..1."""
    n = len(points)
    a = np.concatenate([faces[:, i] for i in range(faces.shape[1])])
    b = np.concatenate([faces[:, (i + 1) % faces.shape[1]] for i in range(faces.shape[1])])
    count = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
    edge = np.linalg.norm(points[a[:20000]] - points[b[:20000]], axis=1).mean()
    out, q = [], points.astype(np.float64)
    for i in range(max(rounds)):
        q = np.stack([(np.bincount(a, q[b, k], n) + np.bincount(b, q[a, k], n)) / count for k in range(3)], 1)
        if i + 1 in rounds:
            h = np.einsum("ij,ij->i", points - q, normals)
            out.append(np.clip(h / (edge * 0.22 * math.sqrt(i + 1)), -1, 1).astype(F))
    return out


def set_attr(ob, name, data):
    kind = "FLOAT_COLOR" if data.ndim == 2 else "FLOAT"
    a = ob.data.attributes.new(name, kind, "POINT")
    if data.ndim == 2:
        a.data.foreach_set("color", np.concatenate([data, np.ones((len(data), 1), F)], 1).astype(F).ravel())
    else:
        a.data.foreach_set("value", data.astype(F).ravel())


_material = {}


def high_material(mode):
    """Emits one painted attribute, or shades with fine bumps for the normal bake."""
    if mode in _material:
        return _material[mode]
    m = _material[mode] = bpy.data.materials.new(mode)
    if hasattr(m, "use_nodes"):
        m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    new, link = t.nodes.new, t.links.new
    out = new("ShaderNodeOutputMaterial")

    def attr(name):
        n = new("ShaderNodeAttribute")
        n.attribute_name = name
        return n

    if mode in ("rgb", "orm"):
        e = new("ShaderNodeEmission")
        link(attr(mode).outputs["Color"], e.inputs["Color"])
        link(e.outputs[0], out.inputs[0])
        return m
    pos = new("ShaderNodeNewGeometry")
    pores = new("ShaderNodeTexVoronoi")
    pores.inputs["Scale"].default_value = 620
    fibre = new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value = 900
    fibre.inputs["Detail"].default_value = 3
    link(pos.outputs["Position"], pores.inputs["Vector"])
    link(pos.outputs["Position"], fibre.inputs["Vector"])
    last = None
    for node, socket, name, dist in ((pores, "Distance", "pores", 0.0006), (fibre, "Factor", "fibre", 0.0009)):
        b = new("ShaderNodeBump")
        b.inputs["Distance"].default_value = dist
        source = node.outputs.get(socket) or node.outputs.get("Fac") or node.outputs[0]
        link(source, b.inputs["Height"])
        link(attr(name).outputs["Fac"], b.inputs["Strength"])
        if last:
            link(last.outputs[0], b.inputs["Normal"])
        last = b
    s = new("ShaderNodeBsdfPrincipled")
    link(last.outputs[0], s.inputs["Normal"])
    link(attr("rgb").outputs["Color"], s.inputs["Base Color"])
    split = new("ShaderNodeSeparateColor")
    link(attr("orm").outputs["Color"], split.inputs[0])
    link(split.outputs[1], s.inputs["Roughness"])
    link(split.outputs[2], s.inputs["Metallic"])
    link(s.outputs[0], out.inputs[0])
    return m


class Part:
    """One closed piece: its heavy mesh, its light mesh, its paint and its bone weights."""

    def __init__(self, name, points, faces, budget, texels=1.0, rough=None):
        self.name, self.budget, self.texels, self.rough = name, budget, texels, rough
        self.high = to_mesh(name + "_high", points, faces)
        self.p, self.faces = points, faces
        self.n = normals_of(self.high)
        self.low = None

    def push(self, height):
        """Moves the heavy surface along its normals, then refreshes them."""
        self.p = (self.p + self.n * np.asarray(height, F)[:, None]).astype(F)
        self.high.data.vertices.foreach_set("co", self.p.ravel())
        self.high.data.update()
        self.n = normals_of(self.high)
        return self

    def measure(self):
        self.fine, self.broad = cavity(self.p, self.faces, self.n)
        return self

    def paint(self, rgb, rough, metal=0.0, pores=0.0, fibre=0.0):
        n = len(self.p)
        full = lambda v: np.broadcast_to(np.asarray(v, F), (n,)).astype(F)
        rgb = np.broadcast_to(np.asarray(rgb, F), (n, 3))
        set_attr(self.high, "rgb", np.clip(rgb, 0, 1))
        set_attr(self.high, "orm", np.stack([np.ones(n, F), np.clip(full(rough), 0.03, 1), np.clip(full(metal), 0, 1)], 1))
        set_attr(self.high, "pores", full(pores))
        set_attr(self.high, "fibre", full(fibre))
        return self

    def light(self):
        p, q = self.rough or (self.p, self.faces)
        ob = self.low = to_mesh(self.name + "_low", p, q)
        for a in ("rgb", "orm", "pores", "fibre"):
            if a in ob.data.attributes:
                ob.data.attributes.remove(ob.data.attributes[a])
        tris = len(q) * (q.shape[1] - 2)
        if tris > self.budget:
            select(ob)
            mod = ob.modifiers.new("d", "DECIMATE")
            mod.ratio = self.budget / tris
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier="d")
        return self


def carve(sculpt, lo, hi, budget, texels=1.0, coarse=2.0):
    """Meshes a sculpt twice: finely to paint and bake from, coarsely to simplify."""
    heavy = sculpt.mesh(lo, hi)
    return Part(sculpt.name, *heavy, budget, texels, sculpt.mesh(lo, hi, coarse) if coarse > 1 else None)


def select(*obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]


def aim(cam, at, frm):
    from mathutils import Vector

    d = Vector(at) - Vector(frm)
    cam.location = frm
    # the game's up is y
    z = -d.normalized()
    x = Vector((0, 1, 0)).cross(z).normalized()
    y = z.cross(x)
    from mathutils import Matrix

    cam.matrix_world = Matrix.Translation(frm) @ Matrix((x, y, z)).transposed().to_4x4()


def render(obs, shots, path, size=(700, 900), samples=48):
    """Quick look: (target, camera position, lens) per shot, side by side in one file each."""
    s = bpy.context.scene
    for o in bpy.data.objects:
        o.hide_render = o not in obs
    for o in obs:
        o.data.materials.clear()
        o.data.materials.append(high_material("shade"))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.clip_start = 0.01
    bpy.context.collection.objects.link(cam)
    s.camera = cam
    lights = []
    for pos, power, col, r in (((1.4, 3.4, 2.6), 90, (1, 0.93, 0.82), 0.3), ((-2.4, 1.6, 1.0), 26, (0.5, 0.65, 1), 0.8), ((0.6, 2.6, -2.6), 60, (0.7, 0.8, 1), 0.5)):
        l = bpy.data.lights.new("l", "POINT")
        l.energy, l.color, l.shadow_soft_size = power, col, r
        o = bpy.data.objects.new("l", l)
        o.location = pos
        bpy.context.collection.objects.link(o)
        lights.append(o)
    w = s.world or bpy.data.worlds.new("w")
    s.world = w
    w.color = (0.02, 0.022, 0.028)
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = size
    s.render.image_settings.file_format = "PNG"
    for i, (at, frm, lens) in enumerate(shots):
        cam.data.lens = lens
        aim(cam, at, frm)
        s.render.filepath = f"{path}-{i}.png"
        bpy.ops.render.render(write_still=True)
    for o in (*lights, cam):
        bpy.data.objects.remove(o)


def unwrap(parts, size):
    """One shared atlas. A part's `texels` says how much sharper than the rest it should be."""
    for p in parts:
        select(p.low)
        if p.low.data.uv_layers:
            continue
        p.low.data.uv_layers.new(name="uv")
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.6, correct_aspect=True)
        bpy.ops.object.mode_set(mode="OBJECT")
    # equal density first, then the wanted extra
    for p in parts:
        me = p.low.data
        uv = np.empty(len(me.loops) * 2, F)
        me.uv_layers[0].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2)
        tri = np.array([poly.loop_indices[:3] for poly in me.polygons])
        a, b, c = (uv[tri[:, i]] for i in range(3))
        flat = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])).sum() / 2
        area = sum(poly.area for poly in me.polygons)
        uv *= math.sqrt(area / max(flat, 1e-9)) * p.texels
        me.uv_layers[0].data.foreach_set("uv", uv.ravel())
    select(*[p.low for p in parts])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, shape_method="AABB", margin_method="FRACTION", margin=3.0 / size, scale=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(parts, name, size, reach=0.005, ao=0.25, apart={}):
    """apart: which parts to move aside (part name to number of steps), so that they cannot paint each other."""
    s = bpy.context.scene
    s.render.bake.use_selected_to_active = True
    s.render.bake.margin = max(4, size // 170)
    s.render.bake.use_clear = False
    s.cycles.use_denoising = False
    for o in bpy.data.objects:
        o.hide_render = True
    for p in parts:
        p.high.hide_render = False
    target = bpy.data.materials.new("target")
    if hasattr(target, "use_nodes"):
        target.use_nodes = True
    slot = target.node_tree.nodes.new("ShaderNodeTexImage")
    target.node_tree.nodes.active = slot
    # one light body against every heavy piece: far fewer trips to the graphics card
    whole = []
    for p in parts:
        o = p.low.copy()
        o.data = p.low.data.copy()
        bpy.context.collection.objects.link(o)
        p.high.location.x = o.location.x = apart.get(p.name, 0) * 3.0
        o.data.materials.clear()
        o.data.materials.append(target)
        whole.append(o)
    bpy.context.view_layer.update()
    select(*whole)
    if len(whole) > 1:
        bpy.ops.object.join()
    low = bpy.context.view_layer.objects.active
    low.hide_render = False
    images = {}
    for key, mode, kind, samples in (("n", "shade", "NORMAL", 8), ("c", "rgb", "EMIT", 6), ("o", "orm", "EMIT", 4), ("a", "shade", "AO", 48)):
        img = images[key] = bpy.data.images.new(f"{name}_{key}", size, size, float_buffer=True, alpha=False)
        img.colorspace_settings.name = "Non-Color"
        img.generated_color = (0.5, 0.5, 1, 1) if key == "n" else (1, 1, 1, 1) if key == "a" else (0, 0, 0, 1)
        slot.image = img
        s.cycles.samples = samples
        for p in parts:
            p.high.data.materials.clear()
            p.high.data.materials.append(high_material(mode))
        if s.world is None:
            s.world = bpy.data.worlds.new("w")
        s.world.light_settings.distance = ao
        select(*[p.high for p in parts], low)
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=reach, max_ray_distance=reach * 2.4, margin=s.render.bake.margin, use_clear=False)
        log(name, "baked", key)
    bpy.data.objects.remove(low)
    get = lambda k: np.array(images[k].pixels[:], F).reshape(size, size, 4)[..., :3]
    colour, orm, shade = get("c"), get("o"), get("a")[..., :1]
    orm[..., 0:1] = shade
    save(name + "_c", colour * (0.55 + 0.45 * shade), srgb=True)
    save(name + "_n", get("n"))
    save(name + "_o", orm, quality=80)


def save(name, rgb, srgb=False, quality=88, alpha=None):
    """Writes a WebP straight from numbers. Colours are painted in linear light."""
    h, w = rgb.shape[:2]
    if srgb:
        rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.maximum(rgb, 1e-6), 1 / 2.4) - 0.055)
    a = np.ones((h, w, 1), F) if alpha is None else alpha[..., None]
    img = bpy.data.images.new(name + "_out", w, h, alpha=alpha is not None)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(np.concatenate([np.clip(rgb, 0, 1), a], 2).astype(F).ravel())
    OUT.mkdir(exist_ok=True)
    img.filepath_raw = str(OUT / f"{name}.webp")
    img.file_format = "WEBP"
    img.save(quality=quality)


def write(name, pieces, bones, extra=None):
    """pieces: list of dicts p, n, uv, tri, joints, weights, look. One file, read by src/bodies.js."""
    blob, views = bytearray(), []

    def put(a):
        while len(blob) % 4:
            blob.append(0)
        views.append([len(blob), a.size])
        blob.extend(a.tobytes())
        return len(views) - 1

    # everything on the one atlas becomes one draw call
    atlas = [q for q in pieces if q["look"] == "atlas"]
    if len(atlas) > 1:
        base = np.cumsum([0] + [len(q["p"]) for q in atlas])
        whole = {k: np.concatenate([q[k] for q in atlas]) for k in ("p", "n", "uv", "joints", "weights")}
        whole |= {"tri": np.concatenate([q["tri"] + b for q, b in zip(atlas, base)]), "look": "atlas"}
        if any("tint" in q for q in atlas):
            whole["tint"] = np.concatenate([q.get("tint", np.zeros(len(q["p"]), F)) for q in atlas])
        pieces = [whole] + [q for q in pieces if q["look"] != "atlas"]
    out = []
    for q in pieces:
        lo, hi = q["p"].min(0), q["p"].max(0)
        span = np.maximum(hi - lo, 1e-6)
        out.append({
            "look": q["look"], "lo": [round(float(v), 5) for v in lo], "span": [round(float(v), 5) for v in span],
            "p": put(np.round((q["p"] - lo) / span * 65535).astype(np.uint16)),
            "n": put(np.round(np.clip(q["n"], -1, 1) * 127).astype(np.int8)),
            "uv": put(np.round(np.clip(q["uv"], 0, 1) * 65535).astype(np.uint16)),
            "j": put(q["joints"].astype(np.uint8)), "w": put(np.round(q["weights"] * 255).astype(np.uint8)),
            "tri": put(q["tri"].astype(np.uint16 if len(q["p"]) < 65536 else np.uint32).ravel()), "wide": len(q["p"]) >= 65536,
            **({"tint": put(np.round(q["tint"] * 255).astype(np.uint8))} if "tint" in q else {}),
        })
    order = list(bones)
    head = {"bones": [[b, order.index(bones[b][0]) if bones[b][0] else -1, *[round(float(v), 5) for v in bones[b][1]]] for b in order], "pieces": out, "views": views, **(extra or {})}
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    OUT.mkdir(exist_ok=True)
    (OUT / f"{name}.bin").write_bytes(struct.pack("<I", len(text)) + text + bytes(blob))
    log(name, "wrote", sum(len(q["tri"]) for q in pieces), "triangles", round((len(blob) + len(text)) / 1024), "KB")


def piece(part, weights, look, bones, tint=None):
    """Splits the light mesh at its texture seams and gathers what the game needs."""
    me = part.low.data
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("loops", tri)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", vi)
    uv = np.empty(len(me.loops) * 2, F)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    key = np.concatenate([vi[:, None], np.round(uv * 65535).astype(np.int64)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = vi[first]
    p, n = points_of(part.low)[v], normals_of(part.low)[v]
    joints, w = weights(p)
    q = {"p": p, "n": n, "uv": uv[first], "tri": back.ravel()[tri].reshape(-1, 3), "joints": joints, "weights": w, "look": look}
    if tint is not None:
        q["tint"] = tint(p)
    return q

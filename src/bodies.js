// Loads the sculpted bodies in models/ (made by tools/sculpt) and gives them skeletons.
import * as THREE from '../vendor/three.module.js';

const cache = new Map(), BASE = new URL('../models/', import.meta.url).href;
const DIM = new THREE.Color().setScalar(0.7); // pale faces would burn out in a torch beam
let hair = null, wing = null;

const picture = async (file, srgb) => {
  const blob = await fetchOk(file, 'blob');
  const t = new THREE.Texture(await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  t.flipY = false; // the bitmap is turned already
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};
export const progress = { done: 0, total: 0 }; // files, for the loading text
async function fetchOk(file, kind, tries = 3) {
  progress.total++;
  for (;;) {
    try {
      const r = await fetch(BASE + file);
      if (r.ok) { const v = await r[kind](); progress.done++; return v; }
      throw new Error(`${file}: ${r.status}`);
    } catch (e) { if (!--tries) { progress.total--; throw e; } await new Promise((ok) => setTimeout(ok, 600)); }
  }
}

function geometry(buffer, q, views, base) {
  const g = new THREE.BufferGeometry(), at = (i, Type) => new Type(buffer, base + views[i][0], views[i][1]);
  const raw = at(q.p, Uint16Array), p = new Float32Array(raw.length);
  for (let i = 0; i < p.length; i++) p[i] = q.lo[i % 3] + (raw[i] / 65535) * q.span[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(at(q.n, Int8Array), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(at(q.uv, Uint16Array), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(at(q.j, Uint8Array), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(at(q.w, Uint8Array), 4, true));
  g.setIndex(new THREE.BufferAttribute(at(q.tri, q.wide ? Uint32Array : Uint16Array), 1));
  if (q.tint !== undefined) g.userData.tint = at(q.tint, Uint8Array);
  g.userData.keep = true; // shared by every copy of this body
  return g;
}

// Skin lets some light through: the edge of the shadow glows a little instead of turning black.
function alive(m, amount) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Skin(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
        RE_Direct_Physical(l, p, n, v, cn, m, r);
        float d = dot(n, l.direction), soft = max(0., (d + .45) / 1.45) - max(0., d);
        r.directDiffuse += l.color * m.diffuseColor * vec3(1., .32, .22) * soft * ${amount.toFixed(2)} * RECIPROCAL_PI;
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Skin`);
  };
  m.customProgramCacheKey = () => `skin${amount}`;
  return m;
}

const KEEP = (m) => { m.userData.keep = true; return m; };

async function load(name) {
  hair ??= picture('hair.webp');
  if (name === 'moth') wing ??= picture('wing.webp', true);
  const [file, map, normalMap, orm, lock, sheet] = await Promise.all([
    fetchOk(`${name}.bin`, 'arrayBuffer'), picture(`${name}_c.webp`, true), picture(`${name}_n.webp`), picture(`${name}_o.webp`), hair, wing,
  ]);
  const size = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
  const atlas = KEEP(alive(new THREE.MeshStandardMaterial({ color: DIM, map, normalMap, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: 1, metalness: 1, vertexColors: head.pieces.some((q) => q.tint !== undefined) }), head.soft ?? 0.8));
  const looks = new Map([['atlas', atlas]]);
  const pieces = head.pieces.map((q) => {
    if (!looks.has(q.look)) {
      const [kind, colour] = q.look.split(':');
      looks.set(q.look, kind === 'wing' ? KEEP(new THREE.MeshStandardMaterial({ color: DIM, map: sheet, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 })) : !colour ? atlas : KEEP(kind === 'hair'
        ? new THREE.MeshStandardMaterial({ map: lock, color: colour, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.5 })
        : new THREE.MeshStandardMaterial({ color: '#000000', emissive: colour, emissiveIntensity: 2.2 })));
    }
    return { geometry: geometry(file, q, head.views, 4 + size), material: looks.get(q.look), hair: q.look.startsWith('hair'), look: q.look };
  });
  if (atlas.vertexColors) for (const q of pieces) if (q.material === atlas && !q.geometry.userData.tint) q.geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(q.geometry.attributes.position.count * 3).fill(255), 3, true));
  // One generous ball round the whole body, whatever its pose, so that the graphics card can skip it when it is out of sight.
  const lo = [0, 1, 2].map((i) => Math.min(...head.pieces.map((q) => q.lo[i]))), hi = [0, 1, 2].map((i) => Math.max(...head.pieces.map((q) => q.lo[i] + q.span[i])));
  const a = new THREE.Vector3(...lo), b = new THREE.Vector3(...hi), reach = new THREE.Sphere(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) * 0.75);
  return { name, bones: head.bones, pieces, reach };
}

export const ready = (names) => Promise.all(names.map((n) => {
  if (!cache.has(n)) {
    const p = load(n).then((v) => (p.value = v), (e) => { cache.delete(n); throw e; });
    cache.set(n, p);
  }
  return cache.get(n);
}));

// Gives back the memory of bodies this place does not need.
export function release(names) {
  for (const n of names) {
    const made = cache.get(n)?.value;
    if (!made) continue;
    cache.delete(n);
    for (const q of made.pieces) {
      q.geometry.dispose();
      for (const k of ['map', 'normalMap', 'roughnessMap']) if (!q.look.startsWith('hair') && q.material[k]?.image?.close) { q.material[k].dispose(); q.material[k].image.close(); }
      q.material.dispose();
    }
  }
}

const dyed = new Map(); // geometry with a player's colour in it, by body and colour
function dye(body, i, colour) {
  const id = `${body.name}|${i}|${colour}`, g = body.pieces[i].geometry;
  if (!dyed.has(id)) {
    const c = new THREE.Color(colour), t = g.userData.tint, a = new Float32Array(t.length * 3), copy = new THREE.BufferGeometry();
    for (let k = 0; k < t.length; k++) { const w = t[k] / 255; a[k * 3] = 1 + (c.r - 1) * w; a[k * 3 + 1] = 1 + (c.g - 1) * w; a[k * 3 + 2] = 1 + (c.b - 1) * w; }
    for (const k in g.attributes) copy.setAttribute(k, g.attributes[k]);
    copy.setIndex(g.index);
    copy.setAttribute('color', new THREE.BufferAttribute(a, 3));
    copy.userData.keep = true;
    dyed.set(id, copy);
  }
  return dyed.get(id);
}

// A body you can pose. Every bone rests unturned, so x is always sideways, y up and z forward.
export function body(name, colour = '#ffffff') {
  const made = cache.get(name)?.value;
  if (!made) throw new Error(`the body "${name}" is not loaded yet`);
  const root = new THREE.Group(), rig = new THREE.Group(), b = {}, at = {}, list = [];
  for (const [id, parent, x, y, z] of made.bones) {
    const bone = new THREE.Bone(), up = list[parent];
    bone.position.set(x, y, z);
    at[id] = bone.position.clone();
    if (up) { bone.position.sub(at[up.name]); up.add(bone); } else rig.add(bone);
    bone.name = id;
    bone.userData.rest = bone.position.clone();
    list.push(b[id] = bone);
  }
  root.add(rig);
  root.userData.head = b.head;
  root.userData.headAt = at.head;
  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  made.pieces.forEach((q, i) => {
    const m = new THREE.SkinnedMesh(q.geometry.userData.tint ? dye(made, i, colour) : q.geometry, q.material);
    m.bind(skeleton, new THREE.Matrix4());
    m.castShadow = true;
    m.receiveShadow = !q.hair;
    m.boundingSphere = made.reach;
    rig.add(m);
  });
  const set = (id, x = 0, y = 0, z = 0) => b[id].rotation.set(x, y, z);
  return {
    root, rig, b, at, set,
    // Arms rest `lean` away from the body. down 0 hangs, forward 1.57 points ahead, out lifts sideways.
    arm(s, lean, forward, out = 0, elbow = 0, twist = 0) {
      const L = s < 0 ? 'L' : 'R', a = lean;
      b[`arm${L}`].rotation.set(-forward, 0, s * (out - a));
      b[`fore${L}`].quaternion.setFromAxisAngle(AXIS.set(Math.cos(a), s * Math.sin(a), 0), -elbow);
      if (twist) b[`fore${L}`].quaternion.multiply(TURN.setFromAxisAngle(AXIS.set(s * Math.sin(a), -Math.cos(a), 0), s * twist));
    },
    // How far each finger closes, 0 to about 1.4.
    grip(s, v, wave = 0, t = 0) {
      const L = s < 0 ? 'L' : 'R';
      for (let i = 0; i < 5; i++) {
        const c = v + wave * Math.sin(t + i * 1.3);
        if (!b[`f${i}a${L}`]) return;
        b[`f${i}a${L}`].rotation.z = -s * c * (i === 4 ? 0.45 : 0.8);
        b[`f${i}b${L}`].rotation.z = -s * c * (i === 4 ? 0.6 : 1.1);
      }
    },
    step(s, swing, lift = 0) {
      const L = s < 0 ? 'L' : 'R';
      b[`leg${L}`].rotation.x = -swing - lift * 0.5;
      b[`shin${L}`].rotation.x = lift;
      b[`foot${L}`].rotation.x = Math.max(-0.4, swing * 0.4 - lift * 0.4);
    },
    move(id, x = 0, y = 0, z = 0) { const r = b[id].userData.rest; b[id].position.set(r.x + x, r.y + y, r.z + z); },
  };
}
// One stiff piece of a body, such as a single hat.
export function piece(name, look, colour = '#ffffff') {
  const made = cache.get(name).value, i = made.pieces.findIndex((q) => q.look === look), q = made.pieces[i];
  const m = new THREE.Mesh(q.geometry.userData.tint ? dye(made, i, colour) : q.geometry, q.material);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const AXIS = new THREE.Vector3(), TURN = new THREE.Quaternion();

// Draws a round: the house, everyone in it, the lights and the picture on the screen.
import * as THREE from '../vendor/three.module.js';
import { N, CELL, T, STUB, DIRS, SYMBOLS, rng, dist, centre } from './level.js';
import { body } from './bodies.js';
import * as M from './monsters.js';
import * as P from './props.js';
import * as X from './surfaces.js';

const SIZE = N * CELL;
const LINES = [480, 800, 1080]; // rows of pixels per picture setting
const STEPS = [360, 480, 620, 800, 1080]; // what 'automatic' may pick
const START = 3;
const RULES = ['SHE HEARS YOU', 'SHH', 'DO NOT RUN', 'IT ONLY MOVES WHEN YOU BLINK', 'KEEP LOOKING AT IT', 'SHE HAS NO EYES', 'SHE LIKES THE CHICKEN',
  'LIGHTS OUT WHEN YOU HEAR WINGS', 'NOISE MAKES HER DEAF', 'NIBBLES TOOK IT', 'SALT', 'FEED THE WELL'];

// These turn to face you, but only while you are not looking.
const WATCHERS = ['gnome', 'jack', 'statue'];

const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// Collects shaded quads and turns them into one mesh. The shading darkens corners like real rooms.
class Sheet {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  quad(o, u, v, n, nu, nv, uv, light) {
    const base = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv, l = light(a, b);
      this.pos.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b);
      this.nor.push(...n); this.uv.push(...uv(a, b)); this.col.push(l, l, l);
      if (i < nu && j < nv) { const k = base + j * (nu + 1) + i; this.idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

// Hundreds of small parts become one mesh per material.
function bake(group) {
  group.updateMatrixWorld(true);
  const piles = new Map();
  group.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (!piles.has(m.material)) piles.set(m.material, []);
    piles.get(m.material).push(g);
    m.geometry.dispose();
  });
  const out = new THREE.Group();
  for (const [material, list] of piles) {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const all = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0));
      let at = 0;
      for (const q of list) { all.set(q.attributes[name].array, at); at += q.attributes[name].array.length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    list.forEach((q) => q.dispose());
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    out.add(m);
  }
  return out;
}

export class World {
  constructor(canvas, quality = 1) {
    this.quality = quality;
    Object.assign(this, { step: START, roof: STEPS.length - 1, frames: [] });
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#010203');
    this.scene.fog = new THREE.FogExp2('#010203', 0.05);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.ambient = new THREE.HemisphereLight('#7d93b8', '#2a221c', 0.45);
    this.scene.add(this.ambient);

    // The number of lights never changes: adding one would recompile every shader mid-chase.
    this.torch = this.spot(2048);
    this.torch.position.set(0.2, -0.12, -0.1);
    this.torch.map = X.cookie();
    this.torch.target.position.set(0, -0.05, -5);
    this.camera.add(this.torch, this.torch.target);
    this.beams = Array.from({ length: 5 }, () => { const s = this.spot(512); this.scene.add(s, s.target); return s; });
    this.lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffb061', 0, 10, 2); this.scene.add(l); return l; });

    this.scares = {}; // whole bodies, held up to your face
    this.scareLight = new THREE.PointLight('#ffe9d8', 0, 3, 2);
    this.scareLight.position.set(0.12, -0.25, 0);
    this.camera.add(this.scareLight);
    this.buildDust();
    this.omens = ['#ff2a18', '#dfe8ff', '#ff9a3a', '#7dff5a', '#d060ff'].map((color) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.halo(), color, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); m.visible = false; this.scene.add(m); return m; });
    this.moon = new THREE.DirectionalLight('#a9c0ee', 0);
    this.moon.position.set(6, 9, -4);
    this.scene.add(this.moon);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(52, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshBasicMaterial({ map: X.sky(), side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -1;
    this.sky.visible = false;
    this.scene.add(this.sky);
    this.buildRain();

    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
    this.post = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, t: { value: 0 }, glow: { value: null }, high: { value: 0 }, fear: { value: 0 }, dead: { value: 0 }, bright: { value: 1 }, red: { value: 0 }, black: { value: 0 } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        varying vec2 u; uniform sampler2D map; uniform sampler2D glow; uniform float t, fear, high, dead, bright, red, black;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 d = u - .5;
          vec2 p = u + d * dot(d, d) * (.06 + fear * .1);
          p.x += sin(p.y * 9. + t * 3.) * .003 * fear;
          vec2 ca = d * (.004 + fear * .014);
          vec3 c = vec3(texture2D(map, p + ca).r, texture2D(map, p).g, texture2D(map, p - ca).b);
          c += texture2D(glow, p).rgb * .4;
          c *= 1.3 * bright;
          c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); // filmic curve: soft highlights, deep blacks
          c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
          c = mix(c, c * vec3(.9, 1.02, 1.08), 1. - smoothstep(0., .45, c.g)); // cold shadows
          c.rb += high * .05;
          float grey = dot(c, vec3(.3, .59, .11));
          c = mix(c, vec3(.55, .8, 1.) * grey, dead * .85);
          c += (hash(floor(u * vec2(960., 540.)) + fract(t) * 61.) - .5) * (.045 + fear * .06);
          c *= 1. - dot(d, d) * (1.1 + fear * 1.3);
          c = mix(c, vec3(.45, 0., 0.) * (grey + .25), red);
          gl_FragColor = vec4(c * (1. - black), 1.);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.screen = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    quad.frustumCulled = false;
    this.screen.add(quad);
    this.flat = new THREE.Camera();
    this.quad = quad;
    const small = { type: THREE.HalfFloatType, depthBuffer: false };
    this.halo = [new THREE.WebGLRenderTarget(16, 16, small), new THREE.WebGLRenderTarget(16, 16, small)];
    this.blur = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, by: { value: new THREE.Vector2() }, cut: { value: 0 } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D map; uniform vec2 by; uniform float cut;
        void main() {
          vec3 c = vec3(0.);
          float sum = 0.;
          for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); c += min(max(texture2D(map, u + by * float(i)).rgb - cut, 0.), 6.) * w; sum += w; }
          gl_FragColor = vec4(c / sum, 1.);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.post.uniforms.glow.value = this.halo[1].texture;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  // What you hold: a torch on the right, whatever you found on the left.
  buildHands(colour = '#8c8468') {
    const { root, b } = body('grip', colour), hands = this.hands = root;
    const right = this.right = b.right, left = this.left = b.left;
    this.heldThings = Object.fromEntries(['camera', 'salt', 'music', 'pills'].map((k) => { const m = P.item(k); m.visible = false; m.rotation.y = Math.PI + 0.4; m.scale.setScalar(0.5); left.add(m); return [k, m]; }));
    hands.traverse((m) => { m.castShadow = false; if (m.isMesh) m.material = X.inHand(m.material); });
    this.camera.add(hands);
  }

  // Motes that only show where the torch falls: air you can see.
  buildDust() {
    const n = 700, pos = new Float32Array(n * 3).map(() => Math.random() * 9);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { cam: { value: new THREE.Vector3() }, t: { value: 0 }, lit: { value: 0 }, px: { value: 1 } },
      vertexShader: `uniform vec3 cam; uniform float t, px; varying float a;
        void main() {
          vec3 p = mod(position + vec3(sin(t * .2 + position.y), t * .05, cos(t * .17 + position.x)) * .5 - cam, 9.) - 4.5;
          vec4 v = viewMatrix * vec4(p + cam, 1.);
          float d = length(v.xyz), c = -v.z / d;
          a = smoothstep(.86, .97, c) * smoothstep(.3, .9, d) / (.6 + d * d * .3);
          gl_Position = projectionMatrix * v;
          gl_PointSize = px * (1. + position.x * .12) / max(.4, d);
        }`,
      fragmentShader: 'uniform float lit; varying float a; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vec3(1., .93, .8) * a * lit * (1. - r * 2.), 1.); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  buildRain() {
    const n = 900, pos = [], end = [];
    for (let i = 0; i < n; i++) { const p = [Math.random() * 14, Math.random() * 9, Math.random() * 14]; pos.push(...p, ...p); end.push(0, 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: { cam: { value: new THREE.Vector3() }, t: { value: 0 }, lit: { value: 0 } },
      vertexShader: `uniform vec3 cam; uniform float t; attribute float end; varying float a;
        void main() {
          vec3 size = vec3(14., 9., 14.), p = mod(position - vec3(t * .6, t * 11., 0.) - cam, size) - size * .5;
          p += vec3(.012, .24, 0.) * end;
          a = smoothstep(7., 2., length(p.xz));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + cam, 1.);
        }`,
      fragmentShader: 'uniform float lit; varying float a; void main() { gl_FragColor = vec4(vec3(.75, .85, 1.) * a * lit, 1.); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  spot(size) {
    const s = new THREE.SpotLight('#fff2d6', 0, 30, 0.68, 0.5, 2);
    s.castShadow = true;
    s.shadow.mapSize.set(size, size);
    s.shadow.camera.near = 0.15;
    s.shadow.bias = -0.002;
    s.shadow.normalBias = 0.02;
    s.shadow.needsUpdate = true; // draw the map once even if the light starts switched off
    return s;
  }

  // Automatic picture: fewer pixels when frames come late, more when there is room.
  pace(ms) {
    if (this.quality >= 0 || ms > 250) return; // a long gap is a hidden tab, not a slow card
    const f = this.frames; f.push(ms);
    if (f.length < 100) return;
    const typical = f.sort((a, b) => a - b)[60];
    f.length = 0;
    let to = this.step;
    if (typical > 21 && to > 0) this.roof = --to; else if (typical < 17.5 && to < this.roof) to++;
    if (to !== this.step) { this.step = to; this.resize(); }
  }

  resize() {
    const w = innerWidth, h = Math.max(1, innerHeight);
    this.gl.setSize(w, h, false);
    const lines = Math.min(LINES[this.quality] ?? STEPS[this.step], Math.max(h, 360)), wide = Math.round((lines * w) / h);
    this.target.setSize(wide, lines);
    for (const q of this.halo) q.setSize(Math.ceil(wide / 4), Math.ceil(lines / 4));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  build(level, roster, own) {
    this.clear();
    this.level = level;
    const r = rng(level.seed ^ 0x5bd1e995);
    const house = this.house = new THREE.Group();
    this.actors = new THREE.Group();
    this.scene.add(house, this.actors);

    const foggy = level.night === 'fog';
    this.scene.fog.density = foggy ? 0.17 : level.spec.fog;
    for (const c of [this.scene.fog.color, this.scene.background]) c.set(foggy ? '#0a0e11' : level.spec.air);

    const spec = this.spec = level.spec;
    this.ambient.color.set(spec.ambient[0]);
    this.ambient.groundColor.set(spec.ambient[1]);
    this.sky.visible = this.rain.visible = !!spec.open;
    this.shell();

    const put = (obj, p, y = 0) => { obj.position.set(p.x, y, p.z); obj.rotation.y = p.yaw; house.add(obj); return obj; };
    const still = new THREE.Group(), stand = (p, kind = p.kind) => { const m = P.prop(kind, p.v ?? 0); m.position.set(p.x, 0, p.z); m.rotation.y = p.yaw; still.add(m); };
    this.paintings = [];
    this.watchers = [];
    for (const p of level.props) {
      if (WATCHERS.includes(p.kind)) { this.watchers.push(put(bake(P.prop(p.kind, p.v)), p)); continue; }
      if (p.kind !== 'painting') { stand(p); continue; }
      const seed = Math.floor(p.v * 1e6);
      const maps = [X.portrait(rng(seed), false), X.portrait(rng(seed), true)];
      const m = put(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.95), new THREE.MeshStandardMaterial({ map: maps[0], roughness: 0.35 })), p, 1.65);
      this.paintings.push({ m, maps, wrong: false });
    }
    [...level.closets, ...level.toys, ...level.rites.flatMap((q) => q.at)].forEach((p) => stand(p));
    this.rides = [];
    for (const p of level.centres) if (p.kind === 'carousel') this.rides.push(put(bake(P.prop(p.kind, p.v)), p)); else stand(p);

    // Nursery: a rug and one little bed for each doll.
    this.cots = level.dolls.map((_, i) => {
      const cot = P.prop('bed', 1);
      cot.scale.setScalar(0.62);
      cot.position.set(1.4 + i * ((CELL * 3 - 2.8) / Math.max(1, level.dolls.length - 1)), 0, 0.75);
      still.add(cot);
      return cot.position.clone();
    });
    house.add(bake(still));

    // Parts of the rites that change.
    this.bells = [];
    this.flames = [];
    level.rites.forEach((q, i) => q.at.forEach((p, k) => {
      if (q.kind === 'bells') this.bells.push({ i: k, m: put(P.bell(SYMBOLS[k]), p), t: 9 });
      if (q.kind === 'candles') this.flames.push({ r: i, k, x: p.x + Math.sin(p.yaw) * 0.3, z: p.z + Math.cos(p.yaw) * 0.3, m: put(P.flame(), p, 1.29) });
    }));
    const sign = level.rites.find((q) => q.sign);
    if (sign) put(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), this.inkMat(X.writing(r, sign.order.map((i, k) => `${k + 1}. ${SYMBOLS[i]}`).join('\n')))), sign.sign, 1.7);

    // Windows, and the light they lay on the floor.
    this.panes = [false, true].map((figure) => { const map = X.windowPane(figure); return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.1 }); });
    this.spill = new THREE.MeshBasicMaterial({ map: this.panes[0].map, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
    this.windows = level.windows.map((p) => {
      const m = put(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), this.panes[0]), p, 1.75);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2), this.spill);
      pool.rotation.set(-Math.PI / 2, p.yaw, 0, 'YXZ');
      pool.position.set(p.x + Math.sin(p.yaw) * 1.5, 0.012, p.z + Math.cos(p.yaw) * 1.5);
      house.add(pool);
      return m;
    });
    const names = roster.map((p) => p.name.toUpperCase());
    level.writing.forEach((w, i) => {
      const name = names[Math.floor(w.v * names.length)];
      const lines = i % 2 ? [...level.spec.writing, ...level.spec.writing, ...RULES] : RULES;
      const text = i % 3 ? lines[Math.floor(w.v * 997) % lines.length] : [`THAT WAS NOT ${name}`, `HELLO ${name}`, `${name} STAYS HERE`][Math.floor(i / 3) % 3];
      put(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), this.inkMat(X.writing(r, text))), w, 1.7);
    });

    this.lampY = spec.lamp === 'lantern' ? 2.3 : spec.lamp === 'tube' ? spec.height - 0.3 : spec.height - 0.55;
    this.bulbs = level.lamps.map((l) => this.lampModel(l));

    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshStandardMaterial({ color: '#6b2a30', roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(CELL * 1.5, 0.01, CELL);
    rug.receiveShadow = true;
    house.add(rug);

    // Way out: a door that is only wood until the end.
    const e = { x: SIZE - T / 2 - 0.06, z: SIZE - CELL / 2 };
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 1.6), X.wood('#2b1c12'));
    frame.position.set(e.x, 1.2, e.z);
    this.door = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshBasicMaterial({ color: '#0d0906', fog: false }));
    this.door.position.set(e.x - 0.05, 1.1, e.z);
    this.door.rotation.y = -Math.PI / 2;
    house.add(frame, this.door);

    this.mother = M.mother();
    this.shade = M.mother(); // a glimpse that was never there
    this.shade.visible = false;
    this.still = M.still();
    this.pose = 0;
    this.still.userData.pose(0);
    this.res = M.RESIDENTS[level.place]();
    this.moth = M.moth();
    this.thief = M.thief();
    this.items = level.items.map((q) => P.item(q.kind));
    this.circles = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.74, 60), new THREE.MeshStandardMaterial({ color: '#efeadc', transparent: true, roughness: 1, emissive: '#8a94a8', emissiveIntensity: 0.25 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m; });
    this.tune = P.item('music');
    this.tuneFor = 0;
    this.dolls = level.dolls.map((_, i) => M.doll(i));
    this.actors.add(this.mother, this.shade, this.still, this.moth, this.thief, this.res, this.tune, ...this.items, ...this.circles, ...this.dolls);
    this.people = new Map();
    this.doubles = new Map();
    for (const p of roster) this.addPerson(p);
    this.birds = [];
    for (const kind of ['mother', 'still', 'moth', 'double', 'res']) this.hold(kind);
    this.buildHands(roster.find((p) => p.id === own)?.colour);
    this.warm();
  }

  // Puts a body where a jumpscare can throw it at you.
  hold(kind, who = {}) {
    const g = new THREE.Group();
    g.add(M.SCARES[kind === 'res' ? this.level.place : kind].make(who.colour, who.hat));
    g.visible = false;
    if (this.scares[kind]) this.camera.remove(this.scares[kind]);
    this.camera.add(this.scares[kind] = g);
  }

  // Sends everything to the graphics card now, so that nothing stutters the moment it steps into the light.
  warm() {
    const seen = new Set();
    this.scene.traverse((m) => { for (const q of [m.material].flat()) if (q) for (const k of ['map', 'normalMap', 'roughnessMap']) if (q[k]?.image && !seen.has(q[k])) { seen.add(q[k]); this.gl.initTexture(q[k]); } });
    this.gl.setRenderTarget(this.target);
    this.gl.compile(this.scene, this.camera);
  }

  // Walls, floor, roof and door frames. Built again when the hedges move.
  shell() {
    // Surfaces: one sheet per theme, seen from the inside of each cell.
    const { level, spec } = this, H = spec.height, r = rng(level.seed + 1);
    if (this.walls) { this.house.remove(this.walls); this.walls.traverse((m) => m.geometry?.dispose()); }
    const house = this.walls = new THREE.Group();
    this.house.add(house);
    const roof = spec.open ? null : { catacombs: X.rockRoof, funfair: X.tentRoof }[level.place]?.() ?? X.ceilingMat();
    const sheets = new Map(), sheet = (m) => { if (!sheets.has(m)) sheets.set(m, new Sheet()); return sheets.get(m); };
    for (let c = 0; c < N * N; c++) {
      const p = centre(c), theme = level.theme[c], shut = [0, 1, 2, 3].map((d) => !level.open(c, d)), S2 = CELL / 2;
      for (let d = 0; d < 4; d++) {
        if (!shut[d]) continue;
        const [dx, dz] = DIRS[d], n = [-dx, 0, -dz], u = [n[2], 0, -n[0]], off = S2 - T / 2 - 0.004, flip = r() < 0.5;
        const o = [p.x + dx * off - u[0] * S2, 0, p.z + dz * off - u[2] * S2];
        // u runs from one neighbour wall to the other: find out which of them exist
        const sideA = shut[DIRS.findIndex(([x, z]) => x === -u[0] && z === -u[2])], sideB = shut[DIRS.findIndex(([x, z]) => x === u[0] && z === u[2])];
        sheet(X.wallMat(theme)).quad(o, u.map((q) => q * CELL), [0, H, 0], n, 10, 8, (a, b) => [flip ? 1 - a : a, b], (a, b) =>
          (0.45 + 0.55 * ease(b / 0.22)) * (roof ? 0.5 + 0.5 * ease((1 - b) / 0.25) : 1) * (sideA ? 0.45 + 0.55 * ease((a - 0.03) / 0.2) : 1) * (sideB ? 0.45 + 0.55 * ease((0.97 - a) / 0.2) : 1));
      }
      const corner = (a, b) => [[a, 2], [1 - a, 0], [b, 3], [1 - b, 1]].reduce((l, [q, d]) => l * (shut[d] ? 0.4 + 0.6 * ease((q - 0.03) / 0.24) : 1), 1);
      sheet(X.floorMat(theme)).quad([p.x - S2, 0, p.z + S2], [CELL, 0, 0], [0, 0, -CELL], [0, 1, 0], 10, 10, (a, b) => [a * 2, b * 2], (a, b) => corner(a, 1 - b));
      if (roof) sheet(roof).quad([p.x - S2, H, p.z - S2], [CELL, 0, 0], [0, 0, CELL], [0, -1, 0], 10, 10, (a, b) => [a, b], corner);
    }
    for (const [m, q] of sheets) house.add(q.mesh(m));

    // The walls' own bulk: throws shadows and shows as dark trim at corners. Door frames join in.
    const solid = new THREE.Group(), timber = X.trim(spec.trim), top = 2.58;
    const block = (w, h, d, x, y, z, turn) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), timber); m.position.set(x, y, z); m.rotation.y = turn ? Math.PI / 2 : 0; solid.add(m); };
    for (const w of level.walls) block(CELL + T - 0.02, H, T - 0.02, w.x, H / 2, w.z, !w.h);
    for (const w of level.stubs) block(STUB, H, T, w.x, H / 2, w.z, !w.h);
    for (const f of level.frames) {
      block(CELL, H - top, T, f.x, (H + top) / 2, f.z, !f.h);
      const open = CELL - STUB * 2;
      block(open + 0.2, 0.12, T + 0.08, f.x, top, f.z, !f.h);
      for (const s of [-1, 1]) block(0.12, top, T + 0.08, f.x + (f.h ? (s * open) / 2 : 0), top / 2, f.z + (f.h ? 0 : (s * open) / 2), !f.h);
    }
    house.add(bake(solid));
  }

  // Lights to match the place. `bulb` is the part that glows.
  lampModel(l) {
    const { lamp: kind, height } = this.spec, root = new THREE.Group(), y = this.lampY;
    const bulb = new THREE.Mesh(kind === 'tube' ? new THREE.BoxGeometry(1.3, 0.05, 0.09) : kind === 'brazier' ? new THREE.ConeGeometry(0.15, 0.36, 9) : new THREE.SphereGeometry(kind === 'bulbs' ? 0.075 : 0.06, 12, 10), new THREE.MeshBasicMaterial());
    const part = (geo, m, dy = 0) => { const q = new THREE.Mesh(geo, m); q.position.y = dy; root.add(q); return q; };
    const iron = X.metal('#2c2f2e'), rope = (h) => part(new THREE.CylinderGeometry(0.01, 0.01, h, 5), X.mat('#0a0a0a'), h / 2 + 0.06);
    root.position.set(l.x, y, l.z);
    root.add(bulb);
    if (kind === 'hood') { rope(height - y); part(new THREE.ConeGeometry(0.24, 0.16, 18, 1, true), X.mat('#2c3a33', { roughness: 0.4, side: THREE.DoubleSide }), 0.08); }
    if (kind === 'tube') { part(new THREE.BoxGeometry(1.42, 0.06, 0.2), X.metal('#8a8f8a'), 0.06); for (const s of [-0.5, 0.5]) rope(height - y).position.x = s; root.rotation.set(0, l.v > 0.5 ? Math.PI / 2 : 0, l.v > 0.8 ? 0.16 : 0); }
    if (kind === 'brazier') { bulb.position.y = 0.1; part(new THREE.SphereGeometry(0.24, 14, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), X.mat('#241d18', { roughness: 0.6, side: THREE.DoubleSide }), 0.02); for (let i = 0; i < 3; i++) { const q = part(new THREE.CylinderGeometry(0.008, 0.008, height - y, 5), iron, (height - y) / 2); q.position.x = Math.cos(i * 2.1) * 0.12; q.position.z = Math.sin(i * 2.1) * 0.12; } }
    if (kind === 'bulbs') { rope(height - y); for (let i = -5; i <= 5; i++) if (i) { const q = part(bulb.geometry, bulb.material, i * i * 0.018); q.position.x = i * 0.34; } }
    if (kind === 'lantern') { part(new THREE.CylinderGeometry(0.03, 0.045, y, 8), iron, -y / 2 - 0.1); for (const dy of [-0.13, 0.13]) part(new THREE.BoxGeometry(0.24, 0.03, 0.24), iron, dy); for (const x of [-0.1, 0.1]) for (const z of [-0.1, 0.1]) { const q = part(new THREE.BoxGeometry(0.018, 0.26, 0.018), iron); q.position.x = x; q.position.z = z; } part(new THREE.ConeGeometry(0.18, 0.12, 4), iron, 0.2).rotation.y = Math.PI / 4; }
    this.house.add(root);
    return bulb;
  }

  inkMat(map) {
    return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.85 }); // matt: glare hid the bell order
  }

  addPerson(p) {
    if (this.people.has(p.id)) return;
    const make = () => { const m = M.person(p.colour, p.name, p.hat); m.visible = false; this.actors.add(m); return m; };
    this.people.set(p.id, make());
    this.doubles.set(p.id, make());
  }

  dropPerson(id) {
    for (const map of [this.people, this.doubles]) {
      if (map.has(id)) this.actors.remove(map.get(id));
      map.delete(id);
    }
  }

  clear() {
    this.scaring = null;
    const held = [this.hands, ...Object.values(this.scares)];
    this.scares = {};
    for (const g of [this.house, this.actors, ...held]) {
      if (!g) continue;
      g.removeFromParent();
      g.traverse((m) => { m.skeleton?.dispose(); if (!m.geometry?.userData.keep) m.geometry?.dispose(); if (m.material && !m.material.userData.keep) { m.material.map?.dispose(); m.material.dispose(); } });
    }
    this.house = this.actors = this.walls = this.hands = null;
  }

  throwBird(e) {
    const m = M.chicken();
    this.actors.add(m);
    this.birds.push({ m, e, t: 0 });
    if (this.birds.length > 12) this.actors.remove(this.birds.shift().m);
  }

  ring(i) { const b = this.bells.find((q) => q.i === i); if (b) b.t = 0; }
  playBox(e) { this.tune.position.set(e.x, 0, e.z); this.tuneFor = 11; }

  scare(kind, who) {
    this.scaring = { kind, t: 0 };
    if (who) this.hold(kind, who);
  }

  // v: everything there is to show this frame, already smoothed (see main.js).
  draw(v, dt) {
    const t = v.t, cam = this.camera;
    v.dt = dt;
    if (v.sudden) this.eye = undefined;
    if (this.house) {
      cam.position.set(v.me.x, v.me.y, v.me.z);
      cam.rotation.set(v.me.pitch, v.me.yaw, v.me.roll);
      this.drawActors(v, t);
      this.drawLights(v, t);
    }
    this.drawScare(dt, v.calm);
    const u = this.post.uniforms;
    u.t.value = t % 100; u.fear.value = v.fear; u.dead.value = v.dead; u.bright.value = v.bright;
    u.red.value = v.red; u.black.value = v.black;
    this.gl.setRenderTarget(this.target);
    this.gl.render(this.scene, cam);
    this.quad.material = this.blur;
    const b = this.blur.uniforms, from = [this.target, this.halo[0]];
    this.halo.forEach((to, i) => {
      b.map.value = from[i].texture;
      b.cut.value = i ? 0 : 1.3;
      b.by.value.set(i ? 0 : 1.2 / to.width, i ? 1.2 / to.height : 0);
      this.gl.setRenderTarget(to);
      this.gl.render(this.screen, this.flat);
    });
    this.quad.material = this.post;
    u.high.value = v.high;
    this.gl.setRenderTarget(null);
    this.gl.render(this.screen, this.flat);
  }

  drawActors(v, t) {
    const place = (obj, e) => { obj.position.set(e.x, 0, e.z); obj.rotation.y = e.yaw; };
    place(this.mother, v.mother);
    this.mother.userData.pose(t, v.mother.st, v.mother.crawl);
    // The dead see through walls. It is the one good thing about it.
    [v.mother, v.still, v.moth, v.thief, v.res].forEach((e, i) => { const m = this.omens[i]; m.visible = !!v.dead && e.on !== false; m.position.set(e.x, 1.7, e.z); const s = 1.1 + Math.sin(t * 5 + i) * 0.15; m.scale.set(s, s, 1); });
    this.still.visible = v.still.on;
    place(this.still, v.still);
    if (v.still.pose !== this.pose) this.still.userData.pose(this.pose = v.still.pose);
    this.res.visible = v.res.on;
    place(this.res, v.res);
    if (this.level.place === 'house') this.res.rotation.y = Math.atan2(v.me.x - v.res.x, v.me.z - v.res.z);
    this.res.userData.pose(t, { walking: v.res.speed > 0.2, chase: ['chase', 'fetch'].includes(v.res.st), grip: v.res.st === 'grip' });
    this.moth.visible = v.moth.on;
    place(this.moth, v.moth);
    this.moth.userData.pose(t);
    this.thief.visible = v.thief.on;
    place(this.thief, v.thief);
    this.thief.userData.pose(t, v.dolls.some((d) => d.st === 3));
    this.items.forEach((m, i) => {
      const q = v.items[i];
      m.visible = !!q && q.st === 0;
      if (m.visible) { m.position.set(q.x, 0.005, q.z); m.rotation.y = i; }
    });
    this.circles.forEach((m, i) => { const q = v.salts[i]; m.visible = !!q; if (q) { m.position.set(q.x, 0.02, q.z); m.material.opacity = Math.min(1, q.t / 8); } });
    this.tuneFor -= v.dt;
    this.tune.visible = this.tuneFor > 0;
    for (const b of this.bells) { b.t += v.dt; b.m.userData.swing.rotation.x = Math.sin(b.t * 9) * 0.7 * Math.max(0, 1 - b.t / 3); }
    for (const f of this.flames) {
      f.on = v.rites[f.r]?.done || v.rites[f.r]?.st[f.k] > 0;
      f.m.visible = f.on;
      f.m.scale.set(1, 1 + Math.sin(t * 17 + f.k * 3) * 0.15 + Math.sin(t * 7.3 + f.k) * 0.12, 1);
    }
    this.hands.visible = v.living && !v.hidden && !this.scaring;
    this.right.position.set(0.3 + Math.sin(v.bob / 2) * 0.012, -0.27 + Math.abs(Math.cos(v.bob / 2)) * 0.014, -0.5);
    this.left.position.set(-0.32 + Math.sin(v.bob / 2) * 0.012, -0.32 - Math.abs(Math.cos(v.bob / 2)) * 0.014, -0.55);
    this.left.scale.setScalar(v.holding ? 1 : 1e-4);
    for (const k in this.heldThings) this.heldThings[k].visible = k === v.holding;
    this.shade.visible = !!v.shade;
    if (v.shade) { place(this.shade, v.shade); this.shade.userData.pose(t, 'hunt'); }

    for (const [id, m] of this.people) {
      const p = v.people.get(id);
      const lying = p && !p.alive && p.body;
      m.visible = !!p && id !== v.me.id && !p.out && p.closet < 0 && (p.alive || lying);
      if (lying && id === v.me.id) m.visible = true; // ghosts can look at what is left of them
      if (!m.visible) continue;
      if (lying) { m.position.set(p.bx, 0, p.bz); m.rotation.y = 0; }
      else { place(m, p); m.rotation.y += Math.PI; }
      m.userData.pose(t, { ...p, lying, carry: p.carry >= 0, big: this.level.night === 'heads' });
    }
    for (const [id, m] of this.doubles) {
      m.visible = v.double.on && v.double.as === id;
      if (!m.visible) continue;
      place(m, v.double);
      const wild = v.double.lunge;
      m.userData.pose(t, { speed: wild ? 3 : 0, m: wild ? 3 : 2, v: wild ? 1.8 : Math.max(0, Math.sin(t * 7)) * 0.3, wave: !wild, pitch: 0, untagged: wild });
    }
    this.dolls.forEach((m, i) => {
      const d = v.dolls[i];
      if (!d) return;
      m.visible = true;
      if (d.st === 3) { m.position.set(v.thief.x, 0.98, v.thief.z); m.rotation.set(0, v.thief.yaw, 0); return; }
      if (d.st === 2) { const c = this.cots[i]; m.position.set(c.x, 0.38, c.z); m.rotation.set(0, 0, 0); return; }
      if (d.st === 1) {
        const p = v.people.get(d.by);
        if (d.by === v.me.id) {
          // Held low in front, looking up at you.
          const c = new THREE.Vector3(-0.28, -0.42, -0.6).applyEuler(this.camera.rotation).add(this.camera.position);
          m.position.copy(c);
          m.rotation.y = v.me.yaw + 0.3;
        } else if (p) {
          m.visible = p.closet < 0;
          m.position.set(p.x - Math.sin(p.yaw) * 0.42, 1.05, p.z - Math.cos(p.yaw) * 0.42);
          m.rotation.y = p.yaw + Math.PI;
        }
      } else {
        m.position.set(d.x, 0, d.z);
        m.rotation.y = Math.atan2(v.me.x - d.x, v.me.z - d.z); // it is always facing you
      }
      m.userData.head.rotation.z = 0.3 + Math.sin(t * 0.7 + i) * 0.25;
    });
    for (const b of this.birds) {
      if (b.t >= 1) continue;
      b.t = Math.min(1, b.t + v.dt / 0.7);
      b.m.position.set(b.e.fx + (b.e.x - b.e.fx) * b.t, 1.3 * (1 - b.t) + Math.sin(b.t * Math.PI) * 0.9, b.e.fz + (b.e.z - b.e.fz) * b.t);
      b.m.rotation.set(b.t * 13, b.t * 5, 0);
      if (b.t === 1) b.m.rotation.set(0, 1, Math.PI / 2);
    }
    this.spin = Math.max(0.12, (this.spin ?? 0) - v.dt * 0.25);
    if (v.rides) this.spin = 1.6;
    for (const q of this.rides) q.rotation.y += v.dt * this.spin;
    // Portraits change only while you are not looking at them.
    const f = { x: -Math.sin(v.me.yaw), z: -Math.cos(v.me.yaw) };
    for (const p of this.paintings) {
      const dx = p.m.position.x - v.me.x, dz = p.m.position.z - v.me.z, d = Math.hypot(dx, dz);
      if ((dx * f.x + dz * f.z) / (d || 1) > 0.35) continue;
      const wrong = d < 7 && Math.sin(Math.floor(t / 6) * 7.3 + p.m.position.x) > 0.55;
      if (wrong !== p.wrong) p.m.material.map = p.maps[(p.wrong = wrong) ? 1 : 0];
    }
    for (const w of this.watchers) {
      const dx = w.position.x - v.me.x, dz = w.position.z - v.me.z, d = Math.hypot(dx, dz);
      if (d < 12 && (dx * f.x + dz * f.z) / (d || 1) < 0.35) w.rotation.y = Math.atan2(-dx, -dz);
    }
    this.door.material.color.set(v.finale ? '#fff6e0' : '#0d0906');
  }

  // Eyes adjust: whatever fills the beam up close dims it, so faces and walls keep their detail.
  adapt(v) {
    const fx = -Math.sin(v.me.yaw), fz = -Math.cos(v.me.yaw);
    let d = 6;
    for (let s = 0.5; s < d; s += 0.5) if (!this.level.sees(v.me, { x: v.me.x + fx * s, z: v.me.z + fz * s })) d = s;
    const bodies = [v.mother, v.still, v.double, v.moth, v.thief, v.res, ...v.people.values()];
    for (const e of bodies) {
      if (e.on === false || e.id === v.me.id || e.closet >= 0) continue;
      const dx = e.x - v.me.x, dz = e.z - v.me.z, far = Math.hypot(dx, dz);
      const reach = e.crawl && e.st === 'hunt' ? 1.4 : 0.3; // on all fours her face comes first
      if (far < d && (dx * fx + dz * fz) / (far || 1) > 0.85) d = Math.max(0.35, far - reach);
    }
    for (const e of this.level.solids) {
      const dx = e.x - v.me.x, dz = e.z - v.me.z, along = dx * fx + dz * fz, aside = Math.abs(dx * fz - dz * fx);
      if (along > 0 && along - e.r < d && aside < e.r + along * 0.12) d = Math.max(0.5, along - e.r);
    }
    d /= Math.max(0.5, Math.cos(v.me.pitch));
    if (v.me.pitch < -0.25) d = Math.min(d, 1.6 / Math.sin(-v.me.pitch));
    const want = Math.max(0.022, Math.min(1, (d / 5) ** 1.5));
    this.eye = (this.eye ?? want) + (want - (this.eye ?? want)) * Math.min(1, v.dt * 7);
    return this.eye;
  }

  drawLights(v, t) {
    const dark = v.dark;
    const open = this.spec.open;
    this.moon.intensity = open ? 0.35 + v.flash * 2.5 : 0;
    this.sky.position.set(v.me.x, -4, v.me.z);
    this.sky.material.color.setScalar(0.55 + v.flash * 3);
    this.rain.material.uniforms.cam.value.copy(this.camera.position);
    this.rain.material.uniforms.t.value = t % 1000;
    this.rain.material.uniforms.lit.value = 0.1 + v.flash * 0.6 + this.torch.intensity / 1500;
    this.ambient.intensity = (v.dead ? 3.2 : dark ? 0.04 : this.spec.ambient[2] * (v.hidden ? 3.5 : 1)) + v.flash * 1.6;
    if (!this.scaring) this.torch.intensity = v.torch && !dark ? 230 * this.adapt(v) * (0.94 + Math.sin(t * 31) * 0.02 + (Math.sin(t * 2.1) > 0.995 ? -0.6 : 0)) : 0;
    let i = 0;
    if (this.level.place === 'asylum' && v.res.on) {
      // His lamp is a real light: where it falls, he sees.
      const s = this.beams[i++], q = v.res, dx = Math.sin(q.yaw), dz = Math.cos(q.yaw), sway = Math.sin(t * 1.3) * 0.7;
      s.shadow.autoUpdate = true;
      s.intensity = 260;
      s.color.set(q.st === 'chase' ? '#ffb0a0' : '#d8fff2');
      s.position.set(q.x + dx * 0.4, 2.05, q.z + dz * 0.4);
      s.target.position.set(q.x + dx * 6 + dz * sway, 0.7, q.z + dz * 6 - dx * sway);
    }
    for (const [id, p] of v.people) {
      if (id === v.me.id || i >= this.beams.length) continue;
      const s = this.beams[i++], on = p.alive && !p.out && p.l && p.closet < 0 && !dark;
      s.intensity = on ? 110 : 0;
      s.color.set(this.torch.color);
      s.shadow.autoUpdate = on;
      if (!on) continue;
      const y = p.m === 1 ? 1 : 1.45, c = Math.cos(p.pitch), dir = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c];
      s.position.set(p.x + dir[0] * 0.35, y, p.z + dir[2] * 0.35);
      s.target.position.set(p.x + dir[0] * 5, y + dir[1] * 5, p.z + dir[2] * 5);
    }
    for (; i < this.beams.length; i++) { this.beams[i].intensity = 0; this.beams[i].shadow.autoUpdate = false; }
    const night = this.level.night, powered = v.rites.some((q, k) => q.done && this.level.rites[k].kind === 'power');
    const sources = this.level.lamps.map((l, k) => {
      const works = k === 0 || powered || (l.on && night !== 'blackout');
      const flicker = k === 0 || powered ? 0.92 + Math.sin(t * 11 + k) * 0.04 : Math.sin(t * (13 + l.v * 9)) + Math.sin(t * 5.3 + l.v * 40) > -1.2 - l.v * 0.6 ? 1 : 0.15;
      const g = works && !(dark && k) ? flicker : 0;
      this.bulbs[k].material.color.set(v.finale ? '#ff2a18' : l.colour).multiplyScalar(0.05 + g * 3);
      if (this.spec.lamp === 'brazier') this.bulbs[k].scale.set(1, 1 + Math.sin(t * 13 + k * 5) * 0.2, 1);
      return { x: l.x, y: this.lampY - 0.15, z: l.z, g: g * 26, colour: l.colour, d: dist(l, v.me) };
    });
    for (const f of this.flames) if (f.on) sources.push({ x: f.x, y: 1.45, z: f.z, g: 7 + Math.sin(t * 19 + f.k) * 1.2, d: dist(f, v.me) });
    if (v.finale) sources.push({ x: SIZE - 1.4, y: 1.6, z: SIZE - CELL / 2, g: 70, colour: '#fff2d8', d: Math.max(0, dist({ x: SIZE - 1.4, z: SIZE - 2 }, v.me) - 5) });
    sources.sort((a, b) => a.d - b.d);
    this.lamps.forEach((s, k) => {
      const q = sources[k];
      s.intensity = q ? q.g * Math.max(0, 1 - q.d / 17) : 0; // fades with distance, so that swapping lamps never pops
      if (q) s.position.set(q.x, q.y, q.z);
      s.color.set(q?.colour === '#fff2d8' ? q.colour : v.finale ? '#ff2010' : q?.colour ?? '#ffb061');
    });
    // Lightning. Sometimes the nearest window is not empty.
    this.panes.forEach((m) => { m.emissiveIntensity = 0.35 + v.flash * 5; });
    this.spill.opacity = 0.12 + v.flash * 0.85;
    let near = null;
    for (const w of this.windows) { w.material = this.panes[0]; if (!near || dist(w.position, v.me) < dist(near.position, v.me)) near = w; }
    if (near && v.figure && v.flash > 0.02) near.material = this.panes[1];
    const u = this.dust.material.uniforms;
    u.cam.value.copy(this.camera.position);
    u.t.value = t % 1000;
    u.lit.value = (this.torch.intensity / 160) * (night === 'fog' ? 0.9 : 0.45);
    u.px.value = this.target.height / 130;
  }

  drawScare(dt, calm) {
    const s = this.scaring;
    this.scareLight.intensity = 0;
    this.dust.visible = !s;
    if (this.spec?.open) this.sky.visible = this.rain.visible = !s;
    if (!s) return;
    s.t += dt;
    const face = this.scares[s.kind], long = s.kind === 'double' || s.kind === 'moth' ? 0.75 : 1.5, done = s.t > long;
    face.visible = !done;
    this.house.visible = this.actors.visible = done;
    if (done) { this.scaring = null; return; }
    const rush = Math.min(1, s.t / 0.16), shake = calm ? 0.004 : 0.022;
    face.position.set((Math.random() - 0.5) * shake, 0.02 + (Math.random() - 0.5) * shake, -1.3 + rush * 1.3);
    face.rotation.set((Math.random() - 0.5) * shake * 6, (Math.random() - 0.5) * shake * 6, Math.sin(s.t * 40) * shake * 5);
    // Whatever the pose does, its face ends up in front of yours.
    const m = face.children[0], how = M.SCARES[s.kind === 'res' ? this.level.place : s.kind], { head, headAt } = m.userData;
    how.pose(m, s.t);
    m.userData.gape(0.6 + rush * 1.2);
    m.position.set(0, 0, 0);
    face.updateWorldMatrix(true, true);
    const at = face.worldToLocal(head.localToWorld(new THREE.Vector3(0, how.y, how.z).sub(headAt)));
    m.position.set(-at.x, -at.y, -how.near + s.t * 0.05 - at.z);
    this.torch.intensity = 0;
    this.scareLight.intensity = calm || Math.random() > 0.22 ? 1.3 : 0.08;
  }
}

// Draws a round: the house, everyone in it, the lights and the picture on the screen.
import * as THREE from '../vendor/three.module.js';
import { N, CELL, H, T, rng, dist } from './level.js';
import * as M from './models.js';

const SIZE = N * CELL;
const LINES = 440; // rows of pixels: coarse on purpose, darkness hides better in it
const RULES = ['SHE HEARS YOU', 'SHH', 'DO NOT RUN', 'IT ONLY MOVES WHEN YOU BLINK', 'KEEP LOOKING AT IT', 'SHE HAS NO EYES',
  'WHO SAID THAT', 'PUT THEM TO BED', 'HOLD YOUR BREATH IN THE CLOSET', 'SHE LIKES THE CHICKEN'];

export class World {
  constructor(canvas) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#010203');
    this.scene.fog = new THREE.FogExp2('#010203', 0.06);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.ambient = new THREE.HemisphereLight('#7d93b8', '#2a221c', 0.45);
    this.scene.add(this.ambient);

    // The number of lights never changes: adding one would recompile every shader mid-chase.
    this.torch = this.spot(1024);
    this.torch.position.set(0.22, -0.22, 0.05);
    this.torch.target.position.set(0, -0.05, -5);
    this.camera.add(this.torch, this.torch.target);
    this.beams = Array.from({ length: 5 }, () => { const s = this.spot(256); this.scene.add(s, s.target); return s; });
    this.lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffb061', 0, 10, 2); this.scene.add(l); return l; });

    this.scares = { mother: M.motherHead(), still: M.mannequinHead(), double: M.personHead('#333', true) };
    for (const s of Object.values(this.scares)) { s.visible = false; this.camera.add(s); }
    this.scareLight = new THREE.PointLight('#ffe9d8', 0, 3, 2);
    this.scareLight.position.set(0.12, -0.25, 0);
    this.camera.add(this.scareLight);

    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.post = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, t: { value: 0 }, fear: { value: 0 }, dead: { value: 0 }, bright: { value: 1 }, red: { value: 0 }, black: { value: 0 } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        varying vec2 u; uniform sampler2D map; uniform float t, fear, dead, bright, red, black;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 d = u - .5;
          vec2 p = u + d * dot(d, d) * (.06 + fear * .1);
          p.x += sin(p.y * 9. + t * 3.) * .003 * fear;
          vec2 ca = d * (.004 + fear * .014);
          vec3 c = vec3(texture2D(map, p + ca).r, texture2D(map, p).g, texture2D(map, p - ca).b);
          c = 1. - exp(-c * 1.35 * bright);
          c = pow(c, vec3(1. / 2.2));
          float grey = dot(c, vec3(.3, .59, .11));
          c = mix(c, vec3(.55, .8, 1.) * grey, dead * .85);
          c += (hash(floor(u * vec2(780., 440.)) + fract(t) * 61.) - .5) * (.07 + fear * .07);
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
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  spot(size) {
    const s = new THREE.SpotLight('#fff2d6', 0, 28, 0.58, 0.7, 2);
    s.castShadow = true;
    s.shadow.mapSize.set(size, size);
    s.shadow.camera.near = 0.15;
    s.shadow.bias = -0.002;
    s.shadow.normalBias = 0.02;
    s.shadow.needsUpdate = true; // draw the map once even if the light starts switched off
    return s;
  }

  resize() {
    const w = innerWidth, h = Math.max(1, innerHeight);
    this.gl.setSize(w, h, false);
    this.target.setSize(Math.round((LINES * w) / h), LINES);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  build(level, roster) {
    this.clear();
    this.level = level;
    const r = rng(level.seed ^ 0x5bd1e995);
    const house = this.house = new THREE.Group();
    this.actors = new THREE.Group();
    this.scene.add(house, this.actors);

    const wall = new THREE.MeshLambertMaterial({ map: M.textures.wall(r) });
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + T, H, T), wall, level.walls.length);
    const o = new THREE.Object3D();
    level.walls.forEach((w, i) => {
      o.position.set(w.x, H / 2, w.z);
      o.rotation.y = w.h ? 0 : Math.PI / 2;
      o.updateMatrix();
      walls.setMatrixAt(i, o.matrix);
    });
    walls.castShadow = walls.receiveShadow = true;
    walls.frustumCulled = false;
    house.add(walls);

    for (const [tex, y, turn] of [[M.textures.floor(r, [N, N]), 0, -1], [M.textures.ceiling(r, [N, N]), H, 1]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshLambertMaterial({ map: tex }));
      m.rotation.x = (turn * Math.PI) / 2;
      m.position.set(SIZE / 2, y, SIZE / 2);
      m.receiveShadow = true;
      house.add(m);
    }

    const put = (obj, p, y = 0) => { obj.position.set(p.x, y, p.z); obj.rotation.y = p.yaw; house.add(obj); return obj; };
    for (const c of level.closets) put(M.prop('closet', 0), c);
    this.paintings = [];
    for (const p of level.props) {
      if (p.kind !== 'painting') { put(M.prop(p.kind, p.v), p); continue; }
      const seed = Math.floor(p.v * 1e6);
      const maps = [M.textures.portrait(rng(seed), false), M.textures.portrait(rng(seed), true)];
      const m = put(new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9), new THREE.MeshLambertMaterial({ map: maps[0] })), p, 1.65);
      this.paintings.push({ m, maps, wrong: false });
    }
    const names = roster.map((p) => p.name.toUpperCase());
    level.writing.forEach((w, i) => {
      const name = names[Math.floor(w.v * names.length)];
      const text = i % 3 ? RULES[Math.floor(w.v * RULES.length)] : [`THAT WAS NOT ${name}`, `HELLO ${name}`, `${name} STAYS HERE`][Math.floor(i / 3) % 3];
      const mat = new THREE.MeshLambertMaterial({ map: M.textures.writing(r, text), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      put(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), mat), w, 1.7);
    });

    this.bulbs = level.lamps.map((l) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffcf8a' }));
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 5), new THREE.MeshBasicMaterial({ color: '#050505' }));
      bulb.position.set(l.x, H - 0.5, l.z);
      cord.position.set(l.x, H - 0.25, l.z);
      house.add(bulb, cord);
      return bulb;
    });

    // Nursery: a rug and one little bed for each doll.
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28), new THREE.MeshLambertMaterial({ color: '#6b2a30' }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(CELL * 1.5, 0.01, CELL);
    rug.receiveShadow = true;
    house.add(rug);
    this.cots = level.dolls.map((_, i) => {
      const cot = M.prop('bed', 1);
      cot.scale.setScalar(0.55);
      cot.position.set(1.4 + i * ((CELL * 3 - 2.8) / Math.max(1, level.dolls.length - 1)), 0, 0.65);
      house.add(cot);
      return cot.position;
    });

    // Way out: a door that is only wood until the end.
    const e = { x: SIZE - T / 2 - 0.06, z: SIZE - CELL / 2 };
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 1.6), new THREE.MeshLambertMaterial({ color: '#2b1c12' }));
    frame.position.set(e.x, 1.2, e.z);
    this.door = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshBasicMaterial({ color: '#0d0906', fog: false }));
    this.door.position.set(e.x - 0.05, 1.1, e.z);
    this.door.rotation.y = -Math.PI / 2;
    house.add(frame, this.door);

    this.mother = M.mother();
    this.shade = M.mother(); // a glimpse that was never there
    this.shade.visible = false;
    this.still = M.mannequin();
    this.dolls = level.dolls.map((_, i) => M.doll(i));
    this.actors.add(this.mother, this.shade, this.still, ...this.dolls);
    this.people = new Map();
    this.doubles = new Map();
    for (const p of roster) this.addPerson(p);
    this.birds = [];
  }

  addPerson(p) {
    if (this.people.has(p.id)) return;
    const make = () => { const m = M.person(p.colour, p.name); m.visible = false; this.actors.add(m); return m; };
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
    for (const s of Object.values(this.scares)) s.visible = false;
    for (const g of [this.house, this.actors]) {
      if (!g) continue;
      this.scene.remove(g);
      g.traverse((m) => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); });
    }
    this.house = this.actors = null;
  }

  throwBird(e) {
    const m = M.chicken();
    this.actors.add(m);
    this.birds.push({ m, e, t: 0 });
    if (this.birds.length > 12) this.actors.remove(this.birds.shift().m);
  }

  scare(kind, colour) {
    this.scaring = { kind, t: 0 };
    if (kind === 'double' && colour) { this.camera.remove(this.scares.double); this.camera.add(this.scares.double = M.personHead(colour, true)); }
  }

  // v: everything there is to show this frame, already smoothed (see main.js).
  draw(v, dt) {
    const t = v.t, cam = this.camera;
    v.dt = dt;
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
    this.gl.setRenderTarget(null);
    this.gl.render(this.screen, this.flat);
  }

  drawActors(v, t) {
    const place = (obj, e) => { obj.position.set(e.x, 0, e.z); obj.rotation.y = e.yaw; };
    place(this.mother, v.mother);
    this.mother.userData.pose(t, v.mother.st);
    this.still.visible = v.still.on;
    place(this.still, v.still);
    if (v.still.pose !== this.pose) this.still.userData.pose(this.pose = v.still.pose);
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
      m.userData.pose(t, { ...p, lying, carry: p.carry >= 0 });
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
      if (d.st === 2) { const c = this.cots[i]; m.position.set(c.x, 0.33, c.z); m.rotation.set(0, 0, 0); return; }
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
    // Portraits change only while you are not looking at them.
    const f = { x: -Math.sin(v.me.yaw), z: -Math.cos(v.me.yaw) };
    for (const p of this.paintings) {
      const dx = p.m.position.x - v.me.x, dz = p.m.position.z - v.me.z, d = Math.hypot(dx, dz);
      if ((dx * f.x + dz * f.z) / (d || 1) > 0.35) continue;
      const wrong = d < 7 && Math.sin(Math.floor(t / 6) * 7.3 + p.m.position.x) > 0.55;
      if (wrong !== p.wrong) p.m.material.map = p.maps[(p.wrong = wrong) ? 1 : 0];
    }
    this.door.material.color.set(v.finale ? '#fff6e0' : '#0d0906');
  }

  drawLights(v, t) {
    const dark = v.dark;
    this.ambient.intensity = v.dead ? 1.1 : dark ? 0.05 : 0.45;
    if (!this.scaring) this.torch.intensity = v.torch && !dark ? 125 * (0.94 + Math.sin(t * 31) * 0.02 + (Math.sin(t * 2.1) > 0.995 ? -0.6 : 0)) : 0;
    let i = 0;
    for (const [id, p] of v.people) {
      if (id === v.me.id || i >= this.beams.length) continue;
      const s = this.beams[i++], on = p.alive && !p.out && p.l && p.closet < 0 && !dark;
      s.intensity = on ? 80 : 0;
      s.shadow.autoUpdate = on;
      if (!on) continue;
      const y = p.m === 1 ? 1 : 1.45, c = Math.cos(p.pitch), dir = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c];
      s.position.set(p.x + dir[0] * 0.35, y, p.z + dir[2] * 0.35);
      s.target.position.set(p.x + dir[0] * 5, y + dir[1] * 5, p.z + dir[2] * 5);
    }
    for (; i < this.beams.length; i++) { this.beams[i].intensity = 0; this.beams[i].shadow.autoUpdate = false; }
    const lit = this.level.lamps.map((l, k) => ({ l, k, d: dist(l, v.me) })).sort((a, b) => a.d - b.d);
    const glow = lit.map(({ l, k, d }) => {
      const flicker = k === 0 ? 0.92 + Math.sin(t * 11) * 0.04 : Math.sin(t * (13 + l.v * 9)) + Math.sin(t * 5.3 + l.v * 40) > -1.2 - l.v * 0.6 ? 1 : 0.15;
      const g = l.on && !(dark && k) ? flicker : 0;
      this.bulbs[k].material.color.set(v.finale ? '#ff2a18' : '#ffcf8a').multiplyScalar(0.05 + g);
      return g * Math.max(0, 1 - d / 17); // fades with distance, so that swapping lamps never pops
    });
    this.lamps.forEach((s, k) => {
      const near = lit[k];
      s.intensity = near ? 20 * glow[k] : 0;
      if (near) s.position.set(near.l.x, H - 0.6, near.l.z);
      s.color.set(v.finale ? '#ff2010' : '#ffb061');
    });
  }

  drawScare(dt, calm) {
    const s = this.scaring;
    this.scareLight.intensity = 0;
    if (!s) return;
    s.t += dt;
    const face = this.scares[s.kind], long = s.kind === 'double' ? 0.75 : 1.5, done = s.t > long;
    face.visible = !done;
    this.house.visible = this.actors.visible = done;
    if (done) { this.scaring = null; return; }
    const rush = Math.min(1, s.t / 0.16), shake = calm ? 0.004 : 0.022;
    face.position.set((Math.random() - 0.5) * shake, 0.02 + (Math.random() - 0.5) * shake, -1.7 + rush * 1.22 + s.t * 0.1);
    face.rotation.set((Math.random() - 0.5) * shake * 6, (Math.random() - 0.5) * shake * 6, Math.sin(s.t * 40) * shake * 5);
    face.userData.gape(0.6 + rush * 1.2);
    this.torch.intensity = 0;
    this.scareLight.intensity = calm || Math.random() > 0.22 ? 2.6 : 0.1;
  }
}

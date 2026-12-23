// Every body and texture, drawn in code. Models face +Z with their feet at y = 0.
import * as THREE from '../vendor/three.module.js';
import { rng } from './level.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

function blotches(g, w, h, r, n, colour, size) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = size * (0.3 + r());
    const grad = g.createRadialGradient(x, y, 0, x, y, s);
    grad.addColorStop(0, `rgba(${colour},${0.15 + r() * 0.3})`);
    grad.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = grad;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}

function grit(g, w, h, r, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,240,210,.06)';
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

export const textures = {
  wall: (r) => canvasTexture(512, 384, (g, w, h) => {
    g.fillStyle = '#7d8370'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(60,66,52,.45)'; g.fillRect(x, 0, 14, h); }
    for (let x = 23; x < w; x += 32) for (let y = 14; y < h; y += 40) { g.fillStyle = 'rgba(120,60,50,.5)'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.fillStyle = '#3b2c20'; g.fillRect(0, h * 0.68, w, h * 0.32);
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, h * 0.7, 3, h * 0.3); }
    g.fillStyle = '#54402f'; g.fillRect(0, h * 0.67, w, 8);
    blotches(g, w, h, r, 26, '40,28,12', 90);
    blotches(g, w, h, r, 5, '70,8,4', 40);
    for (let i = 0; i < 22; i++) { // damp running down
      const x = r() * w, len = 40 + r() * 200;
      const grad = g.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, 'rgba(20,14,6,.6)'); grad.addColorStop(1, 'rgba(20,14,6,0)');
      g.fillStyle = grad; g.fillRect(x, 0, 2 + r() * 6, len);
    }
    grit(g, w, h, r, 2500);
  }),
  floor: (r, repeat) => canvasTexture(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const s = 44 + r() * 22;
      g.fillStyle = `rgb(${s + 16},${s},${s * 0.72})`; g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, y, w, 2); g.fillRect(r() * w, y, 2, 32);
    }
    blotches(g, w, h, r, 12, '10,4,2', 60);
    grit(g, w, h, r, 1500);
  }, repeat),
  ceiling: (r, repeat) => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#56544c'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 16, '30,20,8', 70);
    g.strokeStyle = 'rgba(0,0,0,.6)';
    for (let i = 0; i < 7; i++) {
      g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y);
      for (let j = 0; j < 9; j++) g.lineTo(x += (r() - 0.5) * 50, y += (r() - 0.5) * 50);
      g.stroke();
    }
  }, repeat),
  writing: (r, text) => canvasTexture(512, 256, (g, w, h) => {
    const words = text.split(' '), lines = [];
    for (const word of words) {
      if (lines.length && (lines.at(-1) + word).length < 13) lines[lines.length - 1] += ` ${word}`;
      else lines.push(word);
    }
    const size = Math.min(84, 220 / lines.length);
    g.textAlign = 'center';
    lines.forEach((line, i) => {
      g.font = `bold ${size}px "Chalkduster","Segoe Print","Comic Sans MS",cursive`;
      g.fillStyle = 'rgba(120,8,6,.92)';
      g.save();
      g.translate(w / 2 + (r() - 0.5) * 30, 14 + size * (i + 0.8));
      g.rotate((r() - 0.5) * 0.12);
      g.fillText(line, 0, 0, w - 40);
      g.restore();
      for (let k = 0; k < 7; k++) g.fillRect(60 + r() * (w - 120), 14 + size * (i + 0.6), 2 + r() * 3, 15 + r() * 70);
    });
  }),
  // The same sitter twice: once as painted, once as seen from the corner of your eye.
  portrait: (r, wrong) => canvasTexture(128, 160, (g, w, h) => {
    g.fillStyle = '#1c130c'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 8, '80,60,20', 60);
    g.fillStyle = '#15100f'; g.beginPath(); g.ellipse(64, 158, 50, 46, 0, 0, 7); g.fill();
    g.fillStyle = wrong ? '#b9b3a4' : '#a58a6c';
    g.beginPath(); g.ellipse(64, 74, 27, wrong ? 46 : 36, 0, 0, 7); g.fill();
    g.fillStyle = '#0a0605'; g.beginPath(); g.ellipse(64, 42, 30, 16, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) {
      g.fillStyle = '#050202'; g.beginPath(); g.ellipse(64 + s * 11, 68, wrong ? 9 : 4, wrong ? 12 : 3, 0, 0, 7); g.fill();
      if (wrong) { g.fillStyle = '#fff'; g.fillRect(63 + s * 11, 67, 2, 2); }
    }
    g.fillStyle = wrong ? '#050101' : '#4d2a20';
    g.beginPath(); g.ellipse(64, wrong ? 100 : 92, wrong ? 14 : 8, wrong ? 18 : 2, 0, 0, 7); g.fill();
    g.strokeStyle = '#5c4320'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
  }),
  skin: (r) => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#c9c2b2'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 30, '70,50,70', 40);
    blotches(g, w, h, r, 10, '90,20,15', 26);
    g.strokeStyle = 'rgba(60,40,80,.5)';
    for (let i = 0; i < 34; i++) {
      g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y);
      for (let j = 0; j < 8; j++) g.lineTo(x += (r() - 0.5) * 26, y += (r() - 0.3) * 20);
      g.stroke();
    }
    grit(g, w, h, r, 900);
  }),
};

const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};
const ball = (r = 1, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

// A limb hanging down from its own origin.
function limb(len, r0, r1, mat) {
  const g = new THREE.CylinderGeometry(r0, r1, len, 7);
  g.translate(0, -len / 2, 0);
  return mesh(g, mat);
}

function hair(r, n, len, radius) {
  const pos = [];
  for (let i = 0; i < n; i++) {
    // Leaves a gap at the front, where the face is.
    const gap = i % 25 ? 0.95 : 0.3; // a few strands fall across it
    const a = Math.PI / 2 + gap + r() * 2 * (Math.PI - gap);
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius, w = 0.012 + r() * 0.02, l = len * (0.5 + r() * 0.6);
    const tx = -Math.sin(a) * w, tz = Math.cos(a) * w, k = 1.15 + r() * 0.3;
    pos.push(0, radius * 1.25, 0, x + tx, radius * 0.6, z + tz, x - tx, radius * 0.6, z - tz);
    pos.push(x - tx, radius * 0.6, z - tz, x + tx, radius * 0.6, z + tz, x * k, radius * 0.6 - l, z * k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return mesh(g, lambert('#0b0908', { side: THREE.DoubleSide }));
}

// Mother's head: eyes sewn away, and a mouth that opens too far.
export function motherHead() {
  const r = rng(13), head = new THREE.Group();
  const skin = lambert('#ffffff', { map: textures.skin(r) });
  const dark = new THREE.MeshBasicMaterial({ color: '#020101' });
  const tooth = lambert('#b8a878');
  head.add(mesh(ball(1, 24, 18), skin, 0, 0, 0, 0.15, 0.21, 0.17));
  for (const s of [-1, 1]) {
    head.add(mesh(ball(), dark, s * 0.064, 0.05, 0.142, 0.043, 0.052, 0.024));
    for (let i = 0; i < 4; i++) head.add(mesh(new THREE.BoxGeometry(0.004, 0.09, 0.006), lambert('#3a0d0a'), s * 0.064 + (i - 1.5) * 0.017, 0.05, 0.168));
  }
  head.add(mesh(ball(), skin, 0, 0, 0.168, 0.016, 0.034, 0.016));
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.09, 0.135);
  mouth.add(mesh(ball(), dark, 0, 0, 0, 0.066, 0.075, 0.036));
  mouth.add(mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 26), skin, 0, 0, 0.024));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, up = Math.sin(a) > 0;
    const t = mesh(new THREE.ConeGeometry(0.008, 0.03 + r() * 0.03, 5), tooth, Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.042);
    t.rotation.z = up ? Math.PI + (r() - 0.5) * 0.5 : (r() - 0.5) * 0.5;
    mouth.add(t);
  }
  head.add(mouth, hair(r, 150, 0.9, 0.165));
  head.userData.gape = (v) => { mouth.scale.set(1 + v * 0.2, 1 + v * 0.5, 1); mouth.position.y = -0.09 - v * 0.05; };
  return head;
}

export function mother() {
  const root = new THREE.Group(), r = rng(7);
  const skin = lambert('#c4bcab'), cloth = lambert('#40342c', { side: THREE.DoubleSide });
  const profile = [[0.42, 0.02], [0.33, 0.5], [0.22, 1.1], [0.15, 1.5], [0.2, 1.85], [0.09, 2.05]].map(([x, y]) => new THREE.Vector2(x, y));
  const dress = new THREE.LatheGeometry(profile, 18), p = dress.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.6) p.setY(i, p.getY(i) + r() * 0.3); // torn hem
  dress.computeVertexNormals();
  const body = mesh(dress, cloth);
  root.add(body, mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.35, 8), skin, 0, 2.12, 0.03));
  const head = motherHead();
  head.position.set(0, 2.38, 0.08);
  root.add(head);
  const arms = [-1, 1].map((s) => {
    const arm = limb(0.85, 0.045, 0.032, skin), fore = limb(0.85, 0.032, 0.026, skin);
    arm.position.set(s * 0.2, 1.88, 0);
    fore.position.y = -0.85;
    for (let i = 0; i < 5; i++) {
      const f = limb(0.32, 0.011, 0.002, skin);
      f.position.set((i - 2) * 0.017, -0.84, 0);
      f.rotation.set(-0.25, 0, (i - 2) * 0.11);
      fore.add(f);
    }
    arm.add(fore);
    root.add(arm);
    return { arm, fore, s };
  });
  root.userData.pose = (t, st) => {
    const angry = st === 'hunt' || st === 'wake';
    const quick = angry ? 11 : 2.4;
    body.rotation.z = Math.sin(t * quick * 0.5) * (angry ? 0.09 : 0.03);
    root.position.y = Math.abs(Math.sin(t * quick * 0.5)) * 0.05;
    // Mostly still, with sudden snaps: smooth necks are not frightening.
    const snap = Math.sin(Math.floor(t * (angry ? 14 : 1.7)) * 91.7);
    head.rotation.set(angry ? -0.25 : 0.25, snap * (st === 'sniff' ? 1.1 : 0.35), snap * 0.5);
    head.userData.gape(st === 'wake' ? 1.8 : angry ? 1 + Math.sin(t * 20) * 0.3 : 0);
    for (const { arm, fore, s } of arms) {
      arm.rotation.set(angry ? -1.35 + Math.sin(t * 9 + s) * 0.25 : -0.12 + Math.sin(t * 1.3 + s) * 0.08, 0, s * (angry ? 0.25 : 0.1));
      fore.rotation.x = angry ? -0.35 : -0.25;
    }
  };
  return root;
}

export function mannequinHead() {
  const head = new THREE.Group();
  const face = canvasTexture(256, 256, (g, w, h) => { // front of the sphere is at u = 0.25
    const r = rng(3);
    g.fillStyle = '#e4ded0'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 14, '90,80,60', 30);
    g.strokeStyle = '#1a1512'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = 22 + r() * 80, y = 60; g.moveTo(x, y); for (let j = 0; j < 7; j++) g.lineTo(x += (r() - 0.5) * 24, y += r() * 22); g.stroke(); }
    for (const s of [-1, 1]) { g.fillStyle = '#090505'; g.beginPath(); g.ellipse(64 + s * 17, 112, 9, 12, 0, 0, 7); g.fill(); g.fillRect(62 + s * 17, 120, 3, 50); }
    g.strokeStyle = '#6d0f0c'; g.lineWidth = 6; g.beginPath(); g.arc(64, 128, 30, 0.25, Math.PI - 0.25); g.stroke();
    g.lineWidth = 1.5; for (let i = -6; i <= 6; i++) { const y = 128 + Math.sqrt(900 - (i * 4) ** 2); g.beginPath(); g.moveTo(64 + i * 4, y - 5); g.lineTo(64 + i * 4, y + 5); g.stroke(); }
  });
  const skull = mesh(ball(1, 24, 18), lambert('#ffffff', { map: face }), 0, 0, 0, 0.125, 0.165, 0.14);
  head.add(skull);
  head.userData.gape = (v) => { skull.scale.y = 0.165 + v * 0.02; };
  return head;
}

export function mannequin() {
  const root = new THREE.Group(), white = lambert('#cfc8b8'), joint = lambert('#57483a');
  root.add(mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 10), white, 0, 1.2, 0, 1, 1, 0.75));
  root.add(mesh(ball(), white, 0, 0.88, 0, 0.17, 0.12, 0.13), mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.16, 8), joint, 0, 1.58, 0));
  const head = mannequinHead();
  head.position.y = 1.77;
  root.add(head);
  const part = (x, y, a, b) => {
    const up = limb(a, 0.055, 0.045, white), low = limb(b, 0.045, 0.032, white);
    up.position.set(x, y, 0);
    low.position.y = -a;
    low.add(mesh(ball(0.05, 8, 6), joint));
    up.add(low);
    root.add(up);
    return [up, low];
  };
  const arms = [part(-0.21, 1.45, 0.36, 0.42), part(0.21, 1.45, 0.36, 0.42)];
  const legs = [part(-0.09, 0.85, 0.42, 0.43), part(0.09, 0.85, 0.42, 0.43)];
  // Each time you look back it stands differently, and always a little more towards you.
  root.userData.pose = (n) => {
    const r = rng(n * 77 + 5);
    head.rotation.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.7, (r() - 0.5) * 1.1);
    arms.forEach(([u, l], i) => { u.rotation.set(-r() * 2.4, 0, (i ? 1 : -1) * r() * 0.6); l.rotation.x = -r() * 1.5; });
    legs.forEach(([u, l]) => { u.rotation.x = (r() - 0.5) * 0.9; l.rotation.x = r() * 0.5; });
  };
  root.userData.pose(0);
  return root;
}

// Players look silly on purpose. The top of the head flips open as far as they are loud.
export function personHead(colour, evil = false) {
  const head = new THREE.Group();
  const skin = lambert(evil ? '#b9b0a2' : '#e2b48e'), gum = lambert('#5d0d10', { side: THREE.DoubleSide });
  const jaw = mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), skin);
  const top = new THREE.Group();
  top.position.set(0, -0.05, -0.13); // the hinge, at the back of the neck
  const lid = new THREE.Group();
  lid.position.set(0, 0.05, 0.13);
  lid.add(mesh(new THREE.SphereGeometry(0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), skin));
  lid.add(mesh(new THREE.SphereGeometry(0.178, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.33), lambert(colour)));
  lid.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.14), lambert(colour), 0, 0.09, 0.19));
  for (const s of [-1, 1]) {
    lid.add(mesh(ball(0.045, 12, 10), new THREE.MeshLambertMaterial({ color: evil ? '#050303' : '#ffffff' }), s * 0.06, 0.035, 0.145));
    lid.add(mesh(ball(evil ? 0.006 : 0.017, 8, 6), new THREE.MeshBasicMaterial({ color: evil ? '#ffffff' : '#000000' }), s * 0.057, 0.032, 0.186));
  }
  const palate = mesh(new THREE.CircleGeometry(0.16, 18), gum, 0, -0.05, 0);
  palate.rotation.x = Math.PI / 2;
  lid.add(palate);
  const tongue = mesh(new THREE.CircleGeometry(0.16, 18), gum, 0, -0.053, 0);
  tongue.rotation.x = -Math.PI / 2;
  if (evil) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI; // the front half
      const t = mesh(new THREE.ConeGeometry(0.011, 0.07, 5), lambert('#d5c99a'), Math.cos(a) * 0.145, i % 2 ? -0.08 : -0.02, Math.sin(a) * 0.145);
      if (i % 2) { t.rotation.x = Math.PI; lid.add(t); } else head.add(t);
    }
  }
  top.add(lid);
  head.add(jaw, tongue, top);
  head.userData.gape = (v) => { top.rotation.x = -Math.min(0.85, v); };
  return head;
}

export function person(colour, name) {
  const root = new THREE.Group(), suit = lambert(colour), dark = lambert('#26221f'), body = new THREE.Group();
  root.add(body);
  body.add(mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 12), suit, 0, 1.08, 0));
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.36, 0.16), dark, 0, 1.15, -0.22));
  const head = personHead(colour);
  head.position.y = 1.64;
  body.add(head);
  const arms = [-1, 1].map((s) => { const a = limb(0.55, 0.06, 0.05, suit); a.position.set(s * 0.26, 1.35, 0); body.add(a); return a; });
  const legs = [-1, 1].map((s) => { const l = limb(0.78, 0.085, 0.07, dark); l.position.set(s * 0.1, 0.8, 0); body.add(l); return l; });
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(256, 64, (g, w, h) => {
    g.font = 'bold 38px monospace'; g.textAlign = 'center'; g.lineWidth = 6;
    g.strokeStyle = '#000'; g.strokeText(name, w / 2, h * 0.7, w - 10);
    g.fillStyle = colour; g.fillText(name, w / 2, h * 0.7, w - 10);
  }), transparent: true, depthWrite: false }));
  tag.position.y = 2.08;
  tag.scale.set(0.8, 0.2, 1);
  root.add(tag);
  // s: { speed, m, v, dn, carry, wave, lying }
  root.userData.pose = (t, s) => {
    const low = s.m === 1, swing = Math.sin(t * (s.m === 3 ? 13 : 8)) * Math.min(1, s.speed / 2) * (s.m === 3 ? 1 : 0.55);
    body.position.set(0, low ? -0.38 : 0, 0);
    body.rotation.set(low ? 0.25 : 0, 0, 0);
    legs.forEach((l, i) => l.rotation.set((i ? 1 : -1) * swing - (low ? 0.9 : 0), 0, 0));
    arms.forEach((a, i) => a.rotation.set((i ? -1 : 1) * swing - (s.carry ? 1.3 : low ? 0.5 : 0), 0, (i ? 1 : -1) * 0.12));
    head.rotation.set(-(s.pitch ?? 0) * 0.6, 0, 0);
    if (s.dn) { // an old and terrible dance
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.12;
      body.rotation.set(0, Math.sin(t * 4.5) * 0.9, Math.sin(t * 9) * 0.18);
      arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * (1.7 + Math.sin(t * 9 + i * Math.PI) * 1.1)));
      legs.forEach((l, i) => l.rotation.set(0, 0, (i ? 1 : -1) * Math.abs(Math.sin(t * 9)) * 0.35));
      head.rotation.z = Math.sin(t * 9) * 0.4;
    }
    if (s.wave) arms[1].rotation.set(0, 0, 2.7 + Math.sin(t * 5) * 0.35);
    if (s.lying) { body.rotation.set(-Math.PI / 2, 0, 0); body.position.y = 0.2; }
    head.userData.gape(s.lying ? 0.35 : s.v ?? 0);
    tag.visible = !s.untagged;
  };
  return root;
}

export function doll(v) {
  const root = new THREE.Group(), pale = lambert('#efe6d8');
  root.add(mesh(new THREE.ConeGeometry(0.12, 0.26, 10), lambert(['#8c2f39', '#33558b', '#7a7a3a', '#6b3f7a', '#8b5a2b'][v % 5]), 0, 0.13, 0));
  const head = new THREE.Group();
  head.position.y = 0.32;
  head.add(mesh(ball(0.085, 14, 10), pale), mesh(ball(0.09, 12, 8), lambert('#2a1a10'), 0, 0.02, -0.02));
  for (const s of [-1, 1]) {
    head.add(mesh(ball(0.017, 8, 6), new THREE.MeshBasicMaterial({ color: '#d8f0ff' }), s * 0.032, 0.005, 0.078));
    const a = limb(0.15, 0.02, 0.016, pale); a.position.set(s * 0.06, 0.22, 0); a.rotation.z = s * 0.7; root.add(a);
  }
  head.rotation.z = 0.3;
  root.add(head);
  root.userData.head = head;
  return root;
}

export function chicken() {
  const root = new THREE.Group(), yellow = lambert('#f2c230'), red = lambert('#d42a1c');
  root.add(mesh(ball(), yellow, 0, 0.12, 0, 0.1, 0.12, 0.17), mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 8), yellow, 0, 0.27, 0.12));
  root.add(mesh(ball(0.06, 10, 8), yellow, 0, 0.4, 0.13), mesh(ball(), red, 0, 0.47, 0.12, 0.015, 0.035, 0.05));
  const beak = mesh(new THREE.ConeGeometry(0.03, 0.08, 6), lambert('#e8801a'), 0, 0.4, 0.21);
  beak.rotation.x = Math.PI / 2;
  root.add(beak);
  return root;
}

export function prop(kind, v) {
  const root = new THREE.Group();
  const wood = lambert('#4a3525'), iron = lambert('#4a4a48'), sheet = lambert('#8d8672');
  const box = (w, h, d, m, x, y, z) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z); root.add(b); return b; };
  if (kind === 'closet') {
    box(1.1, 2.2, 0.06, wood, 0, 1.1, -0.27);
    for (const s of [-1, 1]) {
      box(0.06, 2.2, 0.6, wood, s * 0.54, 1.1, 0);
      box(0.5, 2.1, 0.04, lambert('#5a402c'), s * 0.255, 1.08, 0.28);
      for (let i = 0; i < 7; i++) box(0.38, 0.03, 0.02, lambert('#0c0806'), s * 0.255, 1.4 + i * 0.09, 0.305);
      box(0.03, 0.12, 0.04, iron, s * 0.05, 1.05, 0.32);
    }
    box(1.14, 0.08, 0.66, wood, 0, 2.22, 0);
  } else if (kind === 'bed') {
    box(0.8, 0.1, 1.3, iron, 0, 0.4, 0); box(0.76, 0.14, 1.26, sheet, 0, 0.5, 0);
    box(0.5, 0.1, 0.26, sheet, 0, 0.61, -0.45);
    for (const x of [-0.38, 0.38]) for (const z of [-0.62, 0.62]) box(0.05, 0.95, 0.05, iron, x, 0.47, z);
    if (v < 0.4) root.add(mesh(ball(), sheet, 0, 0.62, 0.1, 0.24, 0.16, 0.5)); // someone under the covers?
  } else if (kind === 'chair' || kind === 'wheelchair') {
    const m = kind === 'chair' ? wood : iron;
    box(0.5, 0.05, 0.5, m, 0, 0.48, 0); box(0.5, 0.6, 0.05, m, 0, 0.8, -0.24);
    if (kind === 'chair') for (const x of [-0.21, 0.21]) for (const z of [-0.21, 0.21]) box(0.05, 0.48, 0.05, m, x, 0.24, z);
    else for (const s of [-1, 1]) { const w = mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 18), m, s * 0.31, 0.34, -0.05); w.rotation.y = Math.PI / 2; root.add(w); }
    root.rotation.y = (v - 0.5) * 1.6;
  } else if (kind === 'crate') {
    box(0.7, 0.6, 0.6, wood, 0, 0.3, 0).rotation.y = (v - 0.5) * 0.6;
    if (v > 0.5) box(0.45, 0.4, 0.4, lambert('#5a4632'), 0.05, 0.8, 0).rotation.y = v * 3;
  } else if (kind === 'cross') {
    const c = new THREE.Group();
    c.add(mesh(new THREE.BoxGeometry(0.07, 0.6, 0.04), wood), mesh(new THREE.BoxGeometry(0.36, 0.07, 0.04), wood, 0, 0.12, 0));
    c.position.y = 1.8;
    if (v < 0.6) c.rotation.z = Math.PI; // upside down
    root.add(c);
  }
  const holder = new THREE.Group(); // keeps the prop's own twist apart from the way it faces
  holder.add(root);
  return holder;
}

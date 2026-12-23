// Every body and texture, drawn in code. Models face +Z with their feet at y = 0.
import * as THREE from '../vendor/three.module.js';
import { rng } from './level.js';
import { mat, gloss, metal, glow, skin as flesh, picture, blotches } from './surfaces.js';

export const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};
export const ball = (r = 1, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

// A limb hanging down from its own origin.
export function limb(len, r0, r1, mat) {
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
  return mesh(g, mat('#0b0908', { side: THREE.DoubleSide }));
}

// Mother's head: eyes sewn away, and a mouth that opens too far.
export function motherHead() {
  const r = rng(13), head = new THREE.Group();
  const skin = flesh('#ffffff');
  const dark = new THREE.MeshBasicMaterial({ color: '#020101' });
  const tooth = gloss('#b8a878');
  head.add(mesh(ball(1, 24, 18), skin, 0, 0, 0, 0.15, 0.21, 0.17));
  for (const s of [-1, 1]) {
    head.add(mesh(ball(), dark, s * 0.064, 0.05, 0.142, 0.043, 0.052, 0.024));
    for (let i = 0; i < 4; i++) head.add(mesh(new THREE.BoxGeometry(0.004, 0.09, 0.006), mat('#3a0d0a'), s * 0.064 + (i - 1.5) * 0.017, 0.05, 0.168));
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
  const root = new THREE.Group(), rig = new THREE.Group(), r = rng(7);
  root.add(rig);
  const skin = flesh('#cfc6b4'), cloth = mat('#453930', { side: THREE.DoubleSide, roughness: 0.95 });
  const profile = [[0.42, 0.02], [0.33, 0.5], [0.22, 1.1], [0.15, 1.5], [0.2, 1.85], [0.09, 2.05]].map(([x, y]) => new THREE.Vector2(x, y));
  const dress = new THREE.LatheGeometry(profile, 18), p = dress.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.6) p.setY(i, p.getY(i) + r() * 0.3); // torn hem
  dress.computeVertexNormals();
  const body = mesh(dress, cloth);
  rig.add(body, mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.35, 8), skin, 0, 2.12, 0.03));
  const head = motherHead();
  head.position.set(0, 2.38, 0.08);
  rig.add(head);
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
    rig.add(arm);
    return { arm, fore, s };
  });
  root.userData.pose = (t, st, crawl) => {
    const angry = st === 'hunt' || st === 'wake';
    const quick = angry ? 11 : 2.4;
    body.rotation.z = Math.sin(t * quick * 0.5) * (angry ? 0.09 : 0.03);
    rig.position.y = Math.abs(Math.sin(t * quick * 0.5)) * 0.05;
    // Mostly still, with sudden snaps: smooth necks are not frightening.
    const snap = Math.sin(Math.floor(t * (angry ? 14 : 1.7)) * 91.7);
    head.rotation.set(angry ? -0.25 : 0.25, snap * (st === 'sniff' ? 1.1 : 0.35), snap * 0.5);
    head.userData.gape(st === 'wake' ? 1.8 : angry ? 1 + Math.sin(t * 20) * 0.3 : 0);
    for (const { arm, fore, s } of arms) {
      arm.rotation.set(angry ? -1.35 + Math.sin(t * 9 + s) * 0.25 : -0.12 + Math.sin(t * 1.3 + s) * 0.08, 0, s * (angry ? 0.25 : 0.1));
      fore.rotation.x = angry ? -0.35 : -0.25;
    }
    rig.rotation.x = 0;
    rig.position.z = 0;
    if (!angry || !crawl) return;
    // Sometimes she comes on all fours.
    rig.rotation.x = 1.2;
    rig.position.set(Math.sin(t * 9) * 0.05, 0.28 + Math.abs(Math.sin(t * 13)) * 0.06, -1.1);
    head.rotation.set(-1.35 + snap * 0.15, snap * 0.3, snap * 0.7);
    for (const { arm, fore, s } of arms) {
      arm.rotation.set(-1.75 + Math.sin(t * 13 + s * 1.6) * 0.55, 0, s * 1.05);
      fore.rotation.set(0.5, 0, -s * 1.2);
    }
  };
  return root;
}

export function mannequinHead() {
  const head = new THREE.Group();
  const face = picture(256, 256, (g, w, h) => { // front of the sphere is at u = 0.25
    const r = rng(3);
    g.fillStyle = '#e4ded0'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 14, '90,80,60', 30);
    g.strokeStyle = '#1a1512'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = 22 + r() * 80, y = 60; g.moveTo(x, y); for (let j = 0; j < 7; j++) g.lineTo(x += (r() - 0.5) * 24, y += r() * 22); g.stroke(); }
    for (const s of [-1, 1]) { g.fillStyle = '#090505'; g.beginPath(); g.ellipse(64 + s * 17, 112, 9, 12, 0, 0, 7); g.fill(); g.fillRect(62 + s * 17, 120, 3, 50); }
    g.strokeStyle = '#6d0f0c'; g.lineWidth = 6; g.beginPath(); g.arc(64, 128, 30, 0.25, Math.PI - 0.25); g.stroke();
    g.lineWidth = 1.5; for (let i = -6; i <= 6; i++) { const y = 128 + Math.sqrt(900 - (i * 4) ** 2); g.beginPath(); g.moveTo(64 + i * 4, y - 5); g.lineTo(64 + i * 4, y + 5); g.stroke(); }
  });
  const skull = mesh(ball(1, 24, 18), mat('#ffffff', { map: face, roughness: 0.25 }), 0, 0, 0, 0.125, 0.165, 0.14);
  head.add(skull);
  head.userData.gape = (v) => { skull.scale.y = 0.165 + v * 0.02; };
  return head;
}

export function mannequin() {
  const root = new THREE.Group(), white = gloss('#c4bca9'), joint = mat('#57483a');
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
  const skin = mat(evil ? '#b9b0a2' : '#e2b48e', { roughness: 0.5 }, 'face'), gum = mat('#5d0d10', { side: THREE.DoubleSide, roughness: 0.2 }, 'gum');
  const jaw = mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), skin);
  const top = new THREE.Group();
  top.position.set(0, -0.05, -0.13); // the hinge, at the back of the neck
  const lid = new THREE.Group();
  lid.position.set(0, 0.05, 0.13);
  lid.add(mesh(new THREE.SphereGeometry(0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), skin));
  lid.add(mesh(new THREE.SphereGeometry(0.178, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.33), mat(colour)));
  lid.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.14), mat(colour), 0, 0.09, 0.19));
  for (const s of [-1, 1]) {
    lid.add(mesh(ball(0.045, 12, 10), gloss(evil ? '#050303' : '#ffffff'), s * 0.06, 0.035, 0.145));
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
      const t = mesh(new THREE.ConeGeometry(0.011, 0.07, 5), mat('#d5c99a'), Math.cos(a) * 0.145, i % 2 ? -0.08 : -0.02, Math.sin(a) * 0.145);
      if (i % 2) { t.rotation.x = Math.PI; lid.add(t); } else head.add(t);
    }
  }
  top.add(lid);
  head.add(jaw, tongue, top);
  head.userData.lid = lid;
  head.userData.gape = (v) => { top.rotation.x = -Math.min(0.85, v); };
  return head;
}

// What you may wear. The number is how many escapes it costs.
export const HATS = [['Plain cap', 0], ['Party hat', 0], ['Traffic cone', 1], ['Chef', 2], ['Top hat', 3], ['Propeller', 5], ['Pumpkin', 7], ['Halo', 9], ['Crown', 12], ['Live chicken', 15]];
function hat(i) {
  const g = new THREE.Group(), rod = (a, b, h, m, y) => { const q = mesh(new THREE.CylinderGeometry(a, b, h, 18), m, 0, y, 0); g.add(q); return q; };
  if (i === 1) { rod(0.004, 0.1, 0.28, gloss('#d8409a'), 0.27); for (let k = 0; k < 3; k++) { const q = mesh(new THREE.TorusGeometry(0.085 - k * 0.03, 0.008, 6, 16), gloss('#f0d53a'), 0, 0.17 + k * 0.085, 0); q.rotation.x = Math.PI / 2; g.add(q); } }
  if (i === 2) { rod(0.03, 0.12, 0.4, gloss('#e8641c'), 0.34); rod(0.07, 0.092, 0.08, gloss('#e8e4d8'), 0.34); g.add(mesh(new THREE.BoxGeometry(0.34, 0.025, 0.34), gloss('#e8641c'), 0, 0.145, 0)); }
  if (i === 3) { rod(0.14, 0.13, 0.16, mat('#e8e4d8'), 0.2); for (let k = 0; k < 6; k++) g.add(mesh(ball(0.085, 10, 8), mat('#e8e4d8'), Math.cos(k * 1.05) * 0.09, 0.32, Math.sin(k * 1.05) * 0.09)); }
  if (i === 4) { rod(0.23, 0.23, 0.015, mat('#121013'), 0.13); rod(0.14, 0.125, 0.26, mat('#121013'), 0.26); rod(0.128, 0.127, 0.045, gloss('#8b1a22'), 0.16); }
  if (i === 5) { rod(0.006, 0.006, 0.1, metal('#b9b5a8'), 0.21); const p = mesh(new THREE.BoxGeometry(0.42, 0.01, 0.05), gloss('#e8303a'), 0, 0.26, 0); g.add(p); g.userData.spin = p; }
  if (i === 6) { g.add(mesh(ball(1, 18, 12), gloss('#d8701c'), 0, 0.22, 0, 0.2, 0.15, 0.2)); for (let k = 0; k < 8; k++) g.add(mesh(ball(1, 8, 8), gloss('#c05c12'), Math.cos(k * 0.785) * 0.13, 0.22, Math.sin(k * 0.785) * 0.13, 0.085, 0.152, 0.085)); rod(0.015, 0.025, 0.09, mat('#3f5a2a'), 0.4); }
  if (i === 7) { const q = mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 26), glow('#ffd860'), 0, 0.34, 0); q.rotation.x = Math.PI / 2; g.add(q); }
  if (i === 8) { rod(0.15, 0.14, 0.09, mat('#d8a82c', { roughness: 0.2, metalness: 0.8 }), 0.17); for (let k = 0; k < 7; k++) { const x = Math.cos(k * 0.9) * 0.14, z = Math.sin(k * 0.9) * 0.14; g.add(mesh(new THREE.ConeGeometry(0.03, 0.1, 4), mat('#d8a82c', { roughness: 0.2, metalness: 0.8 }), x, 0.25, z), mesh(ball(0.016, 8, 6), gloss('#c01830'), x, 0.31, z)); } }
  if (i === 9) { const c = chicken(); c.position.y = 0.12; c.scale.setScalar(0.85); g.add(c); }
  return g;
}

export function person(colour, name, hatIndex = 0) {
  const root = new THREE.Group(), suit = mat(colour), dark = mat('#26221f'), body = new THREE.Group();
  root.add(body);
  body.add(mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 12), suit, 0, 1.08, 0));
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.36, 0.16), dark, 0, 1.15, -0.22));
  const head = personHead(colour), worn = hat(hatIndex);
  head.userData.lid.add(worn);
  head.position.y = 1.64;
  body.add(head);
  const arms = [-1, 1].map((s) => { const a = limb(0.55, 0.06, 0.05, suit); a.position.set(s * 0.26, 1.35, 0); body.add(a); return a; });
  const legs = [-1, 1].map((s) => { const l = limb(0.78, 0.085, 0.07, dark); l.position.set(s * 0.1, 0.8, 0); body.add(l); return l; });
  for (const a of arms) a.add(mesh(ball(0.062, 10, 8), mat('#e2b48e', { roughness: 0.5 }, 'face'), 0, -0.58, 0));
  for (const l of legs) l.add(mesh(new THREE.BoxGeometry(0.13, 0.1, 0.26), gloss('#1a1512'), 0, -0.76, 0.05));
  body.add(mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 14), mat('#1f1812'), 0, 0.92, 0));
  for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.05, 0.42, 0.03), mat('#1f1812'), s * 0.11, 1.18, 0.19));
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(256, 64, (g, w, h) => {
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
    head.scale.setScalar(s.big ? 2.3 : 1);
    head.position.y = s.big ? 1.82 : 1.64;
    if (s.wave) arms[1].rotation.set(0, 0, 2.7 + Math.sin(t * 5) * 0.35);
    if (s.lying) { body.rotation.set(-Math.PI / 2, 0, 0); body.position.y = 0.2; }
    head.userData.gape(s.lying ? 0.35 : s.v ?? 0);
    tag.visible = !s.untagged;
    if (worn.userData.spin) worn.userData.spin.rotation.y = t * 14;
  };
  return root;
}

export function doll(v) {
  const root = new THREE.Group(), pale = gloss('#e2d8c8');
  root.add(mesh(new THREE.ConeGeometry(0.12, 0.26, 10), mat(['#8c2f39', '#33558b', '#7a7a3a', '#6b3f7a', '#8b5a2b'][v % 5]), 0, 0.13, 0));
  const head = new THREE.Group();
  head.position.y = 0.32;
  head.add(mesh(ball(0.085, 14, 10), pale), mesh(ball(0.09, 12, 8), mat('#2a1a10'), 0, 0.02, -0.02));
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
  const root = new THREE.Group(), yellow = mat('#f2c230'), red = mat('#d42a1c');
  root.add(mesh(ball(), yellow, 0, 0.12, 0, 0.1, 0.12, 0.17), mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 8), yellow, 0, 0.27, 0.12));
  root.add(mesh(ball(0.06, 10, 8), yellow, 0, 0.4, 0.13), mesh(ball(), red, 0, 0.47, 0.12, 0.015, 0.035, 0.05));
  const beak = mesh(new THREE.ConeGeometry(0.03, 0.08, 6), mat('#e8801a'), 0, 0.4, 0.21);
  beak.rotation.x = Math.PI / 2;
  root.add(beak);
  return root;
}

// The Moth: too big for the ceiling, all wings and red eyes.
export function mothHead() {
  const head = new THREE.Group(), fur = mat('#241b16', { roughness: 1 });
  head.add(mesh(ball(1, 18, 14), fur, 0, 0, 0, 0.17, 0.15, 0.15));
  for (const s of [-1, 1]) {
    head.add(mesh(ball(1, 16, 12), gloss('#7a0c08'), s * 0.095, 0.03, 0.09, 0.075, 0.085, 0.07));
    head.add(mesh(ball(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4a30' }), s * 0.085, 0.04, 0.158, 0.012, 0.016, 0.006));
    for (let i = 0; i < 9; i++) {
      const barb = mesh(new THREE.ConeGeometry(0.006, 0.1 - i * 0.006, 4), fur, s * (0.05 + i * 0.024), 0.15 + i * 0.022, 0.03);
      barb.rotation.z = -s * 2.2;
      head.add(barb);
    }
    for (let i = 0; i < 4; i++) {
      const fang = mesh(new THREE.ConeGeometry(0.011, 0.15 - i * 0.025, 6), gloss('#c9bb92'), s * (0.014 + i * 0.024), -0.13 + i * 0.012, 0.135 - i * 0.012);
      fang.rotation.z = Math.PI + s * (0.1 + i * 0.12);
      head.add(fang);
    }
  }
  const maw = mesh(ball(1, 12, 10), gloss('#050102'), 0, -0.075, 0.11, 0.06, 0.03, 0.04);
  head.add(maw);
  head.userData.gape = (v) => maw.scale.set(0.06 + v * 0.02, 0.03 + v * 0.045, 0.04);
  return head;
}

export function moth() {
  const root = new THREE.Group(), fly = new THREE.Group(), fur = mat('#2c221b', { roughness: 1 }), r = rng(4);
  fly.position.y = 2.05;
  root.add(fly);
  fly.add(mesh(ball(1, 14, 12), fur, 0, 0, 0, 0.19, 0.2, 0.24));
  for (let i = 0; i < 5; i++) fly.add(mesh(ball(1, 12, 8), mat(i % 2 ? '#15100d' : '#3b2f26', { roughness: 1 }), 0, -0.12 - i * 0.11, -0.12 - i * 0.03, 0.16 - i * 0.022, 0.085, 0.16 - i * 0.022));
  const head = mothHead();
  head.position.set(0, 0.08, 0.27);
  fly.add(head);
  const paint = picture(256, 256, (g, w, h) => {
    g.fillStyle = '#6d5a42'; g.beginPath(); g.moveTo(0, 90); g.bezierCurveTo(90, -30, 250, 0, 250, 60); g.bezierCurveTo(250, 130, 190, 140, 180, 150); g.bezierCurveTo(200, 220, 120, 270, 0, 190); g.fill();
    g.globalCompositeOperation = 'source-atop';
    blotches(g, w, h, r, 22, '25,14,6', 50, 0.5);
    g.strokeStyle = 'rgba(20,10,4,.7)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 130); g.lineTo(250, i * 32); g.stroke(); }
    for (const [c, s] of [['#120a06', 34], ['#a5813c', 25], ['#120a06', 16], ['#d9d0b8', 5]]) { g.fillStyle = c; g.beginPath(); g.arc(165, 70, s, 0, 7); g.fill(); } // an eye that watches back
  });
  const cloth = mat('#7d6a58', { map: paint, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  const wings = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(1.25, 1.25);
    g.translate(0.62, 0, 0);
    const pivot = new THREE.Group(), w = mesh(g, cloth, 0, 0, -0.05);
    if (s < 0) pivot.scale.x = -1;
    w.rotation.x = -0.35;
    pivot.add(w);
    fly.add(pivot);
    return pivot;
  });
  for (let i = 0; i < 6; i++) {
    const l = limb(0.5, 0.012, 0.004, fur);
    l.position.set((i % 2 ? 1 : -1) * 0.1, -0.1, 0.1 - Math.floor(i / 2) * 0.09);
    l.rotation.set(-0.3, 0, (i % 2 ? 1 : -1) * 0.45);
    fly.add(l);
  }
  root.userData.pose = (t) => {
    fly.position.y = 2.02 + Math.sin(t * 3) * 0.1;
    fly.rotation.z = Math.sin(t * 1.7) * 0.15;
    wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * -(0.25 + Math.sin(t * 34) * 0.65); });
  };
  return root;
}

// Nibbles: a thief in his Sunday best.
export function thief() {
  const root = new THREE.Group(), hide = mat('#5f7a44', { roughness: 0.6 }), coat = mat('#3b2140'), body = new THREE.Group();
  root.add(body);
  body.add(mesh(ball(1, 14, 12), coat, 0, 0.42, -0.02, 0.17, 0.22, 0.16));
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.1);
  head.add(mesh(ball(1, 16, 12), hide, 0, 0, 0, 0.15, 0.12, 0.14));
  const nose = mesh(new THREE.ConeGeometry(0.035, 0.2, 8), hide, 0, -0.02, 0.2);
  nose.rotation.x = Math.PI / 2 + 0.3;
  const grin = mesh(new THREE.TorusGeometry(0.07, 0.009, 6, 14, Math.PI), gloss('#d8cf9a'), 0, -0.035, 0.12);
  grin.rotation.z = Math.PI;
  head.add(nose, grin);
  for (const s of [-1, 1]) {
    head.add(mesh(ball(0.04, 12, 8), gloss('#f0d53a'), s * 0.055, 0.045, 0.105), mesh(ball(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: '#000000' }), s * 0.055, 0.045, 0.14));
    const ear = mesh(new THREE.ConeGeometry(0.05, 0.3, 6), hide, s * 0.22, 0.05, 0);
    ear.rotation.z = -s * 1.25;
    head.add(ear);
  }
  head.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 16), mat('#0d0b0c'), 0, 0.1, -0.02), mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.19, 16), mat('#0d0b0c'), 0, 0.2, -0.02), mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.035, 16), mat('#7c1a22'), 0, 0.13, -0.02));
  body.add(head);
  const legs = [-1, 1].map((s) => { const l = limb(0.26, 0.03, 0.025, hide); l.position.set(s * 0.08, 0.26, 0); l.add(mesh(new THREE.BoxGeometry(0.08, 0.04, 0.2), gloss('#120d0a'), 0, -0.25, 0.06)); body.add(l); return l; });
  const arms = [-1, 1].map((s) => { const a = limb(0.32, 0.026, 0.02, hide); a.position.set(s * 0.16, 0.52, 0); body.add(a); return a; });
  root.userData.pose = (t, full) => {
    body.position.y = Math.abs(Math.sin(t * 15)) * 0.09;
    body.rotation.set(0.25, 0, Math.sin(t * 15) * 0.12);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 15 + i * Math.PI) * 1.1; });
    arms.forEach((a, i) => a.rotation.set(full ? -2.9 : Math.sin(t * 15 + i * Math.PI) * 0.8, 0, (i ? 1 : -1) * 0.2));
    head.rotation.z = Math.sin(t * 7) * 0.2;
  };
  return root;
}

// The bodies of the five residents; residents.js says what they do. Models face +Z, feet at y = 0.
// Each entry is [body, head]: the head alone fills the screen when it gets you.
import * as THREE from '../vendor/three.module.js';
import { rng } from './level.js';
import { ball, limb, mesh } from './models.js';
import { mat, gloss, metal, glow, skin as flesh, picture } from './surfaces.js';

const black = () => new THREE.MeshBasicMaterial({ color: '#030101' });
const rod = (a, b, h, m, x = 0, y = 0, z = 0) => mesh(new THREE.CylinderGeometry(a, b, h, 14), m, x, y, z);

// A round mouth full of teeth that opens with gape(v).
function maw(size, count, tooth) {
  const g = new THREE.Group();
  g.add(mesh(ball(1, 18, 12), black(), 0, 0, 0, size, size, size * 0.4));
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + ring * 0.2, long = 0.42 - ring * 0.1, q = size * (1 - ring * 0.2 - long / 2); // roots in the lip, tips inward
    const t = mesh(new THREE.ConeGeometry(size * 0.09, size * long, 5), tooth, Math.cos(a) * q, Math.sin(a) * q, size * (0.36 - ring * 0.05));
    t.rotation.z = a + Math.PI / 2;
    g.add(t);
  }
  return g;
}

function dial() {
  return picture(256, 256, (g, w) => {
    g.fillStyle = '#cfc09a'; g.fillRect(0, 0, w, w);
    const r = rng(5);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(70,40,15,${r() * 0.16})`; g.beginPath(); g.arc(r() * w, r() * w, 8 + r() * 34, 0, 7); g.fill(); }
    g.translate(128, 128); g.fillStyle = '#1a100a'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.fillText(s, 0, -98); g.restore(); });
    g.lineWidth = 2; g.strokeStyle = '#2a1810';
    for (let i = 0; i < 6; i++) { let a = r() * 7, d = 10; g.beginPath(); g.moveTo(0, 0); while (d < 128) { d += 18; a += (r() - 0.5) * 0.5; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.stroke(); }
  });
}

function fatherHead() {
  const head = new THREE.Group(), wood = mat('#23140c', { roughness: 0.4 }), face = new THREE.Group();
  const back = rod(0.2, 0.2, 0.12, wood); back.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.195, 0.022, 10, 36), metal('#8a6a2c'), 0, 0, 0.06);
  const plate = mesh(new THREE.CircleGeometry(0.185, 36), mat('#ffffff', { map: dial(), roughness: 0.6 }), 0, 0, 0.066);
  const hand = (l) => { const h = new THREE.Group(); h.position.z = 0.078; h.add(mesh(new THREE.BoxGeometry(0.013, l, 0.004), black(), 0, l / 2, 0)); face.add(h); return h; };
  const hour = hand(0.09), minute = hand(0.15), mouth = maw(0.075, 16, gloss('#c9b88a'));
  mouth.position.set(0, -0.075, 0.07);
  for (const s of [-1, 1]) face.add(mesh(ball(1, 12, 10), black(), s * 0.07, 0.055, 0.066, 0.026, 0.034, 0.012), mesh(ball(0.006, 8, 6), glow('#ff3a18'), s * 0.07, 0.055, 0.079));
  head.add(back, rim, plate, face, mouth);
  head.add(rod(0.24, 0.24, 0.018, mat('#0b0909'), 0, 0.2, 0), rod(0.15, 0.14, 0.27, mat('#0b0909'), 0, 0.33, 0));
  head.userData.gape = (v) => mouth.scale.set(0.35 + v * 0.55, 0.2 + v * 0.75, 0.6 + v * 0.3);
  head.userData.hands = (t) => { minute.rotation.z = -Math.floor(t) * Math.PI / 6; hour.rotation.z = -t * 0.05; };
  head.userData.gape(0);
  return head;
}

function father() {
  const root = new THREE.Group(), suit = mat('#0e0c10', { roughness: 0.85 }), hand = flesh('#b9ad98'), body = new THREE.Group();
  root.add(body);
  const legs = [-1, 1].map((s) => { const l = limb(1.25, 0.075, 0.055, suit); l.position.set(s * 0.1, 1.25, 0); l.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.3), gloss('#070606'), 0, -1.22, 0.07)); body.add(l); return l; });
  body.add(mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.85, 12), suit, 0, 1.62, 0, 1, 1, 0.62), mesh(ball(1, 14, 10), suit, 0, 2.03, 0, 0.27, 0.08, 0.14));
  body.add(mesh(new THREE.ConeGeometry(0.075, 0.34, 4), mat('#a89f8c'), 0, 1.86, 0.105), mesh(new THREE.BoxGeometry(0.035, 0.3, 0.02), mat('#5a0d10'), 0, 1.85, 0.15));
  const chain = mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 20, Math.PI), metal('#8a6a2c'), 0.02, 1.55, 0.13); chain.rotation.z = Math.PI; body.add(chain);
  const arms = [-1, 1].map((s) => { const a = limb(1.15, 0.055, 0.04, suit); a.position.set(s * 0.27, 2.0, 0); for (let i = 0; i < 4; i++) { const f = limb(0.26, 0.012, 0.004, hand); f.position.set((i - 1.5) * 0.022, -1.13, 0); f.rotation.z = (i - 1.5) * 0.1; a.add(f); } body.add(a); return a; });
  const head = fatherHead(); head.position.set(0, 2.36, 0.05); body.add(head);
  root.userData.pose = (t, { walking }) => {
    legs.forEach((l, i) => { l.rotation.x = walking ? Math.sin(t * 5 + i * Math.PI) * 0.45 : 0; });
    arms.forEach((a, i) => a.rotation.set(-0.95 + Math.sin(t * 2 + i) * 0.05, 0, (i ? 1 : -1) * 0.12));
    head.rotation.z = Math.floor(t) % 2 ? 0.14 : -0.14; // ticks like a pendulum
    head.userData.hands(t);
  };
  return root;
}

function doctorHead() {
  const head = new THREE.Group(), skin = flesh('#7d7868'), cloth = mat('#4d5c52', { roughness: 0.95 });
  head.add(mesh(ball(1, 22, 16), skin, 0, 0, 0, 0.14, 0.19, 0.16), mesh(ball(1, 16, 12), cloth, 0, 0.09, -0.02, 0.15, 0.12, 0.165));
  const mask = new THREE.Group(), jaw = maw(0.072, 14, metal('#c8ccd0'));
  mask.add(mesh(ball(1, 16, 12), cloth, 0, 0, 0, 0.105, 0.085, 0.085), mesh(ball(1, 10, 8), mat('#5c100e'), 0.02, -0.02, 0.045, 0.05, 0.04, 0.045));
  mask.position.set(0, -0.085, 0.085); jaw.position.set(0, -0.085, 0.13);
  for (const s of [-1, 1]) {
    const cup = rod(0.042, 0.047, 0.05, metal('#6a6c70'), s * 0.056, 0.025, 0.145); cup.rotation.x = Math.PI / 2;
    head.add(cup, mesh(new THREE.CircleGeometry(0.036, 20), gloss('#0a1410'), s * 0.056, 0.025, 0.172), mesh(ball(0.008, 8, 6), glow('#c8fff0'), s * 0.056, 0.03, 0.172));
  }
  const band = mesh(new THREE.TorusGeometry(0.158, 0.012, 8, 28), mat('#1c1714'), 0, 0.105, 0); band.rotation.x = Math.PI / 2;
  const mirror = rod(0.065, 0.05, 0.02, metal('#d8dce0'), 0, 0.14, 0.165); mirror.rotation.x = Math.PI / 2;
  head.add(mask, jaw, band, mirror, mesh(ball(0.014, 10, 8), glow('#eafff8'), 0, 0.14, 0.18));
  head.userData.gape = (v) => { jaw.visible = v > 0.05; jaw.scale.setScalar(0.3 + v * 0.6); mask.position.y = -0.085 - v * 0.07; mask.rotation.x = v * 0.5; };
  head.userData.gape(0);
  return head;
}

function doctor() {
  const root = new THREE.Group(), coat = mat('#66655a', { roughness: 0.95, side: THREE.DoubleSide }), gore = mat('#2c0504'), glove = gloss('#4a6b60'), body = new THREE.Group();
  root.add(body);
  const profile = [[0.33, 0.35], [0.27, 0.9], [0.2, 1.25], [0.25, 1.62], [0.08, 1.76]].map(([x, y]) => new THREE.Vector2(x, y));
  body.add(mesh(new THREE.LatheGeometry(profile, 18), coat, 0, 0, 0, 1, 1, 0.75), mesh(new THREE.BoxGeometry(0.3, 0.75, 0.02), mat('#39443c'), 0, 0.95, 0.2), mesh(ball(1, 12, 8), gore, 0.05, 1.05, 0.208, 0.09, 0.17, 0.012), mesh(ball(1, 12, 8), gore, -0.07, 0.8, 0.208, 0.05, 0.1, 0.012));
  const legs = [-1, 1].map((s) => { const l = limb(0.6, 0.07, 0.06, mat('#2c302c')); l.position.set(s * 0.1, 0.6, 0); l.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.26), gloss('#6a685e'), 0, -0.57, 0.05)); body.add(l); return l; });
  const arms = [-1, 1].map((s) => {
    const a = limb(0.4, 0.06, 0.05, coat), f = limb(0.42, 0.042, 0.035, glove); f.position.y = -0.38; f.rotation.x = -0.9; a.add(f); a.position.set(s * 0.25, 1.56, 0); body.add(a);
    f.add(mesh(ball(0.05, 10, 8), glove, 0, -0.44, 0));
    if (s > 0) { const n = new THREE.Group(); n.position.set(0, -0.46, 0.04); n.rotation.x = Math.PI / 2; n.add(rod(0.026, 0.026, 0.2, gloss('#4a7a34'), 0, 0.1, 0), rod(0.003, 0.003, 0.2, metal('#e0e4e8'), 0, 0.29, 0), rod(0.03, 0.03, 0.012, metal('#b8bcc0'), 0, -0.06, 0)); f.add(n); }
    return a;
  });
  const head = doctorHead(); head.position.set(0, 1.94, 0.05); body.add(head);
  root.userData.pose = (t, { chase }) => {
    const q = chase ? 11 : 4;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * q + i * Math.PI) * (chase ? 0.8 : 0.35); });
    arms.forEach((a, i) => { a.rotation.x = (i || chase ? -0.75 : -0.15) + Math.sin(t * q + i * Math.PI) * 0.12; });
    body.rotation.x = chase ? 0.16 : 0.05;
    head.rotation.z = Math.sin(t * 1.3) * 0.12;
  };
  return root;
}

function diggerHead() {
  const head = new THREE.Group(), hide = flesh('#c98f84'), mouth = maw(0.15, 22, gloss('#d8c69a')), r = rng(3);
  head.add(mesh(ball(1, 26, 18), hide, 0, 0, -0.05, 0.22, 0.22, 0.17), mesh(new THREE.TorusGeometry(0.165, 0.045, 12, 30), hide, 0, 0, 0.07));
  mouth.position.z = 0.09; head.add(mouth);
  for (let i = 0; i < 24; i++) { const a = r() * 6.28; const f = mesh(new THREE.ConeGeometry(0.012, 0.09 + r() * 0.06, 5), hide, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.06); f.rotation.z = a - Math.PI / 2; head.add(f); }
  for (let i = 0; i < 30; i++) head.add(mesh(ball(0.012 + r() * 0.02, 6, 5), mat('#2d2118'), (r() - 0.5) * 0.36, (r() - 0.2) * 0.26, 0.05 + r() * 0.06));
  head.userData.gape = (v) => { mouth.scale.set(0.5 + v * 0.28, 0.5 + v * 0.32, 0.7 + v * 0.4); head.scale.setScalar(0.8); };
  head.userData.gape(0);
  return head;
}

function digger() {
  const root = new THREE.Group(), r = rng(8), soil = mat('#3a2c20', { roughness: 1 }), skin = flesh('#a89a86'), mound = new THREE.Group();
  root.add(mound);
  mound.add(mesh(ball(1, 18, 10), soil, 0, -0.05, 0, 0.62, 0.3, 0.62));
  const lumps = Array.from({ length: 34 }, () => { const a = r() * 6.28, d = r() * 0.75, s = 0.04 + r() * 0.1, m = mesh(new THREE.DodecahedronGeometry(s), soil, Math.cos(a) * d, 0.24 * (1 - d) + 0.03, Math.sin(a) * d); m.userData.y = m.position.y; mound.add(m); return m; });
  // Trail of broken ground behind it.
  for (let i = 0; i < 12; i++) mound.add(mesh(new THREE.DodecahedronGeometry(0.05 + r() * 0.07), soil, (r() - 0.5) * 0.4, 0.02, -0.7 - i * 0.16));
  const arms = Array.from({ length: 8 }, (_, i) => {
    const pivot = new THREE.Group(), fore = new THREE.Group(), a = (i / 8) * Math.PI * 2, d = 0.5;
    fore.add(rod(0.028, 0.045, 0.7, skin, 0, 0.35, 0), mesh(ball(1, 10, 8), skin, 0, 0.73, 0, 0.045, 0.055, 0.025));
    for (let k = 0; k < 5; k++) { const f = rod(0.004, 0.01, 0.15, skin, (k - 2) * 0.018, 0.83, 0.02); f.rotation.set(0.5, 0, -(k - 2) * 0.13); fore.add(f); }
    pivot.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); pivot.rotation.y = a + Math.PI; pivot.add(fore); root.add(pivot);
    return fore;
  });
  root.userData.pose = (t, { grip, walking }) => {
    lumps.forEach((m, i) => { m.position.y = m.userData.y + (walking || grip ? Math.abs(Math.sin(t * 12 + i * 2.1)) * 0.09 : 0); });
    mound.scale.setScalar(grip ? 1.25 : 1);
    arms.forEach((f, i) => {
      const up = grip ? 0.9 + Math.sin(t * 9 + i * 1.7) * 0.22 : i < 2 ? 0.16 : -0.95; // while digging, only a few fingers show
      f.position.y = up - 0.85;
      f.rotation.x = grip ? 0.35 + Math.sin(t * 7 + i) * 0.16 : 0;
    });
  };
  return root;
}

function clownHead() {
  const head = new THREE.Group(), paint = flesh('#a8a294'), red = gloss('#7a0c12'), wig = mat('#7c2410', { roughness: 1 }), r = rng(21);
  head.add(mesh(ball(1, 24, 18), paint, 0, 0, 0, 0.17, 0.2, 0.17));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) head.add(mesh(ball(0.045 + r() * 0.035, 8, 6), wig, s * (0.15 + r() * 0.1), 0.02 + r() * 0.17, -0.06 + (r() - 0.5) * 0.13));
    head.add(mesh(ball(1, 14, 10), mat('#1f3f8a'), s * 0.066, 0.05, 0.13, 0.045, 0.075, 0.03), mesh(ball(1, 12, 10), black(), s * 0.066, 0.045, 0.15, 0.03, 0.038, 0.02), mesh(ball(0.009, 8, 6), glow('#ffd23a'), s * 0.066, 0.045, 0.17), mesh(ball(1, 12, 8), red, s * 0.11, -0.04, 0.125, 0.03, 0.03, 0.015));
  }
  const lips = mesh(new THREE.TorusGeometry(0.085, 0.017, 10, 28, Math.PI), red, 0, -0.045, 0.145); lips.rotation.z = Math.PI; lips.rotation.x = -0.15;
  const mouth = maw(0.085, 18, gloss('#d9c98c')); mouth.position.set(0, -0.085, 0.14);
  head.add(mesh(ball(0.036, 14, 12), red, 0, -0.005, 0.185), lips, mouth, mesh(new THREE.ConeGeometry(0.055, 0.17, 16), gloss('#2c57a8'), 0.05, 0.25, 0), mesh(ball(0.022, 10, 8), mat('#e8e0c8'), 0.05, 0.34, 0));
  head.userData.gape = (v) => { mouth.visible = v > 0.05; mouth.scale.set(0.5 + v * 0.35, 0.15 + v * 0.7, 0.8); };
  head.userData.gape(0);
  return head;
}

function clown() {
  const root = new THREE.Group(), body = new THREE.Group(), a = mat('#6e5f22'), b = mat('#47102b'), glove = mat('#8d887a');
  root.add(body);
  body.add(mesh(ball(1, 20, 14), a, -0.004, 1.15, 0, 0.3, 0.42, 0.26), mesh(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI), b, 0, 1.15, 0, 0.304, 0.424, 0.264));
  body.children[1].rotation.y = Math.PI / 2;
  for (let i = 0; i < 3; i++) body.add(mesh(ball(0.045, 12, 10), gloss('#b3121c'), 0, 0.98 + i * 0.17, 0.25 - Math.abs(i - 1) * 0.02));
  for (let i = 0; i < 18; i++) { const q = (i / 18) * 6.283, m = mesh(ball(1, 8, 6), glove, Math.cos(q) * 0.17, 1.6, Math.sin(q) * 0.17, 0.06, 0.02, 0.06); m.rotation.z = Math.cos(q) * -0.3; body.add(m); }
  const legs = [-1, 1].map((s) => { const l = limb(0.8, 0.11, 0.075, s < 0 ? b : a); l.position.set(s * 0.13, 0.85, 0); l.add(mesh(ball(1, 14, 10), gloss('#b3121c'), 0, -0.8, 0.13, 0.09, 0.06, 0.24)); body.add(l); return l; });
  const arms = [-1, 1].map((s) => { const l = limb(0.75, 0.07, 0.05, s < 0 ? a : b); l.position.set(s * 0.27, 1.48, 0); l.add(mesh(ball(1, 12, 10), glove, 0, -0.8, 0, 0.07, 0.09, 0.05)); body.add(l); return l; });
  const head = clownHead(); head.position.set(0, 1.83, 0.03); body.add(head);
  root.userData.pose = (t, { chase }) => {
    const beat = t * (chase ? 13 : 6.5);
    body.position.y = Math.abs(Math.sin(beat)) * (chase ? 0.06 : 0.12);
    body.rotation.set(chase ? 0.3 : 0, 0, chase ? 0 : Math.sin(beat) * 0.16);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(beat + i * Math.PI) * (chase ? 1 : 0.45); });
    arms.forEach((l, i) => l.rotation.set(chase ? -1.55 + Math.sin(beat) * 0.1 : Math.sin(beat + i * Math.PI) * 0.9, 0, (i ? 1 : -1) * (chase ? 0.08 : 1.3 + Math.sin(beat) * 0.7)));
    head.rotation.z = chase ? Math.sin(t * 21) * 0.12 : Math.sin(beat) * 0.35;
    head.userData.gape(chase ? 0.7 + Math.sin(t * 17) * 0.25 : 0);
  };
  return root;
}

function gardenerHead() {
  const head = new THREE.Group(), sack = mat('#5f4e34', { roughness: 1 }), straw = mat('#6b5629', { roughness: 1, side: THREE.DoubleSide }), r = rng(31);
  head.add(mesh(ball(1, 20, 14), sack, 0, 0, 0, 0.16, 0.2, 0.16), mesh(new THREE.ConeGeometry(0.11, 0.13, 12), sack, 0, -0.18, 0));
  for (const s of [-1, 1]) { head.add(mesh(ball(1, 12, 10), black(), s * 0.062, 0.03, 0.135, 0.04, 0.047, 0.025), mesh(ball(0.011, 8, 6), glow('#9dff4a'), s * 0.062, 0.03, 0.16)); for (let i = 0; i < 5; i++) { const q = mesh(new THREE.BoxGeometry(0.005, 0.03, 0.004), black(), s * (0.02 + i * 0.022), -0.075 + i * i * 0.0035, 0.152 - i * 0.008); q.rotation.z = s * 0.3; head.add(q); } }
  const mouth = maw(0.08, 15, mat('#3c4a1e')); mouth.position.set(0, -0.085, 0.13); head.add(mouth);
  const brim = mesh(new THREE.CylinderGeometry(0.1, 0.36, 0.07, 26, 1, true), straw, 0, 0.14, 0); brim.rotation.set(0.12, 0, 0.08);
  head.add(brim, mesh(ball(1, 16, 10), straw, 0, 0.17, 0, 0.14, 0.13, 0.14));
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, m = mesh(new THREE.ConeGeometry(0.006, 0.16, 4), straw, Math.cos(a) * 0.1, -0.22, Math.sin(a) * 0.1); m.rotation.set(Math.sin(a) * 0.6 + Math.PI, 0, Math.cos(a) * 0.6); head.add(m); }
  head.userData.gape = (v) => { mouth.visible = v > 0.05; mouth.scale.set(0.45 + v * 0.5, 0.25 + v * 0.75, 0.8); };
  head.userData.gape(0);
  return head;
}

function gardener() {
  const root = new THREE.Group(), body = new THREE.Group(), coat = mat('#1c2416', { roughness: 1, side: THREE.DoubleSide }), trunk = mat('#4a3a26', { roughness: 1 }), leaf = mat('#1d3010', { roughness: 0.9, side: THREE.DoubleSide }), r = rng(12);
  root.add(body);
  const profile = [[0.4, 0.4], [0.33, 0.95], [0.28, 1.35], [0.34, 1.75], [0.1, 1.95]].map(([x, y]) => new THREE.Vector2(x, y));
  body.add(mesh(new THREE.LatheGeometry(profile, 14), coat, 0, 0, 0, 1, 1, 0.75));
  for (let i = 0; i < 220; i++) { const a = r() * 6.28, y = 0.45 + r() * 1.45, d = 0.33 - Math.abs(y - 1.6) * 0.05, m = mesh(new THREE.ConeGeometry(0.04, 0.1, 3), leaf, Math.cos(a) * d, y, Math.sin(a) * d * 0.76); m.rotation.set(r() * 3, r() * 3, r() * 3); body.add(m); }
  const legs = [-1, 1].map((s) => { const l = limb(0.75, 0.09, 0.07, trunk); l.position.set(s * 0.14, 0.75, 0); l.add(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.34), mat('#1c1610'), 0, -0.7, 0.07)); body.add(l); return l; });
  const arms = [-1, 1].map((s) => { const l = limb(0.8, 0.075, 0.05, coat); l.position.set(s * 0.34, 1.72, 0); l.rotation.set(-1.15, 0, -s * 0.33); for (let i = 0; i < 4; i++) { const f = limb(0.18, 0.016, 0.004, trunk); f.position.set((i - 1.5) * 0.025, -0.78, 0); l.add(f); } body.add(l); return l; });
  // Shears as long as an arm.
  const shears = new THREE.Group(), steel = metal('#8d9296');
  const blades = [-1, 1].map((s) => { const k = new THREE.Group(), blade = mesh(new THREE.ConeGeometry(0.05, 0.75, 4), steel, 0, 0.38, 0, 1, 1, 0.22); k.add(blade, rod(0.018, 0.018, 0.42, mat('#5c2a14'), s * 0.05, -0.22, 0)); shears.add(k); return k; });
  shears.position.set(0, 1.42, 0.72); shears.rotation.x = 1.2; body.add(shears);
  const head = gardenerHead(); head.position.set(0, 2.14, 0.06); body.add(head);
  root.userData.pose = (t, { chase }) => {
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3.6 + i * Math.PI) * 0.4; });
    body.rotation.z = Math.sin(t * 3.6) * 0.06;
    const open = chase ? Math.max(0, Math.sin(t * 4.5)) * 0.42 : 0.05;
    blades.forEach((k, i) => { k.rotation.z = (i ? -1 : 1) * open; });
    arms.forEach((l) => { l.rotation.x = -1.15 + Math.sin(t * 3.6) * 0.05; });
    head.rotation.set(chase ? -0.1 : 0.3, Math.sin(t * 0.9) * 0.3, 0.12);
  };
  return root;
}

export const NEIGHBOURS = { house: [father, fatherHead], asylum: [doctor, doctorHead], catacombs: [digger, diggerHead], funfair: [clown, clownHead], garden: [gardener, gardenerHead] };

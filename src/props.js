// Furniture, toys, rites and loose things. All stand at y = 0 with their backs to -Z.
import * as THREE from '../vendor/three.module.js';
import { rng } from './level.js';
import { mat, metal, gloss, glow, wood, trim, plate, eyechart, doodles, picture, blotches } from './surfaces.js';

const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};
const ball = (r = 1, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

const OAK = '#6b4a30', DARK = '#3d291b', IRON = '#5a5852', RUST = '#5e4030', CLOTH = '#8d8672', WHITE = '#b9b7aa', BRASS = '#a8843c';

// The face on the jack-in-the-box.
function dollHead() {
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
  head.add(mesh(ball(1, 24, 18), mat('#ffffff', { map: face, roughness: 0.25 }), 0, 0, 0, 0.125, 0.165, 0.14));
  return head;
}

function kit() {
  const root = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = mesh(geo, m, x, y, z); q.rotation.set(rx, ry, rz); root.add(q); return q; };
  return {
    root,
    box: (w, h, d, m, x, y, z, ...rot) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, ...rot),
    rod: (r0, r1, h, m, x, y, z, ...rot) => add(new THREE.CylinderGeometry(r0, r1, h, 12), m, x, y, z, ...rot),
    orb: (m, x, y, z, sx, sy = sx, sz = sx) => { const q = mesh(ball(1, 14, 10), m, x, y, z, sx, sy, sz); root.add(q); return q; },
    ring: (R, r, m, x, y, z, ...rot) => add(new THREE.TorusGeometry(R, r, 7, 20), m, x, y, z, ...rot),
    turn: (points, m, x, y, z, ...rot) => add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 18), m, x, y, z, ...rot),
  };
}

const MAKE = {
  closet({ box }) {
    box(1.1, 2.2, 0.06, wood(DARK), 0, 1.1, -0.27);
    for (const s of [-1, 1]) {
      box(0.06, 2.2, 0.6, wood(DARK), s * 0.54, 1.1, 0);
      box(0.51, 2.1, 0.04, wood(OAK), s * 0.257, 1.08, 0.28);
      box(0.34, 0.7, 0.02, wood(DARK), s * 0.257, 0.6, 0.303);
      for (let i = 0; i < 8; i++) box(0.36, 0.022, 0.05, wood(DARK), s * 0.257, 1.25 + i * 0.09, 0.3, 0.6);
      box(0.025, 0.14, 0.04, metal(BRASS), s * 0.045, 1.05, 0.32);
      box(0.1, 0.1, 0.1, wood(DARK), s * 0.48, 0.02, 0.22);
    }
    box(1.2, 0.1, 0.7, wood(DARK), 0, 2.23, 0); box(1.0, 0.1, 0.6, wood(OAK), 0, 2.32, -0.02);
  },
  bed({ box, rod, orb }, v) {
    box(0.8, 0.08, 1.3, metal(IRON), 0, 0.38, 0); box(0.76, 0.16, 1.26, mat(CLOTH, { roughness: 1 }), 0, 0.5, 0);
    box(0.78, 0.05, 0.8, mat('#6a3b36', { roughness: 1 }), 0, 0.6, 0.22);
    orb(mat('#a8a08a'), 0, 0.63, -0.44, 0.24, 0.07, 0.15);
    for (const x of [-0.4, 0.4]) for (const z of [-0.64, 0.64]) { rod(0.02, 0.02, 1, metal(IRON), x, 0.5, z); orb(metal(BRASS), x, 1.02, z, 0.032); }
    for (const z of [-0.64, 0.64]) { rod(0.015, 0.015, 0.8, metal(IRON), 0, 0.95, z, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) rod(0.009, 0.009, 0.5, metal(IRON), -0.27 + i * 0.135, 0.7, z); }
    if (v < 0.4) orb(mat('#7d7663', { roughness: 1 }), 0, 0.66, 0.12, 0.23, 0.17, 0.5); // someone under the covers?
  },
  chair({ box, root }, v) {
    box(0.48, 0.05, 0.46, wood(OAK), 0, 0.47, 0);
    for (const x of [-0.2, 0.2]) { box(0.045, 0.47, 0.045, wood(OAK), x, 0.23, 0.19); box(0.045, 1.05, 0.045, wood(OAK), x, 0.52, -0.2); }
    for (let i = 0; i < 3; i++) box(0.4, 0.07, 0.025, wood(DARK), 0, 0.67 + i * 0.15, -0.2);
    root.rotation.y = (v - 0.5) * 2;
    if (v > 0.8) { root.rotation.z = Math.PI / 2; root.position.y = 0.25; }
  },
  wheelchair({ box, ring, rod, root }, v) {
    box(0.48, 0.05, 0.46, mat('#2a1a17'), 0, 0.5, 0); box(0.48, 0.55, 0.04, mat('#2a1a17'), 0, 0.8, -0.24, -0.12);
    for (const s of [-1, 1]) {
      ring(0.31, 0.02, metal(IRON), s * 0.3, 0.33, -0.08, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) rod(0.004, 0.004, 0.6, metal(IRON), s * 0.3, 0.33, -0.08, (i * Math.PI) / 4);
      ring(0.09, 0.015, metal(IRON), s * 0.24, 0.1, 0.32, 0, Math.PI / 2);
      rod(0.014, 0.014, 0.45, metal(IRON), s * 0.26, 0.7, 0, Math.PI / 2); rod(0.014, 0.014, 0.25, metal(IRON), s * 0.24, 1.06, -0.36, Math.PI / 2);
      box(0.14, 0.02, 0.2, metal(IRON), s * 0.12, 0.14, 0.42);
    }
    root.rotation.y = (v - 0.5) * 1.6;
  },
  drip({ rod, ring, orb, box }) {
    rod(0.015, 0.015, 1.8, metal(IRON), 0, 0.95, 0); ring(0.12, 0.01, metal(IRON), 0, 1.8, 0);
    for (let i = 0; i < 5; i++) rod(0.012, 0.012, 0.3, metal(IRON), Math.cos(i * 1.257) * 0.14, 0.05, Math.sin(i * 1.257) * 0.14, Math.PI / 2, 0, -i * 1.257 + Math.PI / 2);
    orb(gloss('#5c1512'), 0.12, 1.58, 0, 0.07, 0.13, 0.03); rod(0.005, 0.005, 1, gloss('#5c1512'), 0.15, 1, 0.03, 0, 0, 0.08);
    box(0.3, 0.02, 0.2, metal(IRON), 0, 0.95, 0.1);
  },
  curtain({ box, rod }, v) {
    rod(0.015, 0.015, 1.3, metal(IRON), 0, 2.05, 0, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) rod(0.015, 0.015, 2.05, metal(IRON), s * 0.64, 1.02, 0);
    for (let i = 0; i < 13; i++) box(0.1, 1.7, 0.018, mat(i % 4 ? '#77786a' : '#66675b', { roughness: 1, side: THREE.DoubleSide }), -0.58 + i * 0.097, 1.17, (i % 2) * 0.05, 0, (i % 2 ? 1 : -1) * 0.5);
    if (v < 0.3) box(0.5, 0.35, 0.03, mat('#4a0c0a', { roughness: 0.4 }), 0.1, 1.1, 0.05);
  },
  tub({ box, turn, rod, orb }) {
    const t = turn([[0.01, 0.16], [0.24, 0.16], [0.33, 0.32], [0.37, 0.58], [0.4, 0.6], [0.4, 0.56], [0.36, 0.32], [0.26, 0.12], [0.01, 0.12]], mat(WHITE, { roughness: 0.15, side: THREE.DoubleSide }, 'tub'), 0, 0, 0);
    t.scale.set(1.55, 1, 0.9);
    orb(mat('#1d0504', { roughness: 0.05 }, 'bathwater'), 0, 0.42, 0, 0.53, 0.01, 0.3);
    for (const x of [-0.35, 0.35]) for (const z of [-0.2, 0.2]) orb(metal(BRASS), x, 0.07, z, 0.05, 0.08, 0.05);
    rod(0.02, 0.02, 0.3, metal(BRASS), 0, 0.72, -0.34); rod(0.018, 0.018, 0.16, metal(BRASS), 0, 0.86, -0.27, Math.PI / 2);
    box(0.02, 0.02, 0.16, metal(BRASS), 0.1, 0.8, -0.34);
  },
  sink({ box, rod, orb }, v) {
    box(0.6, 0.18, 0.44, gloss(WHITE), 0, 0.85, -0.25); orb(gloss('#6f6d62'), 0, 0.94, -0.22, 0.23, 0.03, 0.15); rod(0.09, 0.13, 0.8, gloss(WHITE), 0, 0.4, -0.3);
    rod(0.014, 0.014, 0.16, metal(BRASS), 0, 1.02, -0.4); rod(0.012, 0.012, 0.12, metal(BRASS), 0, 1.09, -0.35, Math.PI / 2);
    box(0.62, 0.8, 0.04, wood(DARK), 0, 1.65, -0.56); box(0.54, 0.72, 0.02, mat('#59636a', { roughness: 0.04, metalness: 0.95 }, 'mirror'), 0, 1.65, -0.535);
    if (v < 0.5) orb(mat('#3d0806', { roughness: 0.1 }), 0.05, 0.955, -0.2, 0.13, 0.012, 0.09);
  },
  toilet({ box, turn, rod }) {
    turn([[0.12, 0], [0.13, 0.1], [0.11, 0.2], [0.2, 0.38], [0.23, 0.42], [0.17, 0.42], [0.1, 0.3]], gloss(WHITE), 0, 0, 0.05).scale.z = 1.25;
    box(0.42, 0.04, 0.03, wood(OAK), 0, 0.62, -0.2); box(0.4, 0.42, 0.04, wood(OAK), 0, 0.64, -0.21, -0.1);
    rod(0.03, 0.03, 1, metal(IRON), 0, 1.1, -0.35); box(0.46, 0.3, 0.2, wood(DARK), 0, 1.75, -0.35);
    rod(0.006, 0.006, 0.5, metal(BRASS), 0.2, 1.4, -0.27);
  },
  shelf({ box }, v) {
    const r = rng(Math.floor(v * 1e6));
    box(1.1, 2.2, 0.03, wood(DARK), 0, 1.1, -0.42);
    for (const s of [-1, 1]) box(0.05, 2.2, 0.32, wood(DARK), s * 0.55, 1.1, -0.28);
    for (let i = 0; i < 6; i++) {
      const y = 0.06 + i * 0.42;
      box(1.1, 0.04, 0.32, wood(OAK), 0, y, -0.28);
      if (i === 5) break;
      for (let x = -0.5; x < 0.47;) {
        const w = 0.03 + r() * 0.05, h = 0.2 + r() * 0.13;
        if (r() < 0.82) box(w * 0.92, h, 0.2, mat(['#5b1d1a', '#1f3a34', '#5a4320', '#26304a', '#3d3630'][Math.floor(r() * 5)], { roughness: 0.7 }, 'book'), x + w / 2, y + 0.02 + h / 2, -0.27 + r() * 0.03, 0, 0, r() < 0.1 ? 0.2 : 0);
        x += w;
      }
    }
  },
  desk({ box, rod, orb }) {
    box(1.15, 0.05, 0.62, wood(OAK), 0, 0.76, -0.05);
    for (const s of [-1, 1]) { box(0.32, 0.7, 0.54, wood(DARK), s * 0.39, 0.38, -0.06); for (let i = 0; i < 3; i++) { box(0.27, 0.19, 0.02, wood(OAK), s * 0.39, 0.16 + i * 0.22, 0.22); orb(metal(BRASS), s * 0.39, 0.16 + i * 0.22, 0.24, 0.015); } }
    box(0.22, 0.01, 0.3, mat('#b0a584'), -0.1, 0.79, 0, 0, 0.3); box(0.2, 0.04, 0.27, mat('#3a1614'), 0.3, 0.8, -0.05, 0, -0.4);
    rod(0.07, 0.09, 0.03, metal(BRASS), -0.42, 0.8, -0.15); rod(0.012, 0.012, 0.3, metal(BRASS), -0.42, 0.95, -0.15); rod(0.06, 0.14, 0.12, gloss('#1c4a35'), -0.42, 1.13, -0.13);
  },
  globe({ rod, orb, ring }) {
    rod(0.05, 0.22, 0.06, wood(DARK), 0, 0.03, 0); rod(0.03, 0.04, 0.55, wood(OAK), 0, 0.32, 0);
    orb(mat('#6f7a5a', { roughness: 0.35 }), 0, 0.92, 0, 0.27); ring(0.31, 0.014, metal(BRASS), 0, 0.92, 0, 0, 0, 0.4); ring(0.31, 0.012, wood(DARK), 0, 0.92, 0, Math.PI / 2);
  },
  pew({ box }) {
    box(1.4, 0.06, 0.42, wood(OAK), 0, 0.46, 0); box(1.4, 0.6, 0.05, wood(OAK), 0, 0.76, -0.22, -0.12); box(1.44, 0.06, 0.08, wood(DARK), 0, 1.07, -0.26);
    for (const s of [-1, 1]) box(0.06, 1, 0.5, wood(DARK), s * 0.7, 0.5, -0.02);
  },
  statue({ box, turn, orb, rod }) {
    const stone = mat('#7b7870', { roughness: 0.9 });
    box(0.6, 0.45, 0.5, stone, 0, 0.22, -0.1); turn([[0.28, 0], [0.2, 0.5], [0.15, 0.85], [0.2, 1.05], [0.07, 1.2]], stone, 0, 0.45, -0.1);
    orb(stone, 0, 1.76, -0.06, 0.1, 0.13, 0.11); orb(mat('#6d6a63', { roughness: 1 }), 0, 1.8, -0.1, 0.13, 0.16, 0.13);
    for (const s of [-1, 1]) { rod(0.035, 0.05, 0.4, stone, s * 0.12, 1.35, 0.08, -1.1, 0, s * 0.6); orb(gloss('#3a0806'), s * 0.035, 1.75, 0.045, 0.012, 0.05, 0.008); }
  },
  candelabra({ rod, orb, box }, v) {
    rod(0.03, 0.18, 0.06, metal(BRASS), 0, 0.03, 0); rod(0.015, 0.02, 1.2, metal(BRASS), 0, 0.62, 0); box(0.6, 0.025, 0.025, metal(BRASS), 0, 1.2, 0);
    for (let i = -2; i <= 2; i++) { const h = 0.1 + ((v * 7 + i * i) % 1) * 0.12; rod(0.022, 0.024, h, mat('#c9bfa2'), i * 0.14, 1.22 + h / 2, 0); if ((i + 2 + Math.floor(v * 9)) % 3) orb(glow('#ff9a3a'), i * 0.14, 1.26 + h, 0, 0.012, 0.03, 0.012); }
  },
  stove({ box, rod, orb }) {
    box(0.95, 0.85, 0.62, metal('#33312f'), 0, 0.45, -0.1); box(0.97, 0.04, 0.66, metal('#211f1e'), 0, 0.89, -0.1); box(0.5, 0.42, 0.03, metal('#1a1817'), -0.12, 0.42, 0.22); rod(0.012, 0.012, 0.4, metal(BRASS), -0.12, 0.68, 0.26, 0, 0, Math.PI / 2);
    for (const x of [-0.25, 0.22]) for (const z of [-0.25, 0.08]) rod(0.1, 0.1, 0.015, metal('#0e0d0d'), x, 0.92, z);
    for (let i = 0; i < 4; i++) orb(metal(BRASS), 0.38, 0.3 + i * 0.13, 0.23, 0.025);
    rod(0.17, 0.15, 0.24, metal(RUST), -0.25, 1.05, 0.08); rod(0.07, 0.07, 1.9, metal('#33312f'), 0.3, 1.9, -0.32); orb(mat('#6d1a12', { roughness: 0.1 }, 'stew'), -0.25, 1.15, 0.08, 0.15, 0.02, 0.15);
  },
  fridge({ box }, v) {
    box(0.8, 1.7, 0.62, gloss('#8d8f7c'), 0, 0.88, -0.1); box(0.76, 0.5, 0.05, gloss('#9ea08c'), 0, 1.43, 0.23); box(0.76, 1.05, 0.05, gloss('#9ea08c'), v < 0.4 ? 0.06 : 0, 0.63, v < 0.4 ? 0.28 : 0.23, 0, v < 0.4 ? -0.35 : 0);
    box(0.03, 0.3, 0.05, metal(IRON), -0.3, 1.4, 0.28); box(0.03, 0.45, 0.05, metal(IRON), -0.3, 0.9, 0.28); box(0.82, 0.08, 0.6, metal(IRON), 0, 0.04, -0.1);
  },
  table({ box, orb, rod }, v) {
    box(1.2, 0.05, 0.7, wood(OAK), 0, 0.78, -0.05);
    for (const x of [-0.52, 0.52]) for (const z of [-0.32, 0.22]) box(0.06, 0.76, 0.06, wood(DARK), x, 0.38, z);
    orb(gloss(WHITE), -0.3, 0.82, 0, 0.13, 0.02, 0.13); orb(mat('#5a1713', { roughness: 0.2 }), -0.3, 0.84, 0, 0.07, 0.03, 0.05); rod(0.04, 0.05, 0.2, gloss('#274034'), 0.3, 0.9, -0.15);
    box(0.02, 0.012, 0.26, metal('#8b8b88'), 0.05, 0.81, 0.05, 0, v * 3); box(0.03, 0.02, 0.1, wood(DARK), 0.07, 0.81, 0.2, 0, v * 3);
  },
  hooks({ box, ring, rod, orb }, v) {
    box(1.4, 0.06, 0.06, metal(RUST), 0, 2.2, -0.6);
    for (let i = 0; i < 4; i++) {
      const x = -0.5 + i * 0.33;
      rod(0.006, 0.006, 0.35, metal(IRON), x, 2.02, -0.56); ring(0.05, 0.01, metal(IRON), x, 1.82, -0.56);
      if ((i + Math.floor(v * 4)) % 2) orb(mat('#6d2620', { roughness: 0.3 }), x, 1.5, -0.54, 0.09, 0.28, 0.08);
    }
  },
  barrel({ turn, ring }, v) {
    for (const [x, z] of v < 0.5 ? [[0, 0]] : [[-0.26, 0], [0.32, -0.12]]) {
      turn([[0.01, 0], [0.24, 0], [0.3, 0.2], [0.32, 0.42], [0.3, 0.65], [0.24, 0.85], [0.01, 0.85]], wood(OAK), x, 0, z);
      for (const y of [0.12, 0.73]) ring(0.282, 0.013, metal(RUST), x, y, z, Math.PI / 2);
    }
  },
  crate({ box }, v) {
    const one = (x, y, z, s, a) => { box(s, s, s, wood(OAK), x, y + s / 2, z, 0, a); for (const k of [0.06, 0.94]) box(s * 1.04, s * 0.1, s * 1.04, wood(DARK), x, y + s * k, z, 0, a); };
    one(-0.05, 0, 0, 0.62, (v - 0.5) * 0.6);
    if (v > 0.4) one(0, 0.63, 0, 0.42, v * 3);
    if (v > 0.7) one(0.5, 0, 0.1, 0.36, v * 5);
  },
  pipes({ rod, ring }, v) {
    for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.35; rod(0.045 + (i % 2) * 0.03, 0.045 + (i % 2) * 0.03, 3, metal(i % 2 ? RUST : IRON), x, 1.5, -0.6); for (const y of [0.5, 2.1]) rod(0.1, 0.1, 0.05, metal(RUST), x, y + i * 0.1, -0.6); }
    ring(0.11, 0.016, metal('#7a201a'), -0.25, 1.2 + v * 0.3, -0.48); rod(0.012, 0.012, 0.14, metal(IRON), -0.25, 1.2 + v * 0.3, -0.54, Math.PI / 2);
  },
  cage({ box, rod }, v) {
    box(0.95, 0.05, 0.75, metal(RUST), 0, 0.03, 0); box(0.95, 0.05, 0.75, metal(RUST), 0, 1.1, 0);
    for (let i = 0; i < 9; i++) { rod(0.01, 0.01, 1.1, metal(IRON), -0.45 + i * 0.1125, 0.55, 0.36); rod(0.01, 0.01, 1.1, metal(IRON), -0.45 + i * 0.1125, 0.55, -0.36); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (s < 0 || v < 0.5 || i < 2) rod(0.01, 0.01, 1.1, metal(IRON), s * 0.46, 0.55, -0.3 + i * 0.12);
  },
  clock({ box, rod, orb }) {
    box(0.5, 0.35, 0.36, wood(DARK), 0, 0.17, -0.25); box(0.38, 1.2, 0.28, wood(OAK), 0, 0.93, -0.25); box(0.54, 0.55, 0.36, wood(DARK), 0, 1.78, -0.25); box(0.62, 0.06, 0.42, wood(OAK), 0, 2.08, -0.25);
    rod(0.2, 0.2, 0.02, mat('#c9bf9c'), 0, 1.79, -0.06, Math.PI / 2); box(0.012, 0.15, 0.01, mat('#0c0a08'), 0.02, 1.84, -0.045, 0, 0, -0.3); box(0.014, 0.1, 0.01, mat('#0c0a08'), -0.03, 1.8, -0.045, 0, 0, 0.9);
    box(0.24, 0.85, 0.02, mat('#0b0806', { roughness: 0.1 }), 0, 0.95, -0.105); orb(metal(BRASS), 0.03, 0.72, -0.09, 0.07, 0.07, 0.01); rod(0.005, 0.005, 0.5, metal(BRASS), 0.015, 1, -0.09, 0, 0, 0.05);
  },
  plant({ turn, box }, v) {
    turn([[0.01, 0], [0.15, 0], [0.22, 0.36], [0.24, 0.38], [0.19, 0.36], [0.01, 0.33]], mat('#7a4a34'), 0, 0, 0);
    const r = rng(Math.floor(v * 1e6));
    for (let i = 0; i < 15; i++) box(0.025, 0.6 + r() * 0.6, 0.006, mat(i % 3 ? '#3d3820' : '#544425', { roughness: 1 }), (r() - 0.5) * 0.2, 0.7, (r() - 0.5) * 0.2, (r() - 0.5) * 1.1, r() * 3, (r() - 0.5) * 1.1);
  },
  dresser({ box, orb }, v) {
    box(1.1, 0.86, 0.46, wood(DARK), 0, 0.47, -0.2); box(1.18, 0.04, 0.52, wood(OAK), 0, 0.92, -0.2);
    for (let i = 0; i < 3; i++) { const out = i === Math.floor(v * 4) ? 0.16 : 0; box(1, 0.23, 0.03, wood(OAK), 0, 0.2 + i * 0.265, 0.04 + out); if (out) box(0.94, 0.19, 0.2, wood(DARK), 0, 0.2 + i * 0.265, 0); for (const s of [-1, 1]) orb(metal(BRASS), s * 0.28, 0.2 + i * 0.265, 0.065 + out, 0.02); }
    box(0.2, 0.26, 0.02, metal(BRASS), 0.3, 1.07, -0.2, -0.2); box(0.16, 0.21, 0.01, mat('#17110d'), 0.3, 1.072, -0.187, -0.2);
  },
  cross({ box, root }, v) {
    box(0.07, 0.66, 0.045, wood(OAK), 0, 0, 0); box(0.38, 0.07, 0.045, wood(OAK), 0, 0.13, 0.002);
    root.position.y = 1.85;
    root.rotation.z = v < 0.6 ? Math.PI : (v - 0.8) * 0.5; // mostly upside down
  },
  piano({ box }) {
    box(1.4, 1.2, 0.36, wood('#2c1b13'), 0, 0.62, -0.18); box(1.44, 0.05, 0.46, wood('#3d261a'), 0, 1.24, -0.16); box(1.4, 0.1, 0.32, wood('#2c1b13'), 0, 0.68, 0.14); box(1.28, 0.02, 0.17, gloss('#cfc7b0'), 0, 0.74, 0.18);
    for (let i = 0; i < 22; i++) if (![2, 6].includes(i % 7)) box(0.026, 0.024, 0.1, gloss('#0b0909'), -0.61 + i * 0.058, 0.76, 0.14);
    for (const s of [-1, 1]) box(0.08, 0.66, 0.08, wood('#2c1b13'), s * 0.64, 0.33, 0.24);
    box(0.36, 0.26, 0.01, mat('#b8ae90'), 0, 1.0, 0.03, -0.15);
  },
  gramophone({ box, rod, turn }) {
    box(0.55, 0.72, 0.5, wood(DARK), 0, 0.36, -0.1); box(0.46, 0.18, 0.42, wood(OAK), 0, 0.81, -0.1); rod(0.17, 0.17, 0.02, gloss('#0c0a0a'), 0, 0.92, -0.06); rod(0.045, 0.045, 0.024, mat('#8b2a22'), 0, 0.921, -0.06);
    rod(0.018, 0.018, 0.4, metal(BRASS), -0.14, 1.08, -0.25, 0.2);
    turn([[0.02, 0], [0.04, 0.2], [0.1, 0.36], [0.24, 0.47], [0.33, 0.5]], mat(BRASS, { roughness: 0.3, metalness: 0.7, side: THREE.DoubleSide }, 'horn'), -0.14, 1.22, -0.22, 0.9);
  },
  // --- the asylum ---
  locker({ box }) {
    box(1.1, 2.2, 0.62, metal('#5d6e66'), 0, 1.1, -0.02);
    for (const s of [-1, 1]) { box(0.52, 2.1, 0.03, metal('#6d8077'), s * 0.27, 1.1, 0.3); for (let i = 0; i < 6; i++) box(0.3, 0.02, 0.02, mat('#0a0c0b'), s * 0.27, 1.62 + i * 0.06, 0.32); box(0.03, 0.12, 0.04, metal(IRON), s * 0.08, 1.1, 0.33); box(0.16, 0.08, 0.01, mat('#b5ad8c'), s * 0.27, 1.45, 0.32); }
  },
  gurney({ box, rod, orb, ring }, v) {
    box(0.72, 0.09, 1.3, mat('#8a8d7e'), 0, 0.82, 0); box(0.7, 0.04, 1.28, metal(IRON), 0, 0.75, 0);
    for (const x of [-0.32, 0.32]) { rod(0.014, 0.014, 1.3, metal(IRON), x, 0.95, 0, Math.PI / 2); for (const z of [-0.55, 0.55]) { rod(0.016, 0.016, 0.66, metal(IRON), x, 0.42, z); ring(0.06, 0.02, mat('#151515'), x, 0.08, z, 0, Math.PI / 2); } }
    if (v < 0.55) { const c = mat('#a5a28e', { roughness: 1 }); orb(c, 0, 0.95, 0.1, 0.24, 0.13, 0.5); orb(c, 0, 0.97, -0.48, 0.12, 0.13, 0.14); rod(0.025, 0.018, 0.4, mat('#a89a86'), 0.36, 0.72, 0.1, 0, 0, 0.12); } else for (const z of [-0.3, 0.3]) box(0.74, 0.02, 0.07, mat('#4a2a1a'), 0, 0.88, z);
  },
  restraint({ box, rod }) {
    box(0.62, 0.08, 0.6, wood(DARK), 0, 0.5, 0); box(0.62, 1, 0.08, wood(DARK), 0, 1, -0.28); box(0.3, 0.22, 0.05, mat('#4a2a1a'), 0, 1.4, -0.22); rod(0.16, 0.16, 0.1, metal(BRASS), 0, 1.72, -0.2); rod(0.01, 0.01, 0.6, metal(IRON), 0.1, 1.95, -0.25, 0, 0, 0.3);
    for (const s of [-1, 1]) { box(0.08, 0.05, 0.55, wood(OAK), s * 0.32, 0.78, 0); box(0.1, 0.07, 0.07, mat('#4a2a1a'), s * 0.32, 0.82, 0.16); box(0.07, 0.8, 0.07, wood(DARK), s * 0.28, 0.4, 0.26); box(0.07, 0.5, 0.07, wood(DARK), s * 0.28, 0.25, -0.26); box(0.12, 0.07, 0.05, mat('#4a2a1a'), s * 0.16, 0.2, 0.3); }
  },
  cabinet({ box, rod }, v) {
    const r = rng(Math.floor(v * 1e6));
    box(0.95, 1.9, 0.04, metal('#7d857c'), 0, 0.95, -0.4); for (const s of [-1, 1]) box(0.04, 1.9, 0.36, metal('#7d857c'), s * 0.47, 0.95, -0.22);
    for (let i = 0; i < 5; i++) { box(0.92, 0.025, 0.34, metal('#7d857c'), 0, 0.08 + i * 0.45, -0.22); if (i < 4) for (let k = 0; k < 7; k++) if (r() < 0.75) { const h = 0.08 + r() * 0.17; rod(0.035, 0.035, h, gloss(['#4a2a14', '#1f3f36', '#7c7a68', '#51160f'][Math.floor(r() * 4)]), -0.38 + k * 0.125, 0.095 + i * 0.45 + h / 2, -0.2 + r() * 0.1); } }
    box(0.46, 1.8, 0.02, mat('#39464a', { roughness: 0.05, metalness: 0.4 }), -0.3, 0.98, 0.14, 0, 1.1);
  },
  eyechart({ root }) { root.add(mesh(new THREE.PlaneGeometry(0.6, 0.8), mat('#ffffff', () => ({ map: eyechart(), roughness: 0.7 }), 'eyechart'), 0, 1.65, 0)); },
  doodles({ root }) { root.add(mesh(new THREE.PlaneGeometry(2.4, 1.5), mat('#ffffff', () => ({ map: doodles(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 'doodles'), 0, 1.3, -0.585)); },
  // --- the catacombs ---
  casket({ box, root }, v) {
    const shape = new THREE.Shape([[-0.27, -1.05], [0.27, -1.05], [0.47, 0.5], [0.27, 1.05], [-0.27, 1.05], [-0.47, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
    const slab = (d, m, z, s = 1) => { const q = mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), m, 0, 1.08, z, s, s, 1); root.add(q); return q; };
    slab(0.5, wood(DARK), -0.3); slab(0.05, wood(OAK), 0.2, 0.97);
    box(0.06, 0.8, 0.03, metal(BRASS), 0, 1.35, 0.265); box(0.34, 0.06, 0.03, metal(BRASS), 0, 1.5, 0.265);
    if (v > 0) root.rotation.z = (v - 0.5) * 0.08;
  },
  bones({ rod, orb }, v) {
    const r = rng(Math.floor(v * 1e6)), b = mat('#a89b79', { roughness: 0.7 }), d = mat('#0a0705');
    for (let i = 0; i < 24; i++) rod(0.02, 0.026, 0.42, b, (r() - 0.5) * 0.9, 0.04 + r() * 0.22, (r() - 0.5) * 0.6, r() * 3, r() * 3, Math.PI / 2 + (r() - 0.5));
    for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * 0.7, y = 0.18 + r() * 0.22, z = 0.05 + r() * 0.22; orb(b, x, y, z, 0.1, 0.105, 0.12); orb(b, x, y - 0.08, z + 0.05, 0.06, 0.045, 0.06); for (const s of [-1, 1]) orb(d, x + s * 0.04, y, z + 0.1, 0.027, 0.03, 0.025); }
  },
  skulls({ box, orb }, v) {
    const b = mat('#a89b79', { roughness: 0.7 }), d = mat('#0a0705');
    for (const y of [1.1, 1.75]) { box(1.3, 0.05, 0.26, mat('#4f4a42'), 0, y, -0.5); for (let i = 0; i < 5; i++) { if ((i + Math.floor(v * 10)) % 4 === 0) continue; const x = -0.5 + i * 0.25; orb(b, x, y + 0.13, -0.48, 0.09, 0.1, 0.11); orb(b, x, y + 0.055, -0.43, 0.055, 0.04, 0.055); for (const s of [-1, 1]) orb(d, x + s * 0.036, y + 0.13, -0.388, 0.024, 0.027, 0.02); } }
  },
  urn({ turn }, v) { turn([[0.01, 0], [0.13, 0], [0.09, 0.08], [0.22, 0.35], [0.24, 0.5], [0.12, 0.66], [0.16, 0.72], [0.1, 0.7], [0.01, 0.6]], mat(v < 0.5 ? '#7a6a58' : '#5c625c', { roughness: 0.6 }), 0, 0, 0); },
  // --- the funfair ---
  booth({ box, rod, orb }) {
    box(1.1, 2.2, 0.05, mat('#7a1f1c'), 0, 1.1, -0.3);
    for (const s of [-1, 1]) { box(0.05, 2.2, 0.6, mat('#c2b392'), s * 0.53, 1.1, 0); for (let i = 0; i < 6; i++) rod(0.05, 0.055, 2.05, mat(i % 2 ? '#8f2320' : '#701915', { roughness: 0.95 }), s * (0.06 + i * 0.085), 1.06, 0.26); }
    box(1.25, 0.32, 0.72, mat('#c79a3a', { roughness: 0.5 }), 0, 2.3, 0); for (let i = 0; i < 7; i++) orb(glow('#ffb040'), -0.54 + i * 0.18, 2.3, 0.38, 0.03);
  },
  horse({ box, rod, orb, root }, v) {
    const c = gloss(['#c9bfae', '#2f2a2a', '#8a5a34', '#9aa4b0'][Math.floor(v * 4)]), red = gloss('#8f1f22');
    rod(0.025, 0.025, 2.9, metal(BRASS), 0, 1.45, 0); orb(c, 0, 1, 0, 0.2, 0.22, 0.46); const neck = rod(0.1, 0.15, 0.5, c, 0, 1.32, 0.42, 0.6); neck.castShadow = true;
    orb(c, 0, 1.55, 0.6, 0.09, 0.1, 0.2); orb(gloss('#0a0808'), 0.08, 1.6, 0.6, 0.02); orb(gloss('#0a0808'), -0.08, 1.6, 0.6, 0.02); box(0.1, 0.03, 0.1, gloss('#d8cfae'), 0, 1.48, 0.75);
    box(0.03, 0.46, 0.2, mat('#1d1512'), 0, 1.42, 0.3, 0.6); box(0.3, 0.08, 0.36, red, 0, 1.2, -0.02); for (const [x, z, a] of [[-0.12, 0.3, -0.9], [0.12, 0.3, -0.3], [-0.12, -0.32, 0.8], [0.12, -0.32, 0.3]]) rod(0.05, 0.035, 0.62, c, x, 0.62, z - Math.sin(a) * 0.28, a);
    root.rotation.y = (v - 0.5) * 2.4;
  },
  carousel({ rod, box, orb, turn, root }) {
    rod(1.2, 1.25, 0.2, wood('#7a2a24'), 0, 0.1, 0); rod(0.2, 0.24, 2.9, gloss('#c79a3a'), 0, 1.6, 0); turn([[0.01, 0.75], [0.7, 0.35], [1.3, 0], [1.3, -0.22], [1.22, -0.2]], mat('#8f2320', { side: THREE.DoubleSide }), 0, 3.1, 0);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; orb(glow(i % 2 ? '#ffb040' : '#ff5a3c'), Math.cos(a) * 1.3, 3.0, Math.sin(a) * 1.3, 0.035); box(0.02, 0.5, 0.12, mat(i % 2 ? '#c2b392' : '#c79a3a'), Math.cos(a) * 1.02, 3.3, Math.sin(a) * 1.02, 0, -a); }
    for (let i = 0; i < 4; i++) { const h = prop('horse', 0.5 + i * 0.001 - 0.12 * (i % 2)); h.scale.setScalar(0.72); const a = (i * Math.PI) / 2; h.position.set(Math.cos(a) * 0.85, 0.15 + (i % 2) * 0.18, Math.sin(a) * 0.85); h.rotation.y = -a; root.add(h); }
  },
  cart({ box, rod, ring, orb }) {
    box(1, 0.65, 0.55, gloss('#8f2320'), 0, 0.7, -0.05); box(0.94, 0.62, 0.5, mat('#5a6a70', { roughness: 0.05, transparent: true, opacity: 0.35 }), 0, 1.34, -0.05); box(1.1, 0.07, 0.68, mat('#c2b392'), 0, 1.72, -0.05); box(0.96, 0.24, 0.05, gloss('#c79a3a'), 0, 1.88, 0.2);
    const r = rng(3); for (let i = 0; i < 46; i++) orb(mat('#d8c890'), (r() - 0.5) * 0.8, 1.06 + r() * 0.14, -0.05 + (r() - 0.5) * 0.4, 0.035);
    for (const s of [-1, 1]) { ring(0.24, 0.02, wood(OAK), s * 0.54, 0.26, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) rod(0.008, 0.008, 0.48, wood(OAK), s * 0.54, 0.26, 0, (i * Math.PI) / 4); }
  },
  balloons({ orb, rod }, v) {
    const r = rng(Math.floor(v * 1e6)); rod(0.07, 0.1, 0.16, metal(IRON), 0, 0.08, 0);
    for (let i = 0; i < 8; i++) { const x = (r() - 0.5) * 0.7, y = 1.75 + r() * 0.7, z = (r() - 0.5) * 0.6; orb(gloss(['#a3202a', '#c79a3a', '#2f5fa0', '#3f8a4a'][i % 4]), x, y, z, 0.14, 0.18, 0.14); rod(0.003, 0.003, y - 0.2, mat('#b9b39e'), x / 2, y / 2, z / 2, Math.atan2(z, y), 0, -Math.atan2(x, y)); }
  },
  clown({ box, orb, ring, rod }) { // a painted board with a hole where a face should go
    box(0.8, 1.6, 0.05, mat('#2f5fa0'), 0, 0.95, 0); orb(mat('#d8cfbc'), 0, 1.55, 0, 0.32, 0.36, 0.045); orb(mat('#050303'), 0, 1.55, 0.03, 0.16, 0.2, 0.03);
    for (const s of [-1, 1]) { orb(mat('#b8401c'), s * 0.34, 1.66, 0, 0.14, 0.17, 0.05); orb(gloss('#e8e2d0'), s * 0.05, 1.59, 0.045, 0.016); box(0.05, 1.7, 0.05, wood(DARK), s * 0.3, 0.8, -0.06); }
    ring(0.2, 0.03, mat('#c9b98e'), 0, 1.14, 0.03); for (let i = 0; i < 3; i++) orb(gloss('#c79a3a'), 0, 0.95 - i * 0.2, 0.03, 0.05, 0.05, 0.02); rod(0.01, 0.2, 0.34, mat('#a3202a'), 0, 2.02, 0);
  },
  jack({ box, ring, orb, root }) {
    box(0.6, 0.6, 0.6, gloss('#2f5fa0'), 0, 0.3, 0); box(0.62, 0.05, 0.62, gloss('#c79a3a'), 0, 0.62, -0.28, -1.2); for (let i = 0; i < 7; i++) ring(0.13, 0.014, metal(IRON), Math.sin(i) * 0.02, 0.62 + i * 0.065, 0, Math.PI / 2);
    const h = dollHead(); h.position.set(0, 1.22, 0); h.scale.setScalar(1.15); root.add(h); for (const s of [-1, 1]) { orb(gloss('#8f2320'), s * 0.14, 1.42, 0, 0.09, 0.05, 0.06); orb(metal(BRASS), s * 0.24, 1.4, 0, 0.025); } ring(0.13, 0.04, mat('#c9b98e'), 0, 1.08, 0, Math.PI / 2);
  },
  drum({ rod, ring }, v) { rod(0.32, 0.32, 0.34, gloss(v < 0.5 ? '#8f2320' : '#2f5fa0'), 0, 0.17, 0); rod(0.31, 0.31, 0.02, mat('#c9bfa2'), 0, 0.35, 0); for (const y of [0.02, 0.33]) ring(0.325, 0.018, metal(BRASS), 0, y, 0, Math.PI / 2); if (v > 0.4) { rod(0.2, 0.2, 0.22, gloss('#c79a3a'), 0.05, 0.47, 0); rod(0.19, 0.19, 0.02, mat('#c9bfa2'), 0.05, 0.59, 0); } },
  funmirror({ box, orb }, v) { box(1, 2.3, 0.08, gloss('#a07a2c'), 0, 1.15, -0.4); const q = orb(mat('#7d8c95', { roughness: 0.03, metalness: 0.9 }), 0, 1.15, -0.36, 0.42, 1.05, 0.05 + v * 0.08); q.castShadow = false; for (let i = 0; i < 8; i++) for (const s of [-1, 1]) orb(i % 3 ? glow('#ffb040') : mat('#2a2010'), s * 0.46, 0.2 + i * 0.28, -0.35, 0.025); },
  mask({ orb, box }, v) { const c = gloss(v < 0.5 ? '#c9c0aa' : '#8f2320'); orb(c, 0, 1.75, 0.02, 0.24, 0.32, 0.09); for (const s of [-1, 1]) { orb(mat('#050303'), s * 0.09, 1.82, 0.09, 0.05, 0.035, 0.03); orb(gloss('#a3202a'), s * 0.13, 1.66, 0.075, 0.04, 0.04, 0.02); } orb(mat('#050303'), 0, 1.58, 0.075, 0.12, 0.05, 0.03); box(0.18, 0.02, 0.02, gloss('#e8e2d0'), 0, 1.6, 0.1); },
  tentpole({ rod, ring }) { rod(0.09, 0.11, 4.4, mat('#c2b392'), 0, 2.2, 0); for (let i = 0; i < 9; i++) ring(0.105, 0.03, mat('#8f2320'), 0, 0.3 + i * 0.5, 0, Math.PI / 2 + 0.35); },
  podium({ rod, orb, turn }, v) { rod(0.75, 0.88, 0.45, gloss('#2f5fa0'), 0, 0.22, 0); rod(0.5, 0.62, 0.45, gloss('#8f2320'), 0, 0.67, 0); for (let i = 0; i < 10; i++) { const a = i * 0.628; orb(gloss('#c79a3a'), Math.cos(a) * 0.82, 0.25, Math.sin(a) * 0.82, 0.05); } if (v > 0.4) { turn([[0.01, 0], [0.24, 0], [0.24, 0.02], [0.14, 0.03], [0.17, 0.4], [0.01, 0.4]], mat('#0d0b0c'), 0.05, 0.9, 0); } },
  // --- the garden ---
  outhouse({ box, orb }) {
    box(1.1, 2.1, 0.05, wood('#5b5140'), 0, 1.05, -0.3); for (const s of [-1, 1]) box(0.05, 2.1, 0.62, wood('#5b5140'), s * 0.53, 1.05, 0); for (let i = 0; i < 6; i++) box(0.165, 1.95, 0.04, wood(i % 2 ? '#6b5f49' : '#574d3b'), -0.43 + i * 0.172, 1, 0.3);
    box(1.35, 0.07, 0.95, wood('#3d372b'), 0, 2.22, 0, 0.16); orb(mat('#060505'), 0, 1.6, 0.31, 0.1, 0.1, 0.02); box(0.04, 0.1, 0.05, metal(IRON), 0.4, 1, 0.33);
  },
  bench({ box }) { const s = mat('#74736a', { roughness: 0.9 }); box(1.3, 0.09, 0.42, s, 0, 0.46, 0); for (const x of [-0.48, 0.48]) box(0.16, 0.44, 0.36, s, x, 0.22, 0); box(0.4, 0.012, 0.3, mat('#38502c'), 0.3, 0.508, 0); },
  gnome({ orb, rod }, v) {
    const coat = gloss(['#2f5fa0', '#3f7a3a', '#8a5a24'][Math.floor(v * 3)]);
    orb(coat, 0, 0.2, 0, 0.15, 0.2, 0.13); orb(gloss('#c79078'), 0, 0.43, 0.02, 0.095); orb(gloss('#d8d4c8'), 0, 0.33, 0.08, 0.09, 0.13, 0.06); rod(0.004, 0.12, 0.3, gloss('#a3202a'), 0, 0.62, -0.01, -0.12); orb(gloss('#c0705c'), 0, 0.43, 0.12, 0.026);
    for (const s of [-1, 1]) { orb(gloss('#f0ece0'), s * 0.036, 0.465, 0.095, 0.019); orb(mat('#0a0806'), s * 0.036, 0.465, 0.113, 0.009); orb(gloss('#241a14'), s * 0.07, 0.03, 0.06, 0.055, 0.035, 0.08); rod(0.03, 0.03, 0.2, coat, s * 0.14, 0.25, 0.04, -0.6, 0, s * 0.4); }
  },
  bush({ orb }, v) { const r = rng(Math.floor(v * 1e6)); for (let i = 0; i < 9; i++) orb(trim(['#ffffff', 'hedge']), (r() - 0.5) * 0.7, 0.25 + r() * 0.5, (r() - 0.5) * 0.5, 0.2 + r() * 0.14); for (let i = 0; i < 9; i++) orb(gloss('#a3182a'), (r() - 0.5) * 0.9, 0.35 + r() * 0.55, 0.15 + r() * 0.25, 0.045); },
  barrow({ box, rod, ring, orb }) { box(0.6, 0.06, 0.8, metal(RUST), 0, 0.42, 0); for (const s of [-1, 1]) { box(0.05, 0.28, 0.8, metal(RUST), s * 0.32, 0.56, 0, 0, 0, -s * 0.25); rod(0.018, 0.018, 1.5, wood(OAK), s * 0.24, 0.42, -0.2, Math.PI / 2 - 0.1); box(0.04, 0.4, 0.04, wood(OAK), s * 0.24, 0.2, -0.4); } ring(0.16, 0.035, mat('#1a1714'), 0, 0.2, 0.55, 0, Math.PI / 2); orb(mat('#3a2c1e', { roughness: 1 }), 0, 0.52, 0, 0.27, 0.16, 0.36); rod(0.02, 0.026, 0.4, mat('#a89b79'), 0.05, 0.68, 0.05, 0.4, 0, 0.7); },
  tomb({ box, turn, orb, root }, v) {
    const s = mat(v < 0.5 ? '#6f706a' : '#5d615c', { roughness: 0.9 });
    if (v < 0.6) { box(0.7, 0.75, 0.14, s, 0, 0.4, -0.2); const top = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 20, 1, false, -Math.PI / 2, Math.PI), s, 0, 0.77, -0.2); top.rotation.x = -Math.PI / 2; root.add(top); } else { box(0.16, 1.2, 0.14, s, 0, 0.6, -0.2); box(0.66, 0.16, 0.14, s, 0, 0.85, -0.2); box(0.5, 0.2, 0.36, s, 0, 0.1, -0.2); }
    for (let i = 0; i < 4; i++) box(0.4 - i * 0.05, 0.025, 0.01, mat('#24241f'), 0, 0.72 - i * 0.09, -0.125); orb(mat('#33291c', { roughness: 1 }), 0, 0, 0.35, 0.36, 0.1, 0.55); if (v > 0.8) orb(mat('#050403'), 0, 0.03, 0.4, 0.27, 0.09, 0.42);
    root.rotation.z = (v - 0.5) * 0.22;
  },
  fountain({ turn, rod, orb }) {
    const s = mat('#7a786e', { roughness: 0.85, side: THREE.DoubleSide }), water = mat('#0f1a1c', { roughness: 0.03 });
    turn([[1.05, 0], [1.2, 0], [1.2, 0.5], [1.25, 0.55], [1.25, 0.62], [1.05, 0.62], [1.02, 0.2], [0.01, 0.2]], s, 0, 0, 0); rod(1.05, 1.05, 0.02, water, 0, 0.48, 0); turn([[0.16, 0], [0.12, 0.7], [0.2, 0.95], [0.62, 1.15], [0.66, 1.25], [0.5, 1.2], [0.01, 1.12]], s, 0, 0.2, 0); rod(0.55, 0.55, 0.02, water, 0, 1.39, 0);
    turn([[0.17, 0], [0.1, 0.35], [0.14, 0.6], [0.05, 0.75]], s, 0, 1.35, 0); orb(s, 0, 2.18, 0.02, 0.09, 0.12, 0.1); for (const k of [-1, 1]) { orb(gloss('#3a0806'), k * 0.032, 2.17, 0.105, 0.012, 0.05, 0.01); rod(0.03, 0.045, 0.5, s, k * 0.2, 2, 0.08, -0.4, 0, k * 1.3); }
  },
  tree({ rod, orb }, v) {
    const r = rng(Math.floor(v * 1e6)), bark = wood('#40362c'); rod(0.2, 0.36, 2.2, bark, 0, 1.1, 0, 0.05, 0, 0.04);
    const grow = (x, y, z, a, b, l, t) => { if (t < 0.018) return; const nx = x + Math.sin(a) * Math.cos(b) * l, ny = y + Math.cos(a) * l, nz = z + Math.sin(a) * Math.sin(b) * l; const m = rod(t * 0.65, t, l * 1.05, bark, (x + nx) / 2, (y + ny) / 2, (z + nz) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx - x, ny - y, nz - z).normalize()); for (let k = 0; k < 2; k++) grow(nx, ny, nz, a + (r() - 0.35) * 0.9, b + (r() - 0.5) * 2.4, l * 0.76, t * 0.62); };
    for (let i = 0; i < 4; i++) grow(0, 1.9 + r() * 0.3, 0, 0.5 + r() * 0.5, i * 1.57 + r(), 1, 0.13);
    rod(0.006, 0.006, 0.9, mat('#8d7a55'), 0.7, 2.6, 0); orb(gloss('#e2d8c8'), 0.7, 2.08, 0, 0.07); rod(0.02, 0.1, 0.22, mat('#6b3f7a'), 0.7, 1.94, 0); // somebody hung up a doll
  },
  // --- middles of rooms ---
  column({ rod, box }) { const s = mat('#8a8678', { roughness: 0.7 }); rod(0.26, 0.3, 2.5, s, 0, 1.5, 0); box(0.8, 0.25, 0.8, s, 0, 0.12, 0); box(0.76, 0.24, 0.76, s, 0, 2.88, 0); },
  stonepillar({ rod, box }) { const s = mat('#575049', { roughness: 0.95 }); for (let i = 0; i < 6; i++) rod(0.42 + (i % 2) * 0.04, 0.44 + ((i + 1) % 2) * 0.05, 0.5, s, (i % 2) * 0.03, 0.25 + i * 0.5, 0); box(1, 0.2, 1, s, 0, 0.1, 0); box(1.05, 0.25, 1.05, s, 0, 2.88, 0); },
  roundtable({ rod, turn, orb }) { rod(0.8, 0.8, 0.05, wood(OAK), 0, 0.78, 0); turn([[0.35, 0], [0.3, 0.06], [0.08, 0.2], [0.12, 0.45], [0.07, 0.76]], wood(DARK), 0, 0, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047; rod(0.13, 0.11, 0.015, gloss(WHITE), Math.cos(a) * 0.55, 0.815, Math.sin(a) * 0.55); } rod(0.03, 0.03, 0.2, mat('#d3c9ac'), 0, 0.9, 0); orb(glow('#ff9a3a'), 0, 1.03, 0, 0.012, 0.03, 0.012); },
  sarcophagus({ box, orb, rod }, v) { const s = mat('#6b655a', { roughness: 0.9 }); box(1, 0.2, 1.7, s, 0, 0.1, 0); box(0.8, 0.6, 1.5, s, 0, 0.5, 0); box(0.86, 0.16, 1.56, s, v < 0.5 ? 0.24 : 0, 0.88, 0, 0, v < 0.5 ? 0.18 : 0); if (v < 0.5) box(0.3, 0.02, 1.2, mat('#030202'), -0.24, 0.805, 0); orb(s, 0.1, 1, -0.5, 0.13, 0.1, 0.16); orb(s, 0.1, 0.98, 0.1, 0.2, 0.09, 0.5); rod(0.02, 0.02, 0.8, metal(IRON), 0.1, 1.07, 0.15, Math.PI / 2); },
  // --- rites ---
  well({ turn, box, rod, orb }) {
    const stone = mat('#66645d', { roughness: 0.95 });
    turn([[0.44, 0], [0.62, 0], [0.62, 0.62], [0.66, 0.66], [0.66, 0.74], [0.42, 0.74], [0.42, 0]], stone, 0, 0, 0.05);
    for (let y = 0; y < 3; y++) for (let i = 0; i < 12; i++) { const a = (i + (y % 2) / 2) * 0.5236; box(0.27, 0.17, 0.07, mat(i % 3 ? '#5b5952' : '#77746a', { roughness: 0.95 }), Math.cos(a) * 0.61, 0.13 + y * 0.2, 0.05 + Math.sin(a) * 0.61, 0, Math.PI / 2 - a); }
    orb(mat('#000000', { roughness: 0.03 }, 'pit'), 0, 0.5, 0.05, 0.43, 0.005, 0.43);
    for (const s of [-1, 1]) box(0.08, 1.7, 0.08, wood(DARK), s * 0.6, 0.95, 0.05);
    rod(0.05, 0.05, 1.3, wood(OAK), 0, 1.72, 0.05, 0, 0, Math.PI / 2); rod(0.008, 0.008, 0.7, mat('#8d7a55'), 0.1, 1.4, 0.05); rod(0.12, 0.09, 0.2, wood(OAK), 0.1, 0.96, 0.05);
  },
  candles({ box, rod }) {
    box(0.6, 0.85, 0.42, wood(DARK), 0, 0.42, 0); box(0.7, 0.05, 0.5, mat('#5c1c1a', { roughness: 1 }), 0, 0.87, 0); rod(0.1, 0.13, 0.03, metal(BRASS), 0, 0.91, 0); rod(0.05, 0.055, 0.32, mat('#d3c9ac', { roughness: 0.35 }), 0, 1.07, 0);
  },
  power({ box, rod, orb, ring }) {
    box(1.1, 0.75, 0.55, metal('#4a5a42'), 0, 0.5, -0.1); box(1.2, 0.12, 0.65, metal(IRON), 0, 0.08, -0.1); rod(0.22, 0.22, 0.5, metal(RUST), -0.2, 0.98, -0.1, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) box(0.02, 0.5, 0.57, metal(IRON), -0.45 + i * 0.09, 0.55, -0.1);
    box(0.4, 0.5, 0.06, metal('#2b2d29'), 0.32, 1.25, -0.2); ring(0.07, 0.01, metal(BRASS), 0.24, 1.32, -0.16); ring(0.07, 0.01, metal(BRASS), 0.41, 1.32, -0.16); orb(glow('#8a1006'), 0.32, 1.13, -0.16, 0.022);
    ring(0.2, 0.02, metal('#8a2a1c'), 0.55, 0.6, 0.24, 0, 0, 0); rod(0.018, 0.018, 0.16, metal(IRON), 0.71, 0.68, 0.32, Math.PI / 2); rod(0.06, 0.06, 1.7, metal(RUST), -0.45, 1.9, -0.3);
  },
  bells({ box }) {
    for (const s of [-1, 1]) box(0.09, 1.7, 0.09, wood(DARK), s * 0.42, 0.85, 0);
    box(1, 0.1, 0.12, wood(OAK), 0, 1.7, 0); box(1, 0.08, 0.45, wood(DARK), 0, 0.04, 0);
  },
};

export function prop(kind, v) {
  const k = kit();
  if (!MAKE[kind]) throw new Error(`no such prop: ${kind}`);
  MAKE[kind](k, v);
  const holder = new THREE.Group(); // keeps the prop's own twist apart from the way it faces
  holder.add(k.root);
  return holder;
}

// The moving part of a bell post, with its name underneath.
export function bell(name) {
  const root = new THREE.Group(), swing = new THREE.Group();
  swing.position.y = 1.64;
  swing.add(mesh(new THREE.LatheGeometry([[0.02, 0], [0.09, -0.04], [0.12, -0.2], [0.19, -0.34], [0.2, -0.38], [0.16, -0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 20), mat(BRASS, { roughness: 0.25, metalness: 0.8, side: THREE.DoubleSide }, 'bell')));
  swing.add(mesh(ball(0.045, 10, 8), metal(IRON), 0, -0.4, 0));
  const sign = mesh(new THREE.PlaneGeometry(0.44, 0.165), mat('#ffffff', { map: plate(name), roughness: 0.5 }), 0, 0.95, 0.06);
  root.add(swing, sign);
  root.userData.swing = swing;
  return root;
}

export function flame() {
  const root = new THREE.Group();
  root.add(mesh(ball(1, 10, 8), glow('#ff9a3a'), 0, 0, 0, 0.022, 0.06, 0.022), mesh(ball(1, 8, 6), glow('#fff0c0'), 0, -0.015, 0, 0.012, 0.032, 0.012));
  root.traverse((m) => { m.castShadow = false; });
  return root;
}

export function item(kind) {
  const { root, box, rod, orb, ring } = kit();
  if (kind === 'camera') { box(0.24, 0.16, 0.12, mat('#1d1a18'), 0, 0.08, 0); rod(0.05, 0.05, 0.09, metal('#3c3a37'), 0, 0.08, 0.1, Math.PI / 2); orb(gloss('#26415a'), 0, 0.08, 0.14, 0.035, 0.035, 0.01); rod(0.07, 0.05, 0.05, metal('#b9b5a8'), 0.08, 0.2, 0.04, Math.PI / 2); }
  if (kind === 'salt') { rod(0.08, 0.09, 0.2, mat('#b9ab86'), 0, 0.1, 0); orb(mat('#e6e2d6'), 0, 0.2, 0, 0.075, 0.03, 0.075); box(0.12, 0.08, 0.01, mat('#7c1f1a'), 0, 0.1, 0.088); }
  if (kind === 'music') { box(0.24, 0.12, 0.18, wood('#5a2a20'), 0, 0.06, 0); box(0.24, 0.02, 0.18, wood('#5a2a20'), 0, 0.2, -0.08, -1.1); rod(0.004, 0.05, 0.1, mat('#d8b8b8'), 0, 0.17, 0.02); orb(mat('#e0c0a0'), 0, 0.235, 0.02, 0.016); ring(0.03, 0.006, metal(BRASS), 0.15, 0.06, 0, 0, Math.PI / 2); }
  if (kind === 'pills') { rod(0.045, 0.045, 0.12, gloss('#a35a1c'), 0, 0.06, 0); rod(0.05, 0.05, 0.03, gloss('#d8d4c8'), 0, 0.135, 0); }
  if (kind === 'page') { box(0.2, 0.004, 0.28, mat('#cfc39d', { roughness: 0.9 }), 0, 0.012, 0, 0, 0.3); for (let i = 0; i < 7; i++) box(0.14, 0.002, 0.006, mat('#2a1c12'), 0, 0.016, -0.09 + i * 0.03, 0, 0.3); }
  root.scale.setScalar(1.25);
  return root;
}

// How the sculpted bodies move. Each function returns a group with userData.pose(...) and userData.gape(v).
import * as THREE from '../vendor/three.module.js';
import { body, piece } from './bodies.js';
import { picture } from './surfaces.js';

// Mostly still, with sudden snaps: smooth necks are not frightening.
const snap = (t, rate, seed = 91.7) => Math.sin(Math.floor(t * rate) * seed);

export function mother() {
  const q = body('mother'), { root, rig, set } = q, LEAN = 0.62;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, (0.75 - v) * 0.042, -0.012 * (0.75 - v)); set('jaw', (v - 0.75) * 0.22); };
  root.userData.pose = (t, st, crawl) => {
    const angry = st === 'hunt' || st === 'wake', quick = angry ? 11 : 2.4, beat = t * quick * 0.5, s = snap(t, angry ? 14 : 1.7), slow = Math.sin(t * 0.9);
    rig.position.set(0, Math.abs(Math.sin(beat)) * 0.045, 0);
    rig.rotation.set(0, 0, 0);
    set('root', angry ? 0.16 : 0.03, Math.sin(beat) * 0.07, Math.sin(beat) * (angry ? 0.07 : 0.03));
    set('spine', angry ? 0.2 : 0.1, -Math.sin(beat) * 0.09, -Math.sin(beat) * 0.05);
    set('chest', (angry ? 0.18 : 0.16) + Math.sin(t * (angry ? 7 : 1.6)) * 0.025, 0, slow * 0.02);
    set('neck', angry ? -0.32 : 0.06, s * 0.12, s * 0.12);
    set('head', angry ? -0.34 : 0.12, s * (st === 'sniff' ? 0.9 : 0.24), s * 0.38 + slow * 0.05);
    gape(st === 'wake' ? 1.7 : angry ? 1.05 + Math.sin(t * 20) * 0.22 : 0.12 + Math.max(0, Math.sin(t * 0.8)) * 0.12);
    for (const k of [-1, 1]) {
      const w = Math.sin(beat + (k > 0 ? Math.PI : 0));
      q.step(k, w * (angry ? 0.75 : 0.28), Math.max(0, -w) * (angry ? 0.9 : 0.3));
      if (angry) q.arm(k, LEAN, 1.45 + Math.sin(t * 13 + k) * 0.14, 0.2 + Math.sin(t * 9 + k) * 0.07, 0.35 + Math.sin(t * 11 - k) * 0.2, 1.1);
      else q.arm(k, LEAN, 0.16 + w * 0.12, 0.07, 0.45 + slow * 0.08, 0.5);
      q.grip(k, angry ? 0.35 : 0.28, angry ? 0.3 : 0.14, t * (angry ? 17 : 1.4) + k);
    }
    if (!angry || !crawl) return;
    // Sometimes she comes on all fours.
    rig.position.set(Math.sin(t * 9) * 0.05, 0.12 + Math.abs(Math.sin(t * 13)) * 0.05, -1.0);
    set('root', 1.22, Math.sin(t * 13) * 0.12, Math.sin(t * 6.5) * 0.1);
    set('spine', 0.12, 0, Math.sin(t * 13) * 0.12);
    set('chest', -0.05, 0, 0);
    set('neck', -0.62, s * 0.2, s * 0.35);
    set('head', -0.72 + s * 0.12, s * 0.3, s * 0.55);
    for (const k of [-1, 1]) {
      const w = Math.sin(t * 13 + (k > 0 ? Math.PI : 0));
      q.arm(k, LEAN, 1.35 + w * 0.5, 0.75, 0.75 - w * 0.35, 1.4);
      q.step(k, 0.9 + w * 0.35, 1.5);
      q.grip(k, 0.15);
    }
  };
  return root;
}

// The Still One: each time you look back it stands differently, and always a little more towards you.
export function still() {
  const q = body('still'), { root, set } = q, LEAN = 0.42;
  root.userData.gape = (v) => set('head', 0.1 - v * 0.12, 0, 0.35 + v * 0.1);
  root.userData.pose = (n) => {
    let k = n * 77 + 5;
    const r = () => { k = (k * 16807 + 11) % 2147483647; return (k % 10007) / 10007; };
    for (let i = 0; i < 4; i++) r();
    set('root', 0, (r() - 0.5) * 0.3, 0);
    set('spine', r() * 0.16, (r() - 0.5) * 0.4, (r() - 0.5) * 0.2);
    set('chest', r() * 0.12, (r() - 0.5) * 0.3, (r() - 0.5) * 0.12);
    set('neck', r() * 0.15, 0, (r() - 0.5) * 0.3);
    set('head', (r() - 0.4) * 0.4, (r() - 0.5) * 0.5, (r() - 0.5) * 1.0);
    for (const s of [-1, 1]) {
      const reach = r() > 0.45;
      q.arm(s, LEAN, reach ? 0.8 + r() * 0.9 : r() * 0.4, r() * 0.25, reach ? r() * 0.8 : 0.2 + r() * 1.5, reach ? 0.9 : 0.2);
      q.grip(s, r() * 0.5);
      const w = (r() - 0.5) * 0.7;
      q.step(s, w, r() * 0.35);
    }
  };
  root.userData.pose(0);
  return root;
}

const DRESSES = ['#a8323e', '#3f69ad', '#8f8f45', '#7f4b92', '#a56a34'];
export function doll(v = 0) {
  const q = body('doll', DRESSES[v % 5]), { root, set } = q;
  set('armL', -0.5 + (v % 3) * 0.3); set('armR', -(v % 2) * 0.9);
  set('legL', -0.1); set('legR', 0.12);
  return root;
}

// --- the residents ---
const both = [-1, 1];

function father() {
  const q = body('father'), { root, rig, set } = q, LEAN = 0.3;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, -v * 0.03, 0); };
  root.userData.pose = (t, { walking }) => {
    const w = t * 5, tick = Math.floor(t) % 2 ? 1 : -1, knock = Math.exp(-(t % 1) * 9); // ticks like a pendulum
    rig.position.y = walking ? Math.abs(Math.sin(w)) * 0.03 : 0;
    set('root', 0.03, walking ? Math.sin(w) * 0.1 : 0, 0);
    set('spine', 0.05, walking ? -Math.sin(w) * 0.12 : 0, 0);
    set('chest', 0.1, 0, 0);
    set('neck', 0.12, 0, tick * 0.05);
    set('head', 0.08, 0, tick * (0.15 - knock * 0.06));
    set('minute', 0, 0, -Math.floor(t) * Math.PI / 6 - 0.03 * knock);
    set('hour', 0, 0, -t * 0.05);
    gape(0.3 + Math.sin(t * 1.4) * 0.3);
    for (const s of both) {
      const k = Math.sin(w + (s > 0 ? Math.PI : 0));
      q.step(s, walking ? k * 0.42 : 0, walking ? Math.max(0, -k) * 0.5 : 0);
      q.arm(s, LEAN, 0.95 + Math.sin(t * 2 + s) * 0.05, 0.1, 0.5, 0.9);
      q.grip(s, 0.25, 0.2, t * 2.2 + s);
    }
  };
  return root;
}

function doctor() {
  const q = body('doctor'), { root, rig, set } = q, LEAN = 0.35;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, -v * 0.014, 0); set('jaw', v * 0.16); };
  root.userData.pose = (t, { chase }) => {
    const w = t * (chase ? 10 : 4);
    rig.position.y = Math.abs(Math.sin(w)) * (chase ? 0.05 : 0.025);
    set('root', chase ? 0.16 : 0.02, Math.sin(w) * 0.1, Math.sin(w) * 0.04);
    set('spine', chase ? 0.12 : 0.08, -Math.sin(w) * 0.13, 0);
    set('chest', 0.16 + Math.sin(t * 3) * 0.02, 0, 0);
    set('neck', chase ? -0.05 : 0.1, Math.sin(t * 1.3) * 0.12, 0);
    set('head', chase ? -0.2 : 0.02, Math.sin(t * 1.3) * 0.32, Math.sin(t * 0.7) * 0.13);
    gape(Math.max(0, Math.sin(t * (chase ? 9 : 2))) * (chase ? 1.3 : 0.7)); // the mask breathes
    for (const s of both) {
      const k = Math.sin(w + (s > 0 ? Math.PI : 0));
      q.step(s, k * (chase ? 0.75 : 0.36), Math.max(0, -k) * (chase ? 1 : 0.45));
      if (s > 0) q.arm(s, LEAN, chase ? 1.35 + Math.sin(t * 7) * 0.1 : 0.75, 0.08, chase ? 0.35 : 0.95, 0.2);
      else q.arm(s, LEAN, chase ? 1.2 + k * 0.15 : 0.1 - k * 0.25, 0.08, chase ? 0.5 : 0.35, 0.5);
      q.grip(s, s > 0 ? 0.75 : 0.3, s > 0 ? 0 : 0.2, t * 4);
    }
  };
  return root;
}

function digger() {
  const q = body('digger'), { root, set } = q;
  root.userData.gape = (v) => { const k = 0.82 + Math.min(v, 1.8) * 0.2; q.b.head.scale.set(k, k, 1); };
  root.userData.pose = (t, { grip, walking }) => {
    // While it digs, only a few fingers show; when it has somebody, everything comes up.
    root.userData.up = (root.userData.up ?? 0) + ((grip ? 1 : 0) - (root.userData.up ?? 0)) * 0.14;
    const up = root.userData.up, busy = walking || grip;
    q.move('neck', 0, -1.25 + up * 1.25, 0);
    set('neck', 0.12 + Math.sin(t * 3.1) * 0.09 * up, Math.sin(t * 2.3) * 0.25, Math.sin(t * 2.7) * 0.1);
    set('head', 0.32 + Math.sin(t * 5) * 0.12, Math.sin(t * 3.3) * 0.2, t * 0.0);
    root.userData.gape(0.9 + Math.sin(t * 8) * 0.8);
    q.b.mound.scale.set(1, busy ? 1 + Math.abs(Math.sin(t * 11)) * 0.22 : 0.9, 1);
    q.b.mound.rotation.y = busy ? Math.sin(t * 9) * 0.03 : 0;
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * Math.PI * 2, reach = Math.sin(t * 5 + i * 1.9), show = Math.max(up, i % 3 === 0 && !grip ? 0.2 + 0.08 * Math.sin(t * 6 + i) : 0);
      q.move(`arm${i}`, 0, -1.1 + show * 1.1, 0);
      const lean = (0.3 + reach * 0.22) * up; // towards the middle, where the legs are
      set(`arm${i}`, -Math.cos(a) * lean, 0, Math.sin(a) * lean);
      set(`fore${i}`, -Math.cos(a) * (lean + 0.25 * up), 0, Math.sin(a) * (lean + 0.25 * up));
      set(`hand${i}`, -Math.cos(a) * 0.5 * up, 0, Math.sin(a) * 0.5 * up);
      for (let k = 0; k < 5; k++) for (const j of ['a', 'b']) { const c = (0.12 + 0.35 * Math.max(0, Math.sin(t * 7 + i + k * 0.7))) * (grip ? 1 : 0.6); set(`f${i}${k}${j}`, -Math.cos(a) * c, 0, Math.sin(a) * c); }
    }
  };
  return root;
}

function clown() {
  const q = body('clown'), { root, rig, set } = q, LEAN = 0.75;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, -v * 0.028, 0); set('jaw', v * 0.24); };
  root.userData.pose = (t, { chase }) => {
    const b = t * (chase ? 12 : 6.5), hop = Math.abs(Math.sin(b));
    rig.position.set(chase ? 0 : Math.sin(b) * 0.09, hop * (chase ? 0.06 : 0.13), 0);
    set('root', chase ? 0.2 : 0, chase ? Math.sin(b) * 0.12 : Math.sin(b * 0.5) * 0.3, chase ? 0 : Math.sin(b) * 0.14);
    set('spine', chase ? 0.16 : (1 - hop) * 0.12, -Math.sin(b) * 0.12, chase ? 0 : -Math.sin(b) * 0.18);
    set('chest', chase ? 0.08 : 0, 0, chase ? 0 : -Math.sin(b) * 0.1);
    set('neck', chase ? -0.16 : 0, 0, 0);
    set('head', chase ? -0.16 : 0.05, chase ? Math.sin(t * 15) * 0.08 : Math.sin(b * 0.5) * 0.25, chase ? Math.sin(t * 21) * 0.1 : Math.sin(b) * 0.3);
    gape(chase ? 1 + Math.sin(t * 17) * 0.35 : 0.1 + Math.max(0, Math.sin(t * 13)) * 0.25);
    for (const s of both) {
      const k = Math.sin(b + (s > 0 ? Math.PI : 0));
      q.step(s, k * (chase ? 0.95 : 0.35), Math.max(0, -k) * (chase ? 1.1 : 0.7));
      if (chase) q.arm(s, LEAN, 1.45 + k * 0.12, 0.15, 0.3, 1.0); else q.arm(s, LEAN, 0.25 * k, 1.3 + Math.sin(b + s) * 0.65, 0.25, 0.4);
      q.grip(s, chase ? 0.3 : 0.05, chase ? 0.3 : 0.06, t * 14);
    }
  };
  return root;
}

function gardener() {
  const q = body('gardener'), { root, rig, set } = q, LEAN = 0.4;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, -v * 0.02, 0); };
  root.userData.pose = (t, { chase }) => {
    const w = t * 3.6, sway = Math.sin(w);
    rig.position.y = Math.abs(sway) * 0.03;
    set('root', 0.05, sway * 0.09, sway * 0.07);
    set('spine', 0.1, -sway * 0.08, -sway * 0.05);
    set('chest', 0.1, 0, -sway * 0.03);
    set('neck', chase ? 0.05 : 0.22, 0, 0);
    set('head', chase ? -0.12 : 0.18, Math.sin(t * 0.9) * 0.3, 0.12 + Math.sin(t * 1.7) * 0.05);
    gape(0.3 + Math.sin(t * 2) * 0.3);
    const open = chase ? Math.max(0, Math.sin(t * 4.5)) * 0.4 : 0.03;
    set('blade1', 0.75, 0, open); set('blade2', 0.75, 0, -open);
    for (const s of both) {
      const k = Math.sin(w + (s > 0 ? Math.PI : 0));
      q.step(s, k * 0.4, Math.max(0, -k) * 0.45);
      q.arm(s, LEAN, 0.62 + open * 0.2, -0.24 + open * 0.55, 0.95, 0.5);
      q.grip(s, 0.75);
    }
  };
  return root;
}
export const RESIDENTS = { house: father, asylum: doctor, catacombs: digger, funfair: clown, garden: gardener };

// --- the small and the winged ---
let wingMat = null;
export function moth() {
  const q = body('moth'), { root, rig, set } = q;
  root.userData.gape = (v) => { set('jaw', v * 0.35); q.b.jaw.scale.set(1 + v * 0.45, 1, 1); };
  root.userData.pose = (t, still) => {
    rig.position.y = Math.sin(t * 3) * 0.1;
    set('root', -0.12 + Math.sin(t * 2.1) * 0.06, 0, Math.sin(t * 1.7) * 0.15);
    set('head', 0.1 + Math.sin(t * 5) * 0.06, Math.sin(t * 1.9) * 0.3, Math.sin(Math.floor(t * 3) * 37) * 0.2);
    set('tail1', 0.15 + Math.sin(t * 3) * 0.14, 0, Math.sin(t * 2.2) * 0.1);
    set('tail2', 0.2 + Math.sin(t * 3 - 0.8) * 0.2);
    root.userData.gape(Math.max(0, Math.sin(t * 9)));
    for (const s of both) {
      const L = s < 0 ? 'L' : 'R', beat = Math.sin(t * (still ? 7 : 34));
      set(`wing${L}`, 0, -s * (0.15 + beat * 0.7), s * 0.06);
      set(`hind${L}`, 0, -s * (0.22 + Math.sin(t * (still ? 7 : 34) - 0.7) * 0.6), 0);
      for (let i = 0; i < 3; i++) { const k = Math.sin(t * 7 + i * 1.8 + s); set(`leg${i}${L}`, k * 0.18, 0, s * (0.05 + k * 0.1)); set(`shin${i}${L}`, -k * 0.25, 0, -s * 0.15); }
    }
  };
  return root;
}

// Nibbles: a thief in his Sunday best.
export function thief() {
  const q = body('thief'), { root, rig, set } = q, LEAN = 0.6;
  const gape = root.userData.gape = (v) => { q.move('jaw', 0, -v * 0.012, 0); set('jaw', v * 0.3); };
  root.userData.pose = (t, full) => {
    const b = t * 15;
    rig.position.y = Math.abs(Math.sin(b)) * 0.06;
    set('root', 0.18, Math.sin(b) * 0.16, Math.sin(b) * 0.06);
    set('spine', 0.12, -Math.sin(b) * 0.2, 0);
    set('chest', 0.05, 0, 0);
    set('head', -0.25, Math.sin(t * 7) * 0.25, Math.sin(t * 7) * 0.12);
    set('earL', 0, 0, Math.sin(b + 1) * 0.18); set('earR', 0, 0, -Math.sin(b + 1.4) * 0.18);
    gape(0.25 + Math.max(0, Math.sin(t * 11)) * 0.7);
    for (const s of both) {
      const k = Math.sin(b + (s > 0 ? Math.PI : 0));
      q.step(s, k * 1.05, Math.max(0, -k) * 1.3);
      if (full) q.arm(s, LEAN, 2.8, 0.15, 0.25, 0.3); else q.arm(s, LEAN, -k * 0.8, 0.2, 1.1, 0.3);
      q.grip(s, full ? 0.4 : 0.6, 0.2, t * 12);
    }
  };
  return root;
}

export function chicken() {
  const { root, set } = body('chicken');
  set('neck', 0.15); set('head', -0.2, 0, 0.12);
  return root;
}

// --- the players ---
// What you may wear. The number is how many escapes it costs.
export const HATS = [['Woolly hat', 0], ['Party hat', 0], ['Traffic cone', 1], ['Chef', 2], ['Top hat', 3], ['Propeller', 5], ['Pumpkin', 7], ['Halo', 9], ['Crown', 12], ['Live chicken', 15]];
function hat(i, colour) {
  if (i === 9) { const c = chicken(); c.position.set(0, 0.155, -0.02); c.scale.setScalar(0.85); return c; }
  const g = new THREE.Group(), main = piece('hats', `hat${i}`, colour);
  if (i === 7) { main.material = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd860', emissiveIntensity: 2 }); g.userData.bob = main; }
  g.add(main);
  if (i === 5) g.add(g.userData.spin = piece('hats', 'blades'));
  return g;
}

export function person(colour, name, hatIndex = 0) {
  const q = body('person', colour), { root, rig, set, b } = q, LEAN = 0.45, worn = hat(hatIndex, colour);
  worn.position.add(new THREE.Vector3(0, 1.64, 0).sub(q.at.lid));
  b.lid.add(worn);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(256, 64, (g, w, h) => {
    g.font = 'bold 38px monospace'; g.textAlign = 'center'; g.lineWidth = 6;
    g.strokeStyle = '#000'; g.strokeText(name, w / 2, h * 0.7, w - 10);
    g.fillStyle = colour; g.fillText(name, w / 2, h * 0.7, w - 10);
  }), transparent: true, depthWrite: false }));
  tag.position.y = hatIndex === 2 || hatIndex === 9 ? 2.35 : 2.12;
  tag.scale.set(0.8, 0.2, 1);
  root.add(tag);
  // The torch keeps pointing ahead of you, however the arm is turned.
  const torch = new THREE.Group(), lamp = piece('grip', 'torch');
  lamp.position.set(-0.3, 0.27, 0.5); // the file has it where your own eyes see it
  torch.add(lamp);
  q.arm(-1, LEAN, 0.5, 0.05, 1.05, 0.2);
  torch.quaternion.copy(b.armL.quaternion).multiply(b.foreL.quaternion).invert().multiply(new THREE.Quaternion(0, 1, 0, 0));
  torch.position.set(-Math.sin(LEAN) * 0.075, -Math.cos(LEAN) * 0.075, 0.025);
  b.handL.add(torch);
  const gape = root.userData.gape = (v) => set('lid', -Math.min(0.95, v));
  // s: { speed, m, v, dn, carry, wave, lying }
  root.userData.pose = (t, s) => {
    const low = s.m === 1, run = s.m === 3, go = Math.min(1, (s.speed ?? 0) / 2), b1 = t * (run ? 13 : 8), sw = Math.sin(b1) * go * (run ? 1 : 0.55), slow = Math.sin(t * 1.5);
    rig.position.set(0, (low ? -0.3 : 0) + Math.abs(Math.cos(b1)) * go * (run ? 0.05 : 0.022), 0);
    rig.rotation.set(0, 0, 0);
    set('root', (low ? 0.35 : run ? 0.14 * go : 0), sw * 0.16, 0);
    set('spine', low ? 0.25 : run ? 0.1 * go : 0.02, -sw * 0.24, 0);
    set('chest', 0.02 + slow * 0.012, 0, 0);
    set('neck', low ? -0.25 : 0, 0, 0);
    set('head', -(s.pitch ?? 0) * 0.6 - (low ? 0.3 : 0), 0, slow * 0.03 * (1 - go));
    for (const k of both) {
      const w = -k * sw;
      q.step(k, low ? 0.95 + w * 0.6 : w, low ? 1.5 : Math.max(0, k * Math.sin(b1 + 0.7)) * go * (run ? 1.35 : 0.6));
      if (s.carry) q.arm(k, LEAN, 0.85, -0.2, 1.0, 0.5);
      else if (k < 0 && s.l !== false) q.arm(k, LEAN, 0.5 - w * 0.2, 0.05, 1.05, 0.2); // the torch hand
      else q.arm(k, LEAN, -w * 0.9 + (low ? 0.4 : 0), 0.1 + (1 - go) * 0.04 * slow, 0.25 + (run ? 0.9 * go : 0.15 * go), 0.2);
      q.grip(k, k < 0 ? 0.7 : 0.3);
    }
    if (s.dn) { // an old and terrible dance
      const d = t * 9;
      rig.position.set(Math.sin(d * 0.5) * 0.08, Math.abs(Math.sin(d)) * 0.12, 0);
      set('root', 0, Math.sin(d * 0.5) * 0.7, Math.sin(d) * 0.14); set('spine', 0, 0, -Math.sin(d) * 0.2); set('chest', 0, Math.sin(d * 0.5) * 0.2, -Math.sin(d) * 0.12);
      set('head', Math.abs(Math.sin(d)) * 0.25, 0, Math.sin(d) * 0.4);
      for (const k of both) { q.arm(k, LEAN, 0.3, 1.7 + Math.sin(d + (k > 0 ? Math.PI : 0)) * 1.0, 0.5 + Math.sin(d) * 0.4); q.step(k, Math.sin(d * 0.5 + k) * 0.3, Math.max(0, Math.sin(d + (k > 0 ? Math.PI : 0))) * 0.9); q.grip(k, 0.05); }
    }
    b.head.scale.setScalar(s.big ? 2.3 : 1);
    if (s.wave) { q.arm(1, LEAN, 0.1, 2.5 + Math.sin(t * 5) * 0.3, 0.35); q.grip(1, 0); }
    if (s.lying) {
      rig.rotation.set(-Math.PI / 2, 0, 0); rig.position.set(0, 0.17, 0.8);
      set('head', 0, 0.5, 0.3); set('spine', -0.05, 0.1, 0.1); set('root'); set('neck');
      q.arm(-1, LEAN, 0.1, 1.2, 0.6); q.arm(1, LEAN, 0, 0.6, 0.2); q.step(-1, 0.1, 0.3); q.step(1, -0.05, 0);
      q.grip(-1, 0.4); q.grip(1, 0.5);
    }
    gape(s.lying ? 0.35 : s.v ?? 0);
    torch.visible = s.l !== false && !s.carry && !s.dn && !s.lying;
    tag.visible = !s.untagged;
    if (worn.userData.spin) worn.userData.spin.rotation.y = t * 14;
    if (worn.userData.bob) worn.userData.bob.position.y = Math.sin(t * 2) * 0.015;
  };
  return root;
}

// The head behind a friend's face.
export function evil(colour = '#ffffff', hatIndex = 0) {
  const q = body('evil', colour), { root, set } = q, worn = hat(hatIndex, colour);
  worn.position.add(new THREE.Vector3(0, 1.64, 0).sub(q.at.lid));
  q.b.lid.add(worn);
  root.userData.gape = (v) => set('lid', -Math.min(0.72, v * 0.4));
  root.userData.pose = (t) => { set('head', 0, 0, Math.sin(t * 31) * 0.05); };
  return root;
}

// Which files a body needs, and which a whole place needs.
const HOME = { house: 'father', asylum: 'doctor', catacombs: 'digger', funfair: 'clown', garden: 'gardener' };
export const NEEDS = { person: ['person', 'hats', 'chicken', 'grip'], evil: ['evil', 'hats', 'chicken'], wardrobe: ['hats', 'chicken'] };
export const always = ['mother', 'still', 'doll', 'person', 'hats', 'grip', 'chicken', 'moth', 'thief', 'evil'];
export const needed = (place) => [...always, HOME[place]];
export const unneeded = (place) => Object.values(HOME).filter((n) => n !== HOME[place]);

// --- how a jumpscare frames each of them: where the face is on the unposed body, and how close it comes to your eyes ---
export const SCARES = {
  mother: { make: mother, y: 2.31, z: 0.2, near: 0.25, pose: (g, t) => g.userData.pose(t, 'hunt') },
  still: { make: still, y: 1.7, z: 0.12, near: 0.2, pose: (g, t) => g.userData.pose(2 + Math.floor(t * 9)) },
  moth: { make: moth, y: 2.1, z: 0.42, near: 0.32, pose: (g, t) => g.userData.pose(t) },
  double: { make: evil, y: 1.66, z: 0.16, near: 0.3, pose: (g, t) => g.userData.pose(t) },
  house: { make: father, y: 2.33, z: 0.22, near: 0.34, pose: (g, t) => g.userData.pose(t, { walking: false }) },
  asylum: { make: doctor, y: 1.85, z: 0.28, near: 0.2, pose: (g, t) => g.userData.pose(t, { chase: true }) },
  catacombs: { make: digger, y: 1.02, z: 0.42, near: 0.5, pose: (g, t) => { g.userData.up = 1; g.userData.pose(t, { grip: true }); } },
  funfair: { make: clown, y: 1.78, z: 0.3, near: 0.24, pose: (g, t) => g.userData.pose(t, { chase: true }) },
  garden: { make: gardener, y: 2.08, z: 0.26, near: 0.3, pose: (g, t) => g.userData.pose(t, { chase: true }) },
};

// For tests: poses and camera hints per body.
export { father, doctor, digger, clown, gardener };
const R = (a, b, c) => [['a', (g) => g.userData.pose(2.3, a)], ['b', (g) => g.userData.pose(2.62, b)], ['c', (g) => g.userData.pose(3.05, c ?? b)]];
export function wardrobe() { // every hat side by side
  const g = new THREE.Group();
  HATS.forEach((_, i) => { const h = hat(i, '#5fa8ff'); h.position.x += (i % 5 - 2) * 0.55; h.position.y += i < 5 ? 0.9 : 0; g.add(h); });
  return g;
}
export const SHOW = {
  wardrobe: [['0', () => {}]],
  mother: [['idle', (g) => g.userData.pose(2.3, 'roam')], ['hunt', (g) => g.userData.pose(2.31, 'hunt')], ['crawl', (g) => g.userData.pose(2.35, 'hunt', true)]],
  still: [['0', (g) => g.userData.pose(0)], ['2', (g) => g.userData.pose(2)], ['5', (g) => g.userData.pose(5)]],
  doll: [['0', () => {}], ['1', () => {}], ['2', () => {}]], chicken: [['0', () => {}], ['1', () => {}], ['2', () => {}]],
  father: R({ walking: false }, { walking: true }), doctor: R({ chase: false }, { chase: true }), clown: R({ chase: false }, { chase: true }), gardener: R({ chase: false }, { chase: true }),
  digger: [['dig', (g) => { g.userData.up = 0; g.userData.pose(2.3, { walking: true }); }], ['grip', (g) => { g.userData.up = 1; g.userData.pose(2.6, { grip: true }); }], ['grip2', (g) => { g.userData.up = 1; g.userData.pose(3.1, { grip: true }); }]],
  moth: R(false, true), thief: R(false, true),
  person: [['walk', (g) => g.userData.pose(2.3, { speed: 2.6, m: 2, v: 0.1, untagged: true })], ['run', (g) => g.userData.pose(2.62, { speed: 5, m: 3, v: 0.8, untagged: true })], ['low', (g) => g.userData.pose(3.05, { speed: 1, m: 1, untagged: true })]],
  evil: [['0', (g) => { g.userData.pose(1); g.userData.gape(0); }], ['1', (g) => { g.userData.pose(1); g.userData.gape(1.4); }], ['2', (g) => { g.userData.pose(1); g.userData.gape(0.7); }]],
};
export const TALL = { wardrobe: 1.8, still: 1.9, doll: 0.46, father: 2.8, doctor: 2.05, digger: 1.5, clown: 2.2, gardener: 2.5, moth: 2.9, thief: 1.0, person: 2.0, evil: 2, chicken: 0.5 };
export const FACE = { wardrobe: [0, 0.65, 0], mother: [0, 2.31, 0.12], still: [0, 1.7, 0.08], doll: [0, 0.34, 0.03], father: [0, 2.33, 0.2], doctor: [0, 1.83, 0.2], digger: [0, 1.05, 0.35], clown: [0, 1.8, 0.12], gardener: [0, 2.1, 0.2], moth: [0, 2.1, 0.4], thief: [0, 0.68, 0.16], person: [0, 1.64, 0.1], evil: [0, 1.62, 0.1], chicken: [0, 0.38, 0.12] };
export const NEAR = { wardrobe: 3.4, still: 0.7, doll: 0.34, father: 1.0, doctor: 0.85, digger: 1.3, clown: 0.95, gardener: 1.1, moth: 1.2, thief: 0.62, person: 0.95, evil: 0.95, chicken: 0.45 };
export const HANDY = { still: [0.35, 0.95, 0.1], doll: [0.08, 0.16, 0], father: [0.4, 1.4, 0.6], doctor: [0.3, 1.2, 0.5], thief: [0.2, 0.4, 0.1], person: [0.3, 0.95, 0.2], gardener: [0.2, 1.3, 0.6], clown: [0.6, 1.4, 0.1] };

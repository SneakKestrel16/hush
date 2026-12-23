// The rules. Runs on the host only; everyone else sees its snapshots.
import { N, CELL, cellOf, centre, dist } from './level.js';

export const REACH = 1.9;
export const REVIVE_TIME = 4;
export const CHICKEN_WAIT = 12;
export const HAUNT_WAIT = 10;
const VOICE_RANGE = 17; // metres at which Mother hears a full scream
const VOICE_FLOOR = 0.14; // quieter than this is silence
const STEP_RANGE = [0, 0, 4, 10]; // still, crouching, walking, sprinting

// What pressing E would do for this player. Host and clients share it, so prompts never lie.
export function findUse(level, state, me) {
  if (!me || me.out) return null;
  if (!me.alive) return { k: 'haunt' };
  if (me.closet >= 0) return { k: 'leave' };
  const home = level.nursery.has(cellOf(me.x, me.z));
  if (me.carry >= 0) {
    if (home) return { k: 'tuck' };
  } else {
    const i = state.dolls.findIndex((d) => d.st === 0 && dist(d, me) < REACH);
    if (i >= 0) return { k: 'take', i };
  }
  for (const p of state.players.values()) {
    if (p.id !== me.id && !p.alive && p.body && Math.hypot(p.bx - me.x, p.bz - me.z) < REACH) return { k: 'revive', id: p.id };
  }
  const c = level.closets.findIndex((q) => dist(q, me) < REACH);
  if (c >= 0 && ![...state.players.values()].some((p) => p.closet === c)) return { k: 'hide', i: c };
  return null;
}

const num = (v, lo, hi, old) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : old);

export class Sim {
  constructor(level, ids, emit, random = Math.random) {
    this.level = level;
    this.emit = emit;
    this.random = random;
    this.players = new Map();
    this.time = 0;
    this.home = 0;
    this.finale = false;
    this.over = false;
    this.dolls = level.dolls.map((d) => ({ x: d.x, z: d.z, st: 0, by: null })); // st: 0 lying, 1 carried, 2 in bed
    ids.forEach((id, i) => this.add(id, i));

    const far = this.farFrom(centre(0));
    this.mother = { ...centre(far), yaw: 0, st: 'roam', goal: far, target: null, timer: 0, calm: 0 };
    this.still = { ...centre(this.farFrom(this.mother)), yaw: 0, on: false, pose: 0, timer: 150, seen: false, blink: 6 };
    this.double = { x: 0, z: 0, yaw: 0, on: false, as: null, timer: 60, lunge: 0 };
    this.echo = 45;
    this.cry = 12;
    this.blind = 0; // seconds of darkness in which nobody sees the Still One
  }

  add(id, i = 0, alive = true) {
    this.players.set(id, {
      id, x: 1.5 * CELL + ((i % 3) - 1) * 1.4, z: CELL + (i < 3 ? -0.8 : 0.8), yaw: Math.PI, pitch: 0,
      m: 0, l: true, v: 0, dn: false, e: false, alive, body: false, bx: 0, bz: 0,
      closet: -1, carry: -1, rev: 0, out: false, doomed: false, chicken: 0, haunt: 0, hold: 0,
      stats: { loud: 0, talk: 0, run: 0, hid: 0, chickens: 0, deaths: 0, saves: 0, dolls: 0, haunts: 0 },
    });
  }

  remove(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.drop(p);
    this.players.delete(id);
  }

  // A peer's own report about itself. Anything malformed keeps the old value.
  report(id, s) {
    const p = this.players.get(id);
    if (!p) return;
    const size = N * CELL;
    if (p.closet < 0 && p.hold <= 0) { p.x = num(s.x, 0, size, p.x); p.z = num(s.z, 0, size, p.z); }
    p.yaw = num(s.yaw, -1e6, 1e6, p.yaw);
    p.pitch = num(s.pitch, -1.6, 1.6, p.pitch);
    p.m = Math.floor(num(s.m, 0, 3, 0));
    p.v = num(s.v, 0, 1, 0);
    p.l = !!s.l; p.dn = !!s.dn; p.e = !!s.e;
  }

  living() { return [...this.players.values()].filter((p) => p.alive && !p.out); }
  // Living players that monsters may go after.
  prey() { return this.living().filter((p) => this.finale || !this.safe(p)); }
  safe(p) { return this.level.nursery.has(cellOf(p.x, p.z)); }
  blocked() { return this.finale ? null : this.level.nursery; }

  farFrom(p) {
    const d = this.level.distances(cellOf(p.x, p.z));
    const cells = [...d.keys()].filter((c) => !this.level.nursery.has(c)).sort((a, b) => d[b] - d[a]);
    return cells[Math.floor(this.random() * 12)];
  }

  act(id, msg) {
    const p = this.players.get(id);
    if (!p || p.out || this.over) return;
    if (msg.k === 'chicken') this.chicken(p);
    if (msg.k !== 'use') return;
    const use = findUse(this.level, this, p);
    if (!use) return;
    if (use.k === 'haunt') {
      if (p.haunt > 0) return;
      p.haunt = HAUNT_WAIT;
      p.stats.haunts++;
      this.emit({ k: 'honk', x: p.x, z: p.z });
      this.noise(p.x, p.z, 9);
    } else if (use.k === 'leave') {
      p.closet = -1;
      p.doomed = false;
      this.emit({ k: 'closet', x: p.x, z: p.z });
    } else if (use.k === 'hide') {
      const m = this.mother;
      // Too late to hide when she is already on your heels.
      p.doomed = m.st === 'hunt' && m.target === id && dist(m, p) < 4;
      p.closet = use.i;
      p.x = this.level.closets[use.i].x;
      p.z = this.level.closets[use.i].z;
      if (p.doomed) Object.assign(m, { px: p.x, pz: p.z, timer: 5 });
      this.emit({ k: 'closet', x: p.x, z: p.z });
    } else if (use.k === 'take') {
      p.carry = use.i;
      Object.assign(this.dolls[use.i], { st: 1, by: id });
      this.emit({ k: 'take', id, x: p.x, z: p.z });
    } else if (use.k === 'tuck') {
      Object.assign(this.dolls[p.carry], { st: 2, by: null });
      p.carry = -1;
      p.stats.dolls++;
      this.home++;
      this.emit({ k: 'tuck', id, n: this.home, of: this.dolls.length });
      if (this.home === this.dolls.length) {
        this.finale = true;
        this.mother.st = 'roam';
        this.mother.goal = -1;
        this.emit({ k: 'finale' });
      }
    }
  }

  chicken(p) {
    if (!p.alive || p.closet >= 0 || p.chicken > 0) return;
    p.chicken = CHICKEN_WAIT;
    p.stats.chickens++;
    const to = { x: p.x, z: p.z };
    for (let i = 0; i < 20; i++) {
      const n = { x: to.x - Math.sin(p.yaw) * 0.5, z: to.z - Math.cos(p.yaw) * 0.5 };
      if (!this.level.sees(to, n)) break;
      Object.assign(to, n);
    }
    this.level.collide(to, 0.2);
    this.emit({ k: 'chicken', fx: p.x, fz: p.z, x: to.x, z: to.z });
    this.lure = { ...to, timer: 0.8 };
  }

  drop(p) {
    if (p.carry < 0) return;
    Object.assign(this.dolls[p.carry], { st: 0, by: null, x: p.x, z: p.z });
    p.carry = -1;
  }

  kill(p, by) {
    this.drop(p);
    if (p.closet >= 0) {
      // The body falls out of the closet, where friends can reach it.
      const q = this.level.closets[p.closet];
      p.x = q.x + Math.sin(q.yaw) * 1.1;
      p.z = q.z + Math.cos(q.yaw) * 1.1;
    }
    Object.assign(p, { alive: false, body: true, bx: p.x, bz: p.z, closet: -1, doomed: false, rev: 0, v: 0 });
    p.stats.deaths++;
    this.emit({ k: 'kill', id: p.id, by, x: p.x, z: p.z });
  }

  // Mother is blind. This is the only way that she learns anything.
  noise(x, z, range, id = null, lure = false) {
    const m = this.mother;
    if (m.calm > 0 || m.st === 'wake') return;
    if (!this.finale && this.level.nursery.has(cellOf(x, z))) return;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d > range * (this.finale ? 1.6 : 1)) return;
    if (m.st === 'hunt') {
      if (lure && d < 9) Object.assign(m, { st: 'seek', goal: cellOf(x, z), px: x, pz: z, target: null });
      else if (id === m.target) Object.assign(m, { px: x, pz: z, timer: 5 });
      return;
    }
    Object.assign(m, { goal: cellOf(x, z), px: x, pz: z });
    if (id && d < 7) {
      Object.assign(m, { st: 'wake', target: id, timer: 1.1 });
      this.emit({ k: 'shriek', x: m.x, z: m.z, id });
    } else {
      if (m.st !== 'seek') this.emit({ k: 'notice', x: m.x, z: m.z });
      m.st = 'seek';
    }
  }

  // Walks `e` towards a point, cell by cell. Returns false when there is no way.
  walk(e, x, z, speed, dt) {
    const from = cellOf(e.x, e.z), to = cellOf(x, z);
    let tx = x, tz = z;
    if (from !== to) {
      const n = this.level.next(from, to, this.blocked());
      if (n < 0) return false;
      // Neighbouring open cells form one clear rectangle, so the last leg can be straight.
      if (n !== to) ({ x: tx, z: tz } = centre(n));
    }
    const d = Math.hypot(tx - e.x, tz - e.z);
    if (d > 0.02) {
      const go = Math.min(1, (speed * dt) / d);
      e.x += (tx - e.x) * go;
      e.z += (tz - e.z) * go;
      e.yaw = Math.atan2(tx - e.x, tz - e.z) || e.yaw;
      this.level.collide(e, 0.3);
    }
    return true;
  }

  tick(dt) {
    if (this.over) return;
    this.time += dt;
    this.blind = Math.max(0, this.blind - dt);
    for (const p of this.players.values()) this.tickPlayer(p, dt);
    if (this.lure && (this.lure.timer -= dt) <= 0) {
      this.noise(this.lure.x, this.lure.z, 16, null, true);
      this.lure = null;
    }
    this.tickDolls(dt);
    this.tickMother(dt);
    this.tickStill(dt);
    this.tickDouble(dt);
    this.tickEcho(dt);
    if (!this.living().length) this.finish();
  }

  tickPlayer(p, dt) {
    p.chicken = Math.max(0, p.chicken - dt);
    p.haunt = Math.max(0, p.haunt - dt);
    p.hold = Math.max(0, p.hold - dt);
    if (!p.alive || p.out) return;
    const s = p.stats;
    if (p.v > VOICE_FLOOR) {
      s.talk += dt;
      s.loud = Math.max(s.loud, p.v);
      this.noise(p.x, p.z, 3 + p.v * VOICE_RANGE, p.id);
    }
    if (p.closet >= 0) { s.hid += dt; return; }
    if (p.m === 3) s.run += dt;
    if (STEP_RANGE[p.m]) this.noise(p.x, p.z, STEP_RANGE[p.m], p.id);
    if (this.finale && cellOf(p.x, p.z) === this.level.exit) {
      p.out = true;
      this.emit({ k: 'out', id: p.id });
      return;
    }
    const use = p.e ? findUse(this.level, this, p) : null;
    if (use?.k !== 'revive') { p.rev = 0; return; }
    p.rev += dt;
    if (p.rev < REVIVE_TIME) return;
    p.rev = 0;
    s.saves++;
    const q = this.players.get(use.id);
    Object.assign(q, { alive: true, body: false, x: q.bx, z: q.bz, v: 0, m: 0, hold: 0.6 }); // hold: reports still on their way are from the ghost
    this.emit({ k: 'revive', id: q.id, by: p.id, x: q.bx, z: q.bz });
    this.noise(q.x, q.z, 13);
  }

  tickDolls(dt) {
    const held = this.dolls.filter((d) => d.st === 1);
    for (const d of held) {
      const p = this.players.get(d.by);
      if (p) { d.x = p.x; d.z = p.z; }
    }
    if (!held.length || (this.cry -= dt) > 0) return;
    this.cry = 13 + this.random() * 12;
    const d = held[Math.floor(this.random() * held.length)];
    this.emit({ k: 'cry', x: d.x, z: d.z });
    this.noise(d.x, d.z, 12);
  }

  tickMother(dt) {
    const m = this.mother;
    m.calm = Math.max(0, m.calm - dt);
    m.timer -= dt;
    const rage = this.home * 0.12 + (this.finale ? 0.35 : 0);
    const target = this.players.get(m.target);

    if (m.st === 'wake') {
      if (target) m.yaw = Math.atan2(target.x - m.x, target.z - m.z);
      if (m.timer <= 0) Object.assign(m, { st: 'hunt', timer: 5 });
    } else if (m.st === 'hunt') {
      const lost = !target || !target.alive || target.out || (this.safe(target) && !this.finale);
      if (!lost && target.closet < 0 && target.m > 1 && dist(m, target) < 3 && this.level.sees(m, target)) {
        Object.assign(m, { px: target.x, pz: target.z, timer: 5 });
      }
      const ok = !lost && this.walk(m, m.px, m.pz, 4 + rage, dt);
      if (!ok || m.timer <= 0 || Math.hypot(m.px - m.x, m.pz - m.z) < 0.3) Object.assign(m, { st: 'sniff', timer: 4 });
    } else if (m.st === 'seek') {
      const ok = this.walk(m, m.px, m.pz, 2.7 + rage, dt);
      if (!ok || Math.hypot(m.px - m.x, m.pz - m.z) < 0.4) Object.assign(m, { st: 'sniff', timer: 4 });
    } else if (m.st === 'sniff') {
      if (m.timer <= 0) Object.assign(m, { st: 'roam', goal: -1 });
    } else {
      if (m.goal < 0 || cellOf(m.x, m.z) === m.goal) m.goal = this.roamGoal();
      const g = centre(m.goal);
      if (!this.walk(m, g.x, g.z, 1.5 + rage * 1.5, dt)) m.goal = this.roamGoal();
    }

    if (m.calm > 0 || m.st === 'wake') return;
    for (const p of this.prey()) {
      const d = dist(m, p);
      const caught = p.closet >= 0
        ? (p.doomed && d < 2.2) || (p.v > VOICE_FLOOR && d < 3)
        : d < 0.95 && this.level.sees(m, p);
      if (!caught) continue;
      this.kill(p, 'mother');
      Object.assign(m, { st: 'roam', goal: this.farFrom(m), target: null, calm: 7 });
      return;
    }
  }

  roamGoal() {
    const prey = this.prey();
    if (prey.length && (this.finale || this.random() < 0.6)) {
      const p = prey[Math.floor(this.random() * prey.length)];
      const d = this.level.distances(cellOf(p.x, p.z), this.blocked());
      const near = [...d.keys()].filter((c) => d[c] >= 0 && d[c] <= (this.finale ? 1 : 4));
      if (near.length) return near[Math.floor(this.random() * near.length)];
    }
    let c;
    do c = Math.floor(this.random() * N * N); while (this.level.nursery.has(c));
    return c;
  }

  // Does any living player have this point on screen?
  watched(at) {
    if (this.blind > 0) return false;
    return this.living().some((p) => {
      if (p.closet >= 0) return false;
      const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
      if (d > (p.l ? 20 : 5)) return false;
      const facing = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (d || 1);
      return (d < 0.5 || facing > 0.68) && this.level.sees(p, at);
    });
  }

  tickStill(dt) {
    const s = this.still;
    s.timer -= dt;
    s.seen = this.watched(s);
    if (!s.on) {
      if ((this.home < 1 && this.time < 150) || s.timer > 0) {
        if (this.home >= 1 && s.timer > 25) s.timer = 25;
        return;
      }
      const prey = this.prey();
      if (!prey.length) return;
      // It is simply there, a few rooms away.
      const d = this.level.distances(cellOf(prey[0].x, prey[0].z), this.blocked());
      const spots = [...d.keys()].filter((c) => d[c] >= 4 && d[c] <= 6 && !this.watched(centre(c)));
      if (!spots.length) return;
      Object.assign(s, centre(spots[Math.floor(this.random() * spots.length)]), { on: true, timer: 45, seen: false });
      return;
    }
    if (s.seen) {
      const close = this.living().some((p) => dist(p, s) < 8);
      if (close && (s.blink -= dt) <= 0) {
        s.blink = 5 + this.random() * 5;
        this.blind = 0.45;
        this.emit({ k: 'blink', x: s.x, z: s.z });
      }
      return;
    }
    if (s.timer <= 0 && !this.finale) { Object.assign(s, { on: false, timer: 25 }); return; }
    const prey = this.prey().filter((p) => p.closet < 0).sort((a, b) => dist(a, s) - dist(b, s))[0];
    if (!prey) return;
    s.pose = Math.floor(this.time * 3) % 7;
    this.walk(s, prey.x, prey.z, this.blind > 0 ? 4 : 3.1, dt);
    if (dist(s, prey) < 0.9 && this.level.sees(s, prey)) {
      this.kill(prey, 'still');
      Object.assign(s, { on: false, timer: 30 });
    }
  }

  // Something that looks like one of your friends stands in the dark and waves.
  tickDouble(dt) {
    const w = this.double;
    w.timer -= dt;
    if (!w.on) {
      if (this.home < 2 || w.timer > 0) return;
      const prey = this.prey().filter((p) => p.closet < 0);
      const p = prey[Math.floor(this.random() * prey.length)];
      w.timer = 5;
      if (!p) return;
      const others = [...this.players.keys()].filter((id) => id !== p.id);
      const as = others.length ? others[Math.floor(this.random() * others.length)] : p.id;
      const d = this.level.distances(cellOf(p.x, p.z), this.blocked());
      const spots = [...d.keys()].filter((c) => d[c] >= 2 && d[c] <= 4 && !this.watched(centre(c)));
      if (!spots.length) return;
      Object.assign(w, centre(spots[Math.floor(this.random() * spots.length)]), { on: true, as, timer: 18, lunge: 0, prey: p.id });
      this.emit({ k: 'echo', x: w.x, z: w.z, as });
      return;
    }
    const near = this.prey().filter((p) => p.closet < 0).sort((a, b) => dist(a, w) - dist(b, w))[0];
    if (!near) { Object.assign(w, { on: false, timer: 40 }); return; }
    if (w.lunge > 0) {
      w.lunge -= dt;
      this.walk(w, near.x, near.z, 7, dt);
      if (w.lunge <= 0) Object.assign(w, { on: false, timer: 50 + this.random() * 40 });
      return;
    }
    w.yaw = Math.atan2(near.x - w.x, near.z - w.z);
    if (dist(w, near) < 3.2 && this.level.sees(w, near)) {
      w.lunge = 0.7;
      this.emit({ k: 'double', x: w.x, z: w.z, id: near.id, as: w.as });
      this.noise(w.x, w.z, 18);
    } else if (w.timer <= 0 && !this.watched(w)) {
      Object.assign(w, { on: false, timer: 40 + this.random() * 40 });
    }
  }

  // The house repeats what it has heard, from somewhere its owner is not.
  tickEcho(dt) {
    if ((this.echo -= dt) > 0) return;
    this.echo = 25 + this.random() * 25;
    const prey = this.prey();
    const p = prey[Math.floor(this.random() * prey.length)];
    if (!p) return;
    const ids = [...this.players.keys()];
    const as = ids[Math.floor(this.random() * ids.length)];
    const d = this.level.distances(cellOf(p.x, p.z));
    const spots = [...d.keys()].filter((c) => d[c] >= 2 && d[c] <= 3);
    if (spots.length) this.emit({ k: 'echo', ...centre(spots[Math.floor(this.random() * spots.length)]), as });
  }

  finish() {
    this.over = true;
    const all = [...this.players.values()];
    const awards = [];
    const best = (key, min, title, text) => {
      const p = all.reduce((a, b) => (b.stats[key] > (a?.stats[key] ?? min) ? b : a), null);
      if (p) awards.push({ id: p.id, title, text: text(p.stats[key]) });
    };
    const secs = (v) => `${Math.round(v)} seconds`;
    best('loud', 0.3, 'Loudest scream', (v) => `${Math.round(v * 100)}% of what a throat can do`);
    best('talk', 10, 'Could not shut up', secs);
    best('hid', 10, 'Lives in the closet now', secs);
    best('run', 10, 'Professional coward', (v) => `${secs(v)} of running away`);
    best('chickens', 0, 'Poultry artillery', (v) => `${v} chickens thrown`);
    best('deaths', 0, "Mother's favourite", (v) => `died ${v} times`);
    best('saves', 0, 'Too good for this place', (v) => `${v} friends dragged back`);
    best('dolls', 0, 'Parent of the year', (v) => `${v} dolls tucked in`);
    best('haunts', 0, 'Worst ghost', (v) => `${v} honks from beyond`);
    this.emit({ k: 'over', out: all.filter((p) => p.out).map((p) => p.id), total: all.length, awards });
  }

  snapshot() {
    const r = (v) => Math.round(v * 100) / 100;
    const m = this.mother, s = this.still, w = this.double;
    return {
      t: 'w', home: this.home, fin: this.finale,
      p: [...this.players.values()].map((p) => ({
        id: p.id, x: r(p.x), z: r(p.z), yaw: r(p.yaw), pitch: r(p.pitch), m: p.m, l: p.l, v: r(p.v), dn: p.dn,
        alive: p.alive, body: p.body, bx: r(p.bx), bz: r(p.bz), closet: p.closet, carry: p.carry, rev: r(p.rev),
        out: p.out, chicken: r(p.chicken), haunt: r(p.haunt),
      })),
      d: this.dolls.map((d) => ({ x: r(d.x), z: r(d.z), st: d.st, by: d.by })),
      m: { x: r(m.x), z: r(m.z), yaw: r(m.yaw), st: m.st, target: m.target },
      s: { x: r(s.x), z: r(s.z), yaw: r(s.yaw), on: s.on, pose: s.pose },
      w: { x: r(w.x), z: r(w.z), yaw: r(w.yaw), on: w.on, as: w.as, lunge: w.lunge > 0 },
    };
  }
}

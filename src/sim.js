// The rules. Runs on the host only; everyone else sees its snapshots.
import { flashResident, resident, rides, tickResident } from './residents.js';
import { DARES, deal } from './dares.js';
import { N, CELL, SYMBOLS, cellOf, centre, dist } from './level.js';

export const REACH = 1.9;
export const REVIVE_TIME = 4;
export const CHICKEN_WAIT = 12;
export const HAUNT_WAIT = 10;
export const TRICK_WAIT = 8; // a ghost's slammed doors and failing lights
export const SALT_RADIUS = 1.7;
const SALT_TIME = 40;
const MUSIC_TIME = 11;
const CANDLE_TIME = 75; // all three have to burn at the same moment
const HOLD = ['revive', 'crank', 'bucket']; // things that need E held down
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
  // Of everything within reach, the nearest wins: a dropped camera must not block a closet mid-chase.
  let best = null, bestD = REACH;
  const offer = (q, use) => { const d = dist(q, me); if (d < bestD) { bestD = d; best = use; } };
  state.items.forEach((q, i) => { if (q.st === 0) offer(q, { k: level.items[i].kind === 'page' ? 'page' : 'pick', i }); });
  level.rites.forEach(({ kind, at }, r) => {
    const now = state.rites[r];
    if (now.done) return;
    at.forEach((q, i) => {
      if (kind === 'candles' && now.st[i] > 0) return;
      offer(q, { k: { well: 'bucket', power: 'crank', bells: 'ring', candles: 'light' }[kind], r, i });
    });
  });
  level.toys.forEach((q, i) => offer(q, { k: 'toy', i }));
  level.closets.forEach((q, i) => { if (![...state.players.values()].some((p) => p.closet === i)) offer(q, { k: 'hide', i }); });
  return best;
}

const num = (v, lo, hi, old) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : old);

export class Sim {
  // `hard` scales speed and hearing: about 0.8 is gentle, 1 is meant, 1.2 is cruel.
  constructor(level, ids, emit, random = Math.random, hard = 1) {
    // Fewer friends: fewer ears, fewer rescues. So she is slower for them and wants fewer dolls.
    this.hard = hard * ([0.78, 0.84, 0.92][ids.length - 1] ?? 1);
    this.need = Math.min(level.dolls.length, ids.length + 1);
    this.alone = 0; // seconds since she last was near anybody
    this.level = level;
    this.emit = emit;
    this.random = random;
    this.players = new Map();
    this.time = 0;
    this.finale = false;
    this.over = false;
    this.dolls = level.dolls.map((d) => ({ x: d.x, z: d.z, st: 0, by: null })); // st: 0 lying, 1 carried, 2 in bed
    this.items = level.items.map((q) => ({ x: q.x, z: q.z, st: 0 })); // st: 0 lying, 1 gone
    this.rites = level.rites.map((q) => ({ done: false, v: 0, st: q.at.map(() => 0) }));
    this.salts = [];
    this.box = null; // a music box that is playing
    this.thunder = 20;
    this.deaf = 0;
    ids.forEach((id, i) => this.add(id, i));
    for (const [id, dare] of deal(ids, random)) this.players.get(id).dare = dare;

    const far = this.farFrom(centre(0));
    this.mother = { ...centre(far), yaw: 0, st: 'roam', goal: far, target: null, timer: 0, calm: 25 }; // she lets you find your feet
    this.still = { ...centre(this.farFrom(this.mother)), yaw: 0, on: false, pose: 0, timer: 6, seen: false, blink: 6 };
    this.double = { x: 0, z: 0, yaw: 0, on: false, as: null, timer: 10, lunge: 0 };
    this.moth = { x: 0, z: 0, yaw: 0, on: false, timer: 8, dark: 0 };
    this.thief = { x: 0, z: 0, yaw: 0, on: false, timer: 20, doll: -1, goal: 0 };
    this.woke = 0; // the most dolls that were ever in bed
    this.res = resident(this);
    this.echo = 45;
    this.cry = 12;
    this.blind = 0; // seconds of darkness in which nobody sees the Still One
  }

  add(id, i = 0, alive = true) {
    this.players.set(id, {
      id, x: 1.5 * CELL + ((i % 3) - 1) * 1.4, z: CELL + (i < 3 ? -0.8 : 0.8), yaw: Math.PI, pitch: 0,
      m: 0, l: true, v: 0, dn: false, e: false, alive, body: false, bx: 0, bz: 0,
      closet: -1, carry: -1, rev: 0, out: false, doomed: false, chicken: 0, haunt: 0, slam: 0, flick: 0, wh: null, dare: null, hold: 0, shove: 0, lives: 2, back: 0,
      item: null, uses: 0, buff: 0, nolight: 0, grip: 0, dizzy: 0,
      stats: { loud: 0, talk: 0, run: 0, hid: 0, chickens: 0, deaths: 0, saves: 0, dolls: 0, haunts: 0, rites: 0, caught: 0, pages: 0, shoves: 0, sedated: 0, danced: 0 },
    });
  }

  remove(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.drop(p);
    if (p.item !== null) Object.assign(this.items[p.item], { st: 0, x: p.x, z: p.z });
    this.players.delete(id);
  }

  // A peer's own report about itself. Anything malformed keeps the old value.
  report(id, s) {
    const p = this.players.get(id);
    if (!p) return;
    const size = N * CELL;
    if (p.closet < 0 && p.hold <= 0 && p.grip <= 0) { p.x = num(s.x, 0, size, p.x); p.z = num(s.z, 0, size, p.z); }
    p.yaw = num(s.yaw, -1e6, 1e6, p.yaw);
    p.pitch = num(s.pitch, -1.6, 1.6, p.pitch);
    p.m = Math.floor(num(s.m, 0, 3, 0));
    p.v = num(s.v, 0, 1, 0);
    p.l = !!s.l && p.nolight <= 0; p.dn = !!s.dn; p.e = !!s.e;
  }

  // The house fills up as you succeed: first Mother, then its resident, then one more. Waiting does not keep them asleep.
  stirs(dolls, secs) { this.woke = Math.max(this.woke, this.home); return this.woke >= dolls || this.time > secs; }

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
    if (!p.alive && msg.k !== 'use') { this.trick(p, msg.k); return; }
    if (msg.k === 'chicken') this.chicken(p);
    if (msg.k === 'item') this.useItem(p);
    if (msg.k === 'shove') this.shove(p);
    if (msg.k === 'drop' && p.alive && p.carry >= 0) { if (this.living().some((q) => q !== p && dist(p, q) < 3)) this.dared(p, 'drop'); this.drop(p); this.emit({ k: 'dropped', id, x: p.x, z: p.z }); }
    if (msg.k === 'use' && p.grip > 0) { p.grip--; return; }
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
    } else if (use.k === 'page') {
      this.items[use.i].st = 1;
      p.stats.pages++;
      this.emit({ k: 'page', id, i: use.i });
    } else if (use.k === 'pick') {
      const got = this.items[use.i];
      if (p.item !== null) Object.assign(this.items[p.item], { st: 0, x: p.x, z: p.z }); // swap
      got.st = 1;
      p.item = use.i;
      if (!(got.uses > 0)) got.uses = this.level.items[use.i].kind === 'camera' ? 3 : 1;
      this.emit({ k: 'pick', id, i: use.i });
    } else if (use.k === 'light') {
      this.rites[use.r].st[use.i] = CANDLE_TIME;
      this.emit({ k: 'light', x: p.x, z: p.z });
      if (this.rites[use.r].st.every((v) => v > 0)) this.rite(use.r, p);
    } else if (use.k === 'ring') {
      const rite = this.rites[use.r], good = this.level.rites[use.r].order[rite.v] === use.i;
      rite.v = good ? rite.v + 1 : 0;
      this.emit({ k: 'bell', x: p.x, z: p.z, i: use.i, good, name: SYMBOLS[use.i] });
      this.noise(p.x, p.z, good ? 8 : 25);
      if (rite.v === 3) this.rite(use.r, p);
    } else if (use.k === 'toy') {
      if (this.toyWait > 0) return;
      const q = this.level.toys[use.i];
      this.toyWait = q.kind === 'gramophone' ? 14 : 3;
      if (q.kind === 'gramophone') this.waltz = { x: q.x, z: q.z, t: 12 };
      this.dared(p, 'noise');
      this.emit({ k: 'toy', kind: q.kind, x: q.x, z: q.z });
      this.noise(q.x, q.z, 13, null, true);
    } else if (use.k === 'take') {
      p.carry = use.i;
      Object.assign(this.dolls[use.i], { st: 1, by: id });
      this.emit({ k: 'take', id, x: p.x, z: p.z });
    } else if (use.k === 'tuck') {
      Object.assign(this.dolls[p.carry], { st: 2, by: null });
      p.carry = -1;
      p.stats.dolls++;
      this.emit({ k: 'tuck', id, n: this.home, of: this.need });
      this.checkDoor();
    }
  }

  get home() { return this.dolls.filter((d) => d.st === 2).length; }

  rite(i, p) {
    this.rites[i].done = true;
    p.stats.rites++;
    this.emit({ k: 'rite', id: p.id, kind: this.level.rites[i].kind });
    this.checkDoor();
  }

  checkDoor() {
    if (this.finale || this.home < this.need || !this.rites.every((q) => q.done)) return;
    this.finale = true;
    this.thief.on = false;
    Object.assign(this.mother, { st: 'roam', goal: -1 });
    this.emit({ k: 'finale' });
  }

  useItem(p) {
    if (!p.alive || p.closet >= 0 || p.item === null) return;
    const it = this.items[p.item], kind = this.level.items[p.item].kind;
    if (kind === 'pills') p.buff = 14;
    if (kind === 'salt') this.salts.push({ x: p.x, z: p.z, t: SALT_TIME });
    if (kind === 'music') this.box = { x: p.x, z: p.z, t: MUSIC_TIME };
    this.emit({ k: 'item', id: p.id, kind, x: p.x, z: p.z });
    if (kind === 'camera') this.flash(p);
    if (--it.uses <= 0) p.item = null;
  }

  // The camera hurts everything that has eyes. Mother has none.
  flash(p) {
    const hit = (e, range = 9) => {
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      return e.on && d < range && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (d || 1) > 0.7 && this.level.sees(p, e);
    };
    const got = [];
    if (hit(this.still)) { Object.assign(this.still, { on: false, timer: 45 }); got.push('still'); }
    if (hit(this.double)) { Object.assign(this.double, { on: false, timer: 60, lunge: 0 }); got.push('double'); }
    if (hit(this.moth, 12)) { Object.assign(this.moth, { on: false, timer: 60 }); got.push('moth'); }
    if (hit(this.thief, 12)) { this.catchThief(p); got.push('thief'); }
    if (flashResident(this, p, hit)) got.push(this.level.place);
    if (got.length) this.emit({ k: 'flashed', id: p.id, got });
  }

  salted(e) { return this.salts.some((s) => dist(s, e) < SALT_RADIUS); }

  // Something happened that a dare may have asked for. `who`: the same friend counts once.
  dared(p, k, who = null) {
    const d = p.dare;
    if (d?.k !== k || d.done) return;
    if (who) { if ((d.seen ??= []).includes(who)) return; d.seen.push(who); }
    d.v++;
  }

  // Judged once per tick, so that the news never comes before the deed.
  tickDare(p, dt) {
    const d = p.dare;
    if (!d || d.done) return;
    if (p.alive && !p.out) d.v += DARES[d.k].tick?.(this, p, dt, d) ?? 0;
    if (d.v < d.goal) return;
    Object.assign(d, { v: d.goal, done: true });
    p.buff = Math.max(p.buff, 10);
    this.emit({ k: 'dared', id: p.id });
  }

  // The dead have hobbies: Q slams a door, R makes the lights fail.
  trick(p, k) {
    const which = { chicken: 'slam', item: 'flick' }[k];
    if (!which || p[which] > 0) return;
    let at = p;
    if (which === 'slam') {
      at = this.level.closets.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a));
      if (dist(at, p) > 7) return;
      this.noise(at.x, at.z, 14, null, true);
    }
    p[which] = TRICK_WAIT;
    p.stats.haunts++;
    this.emit({ k: which, x: at.x, z: at.z });
  }

  chicken(p) {
    if (!p.alive || p.closet >= 0 || p.chicken > 0) return;
    p.chicken = this.level.night === 'chickens' ? 1.5 : CHICKEN_WAIT;
    p.stats.chickens++;
    const to = { x: p.x, z: p.z };
    for (let i = 0; i < 20; i++) {
      const n = { x: to.x - Math.sin(p.yaw) * 0.5, z: to.z - Math.cos(p.yaw) * 0.5 };
      if (!this.level.sees(to, n)) break;
      Object.assign(to, n);
    }
    this.level.collide(to, 0.2);
    const len = dist(p, to) || 1, ux = (to.x - p.x) / len, uz = (to.z - p.z) / len;
    for (const q of this.living()) {
      const along = (q.x - p.x) * ux + (q.z - p.z) * uz, aside = Math.abs((q.x - p.x) * uz - (q.z - p.z) * ux);
      if (q !== p && q.closet < 0 && along > 0 && along < len + 0.6 && aside < 0.8) { this.dared(p, 'chicken'); this.emit({ k: 'bonk', id: q.id, by: p.id, x: q.x, z: q.z }); break; }
    }
    this.emit({ k: 'chicken', fx: p.x, fz: p.z, x: to.x, z: to.z });
    this.lure = { ...to, timer: 0.8 };
  }

  // Push whoever stands in front of you. Friends stumble. Things that only look like friends do not like it.
  shove(p) {
    if (!p.alive || p.closet >= 0 || p.shove > 0) return;
    p.shove = 1.2;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const ahead = (e) => { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); return d < 2 && (dx * fx + dz * fz) / (d || 1) > 0.6; };
    if (this.double.on && ahead(this.double)) {
      Object.assign(this.double, { on: false, timer: 70, lunge: 0 });
      this.emit({ k: 'unmask', id: p.id, as: this.double.as, x: this.double.x, z: this.double.z });
      return;
    }
    const q = this.living().find((o) => o.id !== p.id && o.closet < 0 && ahead(o));
    if (!q) return;
    p.stats.shoves++;
    this.dared(p, 'shove', q.id);
    if (q.grip > 0) { q.grip = 0; p.stats.saves++; this.emit({ k: 'pulled', id: q.id, by: p.id }); }
    this.emit({ k: 'shove', id: q.id, by: p.id, fx, fz, x: q.x, z: q.z });
    this.noise(q.x, q.z, 5, q.id);
  }

  drop(p) {
    if (p.carry < 0) return;
    Object.assign(this.dolls[p.carry], { st: 0, by: null, x: p.x, z: p.z });
    p.carry = -1;
  }

  kill(p, by) {
    this.drop(p);
    if (p.item !== null) { Object.assign(this.items[p.item], { st: 0, x: p.x + 0.4, z: p.z }); p.item = null; }
    if (p.closet >= 0) {
      // The body falls out of the closet, where friends can reach it.
      const q = this.level.closets[p.closet];
      p.x = q.x + Math.sin(q.yaw) * 1.1;
      p.z = q.z + Math.cos(q.yaw) * 1.1;
    }
    Object.assign(p, { alive: false, body: true, bx: p.x, bz: p.z, closet: -1, doomed: false, rev: 0, v: 0, grip: 0 });
    p.stats.deaths++;
    // Nobody is left to help somebody who plays alone, so the nursery takes them back. Twice.
    if (this.players.size === 1 && p.lives > 0) { p.lives--; p.back = 5; }
    this.emit({ k: 'kill', id: p.id, by, x: p.x, z: p.z });
  }

  // Mother is blind. This is the only way that she learns anything.
  noise(x, z, range, id = null, lure = false) {
    const m = this.mother;
    if (m.calm > 0 || m.st === 'wake' || m.st === 'charm' || this.deaf > 0) return;
    if (!this.finale && this.level.nursery.has(cellOf(x, z))) return;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d > range * (this.finale ? 1.6 : 1) * (this.level.night === 'sleeper' ? 1.35 : 1) * this.hard) return;
    if (m.st === 'hunt') {
      if (lure && d < 9) Object.assign(m, { st: 'seek', goal: cellOf(x, z), px: x, pz: z, target: null });
      else if (id === m.target) Object.assign(m, { px: x, pz: z, timer: 5 });
      return;
    }
    Object.assign(m, { goal: cellOf(x, z), px: x, pz: z });
    if (id && d < 7) {
      Object.assign(m, { st: 'wake', target: id, timer: 1.1, crawl: this.random() < 0.4 });
      this.emit({ k: 'shriek', x: m.x, z: m.z, id });
    } else {
      if (m.st !== 'seek') this.emit({ k: 'notice', x: m.x, z: m.z });
      m.st = 'seek';
    }
  }

  // Walks `e` towards a point, cell by cell. Returns false when there is no way.
  walk(e, x, z, speed, dt, blocked = this.blocked()) {
    const from = cellOf(e.x, e.z), to = cellOf(x, z);
    let tx = x, tz = z;
    if (from !== to) {
      const n = this.level.next(from, to, blocked);
      if (n < 0) return false;
      // Neighbouring open cells form one clear rectangle, so the last leg can be straight.
      if (n !== to) ({ x: tx, z: tz } = centre(n));
    }
    const d = Math.hypot(tx - e.x, tz - e.z);
    if (d > 0.02) {
      const go = Math.min(1, (speed * dt) / d);
      const on = { x: e.x + (tx - e.x) * go, z: e.z + (tz - e.z) * go };
      // Salt keeps things out, not in: whatever stands inside already may leave.
      if (this.salts.some((s) => dist(s, on) < SALT_RADIUS && dist(s, on) < dist(s, e))) return true;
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
    this.deaf = Math.max(0, this.deaf - dt);
    this.toyWait = Math.max(0, (this.toyWait ?? 0) - dt);
    if ((this.thunder -= dt) <= 0) {
      this.thunder = this.level.night === 'storm' ? 14 + this.random() * 10 : 45 + this.random() * 45;
      this.deaf = 5;
      this.emit({ k: 'thunder' });
      if (this.level.spec.noise === 'rides') rides(this);
      if (this.level.spec.shifts) this.emit({ k: 'shift', edges: this.level.shuffleWalls(this.random) });
    }
    for (const s of this.salts) s.t -= dt;
    this.salts = this.salts.filter((s) => s.t > 0);
    if (this.waltz && (this.waltz.t -= dt) > 0) this.noise(this.waltz.x, this.waltz.z, 13, null, true);
    this.rites.forEach((q, i) => {
      if (this.level.rites[i].kind === 'candles' && !q.done) q.st = q.st.map((v) => Math.max(0, v - dt));
    });
    tickResident(this, dt);
    const third = this.stirs(2, 330);
    if (third) { this.tickMoth(dt); this.tickThief(dt); }
    this.tickDolls(dt);
    this.tickMother(dt);
    if (third) { this.tickStill(dt); this.tickDouble(dt); }
    this.tickEcho(dt);
    if (!this.living().length && ![...this.players.values()].some((p) => p.back > 0)) this.finish();
  }

  tickPlayer(p, dt) {
    p.chicken = Math.max(0, p.chicken - dt);
    p.haunt = Math.max(0, p.haunt - dt);
    p.slam = Math.max(0, p.slam - dt);
    p.flick = Math.max(0, p.flick - dt);
    this.tickDare(p, dt);
    p.hold = Math.max(0, p.hold - dt);
    p.buff = Math.max(0, p.buff - dt);
    p.nolight = Math.max(0, p.nolight - dt);
    p.dizzy = Math.max(0, p.dizzy - dt);
    p.shove = Math.max(0, p.shove - dt);
    if (!p.alive && p.back > 0 && (p.back -= dt) <= 0) {
      Object.assign(p, { alive: true, body: false, x: 1.5 * CELL, z: CELL, v: 0, m: 0, hold: 0.6 });
      this.emit({ k: 'revive', id: p.id, by: null, x: p.x, z: p.z, lives: p.lives });
    }
    // Holding C, a ghost talks into one ear only.
    p.wh = p.alive || p.out || p.m !== 1 ? null : this.living().filter((q) => dist(p, q) < 12).sort((a, b) => dist(a, p) - dist(b, p))[0]?.id ?? null;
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
      if (p.dare?.k === 'last' && ![...this.players.values()].some((q) => q.out && q !== p)) p.dare.early = true;
      this.gone = p.id;
      this.emit({ k: 'out', id: p.id });
      return;
    }
    const use = findUse(this.level, this, p), holding = p.e && HOLD.includes(use?.k);
    if (use?.k === 'bucket' || (use?.k === 'crank' && holding)) {
      const rite = this.rites[use.r];
      if (use.k === 'crank') { rite.v += dt / 11; this.noise(p.x, p.z, 12); }
      else if (p.v > 0.5) rite.v += dt / 2.5; // the well wants a real scream
      else if (holding) { rite.v += dt / 14; this.noise(p.x, p.z, 9); } // or, for the shy, a rattled bucket
      if (rite.v >= 1) this.rite(use.r, p);
    }
    if (!holding || use?.k !== 'revive') { p.rev = 0; return; }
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
    if (this.box && (this.box.t -= dt) <= 0) this.box = null;
    if (this.box && m.st !== 'charm' && dist(m, this.box) < 16) Object.assign(m, { st: 'charm', target: null });
    if (m.st === 'charm') {
      // Somebody is playing her song. She harms nobody while it lasts.
      if (this.box) { if (dist(m, this.box) > 1.2) this.walk(m, this.box.x, this.box.z, 2.2, dt); return; }
      Object.assign(m, { st: 'sniff', timer: 3 });
    }

    if (m.st === 'wake') {
      if (target) m.yaw = Math.atan2(target.x - m.x, target.z - m.z);
      if (m.timer <= 0) Object.assign(m, { st: 'hunt', timer: 5 });
    } else if (m.st === 'hunt') {
      const lost = !target || !target.alive || target.out || (this.safe(target) && !this.finale);
      if (!lost && target.closet < 0 && target.m > 1 && dist(m, target) < 3 && this.level.sees(m, target)) {
        Object.assign(m, { px: target.x, pz: target.z, timer: 5 });
      }
      const ok = !lost && this.walk(m, m.px, m.pz, Math.min(4 * this.hard + rage, 5), dt);
      if (!ok || m.timer <= 0 || Math.hypot(m.px - m.x, m.pz - m.z) < 0.3) Object.assign(m, { st: 'sniff', timer: 4 });
    } else if (m.st === 'seek') {
      const ok = this.walk(m, m.px, m.pz, 2.7 * this.hard + rage, dt);
      if (!ok || Math.hypot(m.px - m.x, m.pz - m.z) < 0.4) Object.assign(m, { st: 'sniff', timer: 4 });
    } else if (m.st === 'sniff') {
      if (m.timer <= 0) {
        // She may have a feeling about a closet nearby. Whoever sits in it had better keep still.
        const hid = this.living().find((p) => p.closet >= 0 && dist(p, m) < 7);
        if (hid && !m.checked && this.random() < 0.6) Object.assign(m, { st: 'check', px: hid.x, pz: hid.z, checked: true, knocked: false, timer: 12 });
        else Object.assign(m, { st: 'roam', goal: -1, checked: false });
      }
    } else if (m.st === 'check') {
      if (!m.knocked) {
        const ok = this.walk(m, m.px, m.pz, 1.7, dt);
        if (Math.hypot(m.px - m.x, m.pz - m.z) < 1.2) { m.knocked = true; m.timer = 5; this.emit({ k: 'knock', x: m.px, z: m.pz }); } else if (!ok || m.timer <= 0) Object.assign(m, { st: 'roam', goal: -1 });
      } else if (m.timer <= 0) Object.assign(m, { st: 'roam', goal: this.farFrom(m) });
    } else {
      // Left alone too long, she comes looking. Close by, she tries somebody else's voice.
      const close = this.prey().reduce((d, p) => Math.min(d, dist(p, m)), 99);
      this.alone = close < 12 ? 0 : this.alone + dt;
      if (this.alone > 55 && this.prey().length) { this.alone = 0; const p = this.prey()[0]; m.goal = cellOf(p.x, p.z); }
      m.lure = (m.lure ?? 20) - dt;
      if (close < 13 && close > 4 && m.lure <= 0) {
        m.lure = 25 + this.random() * 20;
        const ids = [...this.players.keys()];
        this.emit({ k: 'echo', x: m.x, z: m.z, as: ids[Math.floor(this.random() * ids.length)] });
      }
      if (m.goal < 0 || cellOf(m.x, m.z) === m.goal) m.goal = this.roamGoal();
      const g = centre(m.goal);
      if (!this.walk(m, g.x, g.z, 1.5 + rage * 1.5, dt)) m.goal = this.roamGoal();
    }

    if (m.calm > 0 || m.st === 'wake') return;
    for (const p of this.prey()) {
      const d = dist(m, p);
      const caught = p.closet >= 0
        ? (p.doomed && d < 2.2) || (p.v > VOICE_FLOOR && d < 3)
        : d < 0.95 && !this.salted(p) && this.level.sees(m, p);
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

  // Drawn to torches. It takes your light, not your life; the dark does the rest.
  tickMoth(dt) {
    const m = this.moth;
    if (!this.level.cast.includes('moth')) return;
    m.timer -= dt;
    const lit = this.prey().filter((p) => p.l && p.closet < 0 && p.nolight <= 0).sort((a, b) => dist(a, m) - dist(b, m));
    if (!m.on) {
      if (m.timer > 0 || !lit.length) return;
      const p = lit[Math.floor(this.random() * lit.length)];
      const d = this.level.distances(cellOf(p.x, p.z), this.blocked());
      const spots = [...d.keys()].filter((c) => d[c] >= 5 && d[c] <= 7);
      if (!spots.length) return;
      Object.assign(m, centre(spots[Math.floor(this.random() * spots.length)]), { on: true, timer: 45, dark: 0 });
      this.emit({ k: 'wings', x: m.x, z: m.z });
      return;
    }
    const p = lit.find((q) => dist(q, m) < 26);
    m.dark = p ? 0 : m.dark + dt;
    if (m.dark > 4 || m.timer <= 0) { Object.assign(m, { on: false, timer: 35 + this.random() * 30 }); return; }
    if (!p) return;
    this.walk(m, p.x, p.z, 3.3, dt);
    if (dist(m, p) > 1.1 || !this.level.sees(m, p) || this.salted(p)) return;
    p.nolight = 22;
    p.l = false;
    this.emit({ k: 'moth', id: p.id, x: p.x, z: p.z });
    this.noise(p.x, p.z, 12);
    Object.assign(m, { on: false, timer: 45 + this.random() * 30 });
  }

  // Nibbles. Steals dolls, even out of bed. Run it down and it lets go.
  tickThief(dt) {
    const t = this.thief;
    if (!this.level.cast.includes('thief') || this.finale) return;
    t.timer -= dt;
    if (!t.on) {
      if (t.timer > 0 || !this.home) return;
      Object.assign(t, centre(this.farFrom(centre(0))), { on: true, doll: -1, timer: 90 });
      this.emit({ k: 'snicker', x: t.x, z: t.z });
      return;
    }
    const p = this.living().filter((q) => q.closet < 0).sort((a, b) => dist(a, t) - dist(b, t))[0];
    if (p && dist(p, t) < 1.15 && this.level.sees(p, t)) { this.catchThief(p); return; }
    if (t.doll < 0) {
      const beds = this.dolls.findIndex((d) => d.st === 2);
      if (beds < 0 || t.timer <= 0) { Object.assign(t, { on: false, timer: 45 }); return; }
      const bed = { x: 2 + beds * 2.5, z: 1.5 };
      this.walk(t, bed.x, bed.z, 3.2, dt, null);
      if (dist(t, bed) > 0.4) return;
      Object.assign(this.dolls[beds], { st: 3, by: 'thief' });
      Object.assign(t, { doll: beds, goal: this.farFrom(t) });
      this.emit({ k: 'stolen', x: t.x, z: t.z });
      return;
    }
    const g = centre(t.goal);
    this.walk(t, g.x, g.z, 3.7, dt, null);
    Object.assign(this.dolls[t.doll], { x: t.x, z: t.z });
    if (dist(t, g) > 0.5) return;
    this.dolls[t.doll].st = 0;
    Object.assign(t, { on: false, doll: -1, timer: 60 + this.random() * 40 });
  }

  catchThief(p) {
    const t = this.thief;
    if (t.doll >= 0) Object.assign(this.dolls[t.doll], { st: 0, by: null, x: t.x, z: t.z });
    Object.assign(t, { on: false, doll: -1, timer: 70 + this.random() * 40 });
    p.stats.caught++;
    this.emit({ k: 'caught', id: p.id, x: t.x, z: t.z });
  }

  tickStill(dt) {
    const s = this.still;
    if (!this.level.cast.includes('still')) return;
    s.timer -= dt;
    s.seen = this.watched(s);
    if (!s.on) {
      if (s.timer > 0) return;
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
    this.walk(s, prey.x, prey.z, (this.blind > 0 ? 4 : 3.1) * this.hard, dt);
    if (dist(s, prey) < 0.9 && !this.salted(prey) && this.level.sees(s, prey)) {
      this.kill(prey, 'still');
      Object.assign(s, { on: false, timer: 30 });
    }
  }

  // Something that looks like one of your friends stands in the dark and waves.
  tickDouble(dt) {
    const w = this.double;
    if (!this.level.cast.includes('double')) return;
    w.timer -= dt;
    if (!w.on) {
      if (w.timer > 0) return;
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
    const last = this.players.get(this.gone);
    if (last?.dare?.k === 'last' && !last.dare.early) Object.assign(last.dare, { v: 1, done: true });
    const dares = all.filter((p) => p.dare).map((p) => ({ id: p.id, k: p.dare.k, goal: p.dare.goal, as: p.dare.as, done: p.dare.done }));
    const best = (key, min, title, text) => {
      const p = all.reduce((a, b) => (b.stats[key] > (a?.stats[key] ?? min) ? b : a), null);
      if (p) awards.push({ id: p.id, title, text: text(p.stats[key]) });
    };
    const secs = (v) => `${Math.round(v)} seconds`;
    best('loud', 0.3, 'Loudest scream', (v) => `${Math.round(v * 100)}% of what a throat can do`);
    best('talk', 10, 'Could not shut up', secs);
    best('hid', 10, 'Lives in the closet now', secs);
    best('run', 10, 'Professional coward', (v) => `${secs(v)} of running away`);
    best('chickens', 0, 'Poultry artillery', (v) => `${v} ${v === 1 ? 'chicken' : 'chickens'} thrown`);
    best('deaths', 0, "Mother's favourite", (v) => `died ${v === 1 ? 'once' : `${v} times`}`);
    best('saves', 0, 'Too good for this place', (v) => `${v} ${v === 1 ? 'friend' : 'friends'} dragged back`);
    best('dolls', 0, 'Parent of the year', (v) => `${v} ${v === 1 ? 'doll' : 'dolls'} tucked in`);
    best('rites', 0, 'Did the actual work', (v) => `${v} ${v === 1 ? 'task' : 'tasks'} finished`);
    best('caught', 0, 'Goblin wrangler', (v) => `caught Nibbles ${v === 1 ? 'once' : `${v} times`}`);
    best('shoves', 2, 'Terrible friend', (v) => `shoved people ${v} times`);
    best('sedated', 0, 'Model patient', (v) => `put to bed ${v === 1 ? 'once' : `${v} times`}`);
    best('danced', 0, 'Mr. Giggles loved it', (v) => `danced for ${v === 1 ? 'one song' : `${v} songs`}`);
    best('pages', 0, 'Can read', (v) => `${v} ${v === 1 ? 'page' : 'pages'} found`);
    best('haunts', 0, 'Worst ghost', (v) => `${v} ${v === 1 ? 'trick' : 'tricks'} from beyond`);
    this.emit({ k: 'over', out: all.filter((p) => p.out).map((p) => p.id), total: all.length, awards, dares });
  }

  snapshot() {
    const r = (v) => Math.round(v * 100) / 100;
    const m = this.mother, s = this.still, w = this.double;
    return {
      t: 'w', home: this.home, need: this.need, fin: this.finale,
      p: [...this.players.values()].map((p) => ({
        id: p.id, x: r(p.x), z: r(p.z), yaw: r(p.yaw), pitch: r(p.pitch), m: p.m, l: p.l, v: r(p.v), dn: p.dn,
        alive: p.alive, body: p.body, bx: r(p.bx), bz: r(p.bz), closet: p.closet, carry: p.carry, rev: r(p.rev),
        out: p.out, chicken: r(p.chicken), haunt: r(p.haunt), slam: r(p.slam), flick: r(p.flick), wh: p.wh,
        dare: p.dare && { k: p.dare.k, goal: p.dare.goal, as: p.dare.as, v: Math.floor(p.dare.v), done: p.dare.done },
        item: p.item, uses: p.item === null ? 0 : this.items[p.item].uses, buff: r(p.buff), nolight: r(p.nolight), grip: p.grip, dizzy: r(p.dizzy),
      })),
      d: this.dolls.map((d) => ({ x: r(d.x), z: r(d.z), st: d.st, by: d.by })),
      i: this.items.map((q) => ({ x: r(q.x), z: r(q.z), st: q.st })),
      r: this.rites.map((q) => ({ done: q.done, v: r(q.v), st: q.st.map(Math.ceil) })),
      a: this.salts.map((q) => ({ x: r(q.x), z: r(q.z), t: r(q.t) })),
      o: { x: r(this.moth.x), z: r(this.moth.z), yaw: r(this.moth.yaw), on: this.moth.on },
      f: { x: r(this.thief.x), z: r(this.thief.z), yaw: r(this.thief.yaw), on: this.thief.on },
      g: { x: r(this.res.x), z: r(this.res.z), yaw: r(this.res.yaw), on: this.res.on, st: this.res.st, target: this.res.target, timer: r(this.res.timer) },
      m: { x: r(m.x), z: r(m.z), yaw: r(m.yaw), st: m.st, target: m.target, crawl: !!m.crawl },
      s: { x: r(s.x), z: r(s.z), yaw: r(s.yaw), on: s.on, pose: s.pose },
      w: { x: r(w.x), z: r(w.z), yaw: r(w.yaw), on: w.on, as: w.as, lunge: w.lunge > 0 },
    };
  }
}

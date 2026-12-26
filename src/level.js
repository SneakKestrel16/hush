// The map. Pure data and maths, no graphics: every peer builds the same house from the host's seed.
import { PLACES, FURNITURE, GIRTH, layout } from './places.js';

export const N = 11; // cells per side
export const CELL = 4; // metres per cell
export const T = 0.24; // wall thickness
export const STUB = 0.7; // how far a door frame reaches in from each side
export const SYMBOLS = ['MOON', 'HAND', 'EYE'];
// What makes tonight different. One is drawn for every round.
export const NIGHTS = {
  plain: ['An ordinary night', 'As far as these go.'],
  storm: ['The storm', 'It will be loud tonight, and noise makes her deaf. Move then.'],
  blackout: ['The blackout', 'No lamps until somebody starts the generator.'],
  fog: ['The fog', 'You will hear her before you see her.'],
  heads: ['The swelling', 'Nobody talk about the heads.'],
  chickens: ['Poultry night', 'The chickens do not run out.'],
  sleeper: ['The light sleeper', 'Fewer dolls. Better ears.'],
};
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const cellOf = (x, z) => {
  const c = Math.max(0, Math.min(N - 1, Math.floor(x / CELL)));
  const r = Math.max(0, Math.min(N - 1, Math.floor(z / CELL)));
  return r * N + c;
};
export const centre = (c) => ({ x: ((c % N) + 0.5) * CELL, z: (Math.floor(c / N) + 0.5) * CELL });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Level {
  constructor(seed, place = null) {
    this.seed = seed;
    const r = rng(seed);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const drawn = pick(Object.keys(PLACES));
    this.place = Object.hasOwn(PLACES, place ?? '') ? place : drawn;
    const spec = this.spec = PLACES[this.place];
    const shuffled = (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    };
    this.night = pick(Object.keys(NIGHTS));
    // Mother is always home. The others take turns: one a night, or nobody knows what to be afraid of.
    this.cast = shuffled(['still', 'double', 'moth', 'thief']).slice(0, 1);
    this.east = new Uint8Array(N * N); // 1 = open to the cell on the east
    this.south = new Uint8Array(N * N);
    this.moved = []; // for players who join late

    // The first room is always the nursery; the place decides the rest.
    this.room = new Int8Array(N * N).fill(-1);
    this.rooms = [];
    this.carve(0, 0, 3, 2);
    layout(this.place, this, r, pick);
    // The nursery always has two ways out.
    this.setOpen(2, 3);
    this.setOpen(N, N * 2);

    this.nursery = new Set(this.rooms[0]);
    this.exit = N * N - 1;
    // Monsters never enter the nursery, so the rest of the house must hang together without it.
    for (let grew = true; grew;) {
      grew = false;
      const reach = this.distances(this.exit, this.nursery);
      for (let c = 0; c < N * N && !grew; c++) {
        if (reach[c] >= 0 || this.nursery.has(c)) continue;
        for (const [dx, dy] of DIRS) {
          const n = this.step(c, dx, dy);
          if (n < 0 || reach[n] < 0) continue;
          this.setOpen(c, n);
          grew = true;
          break;
        }
      }
    }
    this.buildWalls();
    const kinds = shuffled(spec.rooms);
    if (this.place === 'garden') kinds.sort((a, b) => (b === 'fountain') - (a === 'fountain')); // the plaza is claimed first
    this.theme = Array.from(this.room, (i) => (i < 0 ? spec.hall : i === 0 ? spec.nursery ?? 'nursery' : kinds[(i - 1) % kinds.length]));

    // Dolls: far from the nursery and from each other.
    const fromHome = this.distances(N + 1);
    this.dolls = [];
    const dollCount = this.night === 'sleeper' ? 3 : 4;
    for (let gap = 5; this.dolls.length < dollCount; gap--) {
      for (let i = 0; i < 60 && this.dolls.length < dollCount; i++) {
        const c = Math.floor(r() * N * N);
        if (c === this.exit || fromHome[c] < 5) continue;
        if (this.dolls.some((d) => dist(centre(d.c), centre(c)) < gap * CELL)) continue;
        const p = centre(c);
        this.dolls.push({ c, x: p.x + (r() - 0.5) * 1.6, z: p.z + (r() - 0.5) * 1.6 });
      }
    }

    // Everything else stands against a wall, one thing per stretch of wall.
    const all = [...Array(N * N).keys()].filter((c) => !this.nursery.has(c) && c !== this.exit);
    const cellsOf = (theme) => all.filter((c) => this.theme[c] === theme);
    const taken = this.taken = new Set();
    // `off`: distance from the wall. `apart`: earlier things to stay well away from.
    const slot = (kind, off = 0.75, cells = all, apart = []) => {
      for (let i = 0; cells.length && i < 160; i++) {
        const c = pick(cells), d = Math.floor(r() * 4), key = c * 4 + d, p = centre(c), [dx, dz] = DIRS[d];
        const outer = this.step(c, dx, dz) < 0;
        if (taken.has(key) || this.open(c, d) || (kind === 'window' && !outer)) continue;
        if (i < 110 && apart.some((q) => dist(q, p) < 4 * CELL)) continue;
        taken.add(key);
        return { kind, v: r(), x: p.x + dx * (CELL / 2 - off), z: p.z + dz * (CELL / 2 - off), c, yaw: Math.atan2(-dx, -dz) };
      }
      return null;
    };
    const many = (n, make) => { const out = []; for (let i = 0; i < n; i++) { const p = make(out); if (p) out.push(p); } return out; };

    // Rites: two of these stand between you and the front door, besides the dolls.
    const pool = shuffled(['well', 'candles', 'power', 'bells']);
    if (this.night === 'blackout') pool.sort((x, y) => (y === 'power') - (x === 'power'));
    this.rites = pool.slice(0, 2).map((kind) => {
      const count = kind === 'candles' || kind === 'bells' ? 3 : 1;
      const cells = kind === 'power' ? cellsOf('cellar') : kind === 'well' && this.place !== 'garden' ? cellsOf('chapel') : [];
      const at = many(count, (got) => (cells.length ? slot(kind, 0.8, cells) : null) ?? slot(kind, 0.8, all, got));
      const rite = { kind, at };
      if (kind === 'bells') { rite.order = shuffled([0, 1, 2]); rite.sign = slot('sign', T / 2 + 0.015, all, at); }
      return rite;
    });

    // Toys: no use at all, except that Mother likes music too.
    this.toys = [slot('piano', 0.6, cellsOf('library')) ?? slot('piano', 0.6), slot('toilet', 0.6, cellsOf('bath')) ?? slot('toilet', 0.6), slot('gramophone', 0.6)].filter(Boolean);
    this.closets = many(14, () => slot(spec.closet, 0.55));
    this.props = [];
    const put = (p) => { if (p) this.props.push(p); };
    this.rooms.forEach((cells, i) => {
      if (!i) return;
      const theme = this.theme[cells[0]];
      for (let k = 0; k < cells.length + 1; k++) put(slot(pick(FURNITURE[theme]), 0.72, cells));
    });
    const halls = all.filter((c) => this.room[c] < 0);
    for (let i = 0; i < Math.min(26, halls.length / 2); i++) put(slot(pick(FURNITURE[spec.hall]), 0.72, halls));
    this.windows = many(spec.windows ? 12 : 0, () => slot('window', T / 2 + 0.02, all.filter((c) => c % N === 0 || c % N === N - 1 || c < N || c >= N * (N - 1))));
    for (let i = 0; spec.art.length && i < 16; i++) { const kind = pick(spec.art); put(slot(kind, ['pipes', 'skulls'].includes(kind) ? 0.72 : T / 2 + 0.02)); }
    this.writing = many(11, () => slot('writing', T / 2 + 0.015));
    // Big things stand where four cells of one room meet, clear of the lines that monsters walk.
    this.centres = [];
    for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) {
      const four = [y * N + x, y * N + x - 1, (y - 1) * N + x, (y - 1) * N + x - 1], i = this.room[four[0]];
      if (i < 1 || four.some((c) => this.room[c] !== i || c === this.exit)) continue;
      const plaza = this.place === 'garden' && i === 1;
      if (plaza ? x !== 5 || y !== 5 : r() > 0.55 || this.centres.some((q) => Math.hypot(q.x - x * CELL, q.z - y * CELL) < CELL * 1.5)) continue;
      const kind = plaza ? 'fountain' : pick(spec.centre.filter((k) => k !== 'fountain'));
      this.centres.push({ kind, x: x * CELL, z: y * CELL, v: r(), yaw: r() * 6.28 });
    }
    this.solids = [
      ...this.centres.map((p) => ({ x: p.x, z: p.z, r: GIRTH[p.kind] })),
      ...this.closets, ...this.toys, ...this.rites.flatMap((q) => q.at),
      ...this.props.filter((p) => !['painting', 'cross', 'pipes', 'hooks', 'eyechart', 'skulls', 'mask', 'doodles'].includes(p.kind)),
    ].map((p) => ({ x: p.x, z: p.z, r: p.r ?? 0.47 }));

    // Loose things on the floor.
    const floor = (c) => { const p = centre(c); return { x: p.x + (r() - 0.5) * 1.8, z: p.z + (r() - 0.5) * 1.8 }; };
    const spare = shuffled(all.filter((c) => !this.dolls.some((d) => d.c === c)));
    this.items = ['camera', 'camera', 'salt', 'salt', 'music', 'music', 'pills', 'pills', 'page', 'page', 'page', 'page']
      .map((kind, i) => ({ kind, v: r(), ...floor(spare[i]) }));
    // Lamps hang in some rooms. They are the only places that feel safe, and they are not.
    this.lamps = this.rooms.map((cells, i) => ({ ...centre(cells[Math.floor(cells.length / 2)]), v: r(), on: i === 0 || r() < 0.6, colour: pick(spec.lights) }));
  }

  step(c, dx, dy) {
    const x = (c % N) + dx, y = Math.floor(c / N) + dy;
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  }

  setOpen(a, b) {
    if (a < 0 || b < 0) return;
    const lo = Math.min(a, b);
    if (Math.abs(a - b) === 1) this.east[lo] = 1;
    else this.south[lo] = 1;
  }

  // Is there a way out of cell c in direction d (an index into DIRS)?
  open(c, d) {
    const n = this.step(c, ...DIRS[d]);
    if (n < 0) return false;
    return !!(d % 2 ? this.south : this.east)[Math.min(c, n)];
  }

  carve(x, y, w, h) {
    const cells = [];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells.push(j * N + i);
    if (cells.some((c) => this.room[c] >= 0)) return;
    this.claim(cells);
  }

  // Makes one room out of these cells, whatever shape they have.
  claim(cells) {
    for (const c of cells) this.room[c] = this.rooms.length;
    this.rooms.push(cells);
    for (const c of cells) for (const n of [this.step(c, 1, 0), this.step(c, 0, 1)]) if (n >= 0 && this.room[n] === this.room[c]) this.setOpen(c, n);
  }

  // Closes and opens a few hedges. Nothing gets cut off, and nothing that leans on a hedge moves.
  shuffleWalls(random) {
    const edges = [];
    for (let i = 0; i < 90 && edges.length < 7; i++) {
      const c = Math.floor(random() * N * N), d = Math.floor(random() * 2), n = this.step(c, ...DIRS[d]), set = d ? this.south : this.east;
      if (n < 0 || this.room[c] >= 0 || this.room[n] >= 0 || this.taken.has(c * 4 + d) || this.taken.has(n * 4 + d + 2)) continue;
      set[c] ^= 1;
      const reach = this.distances(this.exit, this.nursery);
      if (!set[c] && reach.some((v, k) => v < 0 && !this.nursery.has(k))) { set[c] = 1; continue; }
      edges.push([c, d, set[c]]);
    }
    this.apply(edges);
    return edges;
  }

  // Opens the one hedge between a cell and its neighbour in the direction of `to`, if that is allowed.
  cutTowards(from, to) {
    const c = cellOf(from.x, from.z), dx = to.x - from.x, dz = to.z - from.z;
    const d = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 2) : dz > 0 ? 1 : 3, n = this.step(c, ...DIRS[d]);
    if (n < 0 || this.open(c, d) || this.nursery.has(n) || this.taken.has(c * 4 + d) || this.taken.has(n * 4 + ((d + 2) % 4))) return [];
    const edges = [[Math.min(c, n), d % 2, 1]];
    this.apply(edges);
    return edges;
  }

  // Sets walls as the host says: [cell, 0 east or 1 south, open].
  apply(edges) {
    for (const [c, d, open] of edges) (d ? this.south : this.east)[c] = open;
    this.moved.push(...edges);
    this.buildWalls();
  }

  buildWalls() {
    this.walls = []; // axis-aligned boxes; `h` = runs along x
    const add = (x, z, h) => this.walls.push({
      x, z, h,
      hx: h ? (CELL + T) / 2 : T / 2,
      hz: h ? T / 2 : (CELL + T) / 2,
    });
    for (let c = 0; c < N * N; c++) {
      const p = centre(c), x = c % N, y = Math.floor(c / N);
      if (x === 0) add(0, p.z, false);
      if (y === 0) add(p.x, 0, true);
      if (!this.open(c, 0)) add(p.x + CELL / 2, p.z, false);
      if (!this.open(c, 1)) add(p.x, p.z + CELL / 2, true);
    }
    // Door frames wherever a room meets something else: posts on both sides, a beam on top.
    this.frames = [];
    this.stubs = [];
    for (let c = 0; c < N * N; c++) {
      for (const d of [0, 1]) {
        if (!this.open(c, d) || this.room[c] === this.room[this.step(c, ...DIRS[d])]) continue;
        const p = centre(c), x = p.x + (d ? 0 : CELL / 2), z = p.z + (d ? CELL / 2 : 0);
        this.frames.push({ x, z, h: !!d });
        for (const s of [-1, 1]) {
          const off = s * (CELL / 2 - STUB / 2);
          this.stubs.push({ x: x + (d ? off : 0), z: z + (d ? 0 : off), h: !!d, hx: d ? STUB / 2 : T / 2, hz: d ? T / 2 : STUB / 2 });
        }
      }
    }
    const solid = [...this.walls, ...this.stubs];
    this.near = Array.from({ length: N * N }, (_, c) => {
      const p = centre(c);
      return solid.filter((w) => Math.abs(w.x - p.x) - w.hx < CELL / 2 + 1 && Math.abs(w.z - p.z) - w.hz < CELL / 2 + 1);
    });
  }

  // Steps from one cell to every other. `blocked` cells cannot be entered.
  distances(from, blocked = null) {
    const out = new Int16Array(N * N).fill(-1);
    out[from] = 0;
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      for (let d = 0; d < 4; d++) {
        if (!this.open(queue[i], d)) continue;
        const n = this.step(queue[i], ...DIRS[d]);
        if (out[n] >= 0 || blocked?.has(n)) continue;
        out[n] = out[queue[i]] + 1;
        queue.push(n);
      }
    }
    return out;
  }

  // Next cell on the shortest way from a to b, or -1 when there is none.
  next(a, b, blocked = null) {
    if (a === b) return b;
    const d = this.distances(b, blocked);
    let best = -1;
    for (let i = 0; i < 4; i++) {
      if (!this.open(a, i)) continue;
      const n = this.step(a, ...DIRS[i]);
      if (d[n] >= 0 && (best < 0 || d[n] < d[best])) best = n;
    }
    return best;
  }

  // Pushes a circle out of walls (and furniture, for players).
  collide(p, radius, furniture = false) {
    for (let pass = 0; pass < 2; pass++) {
      for (const w of this.near[cellOf(p.x, p.z)]) {
        const qx = Math.max(w.x - w.hx, Math.min(w.x + w.hx, p.x));
        const qz = Math.max(w.z - w.hz, Math.min(w.z + w.hz, p.z));
        const dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        if (d > 1e-6) { p.x = qx + (dx / d) * radius; p.z = qz + (dz / d) * radius; }
        else if (w.h) p.z = w.z + (p.z >= w.z ? 1 : -1) * (w.hz + radius);
        else p.x = w.x + (p.x >= w.x ? 1 : -1) * (w.hx + radius);
      }
      if (furniture) {
        for (const s of this.solids) {
          const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), min = s.r + radius;
          if (d < min && d > 1e-6) { p.x = s.x + (dx / d) * min; p.z = s.z + (dz / d) * min; }
        }
      }
    }
    return p;
  }

  // Can a see b, walls only?
  sees(a, b) {
    const steps = Math.max(1, Math.ceil(dist(a, b) / 0.1));
    let c = cellOf(a.x, a.z);
    for (let i = 1; i <= steps; i++) {
      const n = cellOf(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps);
      if (n === c) continue;
      const dx = (n % N) - (c % N), dy = Math.floor(n / N) - Math.floor(c / N);
      const go = (from, x, y) => !!(x || y) && this.open(from, x ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3);
      const clear = dx && dy
        ? (go(c, dx, 0) && go(c + dx, 0, dy)) || (go(c, 0, dy) && go(c + dy * N, dx, 0))
        : go(c, dx, dy);
      if (!clear) return false;
      c = n;
    }
    return true;
  }
}

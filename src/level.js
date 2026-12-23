// The map. Pure data and maths, no graphics: every peer builds the same house from the host's seed.
export const N = 11; // cells per side
export const CELL = 4; // metres per cell
export const H = 3; // ceiling height
export const T = 0.24; // wall thickness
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
  constructor(seed, dollCount = 5) {
    this.seed = seed;
    const r = rng(seed);
    const pick = (list) => list[Math.floor(r() * list.length)];
    this.east = new Uint8Array(N * N); // 1 = open to the cell on the east
    this.south = new Uint8Array(N * N);

    // Maze first, so that every cell can be reached.
    const seen = new Set([0]);
    const stack = [0];
    while (stack.length) {
      const c = stack[stack.length - 1];
      const next = DIRS.map(([dx, dy]) => this.step(c, dx, dy)).filter((n) => n >= 0 && !seen.has(n));
      if (!next.length) { stack.pop(); continue; }
      const n = pick(next);
      this.setOpen(c, n);
      seen.add(n);
      stack.push(n);
    }

    // Rooms: rectangles with the inner walls knocked out. The first is the nursery.
    this.room = new Int8Array(N * N).fill(-1);
    this.rooms = [];
    this.carve(0, 0, 3, 2);
    for (let i = 0; i < 40 && this.rooms.length < 10; i++) {
      const w = 2 + Math.floor(r() * 2), h = 2 + Math.floor(r() * 2);
      this.carve(Math.floor(r() * (N - w + 1)), Math.floor(r() * (N - h + 1)), w, h);
    }
    // Loops, so that a chase never has to end in a dead end.
    for (let c = 0; c < N * N; c++) {
      if (r() < 0.2) this.setOpen(c, this.step(c, 1, 0));
      if (r() < 0.2) this.setOpen(c, this.step(c, 0, 1));
    }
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

    // Dolls: far from the nursery and from each other.
    const fromHome = this.distances(N + 1);
    this.dolls = [];
    for (let gap = 5; this.dolls.length < dollCount; gap--) {
      for (let i = 0; i < 60 && this.dolls.length < dollCount; i++) {
        const c = Math.floor(r() * N * N);
        if (c === this.exit || fromHome[c] < 5) continue;
        if (this.dolls.some((d) => dist(centre(d.c), centre(c)) < gap * CELL)) continue;
        const p = centre(c);
        this.dolls.push({ c, x: p.x + (r() - 0.5) * 1.6, z: p.z + (r() - 0.5) * 1.6 });
      }
    }

    // Things against walls. Closets are for hiding in; the rest is scenery that you bump into.
    this.closets = [];
    this.props = [];
    this.writing = [];
    const taken = new Set();
    const free = () => {
      for (let i = 0; i < 80; i++) {
        const c = Math.floor(r() * N * N), d = Math.floor(r() * 4);
        const key = c * 4 + d;
        if (this.nursery.has(c) || c === this.exit || taken.has(key) || this.open(c, d)) continue;
        taken.add(key);
        const p = centre(c), [dx, dz] = DIRS[d];
        const at = (off) => ({ x: p.x + dx * (CELL / 2 - off), z: p.z + dz * (CELL / 2 - off), c, yaw: Math.atan2(-dx, -dz) });
        return at;
      }
      return null;
    };
    for (let i = 0; i < 16; i++) {
      const at = free();
      if (at) this.closets.push(at(0.55));
    }
    const kinds = ['bed', 'chair', 'crate', 'wheelchair', 'cross', 'painting', 'painting', 'painting'];
    for (let i = 0; i < 46; i++) {
      const at = free();
      if (!at) continue;
      const kind = pick(kinds);
      this.props.push({ kind, v: r(), ...at(kind === 'painting' || kind === 'cross' ? T / 2 + 0.02 : 0.75) });
    }
    for (let i = 0; i < 12; i++) {
      const at = free();
      if (at) this.writing.push({ v: r(), ...at(T / 2 + 0.015) });
    }
    this.solids = [
      ...this.closets.map((c) => ({ x: c.x, z: c.z, r: 0.5 })),
      ...this.props.filter((p) => p.kind !== 'painting' && p.kind !== 'cross').map((p) => ({ x: p.x, z: p.z, r: 0.45 })),
    ];
    // Lamps hang in some rooms. They are the only places that feel safe, and they are not.
    this.lamps = this.rooms.map((cells, i) => ({ ...centre(cells[Math.floor(cells.length / 2)]), v: r(), on: i === 0 || r() < 0.65 }));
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
    for (const c of cells) {
      this.room[c] = this.rooms.length;
      if ((c % N) < x + w - 1) this.setOpen(c, c + 1);
      if (Math.floor(c / N) < y + h - 1) this.setOpen(c, c + N);
    }
    this.rooms.push(cells);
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
    this.near = Array.from({ length: N * N }, (_, c) => {
      const p = centre(c);
      return this.walls.filter((w) => Math.abs(w.x - p.x) - w.hx < CELL / 2 + 1 && Math.abs(w.z - p.z) - w.hz < CELL / 2 + 1);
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

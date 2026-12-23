// The places a round can happen in. Each has its own floor plan, look, furniture and trick.
// Layouts only knock out walls: `level` starts with every wall standing.
import { N, DIRS } from './level.js';

const at = (x, y) => y * N + x;
const xy = (c) => [c % N, Math.floor(c / N)];

function maze(level, r, pick, loops) {
  const seen = new Set([0]), stack = [0];
  while (stack.length) {
    const c = stack[stack.length - 1];
    const next = DIRS.map(([dx, dy]) => level.step(c, dx, dy)).filter((n) => n >= 0 && !seen.has(n));
    if (!next.length) { stack.pop(); continue; }
    const n = pick(next);
    level.setOpen(c, n);
    seen.add(n);
    stack.push(n);
  }
  for (let c = 0; c < N * N; c++) {
    if (r() < loops) level.setOpen(c, level.step(c, 1, 0));
    if (r() < loops) level.setOpen(c, level.step(c, 0, 1));
  }
}

const LAYOUTS = {
  // A crooked maze of corridors with square rooms knocked into it.
  rooms(level, r, pick) {
    for (let i = 0; i < 40 && level.rooms.length < 10; i++) {
      const w = 2 + Math.floor(r() * 2), h = 2 + Math.floor(r() * 2);
      level.carve(Math.floor(r() * (N - w + 1)), Math.floor(r() * (N - h + 1)), w, h);
    }
    maze(level, r, pick, 0.2);
  },
  // Three long straight corridors, three crossings, and a door every few steps.
  wards(level, r) {
    const hall = (x, y) => y === 2 || y === 5 || y === 8 || (y > 2 && x % 5 === 0);
    for (let y = 2; y < N; y++) for (let x = 0; x < N; x++) {
      if (!hall(x, y)) continue;
      if (x + 1 < N && hall(x + 1, y)) level.setOpen(at(x, y), at(x + 1, y));
      if (y + 1 < N && hall(x, y + 1)) level.setOpen(at(x, y), at(x, y + 1));
    }
    for (const [y, from, to] of [[0, 3, 10], [3, 1, 4], [3, 6, 9], [6, 1, 4], [6, 6, 9], [9, 1, 4], [9, 6, 9]]) {
      for (let x = from; x <= to;) {
        const w = Math.min(to - x + 1, 1 + Math.floor(r() * 3));
        level.carve(x, y, w, 2);
        const door = () => x + Math.floor(r() * w), up = y > 0, down = y < 9, first = up && (!down || r() < 0.5);
        const d1 = door();
        level.setOpen(at(d1, first ? y : y + 1), at(d1, first ? y - 1 : y + 2));
        const d2 = door();
        if (up && down && r() < 0.4) level.setOpen(at(d2, first ? y + 1 : y), at(d2, first ? y + 2 : y - 1));
        if (x + w <= to && r() < 0.35) level.setOpen(at(x + w - 1, y), at(x + w, y));
        x += w;
      }
    }
  },
  // Winding tunnels that swell into ragged chambers. Few loops: know your way back.
  caves(level, r, pick) {
    for (let i = 0; i < 60 && level.rooms.length < 9; i++) {
      const start = Math.floor(r() * N * N);
      if (level.room[start] >= 0) continue;
      const cells = [start], size = 4 + Math.floor(r() * 5);
      for (let k = 0; k < 40 && cells.length < size; k++) {
        const n = level.step(pick(cells), ...pick(DIRS));
        if (n >= 0 && level.room[n] < 0 && !cells.includes(n)) cells.push(n);
      }
      if (cells.length >= 4) level.claim(cells);
    }
    maze(level, r, pick, 0.07);
  },
  // Nothing but big tents, wall to wall. Nowhere to corner you, nowhere to hide.
  tents(level, r) {
    const cut = (x, y, w, h) => {
      const wide = w >= h, side = wide ? w : h;
      if (side > 4 || (side === 4 && r() < 0.35)) {
        const k = 2 + Math.floor(r() * (side - 3));
        if (wide) { cut(x, y, k, h); cut(x + k, y, w - k, h); } else { cut(x, y, w, k); cut(x, y + k, w, h - k); }
        return;
      }
      const cells = [];
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (level.room[at(i, j)] < 0) cells.push(at(i, j));
      if (cells.length) level.claim(cells);
    };
    cut(0, 0, N, N);
    const borders = new Map();
    for (let c = 0; c < N * N; c++) for (const n of [level.step(c, 1, 0), level.step(c, 0, 1)]) {
      if (n < 0 || level.room[n] === level.room[c] || !level.room[n] || !level.room[c]) continue;
      const key = [level.room[c], level.room[n]].sort((a, b) => a - b).join();
      if (!borders.has(key)) borders.set(key, []);
      borders.get(key).push([c, n]);
    }
    for (const edges of borders.values()) for (let k = r() < 0.4 ? 2 : 1; k > 0; k--) if (r() < 0.9) level.setOpen(...edges[Math.floor(r() * edges.length)]);
  },
  // Rings of hedge round a fountain, with gaps to find. The gaps do not stay where they are.
  rings(level, r) {
    const ring = (c) => { const [x, y] = xy(c); return Math.max(Math.abs(x - 5), Math.abs(y - 5)); };
    level.claim([...Array(N * N).keys()].filter((c) => ring(c) <= 1));
    for (let i = 0; i < 30 && level.rooms.length < 5; i++) {
      const x = Math.floor(r() * (N - 1)), y = Math.floor(r() * (N - 1));
      if (x + y > 4 && at(x + 1, y + 1) !== N * N - 1) level.carve(x, y, 2, 2);
    }
    const gaps = [[], [], [], [], [], []];
    for (let c = 0; c < N * N; c++) for (const n of [level.step(c, 1, 0), level.step(c, 0, 1)]) {
      if (n < 0 || !level.room[c] || !level.room[n]) continue;
      if (ring(c) === ring(n)) { if (r() > 0.13) level.setOpen(c, n); } else gaps[Math.max(ring(c), ring(n))].push([c, n]);
    }
    gaps.forEach((list, k) => { for (let i = 0; list.length && i < (k < 3 ? 3 : 4); i++) level.setOpen(...list[Math.floor(r() * list.length)]); });
  },
};
export const layout = (place, ...args) => LAYOUTS[PLACES[place].plan](...args);

export const PLACES = {
  house: {
    name: "St. Agnes' Home", line: 'You grew up here. It remembers you.', plan: 'rooms', height: 3, noise: 'thunder',
    hall: 'hall', rooms: ['ward', 'bath', 'library', 'chapel', 'kitchen', 'cellar'], closet: 'closet', art: ['painting', 'painting', 'painting', 'cross'], windows: true, centre: ['column', 'roundtable'],
    trim: ['#3a281c', 'wood'], lamp: 'hood', lights: ['#ffb061'], air: '#010203', fog: 0.05, ambient: ['#7d93b8', '#2a221c', 0.6], rain: 0.022,
    writing: ['PUT THEM TO BED', 'HOLD YOUR BREATH IN THE CLOSET', 'WHO SAID THAT'],
  },
  asylum: {
    name: 'The asylum', line: 'Long corridors. It can see you from the far end.', plan: 'wards', height: 3, noise: 'thunder',
    hall: 'corridor', rooms: ['padded', 'ward', 'surgery', 'padded', 'bath', 'archive', 'ward'], closet: 'locker', art: ['eyechart', 'eyechart', 'cross', 'pipes'], windows: true, centre: ['column'],
    trim: ['#6d7469', 'plaster'], lamp: 'tube', lights: ['#cfe6ff'], air: '#020405', fog: 0.036, ambient: ['#8fb0b5', '#23302b', 0.6], rain: 0.014,
    writing: ['THE DOCTOR IS NOT A DOCTOR', 'I AM WELL I AM WELL I AM WELL', 'DO NOT ANSWER THE SPEAKERS', 'BED 9 IS STILL WARM'],
  },
  catacombs: {
    name: 'The catacombs', line: 'When the ground shakes, she cannot hear. Neither can you.', plan: 'caves', height: 3, noise: 'tremor',
    hall: 'tunnel', rooms: ['ossuary', 'crypt', 'flooded', 'chapel', 'ossuary', 'crypt'], closet: 'casket', art: ['skulls', 'skulls', 'cross'], windows: false, centre: ['stonepillar', 'sarcophagus', 'stonepillar'],
    trim: ['#55504a', 'rock'], lamp: 'brazier', lights: ['#ff8a3a'], air: '#030201', fog: 0.075, ambient: ['#8a7a68', '#1c130c', 0.65], rain: 0,
    writing: ['WE ARE MORE THAN YOU', 'TURN BACK', 'COUNT THE COFFINS', 'THIS ONE IS YOURS'],
  },
  funfair: {
    name: 'The funfair', line: 'The rides start by themselves. She hates the tune.', plan: 'tents', height: 4.4, noise: 'rides',
    hall: 'bigtop', rooms: ['bigtop', 'sideshow', 'mirrors', 'backstage', 'bigtop', 'midway'], closet: 'booth', art: ['painting', 'painting', 'mask'], windows: false, centre: ['carousel', 'tentpole', 'carousel', 'podium'],
    trim: ['#7a1f1c', 'stripe'], lamp: 'bulbs', lights: ['#ff5a3c', '#ffd23c', '#5cd46a', '#4aa3ff', '#ff6ad0'], air: '#040206', fog: 0.038, ambient: ['#9a86b8', '#2a1a18', 0.6], rain: 0.01,
    writing: ['STEP RIGHT UP', 'HA HA HA HA HA', 'THE CLOWN IS NOT PART OF THE SHOW', 'EVERYBODY WINS A PRIZE'],
  },
  garden: {
    name: 'The hedge garden', line: 'The hedges move when it thunders.', plan: 'rings', height: 3.1, noise: 'thunder', open: true, shifts: true,
    hall: 'hedge', nursery: 'glasshouse', rooms: ['fountain', 'graveyard', 'roses', 'graveyard'], closet: 'outhouse', art: [], windows: false, centre: ['fountain', 'tree', 'tree'],
    trim: ['#ffffff', 'hedge'], lamp: 'lantern', lights: ['#ffc070'], air: '#060b14', fog: 0.045, ambient: ['#7f9cd0', '#1d2a1c', 1], rain: 0.05,
    writing: ['IT WAS OPEN A MINUTE AGO', 'DO NOT PICK THE ROSES', 'THE GNOMES ARE NOT OURS', 'KEEP LEFT'],
  },
};

export const FURNITURE = {
  hall: ['chair', 'clock', 'crate', 'plant', 'dresser'],
  ward: ['bed', 'bed', 'wheelchair', 'drip', 'curtain'],
  bath: ['tub', 'sink', 'sink', 'curtain'],
  library: ['shelf', 'shelf', 'shelf', 'desk', 'globe'],
  chapel: ['pew', 'pew', 'statue', 'candelabra'],
  kitchen: ['stove', 'fridge', 'table', 'hooks'],
  cellar: ['barrel', 'crate', 'crate', 'pipes', 'cage'],
  corridor: ['wheelchair', 'gurney', 'drip', 'chair', 'cabinet'],
  padded: ['bed', 'restraint', 'doodles'],
  surgery: ['gurney', 'cabinet', 'cabinet', 'sink', 'drip', 'restraint'],
  archive: ['shelf', 'desk', 'cabinet', 'crate'],
  tunnel: ['bones', 'urn', 'barrel', 'crate', 'skulls'],
  ossuary: ['bones', 'skulls', 'candelabra', 'urn'],
  crypt: ['bones', 'statue', 'pew', 'urn', 'candelabra'],
  flooded: ['pipes', 'barrel', 'bones', 'cage'],
  bigtop: ['drum', 'horse', 'balloons', 'cage', 'cart'],
  sideshow: ['clown', 'clown', 'cage', 'curtain', 'jack'],
  mirrors: ['funmirror', 'funmirror', 'funmirror', 'clown'],
  backstage: ['crate', 'horse', 'drum', 'dresser', 'jack'],
  midway: ['cart', 'cart', 'balloons', 'jack', 'chair'],
  hedge: ['bench', 'urn', 'gnome', 'barrow', 'bush', 'gnome'],
  fountain: ['bench', 'statue', 'bench', 'urn'],
  graveyard: ['tomb', 'tomb', 'tomb', 'statue'],
  roses: ['bush', 'bush', 'bench', 'gnome'],
};
// How much room the big things in the middle of a room take up.
export const GIRTH = { column: 0.42, roundtable: 0.85, stonepillar: 0.55, sarcophagus: 0.95, carousel: 1.25, tentpole: 0.25, podium: 0.9, fountain: 1.2, tree: 0.42 };

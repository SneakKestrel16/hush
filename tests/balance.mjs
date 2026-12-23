// How hard is it, roughly? Bots that only know what they have seen, walk, talk, panic and hide.
// They are not people: use this to compare places and settings, not to predict a real group.
// node tests/balance.mjs [hard=1] [games per place and size=8]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Level, DIRS, cellOf, centre, dist, rng } from '../src/level.js';
import { PLACES } from '../src/places.js';
import { Sim } from '../src/sim.js';

const SIZES = [1, 2, 4, 6], MAX = 1800, DT = 0.1;

function game({ place, size, seed, hard }) {
  const random = rng(seed * 31 + size), level = new Level(seed, place), log = {};
  const sim = new Sim(level, Array.from({ length: size }, (_, i) => `b${i}`), (e) => { const k = e.k === 'kill' ? `by ${e.by}` : e.k; log[k] = (log[k] ?? 0) + 1; }, random, hard);
  const minds = new Map([...sim.players.keys()].map((id) => [id, { goal: null, scared: 0, still: 0, dance: 0 }]));
  const known = new Set(); // friends talk, so what one has seen, all know
  while (!sim.over && sim.time < MAX) {
    for (const p of [...sim.players.values()]) {
      const b = minds.get(p.id);
      if (p.out || !p.alive) continue;
      if (p.grip > 0) { if (random() < 0.4) sim.act(p.id, { k: 'use' }); continue; }
      const here = cellOf(p.x, p.z);
      known.add(here);
      for (let d = 0; d < 4; d++) for (let c = here, i = 0; i < 2 && level.open(c, d); i++) known.add(c = level.step(c, ...DIRS[d]));
      b.scared = Math.max(0, b.scared - DT); b.still = Math.max(0, b.still - DT); b.dance = Math.max(0, b.dance - DT);
      const m = sim.mother, r = sim.res, sees = (e, far) => e.on !== false && dist(e, p) < far && level.sees(e, p);
      const chased = (['hunt', 'wake'].includes(m.st) && m.target === p.id) || (r.st === 'chase' && r.target === p.id);
      const digger = place === 'garden' && r.on && r.st === 'fetch' && r.target === p.id && sees(r, 5);
      if (digger) { sim.act(p.id, { k: 'drop' }); b.scared = 4; }
      if (chased || sees(m, 6)) b.scared = Math.max(b.scared, chased ? 5 : 2);
      if (place === 'funfair' && r.on && r.st === 'show' && sees(r, 12) && random() < 0.08) b.dance = 6;
      if (place === 'catacombs' && r.on && dist(r, p) < 7 && random() < 0.04) b.still = 3;
      if (p.closet >= 0) { if (!b.scared && random() < 0.02) sim.act(p.id, { k: 'use' }); sim.report(p.id, { v: 0 }); continue; }
      const seen = (q) => known.has(cellOf(q.x, q.z)), all = [...sim.players.values()];
      let goal = null, use = false, hold = false, flee = false;
      const friend = all.find((q) => !q.alive && q.body && seen({ x: q.bx, z: q.bz }));
      const doll = sim.dolls.filter((d) => d.st === 0 && seen(d) && !(place === 'garden' && r.on && dist(r, d) < 6)).sort((x, y) => dist(x, p) - dist(y, p))[0];
      const jobs = level.rites.flatMap((q, i) => (sim.rites[i].done ? [] : (q.kind === 'bells' ? (seen(q.sign) ? [q.at[q.order[sim.rites[i].v]]] : []) : q.at.filter((_, k) => q.kind !== 'candles' || sim.rites[i].st[k] <= 0)).filter(seen).map((at) => ({ ...at, kind: q.kind }))));
      const threat = [m, r].filter((e) => e.on !== false && dist(e, p) < 9).sort((x, y) => dist(x, p) - dist(y, p))[0];
      const closet = level.closets.map((q, i) => ({ ...q, i })).filter((q) => dist(q, p) < 7 && !all.some((o) => o.closet === q.i)).sort((x, y) => dist(x, p) - dist(y, p))[0];
      if (b.scared && threat) {
        flee = true;
        if (closet && dist(closet, p) < dist(threat, closet)) { goal = closet; use = dist(goal, p) < 1.2; } else {
          const next = DIRS.map((_, d) => (level.open(here, d) ? level.step(here, ...DIRS[d]) : -1)).filter((c) => c >= 0).sort((x, y) => dist(centre(y), threat) - dist(centre(x), threat))[0];
          goal = centre(next ?? here);
        }
      } else if (place === 'house' && r.st === 'toll' && r.timer < 10) {
        const pal = all.filter((q) => q.id !== p.id && q.alive && !q.out).sort((x, y) => dist(x, p) - dist(y, p))[0];
        if (closet && !(pal && dist(pal, p) < 8)) { goal = closet; use = dist(goal, p) < 1.2; } else goal = pal ?? { x: 6, z: 4 };
      } else if (friend && dist({ x: friend.bx, z: friend.bz }, m) > 6) { goal = { x: friend.bx, z: friend.bz }; hold = dist(goal, p) < 1.5; }
      else if (p.carry >= 0) { goal = { x: 6, z: 4 }; use = level.nursery.has(here); }
      else if (sim.finale) goal = centre(level.exit);
      else if (jobs.length && (!doll || p.id === 'b1')) { goal = jobs.sort((x, y) => dist(x, p) - dist(y, p))[0]; if (dist(goal, p) < 1.3) { hold = ['well', 'power'].includes(goal.kind); use = !hold; } }
      else if (doll) { goal = doll; use = dist(goal, p) < 1; }
      else { // look where nobody has looked
        if (b.goal === null || known.has(b.goal) && b.goal !== here && random() < 0.02 || b.goal === here) {
          const d = level.distances(here), open = [...d.keys()].filter((c) => d[c] > 0 && !known.has(c));
          const pool = open.length ? open.sort((x, y) => d[x] - d[y]).slice(0, 6) : [...d.keys()].filter((c) => d[c] > 3);
          b.goal = pool[Math.floor(random() * pool.length)];
        }
        goal = centre(b.goal);
      }
      const at = { x: p.x, z: p.z, yaw: p.yaw + Math.PI }, tired = Math.floor(sim.time / 5) % 3 === 2;
      let mode = b.still || b.dance ? 0 : flee && !tired ? 3 : dist(m, p) < 9 ? 1 : 2;
      if (mode && goal && dist(goal, p) > 0.7 && !hold) Sim.prototype.walk.call({ level, salts: [], blocked: () => null }, at, goal.x, goal.z, [0, 1.3, 2.6, 4.6][mode], DT);
      else mode = Math.min(mode, 1);
      const voice = random() < (flee ? 0.03 : 0.006) ? 0.2 + random() * 0.8 : Math.max(0, p.v - DT * 2);
      sim.report(p.id, { x: at.x, z: at.z, yaw: sees(sim.still, 12) && random() < 0.93 ? Math.atan2(p.x - sim.still.x, p.z - sim.still.z) : at.yaw + Math.PI, pitch: 0, m: mode, l: !(sim.moth.on && dist(sim.moth, p) < 12), v: voice, dn: b.dance > 0, e: hold });
      if (use && random() < 0.3) sim.act(p.id, { k: 'use' });
      if (flee && random() < 0.02) sim.act(p.id, { k: 'chicken' });
      if (all.some((q) => q.id !== p.id && q.grip > 0 && dist(q, p) < 2)) { const q = all.find((o) => o.grip > 0); p.yaw = Math.atan2(p.x - q.x, p.z - q.z); sim.act(p.id, { k: 'shove' }); }
    }
    sim.tick(DT);
  }
  return { place, size, minutes: sim.time / 60, out: [...sim.players.values()].filter((p) => p.out).length, log };
}

if (!isMainThread) parentPort.postMessage(workerData.map(game));
else {
  const hard = +(process.argv[2] ?? 1), per = +(process.argv[3] ?? 8), jobs = [];
  for (const place of Object.keys(PLACES)) for (const size of SIZES) for (let seed = 1; seed <= per; seed++) jobs.push({ place, size, seed, hard });
  const threads = Math.max(2, Math.min(8, availableParallelism() - 2)), piles = Array.from({ length: threads }, () => []);
  jobs.forEach((j, i) => piles[i % threads].push(j));
  const rows = (await Promise.all(piles.map((workerData) => new Promise((ok, bad) => new Worker(new URL(import.meta.url), { workerData }).on('message', ok).on('error', bad))))).flat();
  const mean = (list, f) => list.reduce((n, q) => n + f(q), 0) / (list.length || 1);
  console.log(`hard ${hard}: share of rounds where somebody escapes / minutes / deaths per player`);
  const deaths = (q) => Object.entries(q.log).filter(([k]) => k.startsWith('by ')).reduce((n, [, v]) => n + v, 0) / q.size;
  for (const place of [...Object.keys(PLACES), 'all']) console.log(place.padEnd(10), SIZES.map((size) => { const q = rows.filter((x) => (place === 'all' || x.place === place) && x.size === size); return `${size}p ${Math.round(mean(q, (x) => (x.out ? 100 : 0)))}% ${mean(q, (x) => x.minutes).toFixed(1)}m ${mean(q, deaths).toFixed(1)}`; }).map((t) => t.padEnd(20)).join(''));
  const total = {};
  for (const q of rows) for (const [k, v] of Object.entries(q.log)) total[`${k.startsWith('by ') ? '' : '~'}${k}`] = (total[`${k.startsWith('by ') ? '' : '~'}${k}`] ?? 0) + v;
  console.log(Object.entries(total).sort().map(([k, v]) => `${k} ${v}`).join(', '));
}

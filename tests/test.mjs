// Plays the host rules without graphics: maps must be sound and bots must be able to finish.
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Level, N, CELL, cellOf, centre, dist, rng } from '../src/level.js';
import { PLACES } from '../src/places.js';
import { Sim } from '../src/sim.js';
import { DARES, deal, dareText } from '../src/dares.js';

const GAMES = 160, THREADS = 4;

const tally = {};
function maps() { for (let seed = 1; seed <= 300; seed++) {
  const a = new Level(seed), b = new Level(seed);
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'same seed, same house');
  const reach = a.distances(a.exit, a.nursery);
  for (let c = 0; c < N * N; c++) assert.ok(reach[c] >= 0 || a.nursery.has(c), `seed ${seed}: cell ${c} cut off`);
  assert.equal(a.dolls.length, a.night === 'sleeper' ? 3 : 4);
  assert.equal(a.rites.length, 2);
  for (const q of a.rites) assert.equal(q.at.length, ['candles', 'bells'].includes(q.kind) ? 3 : 1);
  assert.ok(a.toys.length === 3 && a.windows.length >= (a.spec.windows ? 6 : 0));
  assert.ok(a.rooms.length >= 4, `seed ${seed}: ${a.place} has ${a.rooms.length} rooms`);
  assert.ok(a.props.length >= 25 && a.lamps.some((l) => l.on));
  tally[a.place] = (tally[a.place] ?? 0) + 1;
  for (let k = 0; k < 6 && a.spec.shifts; k++) {
    const edges = a.shuffleWalls(rng(seed + k));
    assert.ok(edges.length, `seed ${seed}: hedges stuck`);
    b.apply(edges);
    assert.deepEqual([a.east, a.south, a.walls], [b.east, b.south, b.walls], 'hedges agree on every peer');
    assert.ok(a.distances(a.exit, a.nursery).every((v, c) => v >= 0 || a.nursery.has(c)), `seed ${seed}: hedges cut something off`);
  }
  assert.ok(a.closets.length >= 10);
  for (const s of a.solids) assert.ok(!a.dolls.some((d) => dist(d, s) < 0.3), `seed ${seed}: doll inside furniture`);
} }

// Bots sneak for dolls, tuck them in and run for the door; they talk, hide and throw chickens too.
function play(seed, bots, careful) {
  const random = rng(seed * 7 + 1);
  const level = new Level(seed);
  const events = [];
  const sim = new Sim(level, Array.from({ length: bots }, (_, i) => `bot${i}`), (e) => events.push(e), random);
  const dt = 0.05;
  for (let t = 0; t < 1500 && !sim.over; t += dt) {
    for (const p of [...sim.players.values()]) {
      if (p.out) continue;
      if (!p.alive || p.closet >= 0) { if (random() < 0.02) sim.act(p.id, { k: 'use' }); continue; }
      let goal = null, use = false;
      const friend = [...sim.players.values()].find((q) => !q.alive && q.body);
      const loose = sim.dolls.filter((d) => d.st === 0).sort((x, y) => dist(x, p) - dist(y, p))[0];
      const job = sim.rites.findIndex((q) => !q.done), rite = level.rites[job];
      const jobAt = !rite ? null : rite.kind === 'bells' ? rite.at[rite.order[sim.rites[job].v]] : rite.kind === 'candles' ? rite.at[sim.rites[job].st.findIndex((v) => v <= 0)] : rite.at[0];
      let work = false;
      if (friend) goal = { x: friend.bx, z: friend.bz };
      else if (p.carry >= 0) goal = centre(N + 1);
      else if (sim.finale) goal = centre(level.exit);
      else if (loose && !(jobAt && p.id === 'bot1')) goal = loose;
      else if (jobAt) { goal = jobAt; work = true; }
      else if (sim.thief.on) goal = sim.thief;
      const at = { x: p.x, z: p.z, yaw: p.yaw };
      if (goal) {
        if (dist(goal, p) > (work ? 1 : 0.6)) Sim.prototype.walk.call({ level, salts: [], blocked: () => null }, at, goal.x, goal.z, careful ? 2.6 : 4.6, dt);
        else use = !work || rite.kind === 'bells' || rite.kind === 'candles';
        if (p.carry >= 0 && level.nursery.has(cellOf(p.x, p.z))) use = true;
      }
      sim.report(p.id, {
        x: at.x, z: at.z, yaw: at.yaw + Math.PI, pitch: 0, m: careful ? 1 : 3, l: true,
        v: random() < (careful ? 0.001 : 0.02) ? random() : 0, e: (!!friend || work) && dist(goal, p) < 1.5,
      });
      if (use || random() < 0.002) sim.act(p.id, { k: 'use' });
      if (random() < 0.01) sim.act(p.id, { k: 'chicken' });
      if (random() < 0.01) sim.act(p.id, { k: 'shove' });
      if (p.item !== null && random() < 0.01) sim.act(p.id, { k: 'item' });
    }
    sim.tick(dt);
    for (const e of [sim.mother, sim.still, sim.double, sim.moth, sim.thief, ...sim.players.values()]) {
      assert.ok(e.x >= 0 && e.x <= N * CELL && e.z >= 0 && e.z <= N * CELL, `seed ${seed}: out of the house`);
    }
    if (!sim.finale) for (const e of [sim.mother, sim.still, sim.moth].filter((q) => q.on !== false)) assert.ok(!level.nursery.has(cellOf(e.x, e.z)), `seed ${seed}: monster in the nursery`);
    JSON.parse(JSON.stringify(sim.snapshot()));
  }
  return { sim, events };
}

if (!isMainThread) {
  const seen = {}, rows = [];
  for (let seed = 1 + workerData; seed <= GAMES; seed += THREADS) {
    const { sim, events } = play(seed, 1 + (seed % 5), seed % 4 !== 0);
    for (const e of events) if (e.k === 'over') for (const d of e.dares) { seen[`dare ${d.k}`] ??= 0; if (d.done) seen[`dare ${d.k}`]++; }
    for (const e of events) seen[e.k] = (seen[e.k] ?? 0) + 1;
    rows.push({ over: sim.over, place: sim.level.place, won: [...sim.players.values()].some((p) => p.out), time: sim.time });
  }
  parentPort.postMessage({ seen, rows });
} else {
  maps();
  assert.equal(Object.keys(tally).length, Object.keys(PLACES).length);
  assert.equal(new Level(5, 'garden').place, 'garden');
  assert.ok(PLACES[new Level(5, 'constructor').place], 'a made-up place falls back to a real one');
  const parts = await Promise.all(Array.from({ length: THREADS }, (_, i) => new Promise((ok, bad) => {
    new Worker(new URL(import.meta.url), { workerData: i }).on('message', ok).on('error', bad);
  })));
  const seen = {}, rows = parts.flatMap((q) => q.rows);
  for (const q of parts) for (const k in q.seen) seen[k] = (seen[k] ?? 0) + q.seen[k];
  const wins = rows.filter((q) => q.won).length;
  for (const k in PLACES) { const q = rows.filter((x) => x.place === k); console.log(k.padEnd(10), `${tally[k]} maps`, `${q.filter((x) => x.won).length} of ${q.length} won`); }
  console.log({ games: GAMES, ended: rows.filter((q) => q.over).length, wins, minutes: +(rows.reduce((n, q) => n + q.time, 0) / GAMES / 60).toFixed(1), seen });
  for (const k of ['kill', 'shriek', 'notice', 'revive', 'chicken', 'closet', 'cry', 'tuck', 'finale', 'out', 'over', 'echo', 'double', 'blink', 'honk',
    'page', 'pick', 'item', 'light', 'bell', 'toy', 'rite', 'thunder', 'wings', 'moth', 'snicker', 'stolen', 'caught', 'shift', 'shove', 'toll', 'sedate', 'grip', 'giggles', 'bravo', 'fetch', 'dared', 'bonk']) assert.ok(seen[k], `never happened: ${k}`);
  assert.ok(wins > GAMES * 0.15 && wins < GAMES * 0.9, 'winnable, not free');

  // The camera blinds what has eyes and is in front of it.
  const shot = [], c = new Sim(new Level(1, 'asylum'), ['a'], (e) => shot.push(e.k)), q = c.players.get('a');
  q.item = c.level.items.findIndex((i) => i.kind === 'camera');
  c.items[q.item].uses = 2;
  Object.assign(c.moth, { on: true, x: q.x, z: q.z + 2 });
  q.yaw = 0; c.act('a', { k: 'item' });
  assert.ok(c.moth.on, 'behind the camera');
  q.yaw = Math.PI; c.act('a', { k: 'item' });
  assert.ok(!c.moth.on && shot.includes('flashed') && q.item === null);

  // A shove tells friends from things that look like friends.
  {
    const log = [], g = new Sim(new Level(1, 'house'), ['a', 'b'], (e) => log.push(e)), [a, b] = g.players.values();
    a.yaw = 0; Object.assign(b, { x: a.x, z: a.z - 1.2 }); g.act('a', { k: 'shove' });
    assert.ok(log.at(-1).k === 'shove' && log.at(-1).id === 'b' && log.at(-1).fz < -0.9);
    a.shove = 0; b.x += 9; Object.assign(g.double, { on: true, as: 'b', x: a.x, z: a.z - 1.2 }); g.act('a', { k: 'shove' });
    assert.ok(log.at(-1).k === 'unmask' && !g.double.on);
  }
  // Every dare can be done, counts only what it should, and pays out once.
  {
    const game = (k, n = 3) => {
      const log = [], g = new Sim(new Level(1, 'house'), ['a', 'b', 'c'].slice(0, n), (e) => log.push(e)), [a, b, c] = g.players.values();
      g.level.cast.length = 0; g.res.on = false; Object.assign(g.mother, { x: 40, z: 40 });
      for (const q of [a, b, c]) if (q) q.dare = null;
      a.dare = { k, goal: DARES[k].goal?.(n - 1) ?? 1, v: 0, done: false, as: 'b' };
      const run = (s) => { for (let t = 0; t < s; t += 0.05) { g.mother.calm = 9; for (const q of [a, b, c]) if (q) q.shove = q.chicken = 0; g.toyWait = 0; g.tickDare(a, 0.05); } };
      return { g, a, b, c, log, run, done: () => log.filter((e) => e.k === 'dared').length };
    };
    const far = centre(60);
    let q = game('scream'); Object.assign(q.b, { x: q.a.x + 2, z: q.a.z, v: 0.9 }); q.a.v = 0.8; q.run(1); assert.equal(q.done(), 0, 'your own scream does not count'); q.a.v = 0; q.run(1); assert.equal(q.done(), 1); assert.ok(q.a.buff > 0);
    q = game('chicken'); q.a.yaw = 0; Object.assign(q.b, { x: q.a.x, z: q.a.z - 2 }); Object.assign(q.c, { x: 40, z: 40 }); q.g.act('a', { k: 'chicken' }); q.run(0.1); assert.equal(q.done(), 0); q.g.act('a', { k: 'chicken' }); q.run(0.1); assert.equal(q.done(), 1);
    q = game('shove'); q.a.yaw = 0; Object.assign(q.b, { x: q.a.x, z: q.a.z - 1.2 }); Object.assign(q.c, { x: 40, z: 40 }); for (let i = 0; i < 3; i++) { q.g.act('a', { k: 'shove' }); q.run(0.1); } assert.equal(q.done(), 0, 'the same friend counts once'); Object.assign(q.c, { x: q.a.x, z: q.a.z - 1.2 }); q.b.x = 40; q.g.act('a', { k: 'shove' }); q.run(0.1); assert.equal(q.done(), 1);
    q = game('drop'); Object.assign(q.a, { carry: 0 }); q.g.act('a', { k: 'drop' }); q.run(0.1); assert.equal(q.done(), 1);
    q = game('cling'); for (const p of [q.a, q.b]) Object.assign(p, far); q.run(40); assert.equal(q.done(), 0); q.run(6); assert.equal(q.done(), 1);
    q = game('dance'); Object.assign(q.a, far, { dn: true }); q.run(6); assert.equal(q.done(), 0, 'she has to be near'); Object.assign(q.g.mother, { x: far.x + 3, z: far.z }); q.run(5); assert.equal(q.done(), 1);
    q = game('closet', 1); q.a.closet = 0; q.run(31); assert.equal(q.done(), 1);
    q = game('dark'); Object.assign(q.a, far, { l: false }); q.run(21); assert.equal(q.done(), 1);
    q = game('chase'); Object.assign(q.g.mother, { st: 'hunt', target: 'a' }); q.run(1); assert.equal(q.done(), 0); q.g.mother.st = 'sniff'; q.run(1); assert.equal(q.done(), 1);
    q = game('noise'); const toy = q.g.level.toys[0]; Object.assign(q.a, { x: toy.x, z: toy.z }); for (let i = 0; i < 3; i++) { q.g.act('a', { k: 'use' }); q.run(0.1); } assert.equal(q.done(), 1);
    for (const [order, good] of [['bca', true], ['abc', false], ['bac', false]]) { q = game('last'); q.g.finale = true; for (const id of order) { Object.assign(q.g.players.get(id), centre(q.g.level.exit)); q.g.tickPlayer(q.g.players.get(id), 0.05); } q.g.finish(); assert.equal(q.log.at(-1).dares[0].done, good, `out in order ${order}`); }
    const hands = new Set(); for (let s = 0; s < 40; s++) { const d = deal(['a', 'b', 'c', 'd', 'e', 'f'], rng(s)); assert.equal(new Set([...d.values()].map((x) => x.k)).size, 6); for (const [id, x] of d) { hands.add(x.k); assert.ok(x.as !== id && dareText(x, (i) => i)); } } assert.equal(hands.size, Object.keys(DARES).length);
    assert.ok([...deal(['a'], rng(1)).values()].every((x) => DARES[x.k].friends === 0), 'alone, no dare needs a friend');
  }
  // Ghosts slam closets, which calls Mother, break lights, and whisper into one ear.
  {
    const log = [], g = new Sim(new Level(1, 'house'), ['a', 'b', 'c'], (e) => log.push(e)), [a, b, c] = g.players.values(), q = g.level.closets[0];
    g.kill(a, 'mother'); Object.assign(a, { x: q.x + 1, z: q.z, m: 1 }); Object.assign(b, { x: q.x + 3, z: q.z }); Object.assign(c, { x: q.x + 5, z: q.z }); Object.assign(g.mother, { x: q.x + 4, z: q.z, calm: 0, st: 'roam' });
    g.act('a', { k: 'chicken' }); assert.ok(log.at(-1).k === 'slam' && g.mother.st === 'seek');
    const n = log.length; g.act('a', { k: 'chicken' }); g.act('a', { k: 'shove' }); assert.equal(log.length, n, 'not twice in a row, and the dead cannot shove');
    g.act('a', { k: 'item' }); assert.equal(log.at(-1).k, 'flick');
    g.tickPlayer(a, 0.05); assert.equal(a.wh, 'b'); a.m = 0; g.tickPlayer(a, 0.05); assert.equal(a.wh, null);
  }
  // The house fills up slowly: Mother, then the resident, then one more.
  for (const place in PLACES) {
    const g = new Sim(new Level(3, place), ['a', 'b', 'c'], () => {}), run = (s) => { for (let t = 0; t < s; t += 0.05) { g.mother.calm = 9; for (const p of g.players.values()) Object.assign(p, centre(60), { m: 0, l: true, closet: -1 }); g.tick(0.05); if (g.over) return; } }, out = () => [g.res.on || g.res.st === 'toll', [g.still, g.double, g.moth, g.thief].some((e) => e.on)];
    assert.equal(g.level.cast.length, 1); assert.ok(new Sim(new Level(3, place), ['a'], () => {}).mother.calm > 20);
    let early = false; for (let i = 0; i < 100; i++) { run(1); early ||= out().some(Boolean); } assert.ok(!early, `${place}: only Mother at first`);
    g.dolls[0].st = 2; let one = false, two = false; for (let i = 0; i < 60; i++) { run(1); if (place === 'funfair') g.thunder = 0; one ||= out()[0]; two ||= out()[1]; } assert.ok(one && !two, `${place}: then ${g.res.st}`);
  }
  // Alone, you get two more chances; then it is over.
  {
    const log = [], g = new Sim(new Level(1, 'house'), ['a'], (e) => log.push(e.k)), a = g.players.get('a');
    g.level.cast.length = 0;
    for (let life = 0; life < 3; life++) { assert.ok(!g.over && a.alive); g.kill(a, 'mother'); for (let i = 0; i < 120; i++) { g.mother.calm = 9; g.tick(0.05); } }
    assert.ok(g.over && log.filter((k) => k === 'revive').length === 2);
  }
  // She checks a closet nearby, knocks, and leaves if nobody makes a sound; a word gives you away.
  for (const loud of [false, true]) {
    const log = [], g = new Sim(new Level(4, 'house'), ['a', 'b'], (e) => log.push(e.k), () => 0.1), a = g.players.get('a'), q = g.level.closets[0];
    g.level.cast.length = 0;
    Object.assign(a, { closet: 0, x: q.x, z: q.z });
    Object.assign(g.mother, { ...centre(q.c), st: 'sniff', timer: 0.1, calm: 0 });
    for (let i = 0; i < 160 && a.alive; i++) { a.v = loud && log.includes('knock') ? 0.5 : 0; g.tick(0.05); }
    assert.ok(log.includes('knock') && a.alive === !loud);
  }

  // Every resident has one rule. Breaking it costs you, keeping it saves you.
  {
    const start = (place) => {
      const log = [], g = new Sim(new Level(4, place), ['a', 'b'], (e) => log.push(e), rng(9)), [a, b] = g.players.values();
      g.level.cast.length = 0; g.time = 1e4; // late enough for everybody to be awake
      const run = (secs, each = () => {}) => { for (let i = 0; i < secs * 20; i++) { g.mother.calm = 9; each(); g.tick(0.05); } };
      const cells = Array.from({ length: 121 }, (_, c) => c).filter((c) => !g.level.nursery.has(c) && c !== g.level.exit);
      return { g, a, b, log, run, cells, has: (k) => log.some((e) => e.k === k) };
    };
    for (const together of [false, true]) {
      const { g, a, b, run, has } = start('house'), at = centre(60);
      Object.assign(a, at); Object.assign(b, together ? { x: at.x + 1, z: at.z } : { x: 6, z: 4 });
      g.res.timer = 0; run(13);
      assert.ok(has('toll') && a.alive === together && has('counted') === together, 'father');
    }
    for (const dances of [false, true]) {
      const { g, a, b, run, has } = start('funfair'), at = centre(60);
      Object.assign(b, { x: 6, z: 4 }); Object.assign(a, at, { dn: dances });
      Object.assign(g.res, { on: true, st: 'show', timer: 6.5, x: at.x + 1.5, z: at.z }); run(9);
      assert.ok(a.alive === dances && has('bravo') === dances && has('bored') === !dances, 'clown');
    }
    for (const quiet of [false, true]) {
      const { g, a, b, run, has } = start('catacombs'), at = centre(60);
      Object.assign(b, { x: 6, z: 4 }); Object.assign(a, at, { m: quiet ? 1 : 2 });
      Object.assign(g.res, { on: true, st: 'dig', timer: 60, x: at.x + 1, z: at.z }); run(5);
      assert.ok(has('grip') === !quiet, 'digger');
      if (quiet) continue;
      const { x } = a; g.report('a', { x: x + 0.5 }); assert.equal(a.x, x);
      Object.assign(b, { x: a.x, z: a.z + 1, yaw: 0 }); g.act('b', { k: 'shove' });
      assert.ok(has('pulled') && a.grip === 0); run(8); assert.ok(a.alive);
    }
    for (const holds of [false, true]) {
      const { g, a, run, has } = start('garden'), at = centre(60);
      Object.assign(a, at, { carry: 0 }); Object.assign(g.dolls[0], { st: 1, by: 'a' });
      Object.assign(g.res, { on: true, st: 'stroll', goal: -1, cut: 10, x: at.x + 1.5, z: at.z });
      if (!holds) g.act('a', { k: 'drop' });
      run(3); assert.ok(a.alive === !holds && has('fetch') === holds && g.dolls[0].st === 0, 'gardener');
    }
    {
      const { g, a, run, has } = start('asylum'), at = centre(60);
      Object.assign(a, at); Object.assign(g.res, { on: true, st: 'chase', target: 'a', timer: 6, seen: 1, x: at.x + 0.5, z: at.z }); run(0.2);
      assert.ok(has('sedate') && a.alive && a.dizzy > 0 && dist(a, at) > 8, 'doctor');
    }
  }

// Garbage from a peer must not reach the rules.
const s = new Sim(new Level(1), ['a'], () => {});
s.report('a', { x: 'NaN', z: Infinity, yaw: null, v: 99, m: -5 });
const p = s.players.get('a');
assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z) && p.yaw === Math.PI && p.v === 1 && p.m === 0);
console.log('ok');
}

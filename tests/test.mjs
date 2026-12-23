// Plays the host rules without graphics: maps must be sound and bots must be able to finish.
import assert from 'node:assert/strict';
import { Level, N, CELL, cellOf, centre, dist, rng } from '../src/level.js';
import { Sim } from '../src/sim.js';

for (let seed = 1; seed <= 300; seed++) {
  const a = new Level(seed), b = new Level(seed);
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'same seed, same house');
  const reach = a.distances(a.exit, a.nursery);
  for (let c = 0; c < N * N; c++) assert.ok(reach[c] >= 0 || a.nursery.has(c), `seed ${seed}: cell ${c} cut off`);
  assert.equal(a.dolls.length, 5);
  assert.ok(a.closets.length >= 10);
  for (const s of a.solids) assert.ok(!a.dolls.some((d) => dist(d, s) < 0.3), `seed ${seed}: doll inside furniture`);
}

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
      if (friend) goal = { x: friend.bx, z: friend.bz };
      else if (p.carry >= 0) goal = centre(N + 1);
      else if (sim.finale) goal = centre(level.exit);
      else if (loose) goal = loose;
      const at = { x: p.x, z: p.z, yaw: p.yaw };
      if (goal) {
        if (dist(goal, p) > 0.6) Sim.prototype.walk.call({ level, blocked: () => null }, at, goal.x, goal.z, careful ? 2.6 : 4.6, dt);
        else use = true;
        if (p.carry >= 0 && level.nursery.has(cellOf(p.x, p.z))) use = true;
      }
      sim.report(p.id, {
        x: at.x, z: at.z, yaw: at.yaw + Math.PI, pitch: 0, m: careful ? 1 : 3, l: true,
        v: random() < (careful ? 0.001 : 0.02) ? random() : 0, e: !!friend && dist(goal, p) < 1.5,
      });
      if (use || random() < 0.002) sim.act(p.id, { k: 'use' });
      if (random() < 0.01) sim.act(p.id, { k: 'chicken' });
    }
    sim.tick(dt);
    for (const e of [sim.mother, sim.still, sim.double, ...sim.players.values()]) {
      assert.ok(e.x >= 0 && e.x <= N * CELL && e.z >= 0 && e.z <= N * CELL, `seed ${seed}: out of the house`);
    }
    if (!sim.finale) for (const e of [sim.mother, sim.still]) assert.ok(!level.nursery.has(cellOf(e.x, e.z)), `seed ${seed}: monster in the nursery`);
    JSON.parse(JSON.stringify(sim.snapshot()));
  }
  return { sim, events };
}

const seen = {};
let wins = 0, ended = 0, time = 0;
const games = 80;
for (let seed = 1; seed <= games; seed++) {
  const { sim, events } = play(seed, 1 + (seed % 5), seed % 4 !== 0);
  for (const e of events) seen[e.k] = (seen[e.k] ?? 0) + 1;
  ended += sim.over; time += sim.time;
  wins += [...sim.players.values()].some((p) => p.out);
}
console.log({ games, ended, wins, minutes: +(time / games / 60).toFixed(1), seen });
for (const k of ['kill', 'shriek', 'notice', 'revive', 'chicken', 'closet', 'cry', 'tuck', 'finale', 'out', 'over', 'echo', 'double', 'blink', 'honk']) {
  assert.ok(seen[k], `never happened: ${k}`);
}
assert.ok(wins > 0 && wins < games, 'winnable, not free');

// Garbage from a peer must not reach the rules.
const s = new Sim(new Level(1), ['a'], () => {});
s.report('a', { x: 'NaN', z: Infinity, yaw: null, v: 99, m: -5 });
const p = s.players.get('a');
assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z) && p.yaw === Math.PI && p.v === 1 && p.m === 0);
console.log('ok');

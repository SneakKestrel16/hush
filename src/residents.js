// Every place has somebody of its own, with one rule to learn. Host only, like sim.js.
// A resident is { on, x, z, yaw, st, timer, target }; `sim.res` holds the one for this place.
import { cellOf, centre, dist } from './level.js';

export const RULES = {
  house: ['Father', 'When the clock strikes, do not be alone.', 'When the clock strikes, hide or go home.'],
  asylum: ['The Doctor', 'He sees where his lamp points. Stay out of the light.'],
  catacombs: ['The Digger', 'It feels footsteps. Stand still or sneak when the ground crawls.'],
  funfair: ['Mr. Giggles', 'When the music plays, dance. (G)'],
  garden: ['The Gardener', 'He wants the dolls back. He is slow. Drop yours if you must. (X)'],
};

const outside = (sim) => sim.prey().filter((p) => p.closet < 0);
const nearest = (list, e) => list.reduce((a, b) => (!a || dist(b, e) < dist(a, e) ? b : a), null);

// A cell `from`..`to` steps away from a player that nobody is looking at.
function lurk(sim, p, from, to) {
  const d = sim.level.distances(cellOf(p.x, p.z), sim.blocked());
  const spots = [...d.keys()].filter((c) => d[c] >= from && d[c] <= to && !sim.watched(centre(c)));
  return spots.length ? centre(spots[Math.floor(sim.random() * spots.length)]) : null;
}
const rest = (e, secs) => Object.assign(e, { on: false, st: 'wait', timer: secs, target: null });

const TICK = {
  // Father takes one person who is alone when the twelve seconds are up.
  house(sim, f, dt) {
    if (f.st !== 'toll') {
      if (f.timer > 0) return;
      Object.assign(f, { st: 'toll', timer: 12, target: null });
      sim.emit({ k: 'toll' });
      return;
    }
    const all = sim.living(), company = (p) => all.filter((q) => q.id !== p.id).reduce((d, q) => Math.min(d, dist(p, q)), 99);
    const alone = outside(sim).filter((p) => company(p) > 6 && !sim.salted(p));
    const p = alone.find((q) => q.id === f.target) ?? alone.sort((a, b) => company(b) - company(a))[0];
    f.target = p?.id ?? null;
    if (f.timer < 7 && p && !f.on) { const at = lurk(sim, p, 2, 3); if (at) Object.assign(f, at, { on: true }); }
    if (f.on && !p) f.on = false;
    if (f.on) sim.walk(f, p.x, p.z, 2.6, dt);
    if (f.timer > 0) return;
    if (p) sim.kill(p, 'father'); else sim.emit({ k: 'counted' });
    rest(f, 70 + sim.random() * 40);
  },

  // The Doctor does not kill. He puts you to bed, in a padded room far from your friends.
  asylum(sim, d, dt) {
    if (!d.on) {
      if (d.timer > 0) return;
      Object.assign(d, centre(sim.farFrom(centre(0))), { on: true, st: 'rounds', goal: -1, seen: 0 });
    }
    d.blind = Math.max(0, (d.blind ?? 0) - dt);
    const spotted = d.blind > 0 ? null : nearest(outside(sim).filter((p) => {
      const far = dist(d, p), dx = (p.x - d.x) / (far || 1), dz = (p.z - d.z) / (far || 1);
      return far < (p.m === 1 ? 8 : 14) && dx * Math.sin(d.yaw) + dz * Math.cos(d.yaw) > 0.86 && sim.level.sees(d, p);
    }), d);
    d.seen = spotted ? d.seen + dt : Math.max(0, d.seen - dt * 0.5);
    if (d.st === 'rounds') {
      if (d.seen > 0.7 && spotted) { Object.assign(d, { st: 'chase', target: spotted.id, timer: 6 }); sim.emit({ k: 'spotted', id: spotted.id, x: d.x, z: d.z }); return; }
      if (d.goal < 0 || cellOf(d.x, d.z) === d.goal) d.goal = sim.roamGoal();
      const g = centre(d.goal);
      if (!sim.walk(d, g.x, g.z, 1.7 * sim.hard, dt)) d.goal = -1;
      return;
    }
    const p = sim.players.get(d.target);
    if (spotted?.id === d.target) d.timer = 4;
    if (!p?.alive || p.out || p.closet >= 0 || d.timer <= 0 || d.blind > 0 || (sim.safe(p) && !sim.finale)) { Object.assign(d, { st: 'rounds', goal: -1, seen: 0 }); return; }
    if (!sim.walk(d, p.x, p.z, 3.8 * sim.hard, dt)) d.timer = 0;
    if (dist(d, p) > 0.95 || sim.salted(p)) return;
    sim.drop(p);
    const cells = [...sim.level.theme.keys()].filter((c) => sim.level.theme[c] === 'padded').sort((a, b) => dist(centre(b), p) - dist(centre(a), p));
    Object.assign(p, centre(cells[0] ?? sim.farFrom(p)), { hold: 0.6, dizzy: 9 });
    p.stats.sedated++;
    sim.emit({ k: 'sedate', id: p.id, x: p.x, z: p.z });
    rest(d, 25);
  },

  // The Digger follows footsteps under the floor. Whoever it holds has seconds, and hopefully friends.
  catacombs(sim, g, dt) {
    if (!g.on) {
      const p = outside(sim)[0], at = g.timer > 0 || !p ? null : lurk(sim, p, 4, 7);
      if (at) { Object.assign(g, at, { on: true, st: 'dig', timer: 60, goal: -1 }); sim.emit({ k: 'digs', x: g.x, z: g.z }); }
      return;
    }
    if (g.st === 'grip') {
      const p = sim.players.get(g.target);
      if (!p?.alive || p.grip <= 0) { if (p) p.grip = 0; rest(g, 40 + sim.random() * 25); return; }
      if (g.timer > 0) return;
      p.grip = 0;
      sim.kill(p, 'digger');
      rest(g, 45);
      return;
    }
    if (g.timer <= 0) { rest(g, 30); return; }
    const p = nearest(outside(sim).filter((q) => q.m > 1 && dist(q, g) < 15 && !sim.salted(q)), g);
    if (!p) return; // it stops and listens
    sim.walk(g, p.x, p.z, 3.5 * sim.hard, dt);
    if (dist(g, p) > 0.8) return;
    p.grip = 14; // tugs of E, unless somebody pulls
    Object.assign(g, { st: 'grip', target: p.id, timer: 6 });
    sim.emit({ k: 'grip', id: p.id, x: p.x, z: p.z });
    sim.noise(p.x, p.z, 8);
  },

  // Mr. Giggles comes with the ride tune, and only wants to see some enthusiasm.
  funfair(sim, c, dt) {
    if (!c.on) return; // rides() below brings him
    const crowd = outside(sim);
    if (c.st === 'show') {
      const p = nearest(crowd, c);
      if (p) c.yaw = Math.atan2(p.x - c.x, p.z - c.z);
      const bored = c.timer < 4.8 ? crowd.find((q) => !q.dn && dist(q, c) < 10 && sim.level.sees(c, q)) : null;
      if (bored) { Object.assign(c, { st: 'chase', target: bored.id, timer: 8 }); sim.emit({ k: 'bored', id: bored.id, x: c.x, z: c.z }); return; }
      if (c.timer > 0) return;
      const fans = crowd.filter((q) => q.dn && dist(q, c) < 12);
      for (const q of fans) { q.buff = 10; q.stats.danced++; }
      sim.emit({ k: 'bravo', ids: fans.map((q) => q.id), x: c.x, z: c.z });
      rest(c, 0);
      return;
    }
    const p = sim.players.get(c.target);
    if (!p?.alive || p.out || p.closet >= 0 || c.timer <= 0 || (sim.safe(p) && !sim.finale)) { rest(c, 0); return; }
    if (!sim.walk(c, p.x, p.z, 4.15 * sim.hard, dt)) { rest(c, 0); return; }
    if (dist(c, p) < 0.95 && !sim.salted(p) && sim.level.sees(c, p)) { sim.kill(p, 'clown'); rest(c, 0); }
  },

  // The Gardener walks to whoever carries a doll, never runs, and cuts through hedges on the way.
  garden(sim, g, dt) {
    if (!g.on) {
      if (g.timer > 0) return;
      Object.assign(g, centre(sim.farFrom(centre(0))), { on: true, st: 'stroll', goal: -1, cut: 10 });
    }
    g.cut -= dt;
    const p = nearest(sim.prey().filter((q) => q.carry >= 0 && q.closet < 0), g);
    if (!p) {
      g.st = 'stroll';
      if (g.goal < 0 || cellOf(g.x, g.z) === g.goal) g.goal = sim.roamGoal();
      const to = centre(g.goal);
      if (!sim.walk(g, to.x, to.z, 1.1, dt)) g.goal = -1;
      return;
    }
    if (g.st !== 'fetch') { g.st = 'fetch'; sim.emit({ k: 'fetch', id: p.id, x: g.x, z: g.z }); }
    g.target = p.id;
    if (g.cut <= 0) {
      g.cut = 9;
      const edges = sim.level.cutTowards(g, p);
      if (edges.length) sim.emit({ k: 'shift', edges, x: g.x, z: g.z });
    }
    sim.walk(g, p.x, p.z, 2.15 * sim.hard, dt);
    if (dist(g, p) < 1 && !sim.salted(p) && sim.level.sees(g, p)) { sim.kill(p, 'gardener'); g.cut = 6; }
  },
};

export const resident = (sim) => ({ x: -9, z: -9, yaw: 0, on: false, st: 'wait', timer: { house: 20, asylum: 8, catacombs: 12, funfair: 0, garden: 8 }[sim.level.place], target: null });

const awake = (sim) => sim.stirs(1, 180); // not before the first doll is in bed
export function tickResident(sim, dt) {
  if (!sim.res.on && !awake(sim)) return;
  sim.res.timer -= dt;
  TICK[sim.level.place](sim, sim.res, dt);
}

// The carousels have just started.
export function rides(sim) {
  const crowd = outside(sim), p = crowd[Math.floor(sim.random() * crowd.length)], at = p && lurk(sim, p, 1, 3);
  if (!at || sim.res.on || !awake(sim)) return;
  Object.assign(sim.res, at, { on: true, st: 'show', timer: 6.5, target: null });
  sim.emit({ k: 'giggles', x: at.x, z: at.z });
}

// The camera blinds everybody here who has eyes.
export function flashResident(sim, p, hit) {
  const e = sim.res;
  if (!hit(e, 11) || ['house', 'catacombs'].includes(sim.level.place)) return false;
  if (sim.level.place === 'asylum') e.blind = 7; else if (sim.level.place === 'garden') rest(e, 25); else rest(e, 0);
  return true;
}

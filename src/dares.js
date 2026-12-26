// A secret task for everybody. The host judges them; the others only find out at the end.
import { dist } from './level.js';

const wide = (n) => (n > 2 ? 'three different friends' : n > 1 ? 'both friends' : 'a friend');

// friends: how many others it takes. goal(others): how much is enough; without it, 1.
// tick(sim, p, dt, dare) returns what this moment adds. The rest is counted where it happens, see Sim.dared.
export const DARES = {
  scream: { friends: 1, text: () => 'Make a friend scream right next to you. Stay quiet yourself.',
    tick: (sim, p) => (p.v < 0.3 && sim.living().some((q) => q !== p && q.v > 0.6 && dist(p, q) < 6) ? 1 : 0) },
  chicken: { friends: 1, goal: () => 2, text: () => 'Hit friends with a chicken, twice.' },
  last: { friends: 2, text: () => 'Be the last one to get out. Somebody has to get out before you.' },
  shove: { friends: 1, goal: (n) => Math.min(3, n), text: (d) => `Shove ${wide(d.goal)}.` },
  cling: { friends: 2, goal: () => 45, text: (d, name) => `Stay within three steps of ${name(d.as)} for 45 seconds. Never say why.`,
    tick: (sim, p, dt, d) => { const q = sim.players.get(d.as); return q?.alive && !q.out && dist(p, q) < 3 && !sim.safe(p) ? dt : 0; } },
  drop: { friends: 1, text: () => 'Drop a doll at the feet of a friend. (X)' },
  dance: { friends: 0, goal: () => 4, text: () => 'Dance for four seconds where Mother could reach you. (G)',
    tick: (sim, p, dt) => (p.dn && dist(p, sim.mother) < 9 && !sim.safe(p) ? dt : 0) },
  closet: { friends: 0, goal: () => 30, text: () => 'Spend 30 seconds in closets. Somebody has to.',
    tick: (sim, p, dt) => (p.closet >= 0 ? dt : 0) },
  dark: { friends: 0, goal: () => 20, text: () => 'Stand 20 seconds in the dark: torch off, no friend near. (F)',
    tick: (sim, p, dt) => (!p.l && p.nolight <= 0 && p.closet < 0 && !sim.safe(p) && !sim.living().some((q) => q !== p && dist(p, q) < 8) ? dt : 0) },
  chase: { friends: 0, text: () => 'Let Mother chase you, and live.',
    tick: (sim, p, dt, d) => { const now = sim.mother.st === 'hunt' && sim.mother.target === p.id, got = d.hot && !now; d.hot = now; return got ? 1 : 0; } },
  noise: { friends: 0, goal: () => 3, text: () => 'Play the piano, flush, or start the gramophone. Three times.' },
};

export const dareText = (d, name) => DARES[d.k].text(d, name);

// Everybody gets a different one while there are enough.
export function deal(ids, random) {
  const fits = Object.keys(DARES).filter((k) => ids.length > DARES[k].friends);
  let pack = [];
  return new Map(ids.map((id) => {
    if (!pack.length) pack = [...fits];
    const k = pack.splice(Math.floor(random() * pack.length), 1)[0], others = ids.filter((q) => q !== id);
    return [id, { k, goal: DARES[k].goal?.(others.length) ?? 1, v: 0, done: false, as: k === 'cling' ? others[Math.floor(random() * others.length)] : null }];
  }));
}

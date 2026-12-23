// Glue: screens, input, your own body, and turning host snapshots into something to be afraid of.
import { Level, CELL, N, cellOf, centre, dist } from './level.js';
import { Sim, findUse, REVIVE_TIME } from './sim.js';
import { Net } from './net.js';
import { Sound } from './audio.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const SPEED = [0, 1.3, 2.6, 4.6];
const DOLLS = 5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- settings ---
const saved = (() => { try { return JSON.parse(localStorage.getItem('hush') ?? '{}'); } catch { return {}; } })();
const set = { name: '', echo: true, calm: false, sens: 1, vol: 1, bright: 1, mouse: 1, ...saved };
const keep = () => { try { localStorage.setItem('hush', JSON.stringify(set)); } catch { /* private window */ } };
const sound = new Sound();
function bind(el, key, prop = 'value') {
  el[prop] = set[key];
  el.addEventListener('input', () => {
    set[key] = el.type === 'range' ? +el.value : el[prop];
    keep();
    applySettings();
  });
}
function applySettings() {
  sound.sens = set.sens;
  if (sound.master) sound.master.gain.value = set.vol;
  document.body.classList.toggle('calm', set.calm);
  for (const s of document.querySelectorAll('.sens')) s.value = set.sens;
}
bind($('name'), 'name'); bind($('echo'), 'echo', 'checked'); bind($('calm'), 'calm', 'checked');
bind($('vol'), 'vol'); bind($('bright'), 'bright'); bind($('mouse'), 'mouse');
document.querySelectorAll('.sens').forEach((s) => bind(s, 'sens'));
applySettings();
$('code').value = location.hash.slice(1).toUpperCase().slice(0, 6);

// --- state ---
let net, world, sim, level, S;
let screen = 'menu';
let mic = 0;
const me = { x: 0, z: 0, yaw: 0, pitch: 0, m: 0, light: true, dance: false, breath: 1, tired: false, bob: 0, y: 1.6, placed: false, walked: 0 };
const fx = { fear: 0, red: 0, black: 0, dark: 0, shade: null, shadeFor: 0, haunt: 25, giggle: 8, sayUntil: 0, dieAt: 0, notice: 0, remember: 0 };
const held = new Set();

function show(name) {
  screen = name;
  for (const id of ['menu', 'lobby', 'end']) $(id).hidden = id !== name;
  $('view').hidden = $('hud').hidden = name === 'menu' || name === 'lobby';
  if (name === 'end') $('hud').hidden = true;
  $('pause').hidden = true;
}

function say(text, secs = 4) {
  $('say').textContent = text;
  $('say').classList.add('on');
  fx.sayUntil = performance.now() / 1000 + secs;
}

const nameOf = (id) => net.roster.get(id)?.name ?? 'Somebody';

// --- joining ---
async function begin(join) {
  const code = $('code').value.trim().toUpperCase();
  if (join && !/^[A-Z0-9]{6}$/.test(code)) { $('error').textContent = 'A room code has six letters or digits.'; return; }
  if (!set.name.trim()) { $('error').textContent = 'The house wants your name first.'; $('name').focus(); return; }
  $('create').disabled = $('enter').disabled = true;
  $('error').textContent = 'Allow the microphone, then wait a moment...';
  try {
    if (!sound.ctx) { await sound.start(); await sound.openMic(); }
    world ??= new World($('view'));
    applySettings();
  } catch (e) {
    console.error(e);
    leave('This browser cannot run the game: WebGL or audio is missing.');
    return;
  }
  net = new Net({ ready: () => enterLobby(), message: onMessage, roster: onRoster, left: onLeft, lost: leave, voice: (id, s) => sound.addVoice(id, s) }, sound.out.stream);
  const who = { name: set.name, echo: set.echo };
  if (join) net.join(code, who);
  else net.host(who);
}
$('create').onclick = () => begin(false);
$('enter').onclick = () => begin(true);
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') begin(true); });

function leave(why) {
  net?.close();
  for (const id of [...sound.voices.keys()]) sound.dropVoice(id);
  sound.clips.clear();
  net = sim = S = null;
  if (document.pointerLockElement) document.exitPointerLock();
  show('menu');
  $('create').disabled = $('enter').disabled = false;
  $('error').textContent = why;
}

function enterLobby() {
  if (screen !== 'menu') return;
  show('lobby');
  $('error').textContent = '';
  $('roomcode').textContent = net.code;
  $('link').value = `${location.origin}${location.pathname}#${net.code}`;
  $('go').hidden = $('again').hidden = !net.isHost;
  $('wait').hidden = $('wait2').hidden = net.isHost;
  $('micstate').textContent = sound.hasMic
    ? 'Your mic is live. This is how loud you are to her:'
    : 'No microphone. She cannot hear your voice, and neither can your friends.';
}

$('copy').onclick = async () => {
  $('link').select();
  try { await navigator.clipboard.writeText($('link').value); $('copy').textContent = 'Copied'; } catch { /* already selected */ }
};

function onRoster() {
  if (screen === 'menu') enterLobby();
  $('list').replaceChildren(...[...net.roster.values()].map((p) => {
    const li = document.createElement('li');
    li.textContent = `${p.name}${p.id === net.id ? ' (you)' : ''}`;
    li.style.color = p.colour;
    return li;
  }));
  if (S) for (const p of net.roster.values()) world.addPerson(p);
}

function onLeft(id) {
  sound.dropVoice(id);
  sound.clips.delete(id);
  sim?.remove(id);
  if (!S) return;
  world.dropPerson(id);
  S.players.delete(id);
}

$('go').onclick = $('again').onclick = () => {
  const msg = { t: 'start', seed: crypto.getRandomValues(new Uint32Array(1))[0], ids: [...net.roster.keys()] };
  net.broadcast(msg);
  start(msg);
  sim = new Sim(level, msg.ids, (e) => { net.broadcast({ t: 'e', e }); onEvent(e); });
};

function onMessage(from, msg) {
  if (net.isHost) {
    if (msg.t === 'joined' && sim && !sim.over) {
      sim.add(from, 0, false); // too late for a body: watches as a ghost until the next round
      net.sendTo(from, { t: 'start', seed: level.seed, ids: [] });
    } else if (msg.t === 's') sim?.report(from, msg);
    else if (msg.t === 'act') sim?.act(from, msg);
  } else if (msg.t === 'start') start(msg);
  else if (msg.t === 'w' && S) onSnapshot(msg);
  else if (msg.t === 'e' && S) onEvent(msg.e);
}

// --- a round ---
function start(msg) {
  console.log('[level] seed', msg.seed);
  level = new Level(msg.seed, DOLLS);
  S = { players: new Map(), dolls: [], mother: null, still: { on: false }, double: { on: false }, home: 0, finale: false };
  sim = null;
  world.build(level, [...net.roster.values()]);
  sound.level = level;
  sound.startAmbience();
  Object.assign(me, { placed: false, pitch: 0, breath: 1, tired: false, dance: false, light: true });
  Object.assign(fx, { fear: 0, red: 0, black: 1, dark: 0, shade: null, haunt: 40, dieAt: 0 });
  clearTimeout(fx.end1); clearTimeout(fx.end2);
  show('game');
  lock();
  say(`${DOLLS} dolls are lost in the dark.\nBring them back here, to the nursery.\n\nShe is blind. She can hear you. You, at your desk.`, 9);
}

const near = (cur, next) => {
  // Remembers where a thing should be; frame() glides it there.
  if (!cur || cur.x === undefined || Math.hypot(cur.x - next.x, cur.z - next.z) > 4 || (next.on && !cur.on)) return { ...cur, ...next, to: next };
  const { x, z, yaw } = cur;
  return Object.assign(cur, next, { x, z, yaw, to: next });
};

function onSnapshot(w) {
  for (const p of w.p) S.players.set(p.id, near(S.players.get(p.id), p));
  S.dolls = w.d;
  S.home = w.home;
  S.finale = w.fin;
  S.mother = near(S.mother, w.m);
  S.still = near(S.still, w.s);
  S.double = near(S.double, w.w);
  const mine = S.players.get(net.id);
  if (!mine) return;
  if (!me.placed) { me.placed = true; me.x = mine.to.x; me.z = mine.to.z; me.yaw = Math.PI; }
  if (mine.closet >= 0 && S.closet !== mine.closet) {
    const c = level.closets[mine.closet];
    me.x = c.x; me.z = c.z; me.yaw = c.yaw + Math.PI;
  } else if (mine.closet < 0 && S.closet >= 0 && mine.alive) {
    const c = level.closets[S.closet];
    me.x = c.x + Math.sin(c.yaw) * 1.15; me.z = c.z + Math.cos(c.yaw) * 1.15;
  }
  S.closet = mine.closet;
}

function onEvent(e) {
  const mine = e.id === net.id;
  const far = Math.hypot((e.x ?? me.x) - me.x, (e.z ?? me.z) - me.z);
  if (e.k === 'kill') {
    if (mine) {
      world.scare(e.by === 'still' ? 'still' : 'mother');
      sound.scare();
      Object.assign(fx, { red: 0.7, dieAt: performance.now() / 1000 + 1.5 });
    } else {
      sound.slam(e.x, e.z);
      sound.gasp(e.x, e.z);
      say(e.by === 'still' ? `${nameOf(e.id)} blinked.` : `${nameOf(e.id)} was too loud.`);
    }
  } else if (e.k === 'revive') {
    sound.gasp(e.x, e.z);
    if (mine) { Object.assign(me, { x: e.x, z: e.z, pitch: 0 }); fx.black = 1; say('You are back. Something else may be too.'); } else say(`${nameOf(e.id)} is breathing again.`);
  } else if (e.k === 'double') {
    if (far < 6 && alive()) {
      world.scare('double', net.roster.get(e.as)?.colour);
      sound.scare(0.8);
      say(`That was not ${nameOf(e.as)}.`);
    } else sound.shriek(e.x, e.z);
  } else if (e.k === 'shriek') {
    sound.shriek(e.x, e.z);
    if (mine) say('SHE HEARD YOU', 2);
  } else if (e.k === 'notice') {
    const now = performance.now() / 1000;
    if (now > fx.notice) { fx.notice = now + 3; sound.notice(e.x, e.z); }
  } else if (e.k === 'blink') {
    sound.blink(e.x, e.z);
    fx.dark = 0.45;
  } else if (e.k === 'take') {
    if (mine) { sound.pickup(); say('She is cold. She might cry.', 3); } else sound.giggle(e.x, e.z);
  } else if (e.k === 'tuck') {
    sound.tuck();
    if (e.n < e.of) say(['', 'One is asleep.\n\nSomething else woke up. Do not look away from it.', 'Two are asleep.\n\nCount your friends.', 'Three are asleep.', 'Four are asleep. She knows what you are doing.'][e.n] || `${e.n} are asleep.`, 6);
  } else if (e.k === 'finale') {
    sound.siren();
    say('THE FRONT DOOR IS OPEN\nfar corner, white light\n\nRUN', 7);
    setTimeout(() => S && sound.say(`${set.name}. Come back to bed.`), 5000);
  } else if (e.k === 'out') {
    say(mine ? 'You are outside. They are not.' : `${nameOf(e.id)} got out.`, 5);
  } else if (e.k === 'chicken') {
    world.throwBird(e);
    setTimeout(() => sound.chicken(e.x, e.z), 700);
  } else if (e.k === 'cry') sound.sob(e.x, e.z);
  else if (e.k === 'honk') { sound.honk(e.x, e.z); if (far < 9) fx.dark = 0.25; }
  else if (e.k === 'closet') sound.closet(e.x, e.z);
  else if (e.k === 'echo') sound.echo(e.as, e.x, e.z);
  else if (e.k === 'over') finish(e);
}

function finish(e) {
  const wait = fx.dieAt > performance.now() / 1000 ? 2200 : 600;
  fx.end1 = setTimeout(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    show('end');
    const n = e.out.length;
    $('verdict').textContent = n ? `${n} of ${e.total} got out: ${e.out.map(nameOf).join(', ')}` : 'Nobody got out.';
    $('twist').textContent = n ? '' : 'Mother has tucked you all in.';
    $('awards').replaceChildren(...e.awards.map((a) => {
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = `${a.title}: ${nameOf(a.id)}`;
      li.append(b, document.createElement('br'), a.text);
      return li;
    }));
    if (!n) return;
    fx.end2 = setTimeout(() => {
      $('twist').textContent = `The door was opened ${n + 1} times.`;
      fx.end2 = setTimeout(() => { // one for the road
        $('end').hidden = true;
        world.scare('mother');
        sound.scare();
        fx.end2 = setTimeout(() => { if (screen === 'end') $('end').hidden = false; }, 1500);
      }, 5000);
    }, 5000);
  }, wait);
}

// --- input ---
function lock() {
  // Browsers refuse this without a recent click; the pause screen then offers one.
  Promise.resolve($('view').requestPointerLock()).catch(() => { if (screen === 'game') $('pause').hidden = false; });
}
$('resume').onclick = lock;
$('view').onclick = () => { if (screen === 'game' && !document.pointerLockElement) lock(); };
document.addEventListener('pointerlockchange', () => {
  const on = !!document.pointerLockElement;
  $('pause').hidden = on || screen !== 'game';
  if (!on) held.clear();
});
document.addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement) return;
  me.yaw -= e.movementX * 0.0022 * set.mouse;
  me.pitch = clamp(me.pitch - e.movementY * 0.0022 * set.mouse, -1.5, 1.5);
});
addEventListener('blur', () => held.clear());
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('keydown', (e) => {
  if (screen !== 'game' || !document.pointerLockElement) return;
  if (['Tab', 'Space', 'KeyF', 'KeyS', 'Slash', 'Quote'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  if (e.code === 'KeyE') act('use');
  if (e.code === 'KeyQ') act('chicken');
  if (e.code === 'KeyF') { me.light = !me.light; sound.tone('square', 1800, 900, 0.03, 0.05); }
  if (e.code === 'KeyG') me.dance = !me.dance;
  if (e.code === 'KeyV') sound.mute(!sound.muted);
});

function act(k) {
  if (net.isHost) sim?.act(net.id, { k });
  else net.send({ t: 'act', k });
}

const mineNow = () => S?.players.get(net?.id);
const alive = () => !!mineNow()?.alive && !mineNow().out;

function move(dt) {
  const mine = mineNow();
  if (!me.placed || !mine) return;
  let fwd = held.has('KeyW') - held.has('KeyS'), side = held.has('KeyD') - held.has('KeyA');
  const going = !!(fwd || side), ghost = !mine.alive || mine.out;
  const low = held.has('KeyC') || held.has('ControlLeft');
  const want = going && held.has('ShiftLeft') && !low && !me.tired;
  me.m = low ? 1 : !going ? 0 : want ? 3 : 2;
  if (going) me.dance = false;
  me.breath = clamp(me.breath + (want && !ghost ? -dt / 5.5 : dt / 8), 0, 1);
  if (me.breath <= 0) me.tired = true;
  if (me.breath > 0.35) me.tired = false;
  if (mine.closet >= 0) { me.m = 0; me.y += (1.5 - me.y) * 0.2; return; }
  if (fx.dieAt) return;
  if (going) {
    const len = Math.hypot(fwd, side), v = (ghost ? 5 : SPEED[me.m] * (mine.carry >= 0 && me.m === 3 ? 0.88 : 1)) * dt;
    fwd /= len; side /= len;
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw);
    me.x += (-s * fwd + c * side) * v;
    me.z += (-c * fwd - s * side) * v;
    me.walked += v;
    me.bob += v * 3.4;
  }
  if (ghost) {
    me.x = clamp(me.x, 0.5, N * CELL - 0.5);
    me.z = clamp(me.z, 0.5, N * CELL - 0.5);
  } else {
    level.collide(me, 0.3, true);
    if (me.walked > (me.m === 3 ? 1.35 : 0.95)) { me.walked = 0; if (me.m > 1) sound.step(me.x, me.z, me.m, true); }
  }
  const y = (ghost ? 1.9 : low ? 0.95 : 1.62) + Math.sin(me.bob) * (ghost ? 0 : 0.035);
  me.y += (y - me.y) * Math.min(1, dt * 12);
}

// --- fixed ticks, from a worker so that the host can alt-tab without freezing everyone ---
let lastTick = performance.now();
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
ticker.onmessage = () => {
  const now = performance.now(), dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  if (sound.ctx) mic = Math.max(sound.micLevel(), mic - dt * 2.5);
  if (screen === 'lobby') meter($('level'), mic);
  if (!net) return;
  net.tick();
  if (!S || !net) return;
  const report = { t: 's', x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch, m: me.m, l: me.light, v: mic, dn: me.dance, e: held.has('KeyE') };
  if (!net.isHost) { if (me.placed) net.send(report); return; }
  if (!sim) return;
  if (me.placed) sim.report(net.id, report);
  sim.tick(dt);
  const snap = sim.snapshot();
  net.broadcast(snap);
  onSnapshot(snap);
};

function meter(el, v) {
  el.style.width = `${v * 100}%`;
  el.classList.toggle('loud', v > 0.45);
}

// --- frames ---
function glide(e, k, dt) {
  if (!e?.to) return;
  const ox = e.x, oz = e.z;
  e.x += (e.to.x - e.x) * k;
  e.z += (e.to.z - e.z) * k;
  const turn = ((e.to.yaw - e.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  e.yaw += turn * k;
  const step = Math.hypot(e.x - ox, e.z - oz);
  e.speed = (e.speed ?? 0) * 0.85 + (step / Math.max(dt, 0.001)) * 0.15;
  e.gone = (e.gone ?? 0) + step;
}

const PROMPTS = {
  haunt: 'E: scare the living', leave: 'E: get out', tuck: 'E: tuck her in', take: 'E: pick up the doll',
  hide: 'E: hide. Do not make a sound', revive: 'Hold E: drag them back',
};

function hallucinate(dt) {
  // Private: nobody else sees or hears these, which starts arguments.
  if ((fx.haunt -= dt) > 0 || level.nursery.has(cellOf(me.x, me.z))) return;
  fx.haunt = 18 + Math.random() * 30;
  const back = (d) => ({ x: me.x + Math.sin(me.yaw) * d, z: me.z + Math.cos(me.yaw) * d });
  const b = back(2.2), pick = Math.floor(Math.random() * 7);
  if (pick === 0) for (let i = 0; i < 5; i++) setTimeout(() => { const q = back(3.6 - i * 0.6); sound.step(q.x, q.z, 3); }, i * 330);
  else if (pick === 1) sound.whisper(b.x, b.z);
  else if (pick === 2) fx.dark = 0.7;
  else if (pick === 3) sound.knock(b.x, b.z, 3);
  else if (pick === 4) { const c = centre(Math.floor(Math.random() * N * N)); sound.slam(c.x, c.z); }
  else if (pick === 5) sound.giggle(b.x, b.z);
  else {
    // For a moment, she is standing at the end of your light.
    for (const d of [8, 6, 4.5]) {
      const q = back(-d);
      if (!level.sees(me, q)) continue;
      fx.shade = { ...q, yaw: me.yaw };
      fx.shadeFor = 0.22;
      sound.scrape(q.x, q.z);
      break;
    }
  }
}

function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, dt = clamp(t - (frame.last ?? t), 0, 0.1);
  frame.last = t;
  if (!S || !net || !S.mother || (screen !== 'game' && screen !== 'end')) return;
  if (screen === 'game') move(dt);

  const k = 1 - Math.exp(-14 * dt), mine = mineNow(), living = alive();
  for (const p of S.players.values()) {
    if (p.id === net.id) { p.x = me.x; p.z = me.z; continue; }
    glide(p, k, dt);
    if (p.alive && !p.out && p.m > 1 && p.gone > (p.m === 3 ? 1.35 : 0.95)) { p.gone = 0; sound.step(p.x, p.z, p.m); }
  }
  for (const e of [S.mother, S.still, S.double]) glide(e, k, dt);
  if (S.mother.gone > 1.1) { S.mother.gone = 0; sound.step(S.mother.x, S.mother.z, 3); }
  if (S.still.on && S.still.gone > 0.9) { S.still.gone = 0; sound.scrape(S.still.x, S.still.z); }

  // Fear: what is near, and whether it is coming for you.
  const dm = dist(S.mother, me), hunted = S.mother.target === net.id && ['hunt', 'wake'].includes(S.mother.st);
  let fear = living ? Math.max(clamp(1 - dm / 13, 0, 1) * (S.mother.st === 'hunt' ? 1 : 0.7), S.still.on ? clamp(1 - dist(S.still, me) / 9, 0, 1) * 0.6 : 0) : 0;
  if (living && hunted) fear = Math.max(fear, 0.75);
  if (living && S.finale) fear = Math.max(fear, 0.45);
  fx.fear += (fear - fx.fear) * Math.min(1, dt * 2.5);
  fx.dark = Math.max(0, fx.dark - dt);
  fx.black = Math.max(0, fx.black - dt * 0.5);
  if (fx.dieAt && t > fx.dieAt) { fx.dieAt = 0; fx.red = 0; fx.black = 1; say('You are dead.\n\nFriends can drag you back. Until then, haunt them.', 6); }
  if (fx.shade && (fx.shadeFor -= dt) <= 0) fx.shade = null;
  if (living && screen === 'game' && fx.fear < 0.5) hallucinate(dt);
  if ((fx.giggle -= dt) <= 0) {
    fx.giggle = 7 + Math.random() * 9;
    const loose = S.dolls.filter((d) => d.st === 0 && dist(d, me) < 14);
    if (loose.length) { const d = loose[Math.floor(Math.random() * loose.length)]; sound.giggle(d.x, d.z); }
  }

  sound.setListener(me.x, me.y, me.z, me.yaw, me.pitch);
  sound.update(t, screen === 'game' ? fx.fear : 0, screen === 'game' ? S.mother : null);
  for (const p of S.players.values()) {
    if (p.id === net.id) continue;
    const ghost = !p.alive || p.out;
    sound.placeVoice(p.id, screen === 'end' ? 'flat' : ghost && living ? 'ghost' : 'near', p.x, p.z);
  }
  if ((fx.remember -= dt) <= 0) {
    fx.remember = 0.4;
    const talking = [...S.players.values()].filter((p) => net.roster.get(p.id)?.echo && (p.id === net.id ? mic : p.v) > 0.22);
    const p = talking[Math.floor(Math.random() * talking.length)];
    const stream = p && (p.id === net.id ? sound.out.stream : sound.voices.get(p.id)?.stream);
    if (stream && Math.random() < 0.3) sound.remember(p.id, stream);
  }

  const shake = set.calm ? 0 : fx.fear ** 3 * 0.02;
  world.draw({
    t, people: S.players, dolls: S.dolls, mother: S.mother, still: S.still, double: S.double, shade: fx.shade, finale: S.finale,
    me: { id: net.id, x: me.x, y: me.y, z: me.z, yaw: me.yaw + (Math.random() - 0.5) * shake, pitch: me.pitch + (Math.random() - 0.5) * shake, roll: Math.sin(me.bob / 2) * 0.006 },
    torch: me.light && living && mine.closet < 0, dark: fx.dark > 0,
    fear: fx.fear, dead: living || screen === 'end' || fx.dieAt ? 0 : 1, bright: set.bright, red: set.calm ? fx.red * 0.3 : fx.red, black: fx.black, calm: set.calm,
  }, dt);
  if (screen === 'game') hud(t, mine);
}

function hud(t, mine) {
  if (t > fx.sayUntil) $('say').classList.remove('on');
  if (!mine) return;
  const use = findUse(level, S, { ...mine, x: me.x, z: me.z });
  let text = use ? PROMPTS[use.k] : '';
  if (use?.k === 'haunt') text = mine.haunt > 0 ? '' : PROMPTS.haunt;
  if (use?.k === 'revive' && mine.rev > 0) text = `Dragging ${nameOf(use.id)} back... ${Math.round((mine.rev / REVIVE_TIME) * 100)}%`;
  $('prompt').textContent = fx.dieAt ? '' : text;
  $('count').textContent = S.finale ? 'Get out.' : `Dolls in bed: ${S.home} of ${S.dolls.length}`;
  $('slats').hidden = mine.closet < 0;
  $('micword').textContent = sound.muted ? 'Mic muted (your friends cannot hear you)' : 'What she hears';
  meter($('noise'), Math.max(mic, mine.closet >= 0 || !mine.alive ? 0 : [0, 0, 0.2, 0.55][me.m]));
  $('breath').style.width = `${me.breath * 100}%`;
  $('keys').textContent = mine.alive
    ? `WASD move   Shift run   C sneak\nF torch   G dance   V mute\nQ ${mine.chicken > 0 ? `chicken in ${Math.ceil(mine.chicken)}` : 'throw chicken'}`
    : 'WASD drift through walls   V mute';
}

addEventListener('beforeunload', () => net?.close());
requestAnimationFrame(frame);

// Glue: screens, input, your own body, and turning host snapshots into something to be afraid of.
import { Level, CELL, DIRS, N, NIGHTS, SYMBOLS, cellOf, centre, dist } from './level.js';
import { PLACES } from './places.js';
import { Sim, findUse, REVIVE_TIME } from './sim.js';
import { Net } from './net.js';
import { Sound } from './audio.js';
import { World } from './world.js';
import { progress, ready, release } from './bodies.js';
import { dareText } from './dares.js';
import { HATS, always, needed, unneeded } from './monsters.js';
import { RULES } from './residents.js';

const $ = (id) => document.getElementById(id);
const SPEED = [0, 1.3, 2.6, 4.6];
const PAGES = [
  'Mother takes out her eyes at night so that she can sleep. She has not slept since we left.',
  'The white one is not a statue. Matron says it is.\nMatron is standing very still lately.',
  'If you hear wings, put your lamp out and count to five.\nThomas only counted to four.',
  'Nibbles is not bad. Nibbles is only a collector.\nHe hates being tickled.',
  'We sang into the well and something sang the other part.',
  'Things to remember:\n1. Salt\n2. More salt\n3. Do not eat the salt, Edith',
  'She let me finish the song. She even danced. Then the music box stopped.',
  'When it thunders she covers her ears. That is when we play tag.',
  'I waved at Rose in the corridor. Rose was behind me.',
  'Dear diary, today I threw a chicken at Mother and she was GRATEFUL.',
  'There were six of us at supper. There are always six of us at supper. I only know four names.',
  'If you are reading this, look at the painting.\nNow look away.\nNow look at the painting.',
];
const ITEMS = {
  camera: ['Flash camera', 'Blinds anything with eyes. She has none.'], salt: ['Bag of salt', 'Nothing crosses a ring of it.'],
  music: ['Music box', 'Her song. She will stop and listen.'], pills: ['Pep pills', 'Run and run and run.'],
};
const TASKS = { well: 'Scream into the well', candles: 'Light three candles at once', power: 'Start the generator', bells: 'Ring the bells in the right order' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- settings ---
const saved = (() => { try { return JSON.parse(localStorage.getItem('hush') ?? '{}'); } catch { return {}; } })();
const set = { name: '', echo: true, calm: false, sens: 1, vol: 1, bright: 1, mouse: 1, picture: -1, hat: 0, escapes: 0, hard: 1, ...saved };
const keep = () => { try { localStorage.setItem('hush', JSON.stringify(set)); } catch { /* private window */ } };
if (location.hash === '#everyhat') { // the owner's shortcut: every hat at once
  set.escapes = Math.max(set.escapes, ...HATS.map(([, cost]) => cost));
  keep();
  history.replaceState(null, '', location.pathname);
}
const sound = new Sound();
let net, world, sim, level, S;
function bind(el, key, prop = 'value') {
  el[prop] = set[key];
  el.addEventListener('input', () => {
    set[key] = el.type === 'range' || el.tagName === 'SELECT' ? +el.value : el[prop];
    keep();
    applySettings();
  });
}
function applySettings() {
  sound.sens = set.sens;
  if (sound.master) sound.master.gain.value = set.vol;
  if (world && world.quality !== set.picture) { world.quality = set.picture; world.resize(); }
  document.body.classList.toggle('calm', set.calm);
  for (const s of document.querySelectorAll('.sens')) s.value = set.sens;
}
bind($('name'), 'name'); bind($('echo'), 'echo', 'checked'); bind($('calm'), 'calm', 'checked');
bind($('vol'), 'vol'); bind($('bright'), 'bright'); bind($('mouse'), 'mouse'); bind($('quality'), 'picture');
document.querySelectorAll('.sens').forEach((s) => bind(s, 'sens'));
HATS.forEach(([name, cost], i) => { const o = new Option(cost > set.escapes ? `${name} (escape ${cost} times, you have ${set.escapes})` : name, i); o.disabled = cost > set.escapes; $('hat').add(o); });
bind($('hat'), 'hat'); bind($('hard'), 'hard');
applySettings();
$('code').value = location.hash.slice(1).toUpperCase().slice(0, 6);

// --- state ---
let screen = 'menu', nights = 0;
let mic = 0;
const me = { x: 0, z: 0, yaw: 0, pitch: 0, m: 0, light: true, dance: false, breath: 1, tired: false, bob: 0, y: 1.6, placed: false, walked: 0 };
const fx = { fear: 0, red: 0, black: 0, dark: 0, shade: null, shadeFor: 0, haunt: 25, giggle: 8, sayUntil: 0, dieAt: 0, flick: 0, notice: 0, remember: 0, bolt: 9, figure: false, high: 0, crank: 0, pageUntil: 0, quake: 0, rides: 0, drip: 5 };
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
const NOBODY = 'Something in the dark did not load. Check your connection and try again.';
ready(always).catch(() => {}); // fetched while you type your name; begin() waits for it and reports trouble
async function begin(join) {
  const code = $('code').value.trim().toUpperCase();
  if (join && !/^[A-Z0-9]{6}$/.test(code)) { $('error').textContent = 'A room code has six letters or digits.'; return; }
  if (!set.name.trim()) { $('error').textContent = 'The house wants your name first.'; $('name').focus(); return; }
  $('create').disabled = $('enter').disabled = true;
  $('error').textContent = 'Allow the microphone, then wait a moment...';
  try {
    if (!sound.ctx) { await sound.start(); await sound.openMic(); }
    world ??= new World($('view'), set.picture);
    applySettings();
  } catch (e) {
    console.error(e);
    leave('This browser cannot run the game: WebGL or audio is missing.');
    return;
  }
  const tell = () => { $('error').textContent = `Waking everybody up... ${Math.floor((100 * progress.done) / Math.max(1, progress.total))}%`; };
  const telling = setInterval(tell, 200);
  try {
    tell();
    await ready(always).finally(() => clearInterval(telling));
    $('error').textContent = '';
  } catch (e) {
    console.error(e);
    leave(NOBODY);
    return;
  }
  net = new Net({ ready: () => enterLobby(), message: onMessage, roster: onRoster, left: onLeft, lost: leave, voice: (id, s) => sound.addVoice(id, s) }, sound.out.stream);
  const who = { name: set.name, echo: set.echo, hat: HATS[set.hat]?.[1] <= set.escapes ? set.hat : 0 };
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
  net = sim = S = waking = null;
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
  $('go').hidden = $('again').hidden = $('where').hidden = $('how').hidden = !net.isHost;
  if ($('place').options.length === 1) for (const [id, p] of Object.entries(PLACES)) $('place').add(new Option(`${p.name}: ${p.line}`, id));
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

$('go').onclick = $('again').onclick = async () => {
  const [seed, roll] = crypto.getRandomValues(new Uint32Array(2)), fresh = Object.keys(PLACES).filter((p) => p !== level?.place); // never the same twice running
  const msg = { t: 'start', seed, place: $('place').value || fresh[roll % fresh.length], night: nights + 1, ids: [...net.roster.keys()] };
  const here = net;
  net.broadcast({ t: 'soon', place: msg.place }); // so that everybody loads at the same time
  $('go').disabled = $('again').disabled = true;
  try { await ready(needed(msg.place)); } catch (e) { console.error(e); if (net === here) leave(NOBODY); return; } finally { $('go').disabled = $('again').disabled = false; }
  if (net !== here) return;
  msg.ids = [...net.roster.keys()];
  net.broadcast(msg);
  start(msg);
  // Every night survived in a row makes the next one a little worse.
  sim = new Sim(level, msg.ids, (e) => { net.broadcast({ t: 'e', e }); onEvent(e); }, Math.random, set.hard * (1 + Math.min(nights, 6) * 0.025));
};

let waking = null; // what the host said while the bodies were still loading
function wake(msg) {
  const here = net, late = waking = [];
  ready(needed(msg.place)).then(() => {
    if (net !== here || waking !== late) return;
    waking = null;
    start(msg);
    for (const m of late) onMessage(null, m);
  }, (e) => { console.error(e); if (net === here) leave(NOBODY); });
}

function onMessage(from, msg) {
  if (net.isHost) {
    if (msg.t === 'joined' && sim && !sim.over) {
      sim.add(from, 0, false); // too late for a body: watches as a ghost until the next round
      net.sendTo(from, { t: 'start', seed: level.seed, place: level.place, night: nights + 1, moved: level.moved, ids: [] });
    } else if (msg.t === 's') sim?.report(from, msg);
    else if (msg.t === 'act') sim?.act(from, msg);
  } else if (msg.t === 'soon') ready(needed(msg.place)).catch(() => {});
  else if (msg.t === 'start') wake(msg);
  else if (waking) waking.push(msg);
  else if (msg.t === 'w' && S) onSnapshot(msg);
  else if (msg.t === 'e' && S) onEvent(msg.e);
}

// --- a round ---
function start(msg) {
  level = new Level(msg.seed, msg.place);
  if (msg.moved?.length) level.apply(msg.moved);
  console.log('[level] seed', level.seed, level.place, level.night);
  nights = Math.max(0, (msg.night | 0) - 1);
  known.clear();
  S = { players: new Map(), dolls: [], mother: null, still: { on: false }, double: { on: false }, moth: { on: false }, thief: { on: false }, items: [], rites: [], salts: [], home: 0, finale: false };
  sim = null;
  world.build(level, [...net.roster.values()], net.id);
  release(unneeded(level.place));
  sound.level = level;
  sound.startAmbience();
  sound.setPlace(level.spec);
  Object.assign(me, { placed: false, pitch: 0, breath: 1, tired: false, dance: false, light: true });
  Object.assign(fx, { fear: 0, red: 0, black: 1, dark: 0, shade: null, haunt: 80, dieAt: 0, flick: 0, bolt: 9, high: 0 });
  $('page').hidden = true;
  clearTimeout(fx.end1); clearTimeout(fx.end2);
  show('game');
  lock();
  const [title, hint] = NIGHTS[level.night];
  say(`NIGHT ${nights + 1}: ${level.spec.name.toUpperCase()}\n${level.spec.line}\n${title}. ${hint}`, 6);
  clearTimeout(fx.intro); clearTimeout(fx.secret);
  const intro = () => {
    if (!S || screen !== 'game') return;
    if (performance.now() / 1000 < fx.sayUntil) { fx.intro = setTimeout(intro, 1500); return; } // never talk over a death
    say(`Bring ${S.need ?? level.dolls.length} lost dolls back to this nursery and finish the list.\nShe is blind. She can hear you. You, at your desk.`, 7);
    const [who, rule, solo] = RULES[level.place];
    fx.intro = setTimeout(() => S && screen === 'game' && say(`Later, she will not be alone.\n${who}: ${S.players.size < 2 && solo ? solo : rule}`, 8), 9000);
    fx.secret = setTimeout(() => { const d = mineNow()?.dare; if (d && !d.done && screen === 'game') say(`A secret, only for you:\n${dareText(d, nameOf)}\nThe others get theirs. Tell nobody.`, 8); }, 18500);
  };
  fx.intro = setTimeout(intro, 6500);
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
  S.moth = near(S.moth, w.o);
  S.thief = near(S.thief, w.f);
  S.res = near(S.res, w.g);
  S.need = w.need;
  S.items = w.i;
  S.rites = w.r;
  S.salts = w.a;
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
      world.scare(e.by === 'still' ? 'still' : e.by === 'mother' ? 'mother' : 'res');
      sound.scare();
      Object.assign(fx, { red: 0.7, dieAt: performance.now() / 1000 + 1.5 });
    } else {
      sound.slam(e.x, e.z);
      sound.gasp(e.x, e.z);
      say({ still: `${nameOf(e.id)} blinked.`, father: `${nameOf(e.id)} was alone when Father finished counting.`, digger: `The ground kept ${nameOf(e.id)}.`, clown: `${nameOf(e.id)} did not dance.`, gardener: `${nameOf(e.id)} would not give the doll back.` }[e.by] ?? `${nameOf(e.id)} was too loud.`);
    }
  } else if (e.k === 'revive') {
    sound.gasp(e.x, e.z);
    if (mine && e.by === null) { Object.assign(me, { x: e.x, z: e.z, pitch: 0 }); fx.black = 1; say(e.lives ? 'The nursery took you back. It will do that once more.' : 'The nursery took you back. It will not do that again.', 6); } else if (mine) { Object.assign(me, { x: e.x, z: e.z, pitch: 0 }); fx.black = 1; say('You are back. Something else may be too.'); } else say(`${nameOf(e.id)} is breathing again.`);
  } else if (e.k === 'toll') { for (let i = 0; i < 3; i++) sound.toll(i * 1.7); say(S.players.size > 1 ? 'The clock strikes.\nDo not be alone.' : 'The clock strikes.\nHide, or go home.', 5); }
  else if (e.k === 'counted') { sound.toll(); say('Father counted everybody. Nobody was missing.', 3); }
  else if (e.k === 'spotted') { sound.shriek(e.x, e.z); if (mine) say('THE DOCTOR WILL SEE YOU NOW', 3); }
  else if (e.k === 'sedate') {
    if (!mine) { say(`${nameOf(e.id)} has been put to bed. Somewhere.`, 5); return; }
    world.scare('res'); sound.scare(0.6);
    Object.assign(me, { x: e.x, z: e.z, pitch: 0 }); fx.black = 1;
    setTimeout(() => S && say('A small sting. Then a bed with straps.\nWhere are the others?', 6), 1500);
  } else if (e.k === 'digs') { sound.burrow(e.x, e.z); if (alive()) say('The ground is crawling.\nStand still or sneak. (C)', 4); }
  else if (e.k === 'grip') { sound.burrow(e.x, e.z); sound.slam(e.x, e.z); say(mine ? 'IT HAS YOUR LEGS\nHammer E!' : `The ground has ${nameOf(e.id)}!\nPull them out: click them.`, 5); }
  else if (e.k === 'pulled') say(mine ? `${nameOf(e.by)} pulled you out.` : `${nameOf(e.by)} pulled ${nameOf(e.id)} out.`, 3);
  else if (e.k === 'giggles') { sound.cackle(e.x, e.z); if (alive() && far < 16) say('MR. GIGGLES IS HERE\nDance! (G)', 5); }
  else if (e.k === 'bored') { sound.cackle(e.x, e.z); say(mine ? 'He did not like that. RUN' : `${nameOf(e.id)} disappointed Mr. Giggles.`, 4); }
  else if (e.k === 'bravo') { if (!e.ids.length) return; sound.cheer(e.x, e.z); if (e.ids.includes(net.id)) { me.dance = false; say('BRAVO\nYou feel strangely quick.', 4); } }
  else if (e.k === 'fetch') { sound.snip(e.x, e.z); if (mine) say('The Gardener wants that doll.\nKeep moving, or drop it. (X)', 5); }
  else if (e.k === 'dropped') sound.giggle(e.x, e.z);
  else if (e.k === 'double') {
    if (far < 6 && alive()) {
      world.scare('double', net.roster.get(e.as));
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
    const fresh = e.n > (S.woke ?? 0), all = e.n === e.of ? 'All of them. Finish the list.' : '';
    S.woke = Math.max(S.woke ?? 0, e.n);
    const woke = !fresh ? all : e.n === 1 ? `${RULES[level.place][0]} is awake now.` : e.n === 2 ? [{ still: 'Something else woke up. Do not look away from it.', double: 'Something else woke up. Count your friends.', moth: 'Something else woke up. It likes light.', thief: 'Something else woke up. Watch the beds.' }[level.cast[0]], all].join('\n') : all;
    say(`${['', 'One is', 'Two are', 'Three are', 'Four are'][e.n]} asleep.\n\n${woke}`, 6);
  } else if (e.k === 'finale') {
    sound.siren();
    say('THE FRONT DOOR IS OPEN\nfar corner, white light\n\nRUN', 7);
    setTimeout(() => S && sound.say(`${set.name}. Come back to bed.`), 5000);
  } else if (e.k === 'out') {
    say(mine ? 'You are outside. They are not.' : `${nameOf(e.id)} got out.`, 5);
  } else if (e.k === 'chicken') {
    world.throwBird(e);
    setTimeout(() => sound.chicken(e.x, e.z), 700);
  } else if (e.k === 'knock') { sound.knock(e.x, e.z, 3); if (mineNow()?.closet >= 0 && far < 1) say('Do not breathe.', 4); }
  else if (e.k === 'shove') {
    sound.squeak(e.x, e.z);
    if (mine) { me.push = { x: e.fx * 7, z: e.fz * 7 }; say(`${nameOf(e.by)} shoved you.`, 2); }
  } else if (e.k === 'unmask') { sound.shriek(e.x, e.z); say(`${nameOf(e.id)} shoved ${nameOf(e.as)}.\nThat was not ${nameOf(e.as)}.`, 5); }
  else if (e.k === 'cry') sound.sob(e.x, e.z);
  else if (e.k === 'bonk') { sound.squeak(e.x, e.z); if (mine) say('Somebody threw a chicken at your head.', 3); }
  else if (e.k === 'dared') { if (mine) { sound.rite(); say('YOUR SECRET IS DONE\nYou feel quick. Say nothing.', 5); } else if (alive()) say('Somebody just did what they were told to do.', 3); }
  else if (e.k === 'slam') { sound.slam(e.x, e.z); sound.closet(e.x, e.z); }
  else if (e.k === 'flick') { sound.zap(e.x, e.z); if (far < 11) fx.flick = 2.4; }
  else if (e.k === 'honk') { sound.honk(e.x, e.z); if (far < 9) fx.dark = 0.25; }
  else if (e.k === 'thunder') {
    if (level.spec.noise === 'tremor') { fx.quake = 5; sound.tremor(); }
    else if (level.spec.noise === 'rides') { fx.rides = 5; const at = level.centres.filter((c) => c.kind === 'carousel').sort((a, b) => dist(a, me) - dist(b, me)); sound.rideTune(at.length ? at : [centre(60)]); }
    else { fx.bolt = 0; fx.figure = Math.random() < 0.35; sound.thunder(level.night === 'storm'); }
  } else if (e.k === 'shift') {
    if (!net.isHost) level.apply(e.edges); // the host's rules already moved them
    world.shell();
    sound.creepHedge();
  }
  else if (e.k === 'page') {
    if (!mine) return;
    sound.rustle();
    $('page').textContent = PAGES[Math.floor(level.items[e.i].v * PAGES.length)];
    $('page').hidden = false;
    fx.pageUntil = performance.now() / 1000 + 8;
  } else if (e.k === 'pick') { if (mine) { sound.pickup(); say(ITEMS[level.items[e.i].kind].join('\n'), 4); } }
  else if (e.k === 'item') {
    if (e.kind === 'camera') { sound.flash(e.x, e.z); if (far < 12) fx.bolt = 0; }
    if (e.kind === 'salt') sound.pour(e.x, e.z);
    if (e.kind === 'music') { sound.musicBox(e.x, e.z); world.playBox(e); }
    if (e.kind === 'pills' && mine) { sound.rattle(); say('You can hear colours.', 3); }
  } else if (e.k === 'flashed') say(`${nameOf(e.id)} blinded ${e.got.map((g) => ({ still: 'the still one', double: 'something with a friendly face', moth: 'the moth', thief: 'Nibbles', asylum: 'the Doctor', funfair: 'Mr. Giggles', garden: 'the Gardener' })[g]).join(' and ')}.`);
  else if (e.k === 'light') sound.strike(e.x, e.z);
  else if (e.k === 'bell') { sound.bell(e.x, e.z, e.i, e.good); world.ring(e.i); if (!e.good) say(`${e.name}. Wrong bell.\nThe order is written on a wall somewhere.`, 5); }
  else if (e.k === 'toy') sound[{ piano: 'piano', toilet: 'flush', gramophone: 'waltz' }[e.kind]](e.x, e.z);
  else if (e.k === 'rite') { sound.rite(); say({ well: 'The well is satisfied.', candles: 'All three burn. Something let go of the door.', power: 'The lamps are back on.\nNow it can see you too.', bells: 'The last bell answers itself.' }[e.kind], 5); }
  else if (e.k === 'wings') { sound.whisper(e.x, e.z); if (alive()) say('Wings.\nLights out. (F)', 4); }
  else if (e.k === 'moth') {
    if (mine) { world.scare('moth'); sound.scare(0.8); say('It ate your light.', 4); } else sound.shriek(e.x, e.z);
  } else if (e.k === 'snicker') sound.snicker(e.x, e.z);
  else if (e.k === 'stolen') { sound.snicker(me.x, me.z); say('NIBBLES HAS A DOLL\nRun him down!', 5); }
  else if (e.k === 'caught') { sound.snicker(e.x, e.z); say(`${nameOf(e.id)} caught Nibbles. He is very sorry.`); }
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
    nights = n ? nights + 1 : 0;
    if (e.out.includes(net.id)) { set.escapes++; keep(); }
    const won = HATS.find(([, cost]) => cost === set.escapes && cost > 0);
    $('streak').textContent = `${n ? `Nights survived in a row: ${nights}.` : 'The count starts again.'}${won && e.out.includes(net.id) ? ` New hat for next time: ${won[0]}.` : ''}`;
    $('verdict').textContent = n ? `${n} of ${e.total} got out: ${e.out.map(nameOf).join(', ')}` : 'Nobody got out.';
    $('twist').textContent = n ? '' : 'Mother has tucked you all in.';
    $('awards').replaceChildren(...e.awards.map((a) => {
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = `${a.title}: ${nameOf(a.id)}`;
      li.append(b, document.createElement('br'), a.text);
      return li;
    }));
    $('dares').replaceChildren(...e.dares.map((q) => {
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = `${nameOf(q.id)} ${q.done ? 'did it' : 'did not'}: `;
      li.append(b, dareText(q, nameOf));
      return li;
    }));
    $('secrets').hidden = !e.dares.length;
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
addEventListener('mousedown', (e) => { if (e.button === 0 && screen === 'game' && document.pointerLockElement) act('shove'); });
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
  if (e.code === 'KeyR') act('item');
  if (e.code === 'KeyX') act('drop');
  if (e.code === 'Tab') drawMap();
  if (e.code === 'KeyF') { me.light = !me.light; sound.tone('square', 1800, 900, 0.03, 0.05); }
  if (e.code === 'KeyG') me.dance = !me.dance;
  if (e.code === 'KeyV') sound.mute(!sound.muted);
});

const report = () => ({ t: 's', x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch, m: me.m, l: me.light && !(mineNow()?.nolight > 0), v: mic, dn: me.dance, e: held.has('KeyE') });

// Where you stand goes first: the host judges reach by the last position it heard of.
function act(k) {
  if (!me.placed) return;
  if (net.isHost) { sim?.report(net.id, report()); sim?.act(net.id, { k }); } else { net.send(report()); net.send({ t: 'act', k }); }
}

const mineNow = () => S?.players.get(net?.id);
const alive = () => !!mineNow()?.alive && !mineNow().out;

function move(dt) {
  const mine = mineNow();
  if (!me.placed || !mine) return;
  let fwd = held.has('KeyW') - held.has('KeyS'), side = held.has('KeyD') - held.has('KeyA');
  const going = !!(fwd || side), ghost = !mine.alive || mine.out;
  const low = held.has('KeyC') || held.has('ControlLeft');
  const pep = mine.buff > 0;
  if (pep) me.breath = 1;
  const want = going && held.has('ShiftLeft') && !low && (pep || !me.tired);
  me.m = low ? 1 : !going ? 0 : want ? 3 : 2;
  if (going) me.dance = false;
  me.breath = clamp(me.breath + (want && !ghost ? -dt / 5.5 : dt / 8), 0, 1);
  if (me.breath <= 0) me.tired = true;
  if (me.breath > 0.35) me.tired = false;
  if (mine.grip > 0) { me.m = 0; me.y += (1.15 + Math.random() * 0.08 - me.y) * 0.2; return; }
  if (mine.closet >= 0) { me.m = 0; me.y += (1.5 - me.y) * 0.2; return; }
  if (fx.dieAt) return;
  if (me.push) {
    me.x += me.push.x * dt; me.z += me.push.z * dt;
    me.push.x *= Math.exp(-7 * dt); me.push.z *= Math.exp(-7 * dt);
    if (Math.hypot(me.push.x, me.push.z) < 0.3) me.push = null;
  }
  if (going) {
    const len = Math.hypot(fwd, side), v = (ghost ? 5 : SPEED[me.m] * (pep ? 1.2 : 1) * (mine.carry >= 0 && me.m === 3 ? 0.88 : 1)) * dt;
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
  if (!net.isHost) { if (me.placed) net.send(report()); return; }
  if (!sim) return;
  if (me.placed) sim.report(net.id, report());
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
  hide: 'E: hide. Do not make a sound', pick: 'E: pick up', page: 'E: read', light: 'E: light the candle', ring: 'E: ring',
  crank: 'Hold E: crank the generator (loud)', bucket: 'SCREAM into the well (or hold E to rattle the bucket)', toy: 'E: ', revive: 'Hold E: drag them back',
};

function hallucinate(dt) {
  // Private: nobody else sees or hears these, which starts arguments.
  if ((fx.haunt -= dt) > 0 || level.nursery.has(cellOf(me.x, me.z))) return;
  fx.haunt = 18 + Math.random() * 30;
  const back = (d) => ({ x: me.x + Math.sin(me.yaw) * d, z: me.z + Math.cos(me.yaw) * d });
  const b = back(2.2), pick = Math.floor(Math.random() * 9), others = [...S.players.values()].filter((p) => p.id !== net.id && p.alive);
  if (pick === 0) for (let i = 0; i < 5; i++) setTimeout(() => { const q = back(3.6 - i * 0.6); sound.step(q.x, q.z, 3); }, i * 330);
  else if (pick === 1) sound.whisper(b.x, b.z);
  else if (pick === 2) fx.dark = 0.7;
  else if (pick === 3) sound.knock(b.x, b.z, 3);
  else if (pick === 4) { const c = centre(Math.floor(Math.random() * N * N)); sound.slam(c.x, c.z); }
  else if (pick === 5) sound.giggle(b.x, b.z);
  else if (pick === 6) { sound.gasp(back(0.6).x, back(0.6).z); setTimeout(() => S && sound.creak(back(1).x, back(1).z), 900); }
  else if (pick === 7 && others.length) { const p = others[Math.floor(Math.random() * others.length)]; say(`${nameOf(p.id)} was too loud.`, 3); setTimeout(() => S && say('No. Not yet.', 2), 6000); }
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
  if (frame.last && screen === 'game') world?.pace((t - frame.last) * 1000);
  frame.last = t;
  if (!S || !net || !S.mother || (screen !== 'game' && screen !== 'end')) return;
  if (screen === 'game') move(dt);

  const k = 1 - Math.exp(-14 * dt), mine = mineNow(), living = alive();
  for (const p of S.players.values()) {
    if (p.id === net.id) { p.x = me.x; p.z = me.z; continue; }
    glide(p, k, dt);
    if (p.alive && !p.out && p.m > 1 && p.gone > (p.m === 3 ? 1.35 : 0.95)) { p.gone = 0; sound.step(p.x, p.z, p.m); }
  }
  for (const e of [S.mother, S.still, S.double, S.moth, S.thief, S.res]) glide(e, k, dt);
  if (S.mother.gone > 1.1) { S.mother.gone = 0; sound.step(S.mother.x, S.mother.z, 3); }
  if (S.thief.on && S.thief.gone > 0.5) { S.thief.gone = 0; sound.step(S.thief.x, S.thief.z, 2); }
  if (S.still.on && S.still.gone > 0.9) { S.still.gone = 0; sound.scrape(S.still.x, S.still.z); }

  // The one who lives here can be heard, too.
  if (S.res.on || (level.place === 'house' && S.res.st === 'toll')) {
    const r = S.res, busy = r.st === 'chase' || r.st === 'fetch';
    if (r.speed > 0.3 && level.place !== 'catacombs' && level.place !== 'house' && r.gone > (busy ? 1.2 : 0.8)) { r.gone = 0; sound.step(r.x, r.z, busy ? 3 : 2); }
    if ((fx.res = (fx.res ?? 0) - dt) <= 0) {
      if (level.place === 'house') { fx.tock = !fx.tock; sound.tick(r.on ? r.x : me.x + 4, r.on ? r.z : me.z, fx.tock); fx.res = r.timer < 5 ? 0.35 : 0.8; }
      if (level.place === 'asylum') { sound.monitor(r.x, r.z); fx.res = busy ? 0.4 : 1.6; }
      if (level.place === 'catacombs') { if (r.speed > 0.3 || r.st === 'grip') sound.burrow(r.x, r.z); fx.res = 0.45; }
      if (level.place === 'funfair') { sound.cackle(r.x, r.z); fx.res = 2.4; }
      if (level.place === 'garden') { sound.snip(r.x, r.z); fx.res = busy ? 1.4 : 3.2; }
    }
  }

  // Fear: what is near, and whether it is coming for you.
  const dm = dist(S.mother, me), hunted = S.mother.target === net.id && ['hunt', 'wake'].includes(S.mother.st);
  let fear = living ? Math.max(clamp(1 - dm / 13, 0, 1) * (S.mother.st === 'hunt' ? 1 : 0.7), S.still.on ? clamp(1 - dist(S.still, me) / 9, 0, 1) * 0.6 : 0) : 0;
  if (living && S.res.on) fear = Math.max(fear, clamp(1 - dist(S.res, me) / 11, 0, 1) * 0.75);
  if (living && hunted) fear = Math.max(fear, 0.75);
  if (living && S.finale) fear = Math.max(fear, 0.45);
  fx.fear += (fear - fx.fear) * Math.min(1, dt * 2.5);
  fx.dark = Math.max(0, fx.dark - dt);
  fx.flick = Math.max(0, fx.flick - dt);
  fx.black = Math.max(0, fx.black - dt * 0.5);
  if (fx.dieAt && t > fx.dieAt) { fx.dieAt = 0; fx.red = 0; fx.black = 1; say('You are dead.\n\nFriends can drag you back. Until then, haunt them.', 6); }
  if (fx.shade && (fx.shadeFor -= dt) <= 0) fx.shade = null;
  if (living && screen === 'game' && fx.fear < 0.5) hallucinate(dt);
  // Work can be heard: a crank rattles, a bucket knocks.
  S.rites.forEach((q, i) => {
    const kind = level.rites[i].kind, moved = q.v > (S.worked?.[i] ?? 0);
    if ((kind === 'power' || kind === 'well') && moved && !q.done && t > fx.crank) {
      fx.crank = t + 0.42;
      sound[kind === 'power' ? 'crank' : 'bucket'](level.rites[i].at[0].x, level.rites[i].at[0].z);
      (S.worked ??= [])[i] = q.v;
    }
  });
  fx.bolt += dt;
  fx.quake = Math.max(0, fx.quake - dt);
  fx.rides = Math.max(0, fx.rides - dt);
  if (level.place === 'catacombs' && (fx.drip -= dt) <= 0) { fx.drip = 1 + Math.random() * 5; sound.drip(); }
  fx.high += ((mine?.buff > 0 ? 1 : 0) - fx.high) * Math.min(1, dt * 3);
  const flash = set.calm ? Math.max(0, 0.3 - fx.bolt * 0.3) : fx.bolt < 0.08 ? 1 : fx.bolt < 0.16 ? 0.15 : Math.max(0, 0.9 - (fx.bolt - 0.16) * 1.7);
  if (t > fx.pageUntil) $('page').hidden = true;
  if ((fx.giggle -= dt) <= 0) {
    fx.giggle = 7 + Math.random() * 9;
    const loose = S.dolls.filter((d) => d.st === 0 && dist(d, me) < 14);
    if (loose.length) { const d = loose[Math.floor(Math.random() * loose.length)]; sound.giggle(d.x, d.z); }
  }

  sound.setListener(me.x, me.y, me.z, me.yaw, me.pitch);
  sound.update(t, screen === 'game' ? fx.fear : 0, screen === 'game' ? S.mother : null, S.moth);
  for (const p of S.players.values()) {
    if (p.id === net.id) continue;
    const ghost = !p.alive || p.out;
    sound.placeVoice(p.id, screen === 'end' ? 'flat' : ghost && living ? (!p.wh ? 'ghost' : p.wh === net.id ? 'ear' : 'none') : 'near', p.x, p.z);
  }
  if ((fx.remember -= dt) <= 0) {
    fx.remember = 0.4;
    const talking = [...S.players.values()].filter((p) => net.roster.get(p.id)?.echo && (p.id === net.id ? mic : p.v) > 0.22);
    const p = talking[Math.floor(Math.random() * talking.length)];
    const stream = p && (p.id === net.id ? sound.out.stream : sound.voices.get(p.id)?.stream);
    if (stream && Math.random() < 0.3) sound.remember(p.id, stream);
  }

  const shake = set.calm ? 0 : fx.fear ** 3 * 0.02 + Math.min(1, fx.quake) * 0.018;
  world.draw({
    t, people: S.players, dolls: S.dolls, mother: S.mother, still: S.still, double: S.double, shade: fx.shade, finale: S.finale,
    moth: S.moth, thief: S.thief, res: S.res, items: S.items, rites: S.rites, salts: S.salts, flash, figure: fx.figure, rides: fx.rides > 0, high: fx.high,
    living, hidden: mine?.closet >= 0, bob: me.bob, holding: mine?.item != null ? level.items[mine.item].kind : null,
    me: { id: net.id, x: me.x, y: me.y, z: me.z, yaw: me.yaw + (Math.random() - 0.5) * shake, pitch: me.pitch + (Math.random() - 0.5) * shake, roll: Math.sin(me.bob / 2) * 0.006 + (set.calm ? 0 : Math.sin(t * 1.7) * 0.11 * Math.min(1, (mine?.dizzy ?? 0) / 4)) },
    torch: me.light && living && mine.closet < 0 && !(mine.nolight > 0), dark: fx.dark > 0 || (living && fx.flick > 0 && (set.calm ? fx.flick < 2 : Math.sin(t * 23) + Math.sin(t * 9.7) > -0.4)),
    fear: fx.fear, dead: living || screen === 'end' || fx.dieAt ? 0 : 1, bright: set.bright, red: set.calm ? fx.red * 0.3 : fx.red, black: fx.black, calm: set.calm,
  }, dt);
  if (screen === 'game') hud(t, mine);
}

// A child's drawing of the parts that you have seen. It costs nothing but your attention.
const known = new Set();
function look() {
  const c = cellOf(me.x, me.z);
  known.add(c);
  for (let d = 0; d < 4; d++) for (let k = c, i = 0; i < 2 && level.open(k, d); i++) known.add(k = level.step(k, ...DIRS[d]));
}
function drawMap() {
  const g = $('map').getContext('2d'), W = 720, m = 48, s = (W - m * 2) / N, X = (x) => m + (x / CELL) * s;
  const wob = (v, k) => v + Math.sin(k * 12.9) * 1.8;
  g.fillStyle = '#cbbd94'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#5a4526'; g.font = '26px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.fillText(level.spec.name, W / 2, 34);
  for (const c of known) {
    const x = m + (c % N) * s, y = m + Math.floor(c / N) * s;
    g.fillStyle = level.nursery.has(c) ? '#e3a9a0' : level.room[c] >= 0 ? '#b9a878' : '#c3b488'; g.fillRect(x, y, s + 1, s + 1);
  }
  g.strokeStyle = '#3a2414'; g.lineWidth = 5; g.lineCap = 'round';
  for (const c of known) for (let d = 0; d < 4; d++) {
    if (level.open(c, d)) continue;
    const x = m + (c % N) * s, y = m + Math.floor(c / N) * s, [a, b, p, q] = [[s, 0, s, s], [0, s, s, s], [0, 0, 0, s], [0, 0, s, 0]][d];
    g.beginPath(); g.moveTo(wob(x + a, c), wob(y + b, c + d)); g.lineTo(wob(x + p, c + 3), wob(y + q, c + 5)); g.stroke();
  }
  g.font = 'bold 22px "Segoe Print", "Comic Sans MS", cursive';
  const mark = (q, text, colour) => { if (!known.has(cellOf(q.x, q.z))) return; g.fillStyle = colour; g.fillText(text, X(q.x), X(q.z) + 8); };
  g.fillStyle = '#8a1a14'; g.fillText('home', X(6), X(4) + 8);
  for (const c of level.closets) mark(c, 'h', '#4a4a7a');
  level.rites.forEach((r, i) => r.at.forEach((q, k) => mark(q, { well: 'WELL', power: 'CRANK', candles: 'i', bells: SYMBOLS[k] }[r.kind], S.rites[i]?.done ? '#6f8a4a' : '#a01810')));
  if (S.finale) { g.fillStyle = '#a01810'; g.fillText('OUT', X(42), X(42) + 8); }
  g.save(); g.translate(X(me.x), X(me.z)); g.rotate(-me.yaw); g.fillStyle = '#1c4fa0'; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(-9, 10); g.fill(); g.restore();
  g.fillStyle = '#5a4526'; g.font = '17px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('h = hide', W / 2, W - 16);
}

const wait = (v) => (v > 0 ? ` (${Math.ceil(v)})` : '');
function hud(t, mine) {
  look();
  $('hud').classList.toggle('scared', fx.dieAt > 0);
  const map = held.has('Tab') && mine?.closet < 0;
  if (map) drawMap();
  $('map').hidden = !map;
  if (t > fx.sayUntil) $('say').classList.remove('on');
  if (!mine) return;
  const use = findUse(level, S, { ...mine, x: me.x, z: me.z });
  let text = use ? PROMPTS[use.k] : '';
  if (use?.k === 'haunt') text = mine.haunt > 0 ? '' : PROMPTS.haunt;
  if (use?.k === 'revive' && mine.rev > 0) text = `Dragging ${nameOf(use.id)} back... ${Math.round((mine.rev / REVIVE_TIME) * 100)}%`;
  if (use?.k === 'pick') text = `E: ${mine.item != null ? 'swap for' : 'pick up'} the ${ITEMS[level.items[use.i].kind][0].toLowerCase()}`;
  if (use?.k === 'toy') text = { piano: 'E: play the piano', toilet: 'E: flush', gramophone: 'E: wind up the gramophone (she likes it)' }[level.toys[use.i].kind];
  if (use?.k === 'ring') text = `E: ring the ${SYMBOLS[use.i]} bell`;
  if (['crank', 'bucket'].includes(use?.k) && S.rites[use.r].v > 0) text += ` ${Math.round(S.rites[use.r].v * 100)}%`;
  if (mine.grip > 0) text = `HAMMER E   ${'|'.repeat(mine.grip)}`;
  if (level.place === 'house' && S.res.st === 'toll' && mine.alive && !text) text = S.res.target === net.id ? `You are alone. ${Math.ceil(S.res.timer)}` : `Father counts: ${Math.ceil(S.res.timer)}`;
  $('prompt').textContent = fx.dieAt ? '' : text;
  $('count').textContent = S.finale ? 'Get out.' : `Dolls in bed: ${S.home} of ${S.need}`;
  $('tasks').textContent = S.finale ? '' : S.rites.map((q, i) => {
    const { kind } = level.rites[i], lit = q.st.filter((v) => v > 0);
    const more = q.done ? '' : kind === 'candles' && lit.length ? ` (${lit.length} lit, first goes out in ${Math.min(...lit)})` : kind === 'bells' ? ` (${q.v} of 3)` : q.v > 0 ? ` (${Math.round(q.v * 100)}%)` : '';
    return `${q.done ? '[x]' : '[ ]'} ${TASKS[kind]}${more}`;
  }).join('\n');
  const d = mine.dare;
  $('secret').textContent = !d || S.finale && d.k !== 'last' && !d.done ? '' : `${d.done ? '[x]' : '[ ]'} Secret: ${dareText(d, nameOf)}${!d.done && d.goal > 1 ? ` (${d.v} of ${d.goal})` : ''}`;
  $('held').textContent = !mine.alive ? '' : [mine.item != null ? `R: use ${ITEMS[level.items[mine.item].kind][0].toLowerCase()}${mine.uses > 1 ? ` (${mine.uses})` : ''}` : '', mine.nolight > 0 ? `Torch back in ${Math.ceil(mine.nolight)}` : ''].filter(Boolean).join('     ');
  $('slats').hidden = mine.closet < 0;
  $('micword').textContent = sound.muted ? 'Mic muted (your friends cannot hear you)' : 'What she hears';
  meter($('noise'), Math.max(mic, mine.closet >= 0 || !mine.alive ? 0 : [0, 0, 0.2, 0.55][me.m]));
  $('breath').style.width = `${me.breath * 100}%`;
  $('keys').textContent = mine.alive
    ? `WASD move   Shift run   C sneak\nF torch   G dance   V mute\nTab map   Click shove   ${mine.carry >= 0 ? 'X drop doll   ' : ''}Q ${mine.chicken > 0 ? `chicken in ${Math.ceil(mine.chicken)}` : 'throw chicken'}`
    : `WASD drift through walls   V mute\nE honk${wait(mine.haunt)}   Q slam a closet${wait(mine.slam)}   R break the lights${wait(mine.flick)}\n${mine.wh ? `Whispering to ${nameOf(mine.wh)} only` : 'Hold C near a friend: whisper to them alone'}`;
}

addEventListener('beforeunload', (e) => { if (net?.isHost && net.roster.size > 1) e.preventDefault(); }); // the browser asks: closing ends it for everybody
addEventListener('pagehide', () => net?.close());
requestAnimationFrame(frame);

// For automated checks on this computer only; the published page has no such door.
if (location.hostname === '127.0.0.1') window.hush = { get sim() { return sim; }, get S() { return S; }, get level() { return level; }, get net() { return net; }, me, fx, sound, onEvent, get world() { return world; } };

// Every sound is made here from oscillators, noise and your friends' voices. No sound files.
import { cellOf } from './level.js';

const LULLABY = [ // Brahms, Op. 49 No. 4 (1868): [semitones above C, beats]
  [4, .5], [4, .5], [7, 2], [4, .5], [4, .5], [7, 2], [4, .5], [7, .5], [12, 1], [11, 1], [9, 1], [9, 1], [7, 1],
  [2, .5], [4, .5], [5, 1], [2, 1], [2, .5], [4, .5], [5, 2], [2, .5], [5, .5], [11, .5], [9, .5], [7, 1], [11, 1], [12, 3],
];
const hz = (semi, base = 261.6) => base * 2 ** (semi / 12);
const rand = (a, b) => a + Math.random() * (b - a);

export class Sound {
  constructor() {
    this.voices = new Map();
    this.clips = new Map(); // id -> AudioBuffer[]; memory only, gone with the tab
    this.me = { x: 0, z: 0 };
    this.sens = 1;
    this.level = null; // set per round, for muffling behind walls
    this.beat = 0;
    this.hum = 0;
    this.humAt = 0;
  }

  // Needs a click first: browsers start audio muted.
  async start() {
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain();
    const limit = ctx.createDynamicsCompressor(); // screams must be loud, not harmful
    limit.threshold.value = -10; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.2;
    const trim = ctx.createGain(); // browsers' compressors add gain of their own, which pushed screams past full scale
    trim.gain.value = 0.5;
    this.output = trim;
    this.master.connect(limit).connect(trim).connect(ctx.destination);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);

    this.crush = ctx.createWaveShaper();
    this.crush.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 9));
    this.crush.connect(this.master);

    // The outgoing stream always exists, so a mic can be allowed, refused or muted at any time.
    this.out = ctx.createMediaStreamDestination();
    this.micGain = ctx.createGain();
    this.micGain.connect(this.out);
    this.micMeter = ctx.createAnalyser();
    this.micMeter.fftSize = 1024;
    this.micGain.connect(this.micMeter);
    this.buf = new Float32Array(1024);
    if (ctx.state === 'suspended') await ctx.resume();
  }

  async openMic() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
      this.ctx.createMediaStreamSource(s).connect(this.micGain);
      this.hasMic = true;
    } catch (e) {
      console.warn('[mic]', e.name);
      this.hasMic = false;
    }
    return this.hasMic;
  }

  mute(on) { this.muted = on; this.micGain.gain.value = on ? 0 : 1; }

  // 0 = silence, 1 = screaming. Mics differ wildly, hence the sensitivity slider.
  micLevel() {
    if (!this.hasMic || this.muted) return 0;
    this.micMeter.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    return Math.max(0, Math.min(1, (Math.sqrt(sum / this.buf.length) * this.sens - 0.01) * 7));
  }

  // --- plumbing ---
  setListener(x, y, z, yaw, pitch) {
    this.me = { x, z, yaw };
    const l = this.ctx.listener, c = Math.cos(pitch);
    const f = [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2];
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { // Firefox
      l.setPosition(x, y, z);
      l.setOrientation(...f, 0, 1, 0);
    }
  }

  // An open doorway passes everything; walls leave only the low end.
  muffle(x, z) {
    if (!this.level) return 18000;
    const seen = cellOf(x, z) === cellOf(this.me.x, this.me.z) || this.level.sees(this.me, { x, z });
    return seen ? 18000 : 1100;
  }

  // A place in the house to plug a sound into.
  at(x, y, z, { ref = 2, roll = 1.3, dry = 1 } = {}) {
    const ctx = this.ctx;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = this.muffle(x, z);
    const pan = ctx.createPanner();
    pan.panningModel = 'HRTF';
    pan.distanceModel = 'inverse';
    pan.refDistance = ref;
    pan.rolloffFactor = roll;
    pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z;
    const g = ctx.createGain();
    g.gain.value = dry;
    low.connect(g).connect(pan);
    pan.connect(this.master);
    pan.connect(this.reverb);
    low.gain2 = g;
    low.move = (nx, ny, nz) => {
      const t = ctx.currentTime;
      pan.positionX.setTargetAtTime(nx, t, 0.05);
      pan.positionY.setTargetAtTime(ny, t, 0.05);
      pan.positionZ.setTargetAtTime(nz, t, 0.05);
      low.frequency.setTargetAtTime(this.muffle(nx, nz), t, 0.1);
    };
    return low;
  }

  env(vol, dur, out, when = 0, attack = 0.005) {
    const g = this.ctx.createGain(), t = this.ctx.currentTime + when;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
    g.connect(out ?? this.master);
    return g;
  }

  tone(type, f0, f1, dur, vol, out, when = 0, attack = 0.005, vibrato = 0) {
    const o = this.ctx.createOscillator(), t = this.ctx.currentTime + when;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    o.connect(this.env(vol, dur, out, when, attack));
    if (vibrato) {
      const v = this.ctx.createOscillator(), d = this.ctx.createGain();
      v.frequency.value = rand(5, 7);
      d.gain.value = f0 * vibrato;
      v.connect(d).connect(o.frequency);
      v.start(t); v.stop(t + dur);
    }
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  hiss(type, f0, f1, q, dur, vol, out, when = 0, attack = 0.005) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), t = this.ctx.currentTime + when;
    s.buffer = this.noiseBuf;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    s.connect(f).connect(this.env(vol, dur, out, when, attack));
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  // --- beds that never stop ---
  startAmbience() {
    if (this.drone) return;
    const ctx = this.ctx;
    this.drone = ctx.createGain();
    this.drone.gain.value = 0.016;
    this.drone.connect(this.master);
    for (const f of [36.7, 38.9, 55.3, 73.1]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = f < 50 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      g.gain.value = 0.35;
      l.frequency.value = rand(0.03, 0.12);
      lg.gain.value = 0.3;
      l.connect(lg).connect(g.gain);
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass'; low.frequency.value = 160;
      o.connect(low).connect(g).connect(this.drone);
      o.start(); l.start();
    }
    // Strings that tighten as something gets close.
    this.dread = ctx.createGain();
    this.dread.gain.value = 0;
    this.dread.connect(this.reverb);
    for (const f of [622, 659, 698, 1318, 1397]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      g.gain.value = 0.05;
      o.connect(g).connect(this.dread);
      o.start();
    }
    // Her breath.
    this.breath = this.at(0, 2, 0, { ref: 1.6, roll: 1.8 });
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2.5;
    g.gain.value = 0.35; l.frequency.value = 0.45; lg.gain.value = 0.33;
    this.breathRate = l.frequency;
    this.breath.gain2.gain.value = 0;
    l.connect(lg).connect(g.gain);
    s.connect(f).connect(g).connect(this.breath);
    s.start(); l.start();
    // Rain on the roof, and wings that are silent until there is something to carry them.
    const loop = (type, freq, q, vol, to) => {
      const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), k = ctx.createGain();
      n.buffer = this.noiseBuf; n.loop = true;
      b.type = type; b.frequency.value = freq; b.Q.value = q;
      k.gain.value = vol;
      n.connect(b).connect(k).connect(to);
      n.start();
      return k;
    };
    this.rain = loop('bandpass', 900, 0.4, 0.022, this.master);
    this.wingsAt = this.at(0, 2, 0, { ref: 2.5, roll: 1.3 });
    this.wings = ctx.createGain();
    this.wings.gain.value = 0;
    this.wings.connect(this.wingsAt);
    const beat = loop('lowpass', 420, 1, 0.5, this.wings), lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.type = 'triangle'; lfo.frequency.value = 17; depth.gain.value = 0.5;
    lfo.connect(depth).connect(beat.gain);
    lfo.start();
    this.hummer = this.at(0, 2, 0, { ref: 2.5, roll: 1.4 });
  }

  // Once per frame. mother = { x, z, st }; fear = 0..1
  update(now, fear, mother, moth) {
    if (!this.drone) return;
    const t = this.ctx.currentTime;
    this.drone.gain.setTargetAtTime(0.016 + fear * 0.06, t, 0.5); // under the footsteps: silence is what makes people listen
    this.dread.gain.setTargetAtTime(mother ? fear ** 2 * 0.35 : 0, t, 0.4);
    this.wings.gain.setTargetAtTime(mother && moth?.on ? 1.6 : 0, t, 0.3);
    this.breath.gain2.gain.setTargetAtTime(mother ? 1 : 0, t, 0.2);
    if (!mother) return;
    if (moth?.on) this.wingsAt.move(moth.x, 2, moth.z);
    this.breath.move(mother.x, 2.2, mother.z);
    this.hummer.move(mother.x, 2.2, mother.z);
    const angry = mother.st === 'hunt' || mother.st === 'wake';
    this.breathRate.setTargetAtTime(angry ? 2.2 : 0.45, t, 0.2);
    if (!angry && !['sniff', 'charm'].includes(mother.st) && now > this.humAt) {
      const [semi, beats] = LULLABY[this.hum++ % LULLABY.length];
      const len = beats * 0.85;
      this.tone('triangle', hz(semi, 220), hz(semi, 217), len * 1.15, 0.22, this.hummer, 0, 0.09, 0.012);
      this.tone('sine', hz(semi, 440), hz(semi, 431), len, 0.05, this.hummer, 0, 0.09, 0.02);
      this.humAt = now + len + (this.hum % LULLABY.length ? 0 : 5);
    }
    if (fear > 0.25 && now > this.beat) {
      this.beat = now + 1.05 - fear * 0.65;
      this.tone('sine', 62, 38, 0.16, 0.25 + fear * 0.5);
      this.tone('sine', 54, 34, 0.18, 0.2 + fear * 0.4, null, 0.17);
    }
  }

  // --- one-shots ---
  step(x, z, mode, mine = false) {
    const out = this.at(x, 0.1, z, { ref: 1.2, dry: mode === 3 ? 2 : 1.2 });
    const v = mine ? 0.35 : 1.3;
    this.hiss('lowpass', rand(260, 420), 90, 1, 0.13, v, out);
    this.tone('sine', rand(80, 100), 45, 0.1, v * 0.7, out);
    if (Math.random() < 0.08) this.creak(x, z);
  }
  creak(x, z) { this.tone('sawtooth', rand(90, 150), rand(160, 260), rand(0.3, 0.8), 0.05, this.at(x, 0, z), 0, 0.1, 0.06); }
  knock(x, z, n = 3) {
    const out = this.at(x, 1.4, z, { ref: 3 });
    for (let i = 0; i < n; i++) { this.tone('sine', 130, 55, 0.14, 1, out, i * 0.32); this.hiss('lowpass', 700, 120, 1, 0.08, 0.7, out, i * 0.32); }
  }
  slam(x, z) {
    const out = this.at(x, 1.4, z, { ref: 5 });
    this.tone('sine', 95, 28, 0.7, 1.4, out);
    this.hiss('lowpass', 2200, 80, 0.7, 0.5, 1.4, out);
  }
  closet(x, z) { const o = this.at(x, 1, z, { dry: 2.2 }); this.tone('sawtooth', 210, 330, 0.35, 0.07, o, 0, 0.05, 0.05); this.hiss('lowpass', 900, 150, 1, 0.12, 0.7, o, 0.35); }
  giggle(x, z) {
    const out = this.at(x, 0.4, z, { ref: 3, dry: 2.6 });
    for (let i = 0, p = rand(560, 700); i < 6; i++) this.tone('triangle', p * (1.25 - i * 0.05), p * (0.95 - i * 0.05), 0.1, 0.3, out, i * 0.14, 0.02);
  }
  sob(x, z) {
    const out = this.at(x, 1, z, { ref: 5, dry: 2.4 });
    for (let i = 0; i < 5; i++) {
      this.tone('sawtooth', rand(520, 640), rand(330, 420), 0.42, 0.13, out, i * 0.55, 0.05, 0.05);
      this.tone('triangle', rand(1050, 1250), rand(700, 820), 0.4, 0.18, out, i * 0.55, 0.05, 0.05);
    }
  }
  whisper(x, z) {
    const out = this.at(x, 1.6, z, { ref: 1.6, dry: 3 });
    for (let i = 0; i < 7; i++) this.hiss('bandpass', rand(1500, 4200), rand(1200, 3600), 5, rand(0.08, 0.24), 0.8, out, i * 0.17, 0.03);
  }
  tuck() { LULLABY.slice(0, 6).forEach(([s], i) => { this.tone('sine', hz(s, 1046), hz(s, 1044), 1.2, 0.14, this.reverb, i * 0.28); this.tone('sine', hz(s, 1050), hz(s, 1048), 0.9, 0.08, null, i * 0.28); }); }
  pickup() { this.tone('sine', 880, 1100, 0.4, 0.12, this.reverb); }
  notice(x, z) { const o = this.at(x, 2.2, z, { ref: 5, dry: 3.6 }); for (let i = 0; i < 14; i++) this.hiss('bandpass', rand(700, 1100), 500, 9, 0.05, 1.6, o, i * rand(0.05, 0.075)); }
  shriek(x, z) {
    const o = this.at(x, 2.2, z, { ref: 9, roll: 1 });
    for (let i = 0; i < 5; i++) this.tone('sawtooth', rand(500, 800), rand(1500, 2100), 1.3, 0.35, o, 0, 0.06, 0.08);
    this.hiss('bandpass', 1500, 3400, 1.5, 1.4, 1.6, o, 0, 0.08);
  }
  blink(x, z) { this.hiss('highpass', 5000, 2500, 1, 0.1, 0.25); this.tone('square', 120, 100, 0.12, 0.08); this.scrape(x, z); }
  scrape(x, z) { const o = this.at(x, 0.2, z, { ref: 3 }); this.hiss('bandpass', 500, 900, 6, 0.4, 1.6, o, 0, 0.03); this.tone('sawtooth', 170, 230, 0.35, 0.12, o, 0, 0.03, 0.1); }
  squeak(x, z) { const o = this.at(x, 1.3, z, { ref: 4 }); this.tone('sine', 700, 1500, 0.09, 0.5, o); this.tone('sine', 1500, 600, 0.14, 0.45, o, 0.09); this.hiss('lowpass', 500, 120, 1, 0.1, 0.9, o); }
  // The residents. A clock, a trolley, moving earth, a very happy man, and shears.
  toll(n = 0) { for (const [f, v] of [[98, 0.9], [196.5, 0.5], [247, 0.36], [331, 0.24], [523, 0.12]]) this.tone('sine', f, f * 0.995, 3.4 - f / 260, v, this.reverb, n, 0.004); this.tone('sine', 98, 97, 1.6, 0.4, null, n); }
  tick(x, z, tock) { const o = this.at(x, 2.3, z, { ref: 5, dry: 3 }); this.hiss('bandpass', tock ? 1500 : 2300, 900, 9, 0.05, 2.6, o); this.tone('square', tock ? 310 : 430, 200, 0.03, 0.1, o); }
  monitor(x, z) { this.tone('sine', 985, 985, 0.13, 0.16, this.at(x, 1.6, z, { ref: 5, dry: 1.4 })); this.hiss('bandpass', rand(2500, 3300), 2600, 24, 0.4, 0.9, this.at(x, 0.2, z, { ref: 4 }), 0.45, 0.15); }
  burrow(x, z) { const o = this.at(x, 0, z, { ref: 5, dry: 2.2 }); this.hiss('lowpass', 260, 120, 1, 0.55, 2.4, o, 0, 0.12); for (let i = 0; i < 4; i++) this.hiss('bandpass', rand(500, 1400), 400, 3, 0.05, 0.9, o, rand(0, 0.45)); }
  cackle(x, z) { const o = this.at(x, 1.8, z, { ref: 7, dry: 3.6 }); for (let i = 0, p = rand(300, 360); i < 9; i++) { this.tone('sawtooth', p * (1.5 - i * 0.05), p * (1 - i * 0.03), 0.1, 0.2, o, i * 0.13, 0.01, 0.1); this.hiss('bandpass', 1500, 900, 3, 0.09, 0.3, o, i * 0.13); } }
  cheer(x, z) { const o = this.at(x, 1.4, z, { ref: 6, dry: 2 }); for (let i = 0; i < 26; i++) this.hiss('bandpass', rand(900, 2200), 800, 2, 0.05, rand(0.5, 1.2), o, i * 0.075 + rand(0, 0.04)); [0, 4, 7, 12].forEach((s, i) => this.tone('square', hz(s, 392), hz(s, 392), 0.16, 0.05, o, i * 0.12)); }
  snip(x, z) { const o = this.at(x, 1.4, z, { ref: 5, dry: 1.8 }); this.hiss('bandpass', 3000, 6500, 7, 0.16, 1.4, o, 0, 0.05); this.tone('triangle', 2600, 2200, 0.09, 0.22, o, 0.16); this.hiss('highpass', 5200, 4000, 2, 0.05, 1.3, o, 0.16); }
  gasp(x, z) { const o = this.at(x, 1, z, { ref: 3 }); this.hiss('bandpass', 700, 2600, 2, 0.9, 1.6, o, 0, 0.5); }
  chicken(x, z) {
    const o = this.at(x, 0.3, z, { ref: 5 });
    for (let i = 0; i < 4; i++) {
      this.tone('sawtooth', 620, 1150, 0.13, 0.4, o, i * 0.42, 0.01);
      this.tone('sawtooth', 1150, 480, 0.24, 0.4, o, i * 0.42 + 0.12, 0.01, 0.03);
    }
  }
  zap(x, z) { const o = this.at(x, 2.4, z, { ref: 5, dry: 1.6 }); for (let i = 0; i < 9; i++) { const t = i * rand(0.12, 0.24); this.hiss('bandpass', rand(2500, 5200), 1200, 6, 0.06, 1.6, o, t); this.tone('square', 100, 96, 0.07, 0.16, o, t); } }
  honk(x, z) {
    const o = this.at(x, 1.4, z, { ref: 4 });
    if (Math.random() < 0.5) { this.tone('square', 233, 228, 0.35, 0.3, o); this.tone('square', 294, 288, 0.35, 0.3, o); return; }
    for (let i = 0; i < 9; i++) this.tone('sawtooth', rand(75, 125), rand(55, 80), 0.09, 0.6, o, i * 0.065); // a classic
  }
  // spec: where we are. Wind and rain belong to some places only.
  setPlace(spec) { this.spec = spec; this.rain.gain.value = spec.rain; }
  tremor() {
    this.hiss('lowpass', 160, 45, 1, 5, 2.4, null, 0, 0.5);
    this.tone('sawtooth', 34, 27, 4.6, 0.7, null, 0, 0.6, 0.2);
    for (let i = 0; i < 9; i++) { const o = this.at(this.me.x + rand(-6, 6), 2.5, this.me.z + rand(-6, 6)); this.hiss('bandpass', rand(500, 1500), 200, 2, rand(0.1, 0.4), 1.3, o, rand(0.3, 4)); }
  }
  drip() { const o = this.at(this.me.x + rand(-9, 9), 0, this.me.z + rand(-9, 9), { ref: 3, dry: 1.8 }); this.tone('sine', rand(900, 1500), rand(1700, 2500), 0.07, 0.35, o); }
  // Entry of the Gladiators (Fucik, 1897), on an organ that has been out in the rain.
  rideTune(places) {
    const tune = [12, 11, 12, 11, 10, 11, 10, 9, 8, 9, 8, 7, 6, 7, 6, 5, 4, 5, 7, 9, 12, 11, 12, 16];
    for (const p of places.slice(0, 2)) {
      const o = this.at(p.x, 2.5, p.z, { ref: 9, roll: 0.9 });
      tune.forEach((s, i) => { const sag = 1 - (i > 18 ? (i - 18) * 0.02 : 0); this.tone('square', hz(s, 392) * sag, hz(s, 388) * sag, 0.19, 0.15, o, i * 0.21, 0.01, 0.02); if (i % 2 === 0) this.tone('triangle', hz(i % 4 ? 7 : 0, 98), hz(i % 4 ? 7 : 0, 97), 0.16, 0.4, o, i * 0.21); });
    }
  }
  creepHedge() { for (let i = 0; i < 12; i++) this.hiss('bandpass', rand(1500, 3800), rand(900, 2000), 1.2, rand(0.2, 0.6), 0.5, this.at(this.me.x + rand(-7, 7), 1, this.me.z + rand(-7, 7)), rand(0.4, 2.6), 0.1); }

  thunder(storm) {
    const v = storm ? 1 : 0.7;
    this.hiss('lowpass', 3000, 60, 0.6, 3.6, 1.1 * v, this.reverb, 0.35, 0.02);
    this.hiss('lowpass', 380, 40, 0.8, 5, 1.6 * v, null, 0.4, 0.05);
    this.tone('sine', 58, 24, 3, 0.8 * v, null, 0.42, 0.03);
  }
  snicker(x, z) { const o = this.at(x, 0.6, z, { ref: 5 }); for (let i = 0; i < 8; i++) this.tone('square', rand(700, 900) - i * 30, rand(420, 560), 0.07, 0.17, o, i * 0.1, 0.01); }
  bell(x, z, i, good) {
    const o = this.at(x, 1.5, z, { ref: 6, roll: 1 }), f = [392, 523, 659][i];
    for (const [k, v, d] of [[1, 0.5, 3], [2.01, 0.3, 2.2], [2.76, 0.24, 1.6], [5.4, 0.12, 0.8]]) this.tone('sine', f * k * (good ? 1 : 0.94), f * k * (good ? 1 : 0.8), d, v, o);
  }
  crank(x, z) { const o = this.at(x, 0.7, z, { ref: 3 }); for (let i = 0; i < 4; i++) this.hiss('bandpass', 380 + (i % 2) * 260, 240, 5, 0.09, 1.3, o, i * 0.1); this.tone('sawtooth', 46, 62, 0.42, 0.5, o); }
  bucket(x, z) { const o = this.at(x, 0.8, z, { ref: 2 }); this.tone('sine', 300, 130, 0.25, 0.5, o); this.hiss('bandpass', 1200, 500, 3, 0.2, 0.7, o, 0.1); this.tone('sine', 420, 900, 0.09, 0.25, this.reverb, 0.45); }
  flash(x, z) { const o = this.at(x, 1.4, z); this.hiss('highpass', 5200, 3000, 1, 0.06, 1.2, o); this.tone('sine', 1400, 7600, 1.8, 0.07, o, 0.08, 0.3); }
  strike(x, z) { this.hiss('bandpass', 3400, 1500, 1.5, 0.5, 0.8, this.at(x, 1.3, z), 0, 0.03); }
  rustle() { for (let i = 0; i < 4; i++) this.hiss('highpass', rand(2400, 4600), 2200, 1, 0.09, 0.16, null, i * 0.07, 0.02); }
  rattle() { for (let i = 0; i < 6; i++) this.hiss('bandpass', rand(2500, 4200), 2000, 6, 0.04, 0.6, null, i * 0.05); }
  pour(x, z) { this.hiss('highpass', 4200, 5600, 0.7, 1.1, 0.35, this.at(x, 0.3, z), 0, 0.15); }
  musicBox(x, z) {
    const o = this.at(x, 0.2, z, { ref: 4 });
    let t = 0;
    for (const [s, b] of LULLABY) { if (t > 10) break; this.tone('sine', hz(s, 1046), hz(s, 1044), 1, 0.4, o, t); this.tone('sine', hz(s, 3140), hz(s, 3130), 0.25, 0.09, o, t); t += b * 0.5; }
  }
  piano(x, z) {
    const o = this.at(x, 1, z, { ref: 5, dry: 0.45 }), key = (s, at, d = 1.4) => { this.tone('triangle', hz(s), hz(s, 260), d, 0.4, o, at); this.tone('sine', hz(s, 524), hz(s, 520), d * 0.5, 0.14, o, at); };
    if (Math.random() < 0.4) for (const s of [-13, -12, -11, -7, -6, 0, 1]) key(s, 0, 2.6); // sat on it
    else [0, 0, 7, 7, 9, 9, 6].forEach((s, i) => key(s, i * 0.32)); // Twinkle Twinkle, one wrong note
  }
  flush(x, z) { const o = this.at(x, 0.6, z, { ref: 4 }); this.hiss('bandpass', 700, 260, 1, 2.8, 1.6, o, 0, 0.25); this.tone('sine', 190, 70, 0.8, 0.4, o, 2.2, 0.1, 0.1); }
  waltz(x, z) {
    const o = this.at(x, 1.5, z, { ref: 6, roll: 1 }), low = [0, -5, 0, -5, 5, 0, -5, 0], top = [16, 14, 12, 7, 9, 12, 11, 12];
    for (let i = 0; i < 8; i++) {
      this.tone('triangle', hz(low[i], 130), hz(low[i], 127), 0.4, 0.4, o, i * 1.5);
      for (const b of [0.5, 1]) for (const s of [4, 7]) this.tone('square', hz(low[i] + s, 261), hz(low[i] + s, 258), 0.22, 0.07, o, i * 1.5 + b);
      this.tone('sawtooth', hz(top[i], 261), hz(top[i], 256), 1.3, 0.13, o, i * 1.5, 0.05, 0.025);
    }
    this.hiss('highpass', 3000, 3000, 1, 12, 0.07, o, 0, 0.1);
  }
  rite() { [0, 3, 7, 12].forEach((s, i) => this.tone('sine', hz(s, 196), hz(s, 196), 2.4, 0.13, this.reverb, i * 0.16, 0.05)); this.tone('sine', 49, 40, 2.5, 0.4); }
  siren() { for (let i = 0; i < 4; i++) this.tone('sawtooth', 170, 420, 2.2, 0.16, this.reverb, i * 2.4, 0.8); this.scare(0.5); }
  scare(vol = 1) {
    for (let i = 0; i < 7; i++) this.tone('sawtooth', rand(420, 950), rand(1500, 2900), 1.5, 0.13 * vol, this.crush, 0, 0.004, 0.09);
    this.hiss('bandpass', 2600, 900, 0.8, 1.4, 0.55 * vol, this.crush);
    this.tone('sine', 82, 24, 1.4, 1.5 * vol);
    this.tone('square', 1900, 2300, 0.9, 0.1 * vol, this.crush, 0.05, 0.004, 0.2);
  }

  // Uses only voices installed on this computer, so no name is ever sent to a speech server.
  say(text) {
    if (!('speechSynthesis' in window)) return;
    const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(text);
    Object.assign(u, { voice, pitch: 0.1, rate: 0.55, volume: Math.min(1, this.master.gain.value) });
    speechSynthesis.speak(u);
  }

  // --- voices ---
  addVoice(id, stream) {
    this.dropVoice(id);
    const tag = document.createElement('audio'); // Chrome keeps a remote stream silent without one
    tag.muted = true;
    tag.srcObject = stream;
    tag.play().catch(() => {});
    const src = this.ctx.createMediaStreamSource(stream);
    const low = this.ctx.createBiquadFilter(), high = this.ctx.createBiquadFilter(), gain = this.ctx.createGain(), pan = this.ctx.createPanner();
    low.type = 'lowpass'; low.frequency.value = 18000;
    high.type = 'highpass'; high.frequency.value = 20;
    pan.panningModel = 'HRTF'; pan.refDistance = 3; pan.rolloffFactor = 1.6;
    const wet = this.ctx.createGain();
    wet.gain.value = 0;
    src.connect(low).connect(high).connect(gain).connect(pan).connect(this.master);
    pan.connect(wet).connect(this.reverb);
    this.voices.set(id, { tag, src, stream, low, high, gain, pan, wet });
  }

  dropVoice(id) {
    const v = this.voices.get(id);
    if (!v) return;
    v.tag.srcObject = null;
    v.src.disconnect(); v.pan.disconnect(); v.wet.disconnect();
    this.voices.delete(id);
  }

  // mode: 'flat' (lobby), 'near' (a body in the house), 'ghost' (the dead, heard by the living)
  placeVoice(id, mode, x = 0, z = 0) {
    const v = this.voices.get(id);
    if (!v) return;
    const t = this.ctx.currentTime;
    if (mode === 'ear') { x = this.me.x + Math.sin(this.me.yaw ?? 0) * 0.35; z = this.me.z + Math.cos(this.me.yaw ?? 0) * 0.35; } // right behind you
    if (mode === 'flat') { x = this.me.x; z = this.me.z - 0.1; }
    v.pan.positionX.setTargetAtTime(x, t, 0.05);
    v.pan.positionY.setTargetAtTime(1.6, t, 0.05);
    v.pan.positionZ.setTargetAtTime(z, t, 0.05);
    v.gain.gain.setTargetAtTime(mode === 'ghost' ? 0.12 : mode === 'none' ? 0 : 1.3, t, 0.1);
    v.high.frequency.setTargetAtTime(mode === 'ghost' ? 1300 : 20, t, 0.1);
    v.low.frequency.setTargetAtTime(mode === 'near' ? this.muffle(x, z) : 18000, t, 0.1);
    v.wet.gain.setTargetAtTime(mode === 'near' ? 0.8 : mode === 'ghost' ? 3 : mode === 'ear' ? 0.5 : 0, t, 0.1);
  }

  // Keeps a few seconds of someone talking, for the house to play back later.
  remember(id, stream) {
    if (this.recording || !window.MediaRecorder) return;
    const list = this.clips.get(id) ?? [];
    this.clips.set(id, list);
    try {
      const rec = new MediaRecorder(stream);
      this.recording = true;
      rec.ondataavailable = async (e) => {
        try {
          list.push(await this.ctx.decodeAudioData(await e.data.arrayBuffer()));
          if (list.length > 6) list.splice(Math.floor(Math.random() * 5), 1);
        } catch { /* a clip too short to decode is no loss */ }
      };
      rec.onstop = rec.onerror = () => { this.recording = false; };
      rec.start();
      setTimeout(() => rec.state !== 'inactive' && rec.stop(), rand(1600, 3200));
    } catch (e) {
      this.recording = false;
      console.warn('[echo]', e.name);
    }
  }

  echo(id, x, z) {
    const list = this.clips.get(id);
    if (!list?.length) { this.whisper(x, z); return; }
    const s = this.ctx.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rand(0.82, 0.98);
    const g = this.ctx.createGain();
    g.gain.value = 1.6;
    if (this.spec?.lamp === 'tube' && Math.random() < 0.5) { // the asylum's loudspeakers
      const tin = this.ctx.createBiquadFilter();
      tin.type = 'bandpass'; tin.frequency.value = 1500; tin.Q.value = 1.6;
      this.tone('sine', 660, 660, 0.35, 0.12, this.reverb); this.tone('sine', 520, 520, 0.5, 0.12, this.reverb, 0.35);
      s.connect(g).connect(tin);
      tin.connect(this.reverb); tin.connect(this.master);
      s.start(this.ctx.currentTime + 1);
      return;
    }
    s.connect(g).connect(this.at(x, 1.6, z, { ref: 3 }));
    s.start();
  }
}

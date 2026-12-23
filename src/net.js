// Peer-to-peer rooms. The host is the hub for game messages; voices go straight between players.
// The public PeerJS broker only introduces peers to each other: it sees the room code, never names.
const PREFIX = 'hush-house-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SILENCE = 9000; // ms without a word before a peer counts as gone
export const MAX_PLAYERS = 6;
const COLOURS = ['#d8b13a', '#4f9bd9', '#d9534f', '#6fbf5f', '#b57ad6', '#e08a3c'];

const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => LETTERS[b % 32]).join('');

export class Net {
  // on: { ready(code), message(from, msg), roster(), left(id), lost(why), voice(id, stream) }
  constructor(on, stream) {
    this.on = on;
    this.stream = stream;
    this.roster = new Map(); // id -> { id, name, colour, echo }
    this.links = new Map(); // host: id -> { conn, heard }
    this.calls = new Map();
    this.waiting = new Map(); // calls from ids that are not on the roster yet
    this.isHost = false;
    this.closed = false;
  }

  get id() { return this.peer.id; }

  host(me) {
    this.isHost = true;
    this.code = newCode();
    this.open(PREFIX + this.code, () => {
      if (!this.roster.size) this.admit(this.id, me);
      this.on.ready(this.code);
    });
    this.peer.on('connection', (conn) => {
      conn.on('data', (msg) => this.fromClient(conn, msg));
      conn.on('close', () => this.dropLink(conn));
      conn.on('error', () => this.dropLink(conn));
    });
  }

  join(code, me) {
    this.code = code;
    let joined = false;
    this.open(undefined, () => {
      if (joined) return;
      joined = true;
      const conn = this.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      this.hub = conn;
      this.heard = Date.now() + 15000; // connecting may take a while
      conn.on('open', () => { this.heard = Date.now(); conn.send({ t: 'hi', ...me }); });
      conn.on('data', (msg) => this.fromHost(msg));
      conn.on('close', () => this.fail('The host has left. The house is quiet again.'));
    });
  }

  open(id, ready) {
    this.peer = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
    this.peer.on('open', ready);
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => !this.closed && !this.peer.destroyed && this.peer.reconnect(), 2000); });
    this.peer.on('call', (call) => {
      if (this.roster.has(call.peer)) this.answer(call);
      else this.waiting.set(call.peer, call);
    });
    this.peer.on('error', (e) => {
      if (e.type === 'peer-unavailable' && !this.isHost && !this.roster.size) this.fail('No such room. Check the code.');
      else if (e.type === 'browser-incompatible') this.fail('This browser cannot do peer-to-peer. Use Chrome, Edge or Firefox.');
      else if (['network', 'server-error', 'socket-error'].includes(e.type) && !this.roster.size) this.fail('Cannot reach the matchmaking server. Try again.');
      else console.warn('[net]', e.type, e.message);
    });
  }

  fail(why) {
    if (this.closed) return;
    this.close();
    this.on.lost(why);
  }

  close() {
    this.closed = true;
    this.peer?.destroy();
  }

  // --- host side ---
  admit(id, me) {
    const used = new Set([...this.roster.values()].map((p) => p.colour));
    this.roster.set(id, {
      id,
      name: String(me?.name ?? '').trim().slice(0, 14) || 'Nobody',
      colour: COLOURS.find((c) => !used.has(c)),
      echo: me?.echo === true,
      hat: Number.isInteger(me?.hat) && me.hat >= 0 && me.hat < 10 ? me.hat : 0,
    });
    this.shareRoster();
  }

  shareRoster() {
    this.broadcast({ t: 'roster', list: [...this.roster.values()] });
    this.meet();
    this.on.roster();
  }

  fromClient(conn, msg) {
    const id = conn.peer;
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hi' && !this.links.has(id)) {
      if (this.roster.size >= MAX_PLAYERS) { conn.send({ t: 'full' }); return; }
      this.links.set(id, { conn, heard: Date.now() });
      this.admit(id, msg);
      this.on.message(id, { t: 'joined' });
      return;
    }
    const link = this.links.get(id);
    if (!link || link.conn !== conn) return;
    link.heard = Date.now();
    if (msg.t === 's' || msg.t === 'act') this.on.message(id, msg);
  }

  dropLink(conn) {
    const id = conn.peer;
    if (this.links.get(id)?.conn !== conn) return;
    this.links.delete(id);
    this.roster.delete(id);
    conn.close();
    this.on.left(id);
    this.shareRoster();
  }

  broadcast(msg) { for (const { conn } of this.links.values()) if (conn.open) conn.send(msg); }
  sendTo(id, msg) { this.links.get(id)?.conn.send(msg); }

  // --- client side ---
  fromHost(msg) {
    this.heard = Date.now();
    if (msg.t === 'full') { this.fail('The house is full.'); return; }
    if (msg.t !== 'roster') { this.on.message(null, msg); return; }
    const before = [...this.roster.keys()];
    this.roster = new Map(msg.list.map((p) => [p.id, p]));
    for (const id of before) if (!this.roster.has(id)) this.on.left(id);
    this.meet();
    this.on.roster();
  }

  send(msg) { if (this.hub?.open) this.hub.send(msg); }

  // --- voice ---
  meet() {
    for (const [id, call] of this.calls) if (!this.roster.has(id)) { call.close(); this.calls.delete(id); }
    for (const id of this.roster.keys()) {
      if (id === this.id || this.calls.has(id)) continue;
      const early = this.waiting.get(id);
      this.waiting.delete(id);
      if (early) this.answer(early);
      else if (this.id > id) this.listen(this.peer.call(id, this.stream)); // one side calls, never both
    }
  }

  answer(call) {
    call.answer(this.stream);
    this.listen(call);
  }

  listen(call) {
    if (!call) return;
    this.calls.set(call.peer, call);
    let got = false;
    call.on('stream', (s) => { if (!got) { got = true; this.on.voice(call.peer, s); } });
    call.on('error', (e) => console.warn('[voice]', e.type));
  }

  // Called often. A closed laptop never says goodbye, so silence has to count as one.
  tick() {
    if (this.closed) return;
    const now = Date.now();
    if (this.isHost) for (const { conn, heard } of [...this.links.values()]) if (now - heard > SILENCE) this.dropLink(conn);
    if (this.hub && now - this.heard > SILENCE) this.fail('Lost contact with the host.');
    if (now - (this.pinged ?? 0) < 1000) return;
    this.pinged = now;
    if (this.isHost) this.broadcast({ t: 'ping' });
    else this.send({ t: 'ping' });
  }
}

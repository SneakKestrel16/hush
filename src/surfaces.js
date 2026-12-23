// Materials and pictures, painted on canvases. Bumps and wet shine are worked out from the paint.
import * as THREE from '../vendor/three.module.js';
import { rng } from './level.js';

const shared = new Map();
// One material per look, kept between rounds; `keep` stops World.clear() from disposing it.
export function mat(color, extra = null, key = '') {
  if (extra && !key) {
    if (!Object.values(extra).some((v) => v && typeof v === 'object')) return mat(color, extra, JSON.stringify(extra));
    return new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  }
  const id = `${color}|${key}`;
  if (!shared.has(id)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...(typeof extra === 'function' ? extra() : extra) });
    m.userData.keep = true;
    shared.set(id, m);
  }
  return shared.get(id);
}
export const metal = (c) => mat(c, { roughness: 0.38, metalness: 0.7 }, 'metal');
export const gloss = (c) => mat(c, { roughness: 0.18 }, 'gloss');
export const glow = (c) => mat('#000000', { emissive: c, emissiveIntensity: 2.2 }, `glow${c}`);
// Things in your own hands sit inside the torch beam; painted light keeps them from burning out.
export const inHand = (c) => new THREE.MeshMatcapMaterial({ color: c, matcap: picture(128, 128, (g, w, h) => {
  g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h);
  const grad = g.createRadialGradient(46, 34, 2, 64, 64, 66);
  grad.addColorStop(0, '#6d675c'); grad.addColorStop(0.35, '#35322d'); grad.addColorStop(1, '#070708');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
}) });
export const wood = (c) => mat(c, () => grain(), 'wood');

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
}

export function picture(w, h, draw) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const tiled = (c, srgb) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

// Dark paint counts as deep: grout, seams and cracks sink in.
function bumps(source, strength) {
  const w = source.width, h = source.height, from = source.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i++) lum[i] = (from[i * 4] * 0.3 + from[i * 4 + 1] * 0.59 + from[i * 4 + 2] * 0.11) / 255;
  return canvas(w, h, (g) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const up = ((y + h - 1) % h) * w, down = ((y + 1) % h) * w;
      for (let x = 0; x < w; x++) {
        const l = (x + w - 1) % w, r = (x + 1) % w, i = (y * w + x) * 4;
        const nx = (lum[y * w + l] - lum[y * w + r]) * strength, ny = (lum[down + x] - lum[up + x]) * strength;
        const k = 127.5 / Math.hypot(nx, ny, 1);
        img.data[i] = nx * k + 127.5; img.data[i + 1] = ny * k + 127.5; img.data[i + 2] = k + 127.5; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

export function blotches(g, w, h, r, n, colour, size, strength = 0.3) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = size * (0.3 + r());
    const grad = g.createRadialGradient(x, y, 0, x, y, s);
    grad.addColorStop(0, `rgba(${colour},${strength * (0.5 + r())})`);
    grad.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = grad;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}
function grit(g, w, h, r, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,240,210,.07)';
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}
function drips(g, w, h, r, n, colour = '20,14,6') {
  for (let i = 0; i < n; i++) {
    const len = h * (0.1 + r() * 0.55), grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, `rgba(${colour},.6)`); grad.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = grad; g.fillRect(r() * w, 0, 2 + r() * 7, len);
  }
}
function cracks(g, w, h, r, n) {
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1.5;
  for (let i = 0; i < n; i++) {
    let x = r() * w, y = r() * h;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 10; j++) g.lineTo(x += (r() - 0.5) * 60, y += (r() - 0.4) * 46);
    g.stroke();
  }
}
const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;

function blocks(g, w, h, r, { colour, grout, bw, bh, gap, shift = 0, vary = 0.2, from = 0, to = h }) {
  g.fillStyle = grout; g.fillRect(0, from, w, to - from);
  for (let y = from, row = 0; y < to; y += bh, row++) {
    for (let x = -(row % 2) * shift; x < w; x += bw) {
      const v = rng(Math.round(((x + w) % w) * 31 + y * 977 + colour.charCodeAt(2)))(); // both ends of a wrapped block match
      g.fillStyle = shade(colour, 1 - vary / 2 + v * vary);
      g.fillRect(x + gap, y + gap, bw - gap * 2, bh - gap * 2);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + gap, y + gap, bw - gap * 2, 2);
    }
  }
}
function planks(g, w, h, r, colour, size, upright = false) {
  const long = upright ? h : w, wide = upright ? w : h;
  for (let a = 0; a < wide; a += size) {
    const rect = (p, q, l, t) => (upright ? g.fillRect(q, p, t, l) : g.fillRect(p, q, l, t));
    g.fillStyle = shade(colour, 0.78 + r() * 0.4); rect(0, a, long, size);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`; rect(r() * long, a + r() * size, long * r() * 0.6, 1); }
    g.fillStyle = 'rgba(0,0,0,.85)'; rect(0, a, long, 3);
    if (!upright) rect(r() * long, a, 3, size);
  }
}
function wainscot(g, w, h, r, colour, top = 0.66) {
  const y = h * top;
  g.save(); g.beginPath(); g.rect(0, y, w, h - y); g.clip(); planks(g, w, h, r, colour, 64, true); g.restore();
  g.fillStyle = shade(colour, 1.5); g.fillRect(0, y, w, 9);
  g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(0, y + 9, w, 4);
  g.fillStyle = shade(colour, 0.8); g.fillRect(0, h - 34, w, 34);
  g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(0, h - 36, w, 3);
}
function papered(base, stripe, motif, panel) {
  return (g, w, h, r) => {
    g.save(); g.beginPath(); g.rect(0, 0, w, h * 0.66); g.clip();
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = stripe; g.fillRect(x, 0, 30, h); }
    for (let x = 47; x < w; x += 64) for (let y = 24; y < h; y += 66) {
      g.fillStyle = motif;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.257) * 6, y + Math.sin(k * 1.257) * 6, 5, 3, k * 1.257, 0, 7); g.fill(); }
    }
    g.restore();
    wainscot(g, w, h, r, panel);
  };
}

const WALLS = {
  hall: { rough: 0.72, bump: 2.5, draw: papered('#6d7563', '#5a6250', '#7d4a40', '#4b3626') },
  nursery: { rough: 0.75, bump: 2, draw: papered('#9c8f80', '#8c7a78', '#b58a4a', '#7c7466') },
  ward: { rough: 0.35, bump: 2.5, draw(g, w, h, r) { g.fillStyle = '#a7aea2'; g.fillRect(0, 0, w, h); blocks(g, w, h, r, { colour: '#5f8276', grout: '#23302b', bw: 64, bh: 64, gap: 2, vary: 0.12, from: h * 0.5 }); g.fillStyle = '#22332d'; g.fillRect(0, h * 0.5 - 8, w, 8); } },
  bath: { rough: 0.18, bump: 3, draw(g, w, h, r) { blocks(g, w, h, r, { colour: '#b9bfb4', grout: '#2f2c24', bw: 64, bh: 32, gap: 2, shift: 32, vary: 0.14 }); } },
  library: { rough: 0.45, bump: 3, draw(g, w, h, r) {
    planks(g, w, h, r, '#4a2f1e', 128, true);
    for (let x = 0; x < w; x += 128) for (const [y, l] of [[30, 0.42], [h * 0.52, 0.4]]) {
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5; g.strokeRect(x + 18, y, 92, h * l);
      g.strokeStyle = 'rgba(255,190,130,.16)'; g.lineWidth = 2; g.strokeRect(x + 23, y + 5, 82, h * l - 10);
    }
  } },
  chapel: { rough: 0.85, bump: 4, draw(g, w, h, r) { blocks(g, w, h, r, { colour: '#6b6963', grout: '#1f1d1a', bw: 128, bh: 64, gap: 4, shift: 64, vary: 0.35 }); } },
  kitchen: { rough: 0.5, bump: 2.5, draw(g, w, h, r) { g.fillStyle = '#94834f'; g.fillRect(0, 0, w, h); blocks(g, w, h, r, { colour: '#b0a88c', grout: '#2b2414', bw: 32, bh: 32, gap: 1.5, vary: 0.2, from: h * 0.42 }); g.fillStyle = '#5a2a1e'; g.fillRect(0, h * 0.42 - 10, w, 10); } },
  cellar: { rough: 0.8, bump: 4.5, draw(g, w, h, r) { blocks(g, w, h, r, { colour: '#6e4234', grout: '#241c18', bw: 64, bh: 24, gap: 2.5, shift: 32, vary: 0.45 }); } },
  // the asylum
  corridor: { rough: 0.4, bump: 2, draw(g, w, h, r) { g.fillStyle = '#9aa294'; g.fillRect(0, 0, w, h); g.fillStyle = '#55705f'; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = '#1f2a24'; g.fillRect(0, h * 0.55 - 7, w, 7); g.fillStyle = '#2b2f2b'; g.fillRect(0, h - 26, w, 26); peel(g, w, h, r, 12, '#6d6a60'); } },
  padded: { rough: 0.8, bump: 5, draw(g, w, h, r) {
    g.fillStyle = '#a39a80'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { const s = 64, cx = x * s + s / 2, cy = y * s + s / 2, q = g.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, 44); q.addColorStop(0, '#c9bf9f'); q.addColorStop(0.7, '#978d72'); q.addColorStop(1, '#3a3427'); g.fillStyle = q; g.fillRect(x * s, y * s, s, s); }
    for (let y = 0; y <= 6; y++) for (let x = 0; x <= 8; x++) { g.fillStyle = '#1d1810'; g.beginPath(); g.arc(x * 64, y * 64, 5, 0, 7); g.fill(); }
  } },
  surgery: { rough: 0.14, bump: 2.5, draw: (g, w, h, r) => blocks(g, w, h, r, { colour: '#a9bdb6', grout: '#26332f', bw: 42.66, bh: 42.66, gap: 1.5, vary: 0.1 }) },
  archive: { rough: 0.7, bump: 2, draw: papered('#77705a', '#6e6751', '#5e5640', '#3f3a30') },
  // the catacombs
  tunnel: { rough: 0.95, bump: 6, draw: (g, w, h, r) => rock(g, w, h, r, '#5b5046') },
  ossuary: { rough: 0.75, bump: 4.5, draw(g, w, h, r) {
    g.fillStyle = '#15100c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) {
      const cx = ((x + (y % 2) / 2) * 48) % w, cy = y * 48 + 24, k = 0.75 + r() * 0.35;
      if (y % 4 === 3) { for (let i = 0; i < 3; i++) { g.fillStyle = shade('#a3936f', k - i * 0.1); g.beginPath(); g.arc(cx - 16 + i * 16, cy + (i % 2) * 14 - 6, 8, 0, 7); g.fill(); g.fillStyle = '#241a10'; g.beginPath(); g.arc(cx - 16 + i * 16, cy + (i % 2) * 14 - 6, 3, 0, 7); g.fill(); } continue; }
      g.fillStyle = shade('#a89a78', k); g.beginPath(); g.ellipse(cx, cy - 4, 20, 19, 0, 0, 7); g.fill(); g.fillRect(cx - 11, cy + 8, 22, 13);
      g.fillStyle = '#0c0806'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 8, cy, 5.5, 6.5, s * 0.2, 0, 7); g.fill(); }
      g.beginPath(); g.moveTo(cx, cy + 5); g.lineTo(cx - 3, cy + 11); g.lineTo(cx + 3, cy + 11); g.fill();
      for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 4 - 0.6, cy + 14, 1.3, 7);
    }
  } },
  crypt: { rough: 0.8, bump: 4, draw(g, w, h, r) {
    blocks(g, w, h, r, { colour: '#6a645a', grout: '#1a1713', bw: 128, bh: 48, gap: 3, shift: 64, vary: 0.3 });
    for (const x of [64, 320]) { g.fillStyle = '#080605'; g.beginPath(); g.moveTo(x, 270); g.lineTo(x, 130); g.arc(x + 64, 130, 64, Math.PI, 0); g.lineTo(x + 128, 270); g.fill(); g.strokeStyle = '#8b8375'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#94866a'; g.beginPath(); g.ellipse(x + 34, 252, 17, 15, 0, 0, 7); g.fill(); g.fillRect(x + 48, 252, 70, 8); g.fillRect(x + 52, 240, 60, 6); }
  } },
  flooded: { rough: 0.22, bump: 4.5, draw: (g, w, h, r) => { blocks(g, w, h, r, { colour: '#4a5648', grout: '#121613', bw: 64, bh: 24, gap: 2.5, shift: 32, vary: 0.5 }); blotches(g, w, h, r, 16, '40,70,40', 60, 0.5); } },
  // the funfair
  bigtop: { rough: 0.85, bump: 1.2, draw: (g, w, h, r) => canvasStripes(g, w, h, r, '#8f2320', '#c2b392') },
  sideshow: { rough: 0.85, bump: 1.2, draw(g, w, h, r) {
    canvasStripes(g, w, h, r, '#1f2f5c', '#23376b');
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 13; g.fillStyle = '#c79a3a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, q = k % 2 ? s * 0.42 : s; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  } },
  mirrors: { rough: 0.06, bump: 0.8, draw(g, w, h, r) {
    for (let x = 0; x < w; x += 128) { const q = g.createLinearGradient(x, 0, x + 128, h); q.addColorStop(0, '#5b6a74'); q.addColorStop(0.45, '#c3d0d6'); q.addColorStop(0.55, '#7d8c95'); q.addColorStop(1, '#3a464e'); g.fillStyle = q; g.fillRect(x, 0, 128, h); g.strokeStyle = '#a07a2c'; g.lineWidth = 12; g.strokeRect(x, 0, 128, h); for (let y = 12; y < h; y += 32) { g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }
    cracks(g, w, h, r, 5);
  } },
  backstage: { rough: 0.8, bump: 2.5, draw: (g, w, h, r) => { planks(g, w, h, r, '#6e5638', 85, true); for (let i = 0; i < 4; i++) { const x = r() * (w - 90), y = 40 + r() * 120; g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.2); g.fillStyle = ['#a88f55', '#9c4a34', '#47685f'][i % 3]; g.fillRect(0, 0, 84, 116); g.fillStyle = '#1b120b'; g.font = 'bold 24px serif'; g.textAlign = 'center'; g.fillText(['CLOWN', 'TONIGHT', 'FREAKS', 'GONE'][i], 42, 30, 76); g.beginPath(); g.arc(42, 72, 25, 0, 7); g.fill(); g.restore(); } } },
  midway: { rough: 0.7, bump: 2.5, draw(g, w, h, r) { planks(g, w, h, r, '#a08a5c', 48, true); g.fillStyle = '#7f2a22'; g.fillRect(0, 0, w, 74); for (let x = 0; x < w; x += 64) { g.fillStyle = (x / 64) % 2 ? '#c8b88f' : '#7f2a22'; g.beginPath(); g.arc(x + 32, 74, 32, 0, Math.PI); g.fill(); } } },
  // the garden
  hedge: { rough: 0.9, bump: 5, draw: (g, w, h, r) => leaves(g, w, h, r) },
  roses: { rough: 0.85, bump: 5, draw(g, w, h, r) { leaves(g, w, h, r); for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 8; for (let k = 0; k < 4; k++) { g.fillStyle = shade('#a3182a', 1.1 - k * 0.2); g.beginPath(); g.arc(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, s * (1 - k * 0.22), 0, 7); g.fill(); } } } },
  fountain: { rough: 0.9, bump: 5, draw(g, w, h, r) { leaves(g, w, h, r); g.save(); g.beginPath(); g.rect(0, h * 0.6, w, h); g.clip(); blocks(g, w, h, r, { colour: '#77766c', grout: '#24241f', bw: 85.33, bh: 40, gap: 3, shift: 42, vary: 0.3, from: h * 0.6 }); g.restore(); blotches(g, w, h, r, 10, '40,66,30', 50, 0.6); } },
  graveyard: { rough: 0.6, bump: 4, draw(g, w, h, r) { leaves(g, w, h, r, 0.45); g.fillStyle = '#57554e'; g.fillRect(0, h * 0.78, w, h * 0.22); for (let x = 16; x < w; x += 32) { g.fillStyle = '#0c0d0e'; g.fillRect(x - 3, h * 0.24, 7, h * 0.56); g.beginPath(); g.moveTo(x - 8, h * 0.25); g.lineTo(x, h * 0.15); g.lineTo(x + 8, h * 0.25); g.fill(); } g.fillStyle = '#0c0d0e'; for (const y of [0.32, 0.72]) g.fillRect(0, h * y, w, 7); } },
  glasshouse: { rough: 0.1, bump: 2, draw(g, w, h, r) {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3a5560'); q.addColorStop(1, '#23382f'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    leaves(g, w, h, r, 0.25, 500); g.fillStyle = 'rgba(120,160,165,.28)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4c2b2'; for (let x = 0; x <= w; x += 85.33) g.fillRect(x - 5, 0, 10, h); for (const y of [0, 0.36, 0.7]) g.fillRect(0, h * y, w, 9); g.fillStyle = '#8a8776'; g.fillRect(0, h * 0.72, w, h * 0.28);
  } },
};
const FLOORS = {
  corridor: { rough: 0.24, bump: 1.6, draw(g, w, h) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#6d7468' : '#59615a'; g.fillRect(x * 128, y * 128, 128, 128); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(x * 128, y * 128, 128, 128); } } },
  padded: { rough: 0.85, bump: 4, draw(g, w, h, r) { WALLS.padded.draw(g, w, h, r); g.drawImage(g.canvas, 0, 0, w, 128, 0, 384, w, 128); } },
  surgery: { rough: 0.12, bump: 2, draw(g, w, h, r) { blocks(g, w, h, r, { colour: '#8fa39c', grout: '#222b28', bw: 64, bh: 64, gap: 1.5, vary: 0.1 }); g.fillStyle = '#161a19'; g.beginPath(); g.arc(256, 256, 24, 0, 7); g.fill(); blotches(g, w, h, r, 4, '90,10,6', 70, 0.8); } },
  archive: { rough: 0.6, bump: 3, draw: (g, w, h, r) => { planks(g, w, h, r, '#4c4030', 64); for (let i = 0; i < 26; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); g.fillStyle = shade('#b5aa86', 0.7 + r() * 0.4); g.fillRect(0, 0, 26, 36); g.restore(); } } },
  tunnel: { rough: 0.95, bump: 5, draw(g, w, h, r) { g.fillStyle = '#4a3d30'; g.fillRect(0, 0, w, h); blotches(g, w, h, r, 40, '25,18,10', 60, 0.5); for (let i = 0; i < 260; i++) { g.fillStyle = shade('#6d5f4e', 0.6 + r() * 0.7); g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 9, 2 + r() * 6, r() * 3, 0, 7); g.fill(); } } },
  ossuary: { rough: 0.8, bump: 4, draw(g, w, h, r) { FLOORS.tunnel.draw(g, w, h, r); for (let i = 0; i < 34; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); g.fillStyle = shade('#a99a76', 0.7 + r() * 0.4); g.fillRect(-14, -2, 28, 4); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 14, -2, 3.6, 0, 7); g.arc(s * 14, 2, 3.6, 0, 7); g.fill(); } g.restore(); } } },
  crypt: { rough: 0.6, bump: 4, draw: (g, w, h, r) => { blocks(g, w, h, r, { colour: '#5b564d', grout: '#12100d', bw: 128, bh: 256, gap: 4, vary: 0.35 }); g.fillStyle = 'rgba(15,12,9,.7)'; g.textAlign = 'center'; g.font = '22px serif'; for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { g.fillText('HERE LIES', x * 128 + 64, y * 256 + 80); g.fillText('NOBODY', x * 128 + 64, y * 256 + 112); } } },
  flooded: { rough: 0.03, bump: 0.5, draw(g, w, h, r) { g.fillStyle = '#10140f'; g.fillRect(0, 0, w, h); blotches(g, w, h, r, 20, '40,52,34', 90, 0.4); } },
  bigtop: { rough: 0.95, bump: 3, draw: (g, w, h, r) => sawdust(g, w, h, r, '#7d6440') }, sideshow: { rough: 0.95, bump: 3, draw: (g, w, h, r) => sawdust(g, w, h, r, '#6a5a44') },
  midway: { rough: 0.7, bump: 3, draw: (g, w, h, r) => { sawdust(g, w, h, r, '#5b4c38'); for (let i = 0; i < 30; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); g.fillStyle = ['#b9a14a', '#a3423a', '#5a7f9a'][i % 3]; g.fillRect(0, 0, 9, 17); g.restore(); } } },
  mirrors: { rough: 0.08, bump: 1, draw(g, w, h) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#8e2a3a' : '#17161a'; g.beginPath(); g.moveTo(x * 128 + 64, y * 128); g.lineTo(x * 128 + 128, y * 128 + 64); g.lineTo(x * 128 + 64, y * 128 + 128); g.lineTo(x * 128, y * 128 + 64); g.fill(); g.fillStyle = (x + y) % 2 ? '#17161a' : '#b9ae96'; g.beginPath(); g.arc(x * 128 + 64, y * 128 + 64, 17, 0, 7); g.fill(); } } },
  backstage: { rough: 0.7, bump: 3, draw: (g, w, h, r) => planks(g, w, h, r, '#5f4a30', 85) },
  hedge: { rough: 0.95, bump: 4, draw: (g, w, h, r) => gravel(g, w, h, r) },
  roses: { rough: 0.95, bump: 4, draw: (g, w, h, r) => { grass(g, w, h, r); for (let i = 0; i < 70; i++) { g.fillStyle = shade('#a3182a', 0.6 + r() * 0.6); g.beginPath(); g.ellipse(r() * w, r() * h, 5, 3, r() * 3, 0, 7); g.fill(); } } },
  graveyard: { rough: 0.95, bump: 4, draw: (g, w, h, r) => grass(g, w, h, r) },
  fountain: { rough: 0.4, bump: 4, draw: (g, w, h, r) => { blocks(g, w, h, r, { colour: '#6f6e66', grout: '#1f2a18', bw: 128, bh: 128, gap: 5, shift: 64, vary: 0.3 }); blotches(g, w, h, r, 14, '40,62,28', 50, 0.6); } },
  glasshouse: { rough: 0.35, bump: 3, draw: (g, w, h, r) => blocks(g, w, h, r, { colour: '#8a6650', grout: '#2c1f17', bw: 64, bh: 64, gap: 3, vary: 0.35 }) },
  hall: { rough: 0.55, bump: 3, draw: (g, w, h, r) => planks(g, w, h, r, '#58432f', 64) },
  nursery: { rough: 0.6, bump: 2.5, draw: (g, w, h, r) => planks(g, w, h, r, '#6d5338', 64) },
  ward: { rough: 0.3, bump: 2, draw: (g, w, h, r) => blocks(g, w, h, r, { colour: '#7d8579', grout: '#252822', bw: 128, bh: 128, gap: 1.5, vary: 0.15 }) },
  bath: { rough: 0.16, bump: 3, draw: (g, w, h, r) => blocks(g, w, h, r, { colour: '#8d938c', grout: '#1e1d18', bw: 32, bh: 32, gap: 1.5, vary: 0.25 }) },
  library: { rough: 0.9, bump: 1.5, draw(g, w, h, r) { g.fillStyle = '#4b1b1c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(200,110,70,.12)'; g.fillRect(r() * w, r() * h, 2, 5); } g.strokeStyle = '#7d5a2c'; g.lineWidth = 7; g.strokeRect(26, 26, w - 52, h - 52); g.lineWidth = 2; g.strokeRect(42, 42, w - 84, h - 84); } },
  chapel: { rough: 0.5, bump: 4, draw: (g, w, h, r) => blocks(g, w, h, r, { colour: '#5e5c57', grout: '#161513', bw: 128, bh: 128, gap: 4, shift: 64, vary: 0.4 }) },
  kitchen: { rough: 0.22, bump: 2, draw(g, w, h) { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#a39b84' : '#2b2a29'; g.fillRect((x * w) / 8, (y * h) / 8, w / 8, h / 8); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect((x * w) / 8, (y * h) / 8, w / 8, h / 8); } } },
  cellar: { rough: 0.65, bump: 3, draw(g, w, h, r) { g.fillStyle = '#4d4a45'; g.fillRect(0, 0, w, h); cracks(g, w, h, r, 8); } },
};

function peel(g, w, h, r, n, under) {
  for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h; g.fillStyle = under; g.beginPath(); for (let k = 0; k < 9; k++) g.lineTo(x + Math.cos(k * 0.7) * (8 + r() * 26), y + Math.sin(k * 0.7) * (6 + r() * 20)); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.closePath(); g.stroke(); }
}
function rock(g, w, h, r, colour) {
  g.fillStyle = shade(colour, 0.6); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const x = r() * w, y = r() * h, s = 18 + r() * 46;
    for (const dx of [0, w, -w]) { g.fillStyle = shade(colour, 0.65 + ((i * 7) % 11) / 16); g.beginPath(); for (let k = 0; k < 7; k++) g.lineTo(x + dx + Math.cos(k * 0.9 + i) * s * (0.7 + ((k * i) % 5) / 12), y + Math.sin(k * 0.9 + i) * s * 0.6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.closePath(); g.stroke(); }
  }
}
function canvasStripes(g, w, h, r, a, b) {
  for (let x = 0; x < w; x += 64) { const q = g.createLinearGradient(x, 0, x + 64, 0), c = (x / 64) % 2 ? a : b; q.addColorStop(0, shade(c, 0.6)); q.addColorStop(0.5, c); q.addColorStop(1, shade(c, 0.62)); g.fillStyle = q; g.fillRect(x, 0, 64, h); }
  for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, r() * h, w, 1); }
  for (let i = 0; i < 3; i++) { const x = r() * w, y = h * 0.3 + r() * h * 0.5; g.fillStyle = '#060404'; g.beginPath(); g.ellipse(x, y, 3 + r() * 6, 20 + r() * 40, r() - 0.5, 0, 7); g.fill(); }
}
function leaves(g, w, h, r, light = 0.9, n = 5200) {
  if (n > 1000) { g.fillStyle = '#0a110a'; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, k = light * (0.45 + (i / n) * 0.8) * (0.7 + r() * 0.5), s = 4 + r() * 6; g.fillStyle = shade(r() < 0.12 ? '#6b6a34' : '#40613a', k); const a = r() * 6.3; g.beginPath(); g.ellipse(x, y, s, s * 0.45, a, 0, 7); g.fill(); }
}
function grass(g, w, h, r) {
  g.fillStyle = '#1b2615'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, r, 16, '50,38,20', 60, 0.5);
  for (let i = 0; i < 9000; i++) { g.strokeStyle = shade(r() < 0.2 ? '#6d6a3a' : '#48683a', 0.5 + r() * 0.8); g.lineWidth = 1.3; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 9, y - 4 - r() * 9); g.stroke(); }
}
function gravel(g, w, h, r) {
  g.fillStyle = '#4b473d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7000; i++) { g.fillStyle = shade('#8a8371', 0.45 + r() * 0.75); g.beginPath(); g.ellipse(r() * w, r() * h, 1.5 + r() * 4, 1.5 + r() * 3, r() * 3, 0, 7); g.fill(); }
  blotches(g, w, h, r, 9, '30,42,20', 60, 0.5);
}
function sawdust(g, w, h, r, colour) {
  g.fillStyle = colour; g.fillRect(0, 0, w, h);
  blotches(g, w, h, r, 26, '40,26,12', 70, 0.35);
  for (let i = 0; i < 9000; i++) { g.fillStyle = shade(colour, 0.55 + r() * 0.95); g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2); }
}

function surface(kind, name) {
  const spec = (kind === 'wall' ? WALLS : FLOORS)[name];
  return mat('#ffffff', () => {
    const r = rng(name.length * 131 + name.charCodeAt(0)), w = 512, h = kind === 'wall' ? 384 : 512;
    const paint = canvas(w, h, (g) => {
      spec.draw(g, w, h, r);
      grit(g, w, h, r, 2200);
      if (kind === 'wall') { drips(g, w, h, r, 16); if (name !== 'library') cracks(g, w, h, r, 3); }
    });
    const normal = tiled(bumps(paint, spec.bump));
    const g = paint.getContext('2d'); // stains are flat, so they go on after the bumps
    blotches(g, w, h, r, 18, '30,20,8', 80);
    blotches(g, w, h, r, 3, '70,8,4', 40, 0.4);
    // Green is roughness: the dark patches are wet.
    const wet = canvas(256, 256, (q) => {
      const v = Math.round(spec.rough * 255);
      q.fillStyle = `rgb(${v},${v},0)`; q.fillRect(0, 0, 256, 256);
      blotches(q, 256, 256, r, kind === 'wall' ? 6 : 11, '10,10,0', kind === 'wall' ? 26 : 44, 0.8);
    });
    return { map: tiled(paint, true), normalMap: normal, roughnessMap: tiled(wet), roughness: 1, vertexColors: true };
  }, `${kind}-${name}`);
}
export const wallMat = (theme) => surface('wall', theme);
export const floorMat = (theme) => surface('floor', theme);
// What the edges, frames and wall ends of a place are made of.
export const trim = ([colour, kind]) => {
  if (kind === 'wood') return wood(colour);
  if (kind === 'hedge') return mat('#ffffff', () => { const c = canvas(256, 256, (g, w, h) => leaves(g, w, h, rng(3), 0.9, 1600)); return { map: tiled(c, true), normalMap: tiled(bumps(c, 5)), roughness: 0.95 }; }, 'hedge-trim');
  if (kind === 'stripe') return mat('#ffffff', () => { const c = canvas(256, 256, (g, w, h) => { g.fillStyle = '#c2b392'; g.fillRect(0, 0, w, h); g.strokeStyle = colour; g.lineWidth = 34; for (let i = -4; i < 9; i++) { g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + 128, 0); g.stroke(); } grit(g, w, h, rng(4), 1500); }); return { map: tiled(c, true), roughness: 0.6 }; }, 'stripe-trim');
  return mat('#ffffff', () => { const c = canvas(256, 256, (g, w, h) => { if (kind === 'rock') rock(g, w, h, rng(6), colour); else { g.fillStyle = colour; g.fillRect(0, 0, w, h); cracks(g, w, h, rng(6), 3); grit(g, w, h, rng(6), 1500); } }); return { map: tiled(c, true), normalMap: tiled(bumps(c, kind === 'rock' ? 5 : 1.5)), roughness: 0.85 }; }, `${kind}-trim`);
};
export const rockRoof = () => mat('#ffffff', () => { const c = canvas(512, 512, (g, w, h) => rock(g, w, h, rng(9), '#443b32')); return { map: tiled(c, true), normalMap: tiled(bumps(c, 6)), roughness: 1, vertexColors: true }; }, 'rock-roof');
export const tentRoof = () => mat('#ffffff', () => { const c = canvas(512, 512, (g, w, h) => canvasStripes(g, w, h, rng(9), '#5f1a1a', '#8a7d62')); return { map: tiled(c, true), normalMap: tiled(bumps(c, 1.5)), roughness: 0.9, vertexColors: true }; }, 'tent-roof');

export const halo = () => picture(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 62); q.addColorStop(0, '#ffffff'); q.addColorStop(0.25, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
export const eyechart = () => picture(192, 256, (g, w, h) => {
  g.fillStyle = '#bdb79f'; g.fillRect(0, 0, w, h); blotches(g, w, h, rng(2), 9, '80,60,20', 60);
  g.fillStyle = '#14110d'; g.textAlign = 'center';
  ['E', 'S H', 'E I S', 'B E H I', 'N D Y O U'].forEach((line, i) => { g.font = `bold ${[78, 54, 38, 27, 20][i]}px serif`; g.fillText(line, w / 2, [72, 124, 164, 196, 222][i]); });
});
export const doodles = () => picture(512, 320, (g, w, h) => {
  const r = rng(31);
  g.strokeStyle = 'rgba(25,18,14,.85)'; g.lineWidth = 4;
  for (let i = 0; i < 9; i++) { const x = 40 + r() * 430, y = 40 + r() * 200, s = 14 + r() * 22; g.beginPath(); g.arc(x, y, s, 0, 7); g.moveTo(x, y + s); g.lineTo(x, y + s * 3); g.moveTo(x - s, y + s * 3.8); g.lineTo(x, y + s * 3); g.lineTo(x + s, y + s * 3.8); g.moveTo(x - s * 1.4, y + s * 1.3); g.lineTo(x + s * 1.4, y + s * 1.8); g.stroke(); g.fillStyle = 'rgba(25,18,14,.85)'; for (const k of [-1, 1]) g.fillRect(x + k * s * 0.4 - 2, y - 4, 5, 5); }
  g.strokeStyle = 'rgba(130,8,6,.9)'; g.beginPath(); g.arc(256, 110, 62, 0, 7); g.moveTo(256, 172); g.lineTo(256, 310); g.moveTo(150, 60); g.lineTo(256, 210); g.lineTo(362, 60); g.stroke();
  for (let i = 0; i < 40; i++) g.fillRect(20 + i * 12, 296, 2, 16);
});

// Night sky for places without a roof: moon, stars, torn cloud and bare trees all round.
export const sky = () => picture(2048, 512, (g, w, h) => {
  const r = rng(17), q = g.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, '#0a1122'); q.addColorStop(0.75, '#1a2740'); q.addColorStop(1, '#2c3a4c');
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(220,230,255,${r() * 0.7})`; g.fillRect(r() * w, r() * h * 0.7, 1.5, 1.5); }
  const halo = g.createRadialGradient(1300, 150, 20, 1300, 150, 190); halo.addColorStop(0, 'rgba(210,225,255,.6)'); halo.addColorStop(1, 'rgba(210,225,255,0)'); g.fillStyle = halo; g.fillRect(1080, 0, 440, 380);
  g.fillStyle = '#e8ecf4'; g.beginPath(); g.arc(1300, 150, 34, 0, 7); g.fill(); g.fillStyle = 'rgba(120,130,150,.5)'; for (const [x, y, s] of [[1290, 140, 9], [1312, 160, 7], [1300, 168, 5]]) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) blotches(g, w, h * 0.7, r, 1, '14,20,32', 200, 0.7);
  g.strokeStyle = '#04060a';
  const branch = (x, y, a, l, t) => { if (t < 0.8) return; const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); for (const s of [-1, 1]) branch(nx, ny, a + s * (0.25 + r() * 0.4), l * (0.66 + r() * 0.16), t * 0.62); };
  for (let i = 0; i < 30; i++) branch(i * 70 + r() * 40, h, -Math.PI / 2 + (r() - 0.5) * 0.3, 40 + r() * 40, 9 + r() * 6);
  g.fillStyle = '#04060a'; g.fillRect(0, h - 26, w, 26);
});

export const ceilingMat = () => mat('#ffffff', () => {
  const r = rng(5), c = canvas(512, 512, (g, w, h) => { g.fillStyle = '#6b6961'; g.fillRect(0, 0, w, h); grit(g, w, h, r, 3500); cracks(g, w, h, r, 9); });
  const n = tiled(bumps(c, 1.4));
  blotches(c.getContext('2d'), 512, 512, r, 16, '40,26,10', 90, 0.4);
  return { map: tiled(c, true), normalMap: n, roughness: 0.95, vertexColors: true };
}, 'ceiling');

let grainMaps;
function grain() {
  if (!grainMaps) {
    const c = canvas(256, 256, (g, w, h) => {
      const r = rng(8);
      g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.16})`; g.fillRect(r() * w, 0, 1 + r() * 2, h); }
      blotches(g, w, h, r, 9, '0,0,0', 40);
    });
    grainMaps = { map: tiled(c, true), normalMap: tiled(bumps(c, 0.8)), roughness: 0.55 };
  }
  return grainMaps;
}

export const skin = (color) => mat(color, () => {
  const r = rng(13), c = canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#d2cbbc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,45,85,.55)';
    for (let i = 0; i < 40; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) g.lineTo(x += (r() - 0.5) * 26, y += (r() - 0.3) * 20); g.stroke(); }
    grit(g, w, h, r, 1400);
  });
  const n = tiled(bumps(c, 1.5));
  blotches(c.getContext('2d'), 256, 256, r, 26, '70,45,70', 40);
  blotches(c.getContext('2d'), 256, 256, r, 9, '95,20,15', 26);
  return { map: tiled(c, true), normalMap: n, roughness: 0.42 };
}, 'skin');

export const writing = (r, text) => picture(512, 256, (g, w, h) => {
  const lines = [];
  if (text.includes('\n')) lines.push(...text.split('\n'));
  else for (const word of text.split(' ')) {
    if (lines.length && (lines.at(-1) + word).length < 13) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  const size = Math.min(84, 220 / lines.length);
  g.textAlign = 'center';
  lines.forEach((line, i) => {
    g.font = `bold ${size}px "Chalkduster","Segoe Print","Comic Sans MS",cursive`;
    g.fillStyle = 'rgba(130,8,6,.94)';
    g.save();
    g.translate(w / 2 + (r() - 0.5) * 30, 14 + size * (i + 0.8));
    g.rotate((r() - 0.5) * 0.12);
    g.fillText(line, 0, 0, w - 40);
    g.restore();
    for (let k = 0; k < 7; k++) g.fillRect(60 + r() * (w - 120), 14 + size * (i + 0.6), 2 + r() * 3, 15 + r() * 70);
  });
});

export const plate = (text) => picture(256, 96, (g, w, h) => {
  g.fillStyle = '#8a7440'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, rng(text.length), 9, '20,14,4', 40);
  g.strokeStyle = '#2a2008'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#1c1405'; g.font = 'bold 54px serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 67);
});

// The same sitter twice: once as painted, once as seen from the corner of your eye.
export const portrait = (r, wrong) => picture(256, 320, (g, w, h) => {
  const tone = r();
  g.fillStyle = '#1c130c'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, r, 10, '90,64,24', 110);
  g.fillStyle = tone < 0.5 ? '#1b1416' : '#20231a'; g.beginPath(); g.ellipse(128, 322, 104, 98, 0, 0, 7); g.fill();
  g.fillStyle = '#8f8468'; g.beginPath(); g.moveTo(104, 226); g.lineTo(152, 226); g.lineTo(128, 276); g.fill();
  g.fillStyle = wrong ? '#b9b3a4' : ['#a58a6c', '#94775c', '#b39a80'][Math.floor(tone * 3)];
  g.beginPath(); g.ellipse(128, 150, 54, wrong ? 94 : 72, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(158, 156, 30, 66, 0, 0, 7); g.fill();
  g.fillStyle = tone < 0.5 ? '#0a0605' : '#2e2118'; g.beginPath(); g.ellipse(128, 84, 62, 34, 0, 0, 7); g.fill();
  if (tone > 0.4) { g.fillRect(66, 84, 18, 110); g.fillRect(172, 84, 18, 110); }
  for (const s of [-1, 1]) {
    g.fillStyle = '#050202'; g.beginPath(); g.ellipse(128 + s * 22, 138, wrong ? 18 : 9, wrong ? 25 : 5, 0, 0, 7); g.fill();
    if (wrong) { g.fillStyle = '#fff'; g.beginPath(); g.arc(128 + s * 22, 138, 3, 0, 7); g.fill(); }
    else { g.strokeStyle = '#2a1a10'; g.lineWidth = 4; g.beginPath(); g.moveTo(112 + s * 22, 124); g.lineTo(144 + s * 22, 124); g.stroke(); }
  }
  g.strokeStyle = 'rgba(60,30,20,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 140); g.lineTo(122, 168); g.lineTo(132, 170); g.stroke();
  g.fillStyle = wrong ? '#050101' : '#5b2f25';
  g.beginPath(); g.ellipse(128, wrong ? 206 : 188, wrong ? 29 : 17, wrong ? 38 : 4, 0, 0, 7); g.fill();
  cracks(g, w, h, r, 4);
  g.strokeStyle = '#6e5024'; g.lineWidth = 24; g.strokeRect(0, 0, w, h);
  g.strokeStyle = '#2f2009'; g.lineWidth = 3; g.strokeRect(13, 13, w - 26, h - 26);
});

// Night through a barred window. `figure`: somebody is out there.
export const windowPane = (figure) => picture(256, 320, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#26364f'); sky.addColorStop(1, '#0c1420');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rng(21);
  g.strokeStyle = '#05080c';
  for (let i = 0; i < 5; i++) { let x = 20 + i * 55, y = h; g.lineWidth = 11; for (let j = 0; j < 7; j++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x += (r() - 0.5) * 50, y -= 26 + r() * 20); g.stroke(); g.lineWidth *= 0.74; } }
  if (figure) { g.fillStyle = '#010203'; g.beginPath(); g.ellipse(128, 130, 30, 44, 0.15, 0, 7); g.fill(); g.beginPath(); g.moveTo(108, 160); g.lineTo(60, h); g.lineTo(196, h); g.lineTo(148, 160); g.fill(); g.lineWidth = 9; g.strokeStyle = '#010203'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 24, 190); g.lineTo(128 + s * 84, 150); g.lineTo(128 + s * 92, 74); g.stroke(); } }
  g.strokeStyle = 'rgba(190,215,255,.25)'; g.lineWidth = 1.5;
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 12 + r() * 26); g.stroke(); }
  g.fillStyle = '#17110c'; g.fillRect(0, h / 2 - 5, w, 10); g.fillRect(w / 2 - 5, 0, 10, h);
  g.strokeStyle = '#17110c'; g.lineWidth = 22; g.strokeRect(0, 0, w, h);
});

// What a cheap torch really throws: rings, a hot middle and a scratch.
export const cookie = () => {
  const t = new THREE.CanvasTexture(canvas(256, 256, (g, w, h) => {
    const m = w / 2, grad = g.createRadialGradient(m, m, 0, m, m, m);
    for (const [at, v] of [[0, 255], [0.2, 240], [0.27, 205], [0.36, 218], [0.5, 165], [0.58, 178], [0.75, 112], [0.9, 50], [1, 0]]) grad.addColorStop(at, `rgb(${v},${v},${v})`);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 2; g.beginPath(); g.moveTo(90, 60); g.lineTo(130, 190); g.stroke();
  }));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// 一张祝福卡（1080×1350）：上面是字，下面是一朵奇葩。p=0 是睡着的花苞，p=1 花开、字落定。
const INK = '#1B1410';
export const BGS = ['#FFD21F', '#FF8FB1', '#7ED9A6', '#FF9A4D', '#8FD3F0'];
const PETALS = [['#E6206A', '#FFFFFF'], ['#1F5FD0', '#FFD21F'], ['#E3291F', '#FFD21F'], ['#D81B60', '#FF9A4D'], ['#E3291F', '#FFFFFF']];
const FACES = ['#FFFFFF', '#FFF0B8', '#BFF0D0', '#FFE14D', '#FFC9D6'];

export const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export function makeFlower(seed) {
  const r = rng(seed), pick = (n) => Math.floor(r() * n);
  const bg = seed % BGS.length;
  return { bg: BGS[bg], pet: PETALS[bg], n: 5 + pick(8), shape: pick(6), mark: pick(3), alt: r() < 0.5, face: FACES[pick(FACES.length)] , eyes: pick(7), mouth: pick(5), hat: pick(5), size: lerp(0.92, 1.1, r()), lean: lerp(-0.12, 0.12, r()) };
}

// ---- 排字：标点处优先换行，长句按词均分，不留孤字 ----
const seg = globalThis.Intl?.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
function words(s) {
  const out = [];
  for (const m of s.matchAll(/[\w+.:]+|[^\w+.:]+/g)) {
    if (/^\w/.test(m[0]) || !seg) { out.push(...(/^\w/.test(m[0]) ? [m[0]] : [...m[0]])); continue; }
    for (const w of seg.segment(m[0])) out.push(w.segment);
  }
  // 标点贴住前一个词，开引号贴住后一个词
  const res = [];
  for (const w of out) {
    if (res.length && (/^[，。；：、！？…”」\s]/.test(w) || /[“「]$/.test(res.at(-1)))) res[res.length - 1] += w; else res.push(w);
  }
  return res;
}
function wrap(g, text, w) {
  const lines = [];
  for (const raw of text.match(/[^，。；：！？]+[，。；：！？”」]*/g)) {
    const cl = raw.replaceAll('|', '');
    if (cl !== raw && g.measureText(cl.trim()).width > w) { lines.push(...raw.split('|').map((x) => x.trim())); continue; }
    const total = g.measureText(cl.trim()).width;
    const prev = lines.at(-1);
    if (prev && g.measureText(prev + cl).width <= w && [...prev].length + [...cl].length <= 9) { lines[lines.length - 1] = prev + cl; continue; }
    const k = Math.ceil(total / w);
    if (k <= 1) { lines.push(cl.trim()); continue; }
    let cur = ''; const goal = total / k;
    for (const wd of words(cl.trim())) {
      const n = g.measureText(cur + wd).width;
      if (cur && (n > w || (n > goal && n - goal > goal - g.measureText(cur).width))) { lines.push(cur.trim()); cur = wd; } else cur += wd;
    }
    lines.push(cur.trim());
  }
  return lines;
}
const font = (s) => `900 ${s}px Hei,"PingFang SC","PingFang TC","Noto Sans CJK SC",sans-serif`;
const cache = new Map();
const whole = (g, text, w) => text.match(/[^，。；：！？]+[，。；：！？”」]*/g).flatMap((c) => c.split('|')).some((c) => g.measureText(c.trim()).width > w);
function fit(g, text, w, h, max) {
  const key = [text, w, h, max].join('|');
  if (cache.has(key)) return cache.get(key);
  let res;
  // 先找不切断分句的最大字号，小于 88 才肯切
  for (let s = max; s >= 88; s -= 4) {
    g.font = font(s);
    const L = wrap(g, text, w);
    if (L.length * s * 1.22 <= h && !whole(g, text, w)) { res = { s, L, h: L.length * s * 1.22 }; cache.set(key, res); return res; }
  }
  for (let s = max; s >= 48; s -= 4) {
    g.font = font(s);
    const L = wrap(g, text, w);
    res = { s, L, h: L.length * s * 1.22 };
    const bad = L.some((l) => g.measureText(l).width > w + 1 || [...l.replace(/[，。；：、！？…“”「」]/g, '')].length < 2);
    if (res.h <= h && (!bad || s <= 64)) break;
  }
  cache.set(key, res);
  return res;
}
function put(g, f, x, y) { g.font = font(f.s); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; f.L.forEach((l, i) => g.fillText(l, x, y + f.s * 0.94 + i * f.s * 1.22)); }

// ---- 花 ----
const line = (g, w = 11) => { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
function petal(g, shape, a, b, w) {
  g.beginPath();
  if (shape === 0) { g.moveTo(a, 0); g.bezierCurveTo(a + 10, -w, b, -w * 1.15, b, 0); g.bezierCurveTo(b, w * 1.15, a + 10, w, a, 0); }
  else if (shape === 1) { g.moveTo(a, 0); g.quadraticCurveTo((a + b) / 2, -w * 1.7, b + 22, 0); g.quadraticCurveTo((a + b) / 2, w * 1.7, a, 0); }
  else if (shape === 2) { g.moveTo(a, 0); g.bezierCurveTo(a + 20, -w * 1.2, b + 14, -w * 1.5, b - 26, 0); g.bezierCurveTo(b + 14, w * 1.5, a + 20, w * 1.2, a, 0); }
  else if (shape === 3) { g.moveTo(a, -w * 0.35); g.lineTo(b - 16, -w); for (let i = 0; i < 3; i++) g.quadraticCurveTo(b + 26, -w + (i + 0.5) * w * 0.667, b - 12, -w + (i + 1) * w * 0.667); g.lineTo(a, w * 0.35); }
  else if (shape === 4) { g.moveTo(a, -14); g.lineTo(b - 58, -14); g.arc(b - 26, 0, 40, -2.75, 2.75); g.lineTo(a, 14); }
  else { g.moveTo(a, -w * 0.3); g.bezierCurveTo(lerp(a, b, 0.5), -w * 1.5, lerp(a, b, 0.55), w * 0.1, b + 16, -w * 0.75); g.bezierCurveTo(b + 10, w * 0.9, lerp(a, b, 0.5), w * 1.3, a, w * 0.3); }
  g.closePath();
}
function face(g, f, glad, t) {
  const R = 122;
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = f.face; g.fill(); line(g, 12);
  const dot = (x, y, r, c = INK) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
  if (glad < 0.45) {   // 还没醒
    for (const s of [-1, 1]) { dot(s * 78, 28, 17, '#FF7F8E'); g.beginPath(); g.arc(s * 44, -24, 24, Math.PI * 0.08, Math.PI * 0.92); line(g, 12); }
    g.beginPath(); g.arc(0, 34, 24, Math.PI * 0.15, Math.PI * 0.85); line(g, 11);
    return;
  }
  if (f.eyes < 5) for (const s of [-1, 1]) dot(s * 78, 28, 17, '#FF7F8E');
  const bob = Math.sin(t * 2.2) * 5;
  const eye = (x, y, r, px, py) => { dot(x, y, r, '#fff'); line(g, 8); dot(x + px, y + py, r * 0.45); dot(x + px - r * 0.15, y + py - r * 0.18, r * 0.14, '#fff'); };
  const e = f.eyes;
  if (e === 0) { eye(-42, -26, 34, 6 + bob, 6); eye(46, -30, 22, bob * 0.6, -4); }
  if (e === 1) for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 44, -14, 24, Math.PI * 1.08, Math.PI * 1.92); line(g, 12); }
  if (e === 2) for (const s of [-1, 1]) { g.save(); g.translate(s * 46, -24); g.rotate(bob * 0.03); g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 14 : 34, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = '#FFD21F'; g.fill(); line(g, 8); g.restore(); }
  if (e === 3) eye(0, -28, 48, bob * 1.6, 4);
  if (e === 4) { eye(-36, -26, 32, 13, 4); eye(36, -26, 32, -13, 4); }
  if (e === 5) { eye(-58, -16, 24, bob * 0.8, 3); eye(0, -48, 24, bob * 0.8, 3); eye(58, -16, 24, bob * 0.8, 3); }
  if (e === 6) { g.beginPath(); g.moveTo(-104, -44); g.lineTo(104, -44); line(g, 12); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 10, -44); g.lineTo(s * 96, -44); g.quadraticCurveTo(s * 94, 14, s * 52, 14); g.quadraticCurveTo(s * 12, 12, s * 10, -44); g.fillStyle = INK; g.fill(); g.beginPath(); g.moveTo(s * 52 - 22, -32); g.lineTo(s * 52 - 34, -8); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); } }
  const m = f.mouth;
  if (m === 0) { g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(0, 42, 52, 30); g.quadraticCurveTo(46, 100, 0, 100); g.quadraticCurveTo(-46, 100, -52, 30); g.fillStyle = '#7A0F1E'; g.fill(); g.save(); g.clip(); dot(0, 104, 30, '#FF6F7F'); g.restore(); g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(0, 42, 52, 30); g.quadraticCurveTo(46, 100, 0, 100); g.quadraticCurveTo(-46, 100, -52, 30); line(g, 9); }
  if (m === 1) { g.beginPath(); g.moveTo(-56, 34); g.lineTo(56, 34); g.quadraticCurveTo(48, 86, 0, 86); g.quadraticCurveTo(-48, 86, -56, 34); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.fillStyle = '#FFC400'; g.fillRect(8, 30, 26, 60); g.restore(); line(g, 9); for (const x of [-22, 8, 34]) { g.beginPath(); g.moveTo(x, 36); g.lineTo(x, 80); line(g, 6); } }
  if (m === 2) { g.beginPath(); g.moveTo(-40, 56); g.quadraticCurveTo(20, 78, 58, 30); line(g, 11); }
  if (m === 3) { g.beginPath(); g.moveTo(2, 56); g.lineTo(4, 88); g.arc(24, 90, 20, Math.PI, 0, true); g.lineTo(44, 48); g.closePath(); g.fillStyle = '#FF6F7F'; g.fill(); line(g, 8); g.beginPath(); g.moveTo(-54, 38); g.quadraticCurveTo(0, 76, 56, 38); line(g, 11); }
  if (m === 4) { g.beginPath(); g.moveTo(-50, 42); g.quadraticCurveTo(-25, 76, 0, 48); g.quadraticCurveTo(25, 76, 50, 42); line(g, 11); }
}
function flower(g, f, p, t) {
  const glad = clamp(p * 1.6), o = p >= 1 ? 1 : back(p);
  const sway = Math.sin(t * 1.7) * 0.05 * (0.4 + p);
  const hx = 700 + sway * 160, hy = lerp(1190, 1062, o);
  const green = '#12935B';
  // 茎
  const stem = () => { g.beginPath(); g.moveTo(600, 1400); g.bezierCurveTo(560, 1240, 640, 1200, hx, hy); };
  g.lineCap = 'round'; stem(); g.lineWidth = 50; g.strokeStyle = INK; g.stroke(); stem(); g.lineWidth = 28; g.strokeStyle = green; g.stroke();
  // 叶子当手
  for (const s of [-1, 1]) {
    g.save(); g.translate(600, 1318); g.scale(s, 1); g.rotate(lerp(0.5, -0.5 + Math.sin(t * 5 + s) * 0.09, o));
    g.beginPath(); g.moveTo(8, 0); g.bezierCurveTo(50, -74, 150, -70, 196, -8); g.bezierCurveTo(140, 44, 60, 40, 8, 0); g.fillStyle = green; g.fill(); line(g, 11);
    g.beginPath(); g.moveTo(40, -8); g.lineTo(150, -14); line(g, 7); g.restore();
  }
  g.save(); g.translate(hx, hy); g.rotate(f.lean + sway); g.scale(lerp(0.7, f.size, o), lerp(0.7, f.size, o));
  const w = Math.min(74, 640 / f.n), len = lerp(140, 236, o);
  const back_ = f.n > 8 ? 2 : 1;
  for (let k = back_ - 1; k >= 0; k--) for (let i = 0; i < f.n; i++) {
    const a = ((i + k * 0.5) / f.n) * Math.PI * 2 - Math.PI / 2;
    g.save(); g.rotate(a); petal(g, f.shape, 96, len + k * 22, w);
    const c = f.alt && (i + k) % 2 ? f.pet[1] : f.pet[0];
    g.fillStyle = c; g.fill(); line(g);
    if (glad > 0.5 && f.shape !== 4) {
      g.fillStyle = g.strokeStyle = c === f.pet[0] ? f.pet[1] : f.pet[0];
      if (f.mark === 1) { g.beginPath(); g.arc(len - 46, 0, Math.min(15, w * 0.3), 0, 7); g.fill(); }
      if (f.mark === 2) { g.lineWidth = 9; g.beginPath(); g.moveTo(136, 0); g.lineTo(len - 44, 0); g.stroke(); }
    }
    g.restore();
  }
  face(g, f, glad, t);
  if (glad > 0.45 && f.hat === 1) { g.save(); g.rotate(0.24); g.beginPath(); g.moveTo(-58, -104); g.lineTo(4, -262); g.lineTo(62, -104); g.quadraticCurveTo(0, -84, -58, -104); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.fillStyle = f.pet[0]; for (const y of [-240, -180, -120]) g.fillRect(-80, y, 160, 28); g.restore(); line(g); g.beginPath(); g.arc(4, -266, 20, 0, 7); g.fillStyle = '#FFD21F'; g.fill(); line(g, 9); g.restore(); }
  if (glad > 0.45 && f.hat === 2) for (const a of [-0.35, 0, 0.35]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -118); g.quadraticCurveTo(a * 60, -150, a * 90, -176); line(g, 9); g.restore(); }
  g.restore();
}

export function drawCard(g, c, p, t) {
  const f = makeFlower(c.seed), W = 1080, H = 1350, X = 72, w = W - X * 2;
  g.globalAlpha = 1; g.fillStyle = f.bg; g.fillRect(0, 0, W, H);
  flower(g, f, p, t);
  g.fillStyle = INK;
  let y = 64;
  if (c.name) { put(g, fit(g, c.name + '：', w, 90, 64), X, y); y += 92; }
  const s = clamp(p / 0.45), z = lerp(1.2, 1, 1 - (1 - s) ** 3);
  g.save(); g.globalAlpha = clamp(s * 2.5); g.translate(X, y + 14); g.scale(z, z); put(g, fit(g, c.a, w, 790 - y, 132), 0, 0); g.restore();
  g.textAlign = 'left'; g.font = font(100); g.fillText('2027', X, 1226); g.font = font(56); g.fillText(c.happy, X, 1296);
}

// 一张祝福卡（1080×1620）：上面是字，下面是一朵怪花。p=0 是睡着的花苞，p=1 花开、字落定。
export const NAME = '一花一愿';   // 叫什么名字只改这里：网页、小红书、小站、封面都跟着变
const INK = '#1B1410';
export const BGS = ['#FFD21F', '#FF8FB1', '#7ED9A6', '#FF9A4D', '#8FD3F0'];
const PETALS = [['#E6206A', '#FFFFFF'], ['#1F5FD0', '#FFD21F'], ['#E3291F', '#FFD21F'], ['#D81B60', '#FF9A4D'], ['#E3291F', '#FFFFFF']];
const FACES = ['#FFFFFF', '#FFF0B8', '#BFF0D0', '#FFE14D', '#FFC9D6'];

// 到了哪几天先打开哪个场合，别的日子打开通用。三个版本都按这张表
const DAYS = [['元旦', '2026-12-29', '2027-01-04'], ['除夕', '2027-02-02', '2027-02-06'], ['春节', '2027-02-06', '2027-02-20'], ['元宵', '2027-02-20', '2027-02-21']];
export const today = (now) => (DAYS.find(([, from, to]) => now >= Date.parse(from + 'T00:00:00+08:00') && now < Date.parse(to + 'T00:00:00+08:00')) || ['通用'])[0];

export const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
export const plain = (s) => s.split('|').join('');
export const lineId = (s) => hash(plain(s)).toString(36);   // 句子的编号，由句子本身算出：送花的链接和配图都按它找
const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export function makeFlower(seed) {
  const r = rng(seed), pick = (n) => Math.floor(r() * n);
  const bg = seed % BGS.length;
  return { bg: BGS[bg], pet: PETALS[bg], n: 5 + pick(8), shape: r() < 0.55 ? 6 + pick(5) : pick(6), mark: pick(3), alt: r() < 0.5, face: FACES[pick(FACES.length)] , eyes: pick(7), mouth: pick(5), hat: pick(5), size: lerp(0.92, 1.1, r()), lean: lerp(-0.12, 0.12, r()) };
}

// ---- 排字：标点处优先换行，长句按词均分，不留孤字 ----
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
function words(s) {
  const out = [];
  for (const m of s.matchAll(/2027 年|[\w+.:]+|[^\w+.:]+/g)) {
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

// 直排：每列在哪儿断由句库里的 | 写定，这里一刀不切，只算字号。列尾标点不印；句子完了（。；！？）多空半格，列中间的顿号空半格
let songName = 'Song';
export const setSong = (name) => { songName = name; };   // 抖音小站装好字体后会另给一个名字
export const song = (s) => `700 ${s}px ${songName},"Songti SC","Songti TC","Noto Serif CJK SC",serif`;
// 抖音兴趣卡装不了字体：给一个会描字的函数，(画布, 字, 字号, x, y, 对齐)
let ink = null;
export const setInk = (fn) => { ink = fn; };
function type(g, text, s, x, y, align) {
  if (ink) return ink(g, text, s, x, y, align);
  g.font = song(s); g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(text, x, y);
}
const STEP = 1.1, COL = 1.42, REST = 0.5, MARK = /[，。；：、！？]/;
const tall = (col) => [...col].reduce((n, c) => n + (MARK.test(c) ? 0.45 : STEP), 0);
export function setV(text, w, h, max) {
  const cols = [], at = [];
  let x = 0;
  for (const raw of text.replace('《', '︽').replace('》', '︾').split('|')) {
    const col = raw.trim().replace(/[，。；：、！？]+$/, '');
    if (!col) continue;
    cols.push(col); at.push(x); x += COL + (/[。；！？]$/.test(raw.trim()) ? REST : 0);
  }
  const wide = at[at.length - 1] + 1;
  return { s: Math.floor(Math.min(max, h / Math.max(...cols.map(tall)), w / wide)), cols, at, wide };
}
function putV(g, f, right, y) {
  f.cols.forEach((col, i) => { let q = 0; for (const c of col) { if (MARK.test(c)) { q += 0.45; continue; } type(g, c, f.s, right - f.s * (0.5 + f.at[i]), y + f.s * (0.88 + q), 'center'); q += STEP; } });
}
// 圆角框自己描：老手机的画布没有 roundRect
export function pill(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// 正文排在卡片哪儿：小红书版要在同一个地方叠一层能长按的字
export const place = (text, from) => ({ ...setV(text, 1080 - 84 * 2 - (from ? 96 : 0), 900, 200), right: 1080 - 84, top: 72 });
// 落款：出处小字，下面盖一方朝代印。底边和正文最长那列对齐
function putFrom(g, from, era, x, y, h) {
  const t = [...from].map((c) => ({ '《': '︽', '》': '︾', '·': '・' })[c] || c).join(''), n = [...t].length, seal = era ? [...era].length * 42 + 22 : 0;
  const s = Math.floor(Math.min(44, (h - seal - 18) / (n * STEP))), all = n * STEP * s + (seal && 18 + seal), top = y + Math.max(0, h - all);
  putV(g, { s, cols: [t], at: [0] }, x + s / 2, top);
  if (!era) return;
  g.save(); g.fillStyle = '#B3201A'; pill(g, x - 29, top + all - seal, 58, seal, 8); g.fill();
  g.fillStyle = '#FFF6E6'; putV(g, { s: 38, cols: [era], at: [0] }, x + 19, top + all - seal + 12); g.restore();
}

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
// 怪花瓣，画在 x 从 a 到 b 的一条上，自己带颜色
function odd(g, shape, a, b, c, awake) {
  const L = b - a, fill = (col, w = 10) => { g.fillStyle = col; g.fill(); line(g, w); };
  const dot = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); };
  if (shape === 6) {        // 鱼，头朝外
    g.beginPath(); g.moveTo(a + L * 0.32, 0); g.lineTo(a, -34); g.lineTo(a, 34); g.closePath(); fill(c);
    g.beginPath(); g.moveTo(a + L * 0.2, 0); g.quadraticCurveTo(a + L * 0.62, -66, b + 26, 0); g.quadraticCurveTo(a + L * 0.62, 66, a + L * 0.2, 0); g.closePath(); fill(c);
    dot(b - 14, -8, 14, '#fff'); line(g, 6); dot(b - 12, -8, awake ? 6 : 3, INK);
    g.beginPath(); g.arc(b - 52, 0, 22, -1, 1); line(g, 7);
  } else if (shape === 7) { // 辣椒
    g.beginPath(); g.moveTo(a + 6, -26); g.bezierCurveTo(a + L * 0.5, -46, a + L * 0.8, -20, b + 40, -40); g.bezierCurveTo(b - 4, 26, a + L * 0.5, 44, a + 6, 26); g.closePath(); fill('#E3291F');
    g.beginPath(); g.moveTo(a + L * 0.35, -16); g.quadraticCurveTo(a + L * 0.6, -20, a + L * 0.78, -14); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.moveTo(a - 4, -30); g.quadraticCurveTo(a + 34, 0, a - 4, 30); g.closePath(); fill('#12935B');
  } else if (shape === 8) { // 香蕉
    g.beginPath(); g.moveTo(a, -10); g.quadraticCurveTo(a + L * 0.55, -78, b + 24, -26); g.lineTo(b + 30, -4); g.quadraticCurveTo(a + L * 0.6, -4, a + 4, 32); g.closePath(); fill('#FFE14D');
    g.beginPath(); g.moveTo(a + 26, 0); g.quadraticCurveTo(a + L * 0.6, -42, b, -22); line(g, 6);
    g.beginPath(); g.moveTo(b + 12, -28); g.lineTo(b + 32, -30); g.lineTo(b + 34, -4); g.lineTo(b + 16, -4); g.closePath(); g.fillStyle = INK; g.fill();
  } else if (shape === 9) { // 手套，在打招呼
    g.beginPath(); g.moveTo(a, -15); g.lineTo(b - 74, -15); g.lineTo(b - 74, 15); g.lineTo(a, 15); g.closePath(); fill(c);
    g.beginPath(); g.moveTo(b - 78, -30); for (const [y, x] of [[-32, 16], [-11, 32], [11, 30]]) { g.lineTo(b + x - 14, y - 10); g.arc(b + x - 14, y, 10, -1.57, 1.57); g.lineTo(b - 28, y + 10); }
    g.lineTo(b - 30, 26); g.lineTo(b - 22, 50); g.arc(b - 33, 53, 11, 0, 2.6); g.lineTo(b - 78, 28); g.closePath(); fill('#fff', 8);
  } else {                  // 鸡腿
    g.beginPath(); g.moveTo(a, -10); g.lineTo(b - 70, -10); g.lineTo(b - 70, 10); g.lineTo(a, 10); g.closePath(); fill('#fff', 9);
    g.beginPath(); g.moveTo(a + L * 0.38, 0); g.bezierCurveTo(a + L * 0.5, -40, b - 20, -72, b + 26, -14); g.bezierCurveTo(b + 44, 40, b - 40, 62, a + L * 0.38, 0); g.closePath(); fill('#C86A1E');
    g.beginPath(); g.arc(b - 12, -8, 22, -1.9, -0.6); g.lineWidth = 8; g.strokeStyle = '#FFD9A0'; g.stroke();
  }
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
  if (m === 0) { g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(0, 42, 52, 30); g.quadraticCurveTo(46, 100, 0, 100); g.quadraticCurveTo(-46, 100, -52, 30); g.fillStyle = '#7A0F1E'; g.fill(); g.beginPath(); g.moveTo(-29, 94); g.quadraticCurveTo(-18, 74, 0, 74); g.quadraticCurveTo(18, 74, 29, 94); g.quadraticCurveTo(16, 100, 0, 100); g.quadraticCurveTo(-16, 100, -29, 94); g.fillStyle = '#FF6F7F'; g.fill(); g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(0, 42, 52, 30); g.quadraticCurveTo(46, 100, 0, 100); g.quadraticCurveTo(-46, 100, -52, 30); line(g, 9); }
  if (m === 1) { g.beginPath(); g.moveTo(-56, 34); g.lineTo(56, 34); g.quadraticCurveTo(48, 86, 0, 86); g.quadraticCurveTo(-48, 86, -56, 34); g.fillStyle = '#fff'; g.fill(); line(g, 9); g.beginPath(); g.moveTo(8, 38); g.lineTo(34, 38); g.lineTo(34, 73); g.quadraticCurveTo(22, 81, 8, 82); g.closePath(); g.fillStyle = '#FFC400'; g.fill(); for (const x of [-22, 8, 34]) { g.beginPath(); g.moveTo(x, 36); g.lineTo(x, 80); line(g, 6); } }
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
  const wild = f.shape > 5, back_ = f.n > 8 && !wild ? 2 : 1, N = wild ? 5 + f.n % 4 : f.n;
  for (let k = back_ - 1; k >= 0; k--) for (let i = 0; i < N; i++) {
    const a = ((i + k * 0.5) / N) * Math.PI * 2 - Math.PI / 2;
    const c = f.alt && (i + k) % 2 ? f.pet[1] : f.pet[0];
    g.save(); g.rotate(a);
    if (wild) { g.rotate(Math.sin(t * 6 + i * 1.7) * 0.07 * p); odd(g, f.shape, 100, len + 14, c, glad > 0.5); g.restore(); continue; }
    petal(g, f.shape, 96, len + k * 22, w);
    g.fillStyle = c; g.fill(); line(g);
    if (glad > 0.5 && f.shape !== 4) {
      g.fillStyle = g.strokeStyle = c === f.pet[0] ? f.pet[1] : f.pet[0];
      if (f.mark === 1) { g.beginPath(); g.arc(len - 46, 0, Math.min(15, w * 0.3), 0, 7); g.fill(); }
      if (f.mark === 2) { g.lineWidth = 9; g.beginPath(); g.moveTo(136, 0); g.lineTo(len - 44, 0); g.stroke(); }
    }
    g.restore();
  }
  face(g, f, glad, t);
  if (glad > 0.45 && f.hat === 1) { g.save(); g.rotate(0.24); g.beginPath(); g.moveTo(-58, -104); g.lineTo(4, -262); g.lineTo(62, -104); g.quadraticCurveTo(0, -84, -58, -104); g.fillStyle = '#fff'; g.fill(); g.fillStyle = f.pet[0]; for (const [y, to] of [[-240, -212], [-180, -152], [-120, -98]]) { const side = (v) => [-58 + 62 * (-104 - v) / 158, 62 - 58 * (-104 - v) / 158], [a, b] = side(y), [c, d] = side(to); g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.lineTo(d, to); g.lineTo(c, to); g.closePath(); g.fill(); } g.beginPath(); g.moveTo(-58, -104); g.lineTo(4, -262); g.lineTo(62, -104); g.quadraticCurveTo(0, -84, -58, -104); line(g); g.beginPath(); g.arc(4, -266, 20, 0, 7); g.fillStyle = '#FFD21F'; g.fill(); line(g, 9); g.restore(); }
  if (glad > 0.45 && f.hat === 2) for (const a of [-0.35, 0, 0.35]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -118); g.quadraticCurveTo(a * 60, -150, a * 90, -176); line(g, 9); g.restore(); }
  g.restore();
}

// 点开那一下喷出来的东西：元宝、橘子、星星、花瓣。age 是开花后几秒
export function burst(g, seed, age, old) {
  const r = rng(seed ^ 77), cx = old ? 700 : 370;
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.3, v = 900 + r() * 1100, kind = i % 4, sp = (r() - 0.5) * 9, s = 0.8 + r() * 0.7;
    const x = cx + Math.cos(a) * v * age, y = 1310 + Math.sin(a) * v * age + 1150 * age * age;
    if (y > 1720) continue;
    g.save(); g.translate(x, y); g.rotate(sp * age); g.scale(s, s); g.beginPath();
    if (kind === 0) { g.moveTo(-40, -14); g.quadraticCurveTo(-20, 0, -16, -6); g.quadraticCurveTo(0, -34, 16, -6); g.quadraticCurveTo(20, 0, 40, -14); g.quadraticCurveTo(34, 26, 0, 26); g.quadraticCurveTo(-34, 26, -40, -14); g.fillStyle = '#FFC400'; }
    if (kind === 1) { g.arc(0, 0, 24, 0, 7); g.fillStyle = '#FF7A1A'; }
    if (kind === 2) { for (let j = 0; j < 10; j++) { const q = j % 2 ? 12 : 28, b = j * Math.PI / 5; g.lineTo(Math.cos(b) * q, Math.sin(b) * q); } g.fillStyle = '#fff'; }
    if (kind === 3) { g.ellipse(0, 0, 26, 13, 0, 0, 7); g.fillStyle = '#E6206A'; }
    g.closePath(); g.fill(); line(g, 7);
    if (kind === 1) { g.beginPath(); g.ellipse(10, -26, 14, 7, -0.5, 0, 7); g.fillStyle = '#12935B'; g.fill(); line(g, 5); }
    g.restore();
  }
}

export function drawCard(g, c, p, t) {
  const f = makeFlower(c.seed), W = 1080, H = 1620, D = H - 1350, X = 72, w = W - X * 2;
  g.globalAlpha = 1; g.fillStyle = f.bg; g.fillRect(0, 0, W, H);
  const L = c.old ? 0 : -330;   // 直排的卡，花在左下，字从右上来
  if (!c.pic || p < 1) { g.save(); g.translate(L, D); flower(g, f, c.pic ? 0 : p, t); g.restore(); }
  if (c.pic && p > 0) {        // 有配图：慢慢显出来，铺满整张（抖音的画布不能裁切，别用 clip）
    const k = Math.max(W / c.pic.width, H / c.pic.height), w = c.pic.width * k, h = c.pic.height * k;
    g.save(); g.globalAlpha = p; g.drawImage(c.pic, (W - w) / 2, H - h, w, h); g.restore();
  }
  g.fillStyle = c.pic && !c.wait ? c.tone ?? INK : INK;
  if (!c.old) {
    let right = W - 84;
    const TALL = c.pic ? 720 : 900;      // 字最高到哪儿：有图的让给图
    if (c.name) { putV(g, { s: 72, cols: [c.name], at: [0] }, right, 72); right -= 128; }
    const from = !c.wait && c.from;      // 还没点醒，出处先不写
    const v = setV(c.wait || c.a, right - 84 - (from ? 96 : 0), TALL, 200), s = c.wait ? 1 : clamp(p / 0.6);
    g.save(); g.globalAlpha = s; g.translate(0, lerp(-46, 0, 1 - (1 - s) ** 3)); putV(g, v, right, 72);
    if (from) putFrom(g, from, c.era, right - v.s * v.wide - 66, 72, Math.max(560, v.s * Math.max(...v.cols.map(tall))));
    g.restore();
    if (c.wait) return;
    if (c.pic) return;
    const [big, tail] = c.foot;
    type(g, big, 104, W - 84, 1224 + D, 'right'); type(g, tail, 56, W - 84, 1294 + D, 'right');
    return;
  }
  let y = 64;
  if (c.name) { put(g, fit(g, c.name + '：', w, 90, 64), X, y); y += 92; }
  if (c.wait) { put(g, fit(g, c.wait, w, 640, 150), X, y + 14); return; }   // 收花的人还没点
  const s = clamp(p / 0.45), z = lerp(1.2, 1, 1 - (1 - s) ** 3);
  g.save(); g.globalAlpha = clamp(s * 2.5); g.translate(X, y + 14); g.scale(z, z); put(g, fit(g, c.a, w, 750 + D - y, 132), 0, 0); g.restore();
  g.textAlign = 'left'; g.font = font(100); g.fillText(c.foot[0], X, 1226 + D); g.font = font(56); g.fillText(c.foot[1], X, 1296 + D);
}

// 花开完以后只有花在晃：只重画花，字不动。擦底由调用的人做（stage.ts）
export function drawFlower(g, c, t) {
  const f = makeFlower(c.seed);
  g.save(); g.translate(-330, 270); flower(g, f, c.wait ? 0 : 1, t); g.restore();
}
// 花茎从卡片底边（1620）接着往下长到 to：起点和方向都接着 flower 里那根茎
export function drawStem(g, to) {
  for (const [w, color, back] of [[50, INK, 0], [28, '#12935B', 8]]) {   // 绿的往回多画一点，接口上不留细线
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(270 - back / 4, 1670 - back); g.lineTo(270, 1670); g.bezierCurveTo(285, 1730, 292, Math.min(1780, (1730 + to) / 2), 292, Math.min(1850, to)); g.lineTo(292, to); g.stroke();
  }
}

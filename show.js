// ナイトランのはじめの画面：夜の遊園地の花火大会。観覧車・お城・コースターが動き、3人が走りぬける
// AOSHOW.start({ hero, bang }) で始まり、stop() で終わる。hero(c, だれ, 足の動き) は主人公を足もと原点・高さ約22で描く関数、bang(大きさ) は花火の音
window.AOSHOW = (() => {
'use strict';
const TAU = Math.PI * 2, COL = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff'], calm = !!window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 選んでいるステージで、空の色が変わる（上・中・下）
const SKY = { park: ['#080c28', '#1f1a5c', '#6a3690'], ark: ['#060c2c', '#14356f', '#3a86a8'], sea: ['#04142c', '#0d4a72', '#2aa3a8'], white: ['#181a44', '#4d4e94', '#aea6da'], tower: ['#140d38', '#55296f', '#e08a7f'], king: ['#05040f', '#2a1150', '#8a2b6a'] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
let cv = null, c = null, W = 0, H = 0, D = 1, u = 1, gy = 0, tall = false, open = 0, t = 0, on = false, opt = {};
let shells = [], sparks = [], glows = [], stars = [], balls = [], comets = [], still = null, sky = SKY.park.map(rgb), skyTo = 'park', plan = [], prog = -1, act = null, actN = 0, lead = 0, nextComet = 2;

const circ = (x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const poly = (g, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };

// ---------- 場所 ----------
const wheel = () => tall ? { x: W * 0.2, y: gy - 74 * u, r: 56 * u } : { x: W * 0.115, y: gy - 128 * u, r: 92 * u };
const castle = () => tall ? { x: W * 0.55, s: 1.02 * u } : { x: W * 0.5, s: 1.75 * u };
const rail = v => {   // コースターの線路（v＝0〜1）
  const a = tall ? W * 0.74 : W * 0.8, w = tall ? W * 0.34 : W * 0.24, h = (tall ? 92 : 170) * u;
  return [a + v * w, gy - h * (0.52 + 0.42 * Math.sin(v * 9.2 + 0.4) * (1 - v * 0.35))];
};
function resize(w, h, dpr, ground, port) {
  W = w; H = h; D = Math.min(dpr || 1, 2); tall = port; u = port ? Math.min(W / 393, 1.6) : H / 375; gy = ground;
  if (!cv) return; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  stars = Array.from({ length: Math.round(clamp(W * H / 3600, 70, 260)) }, () => [rnd(0, W), rnd(0, gy * 0.92), rnd(0.6, 1.9), rnd(0, 6), rnd(1, 3.4)]);
  balls = Array.from({ length: 7 }, (_, i) => ({ x: rnd(0, W), y: rnd(0, gy), v: rnd(9, 17), r: rnd(6, 10) * u, col: COL[i % 5], p: rnd(0, 6) }));
  still = document.createElement('canvas'); still.width = cv.width; still.height = cv.height; const g = still.getContext('2d'); g.scale(D, D);
  // 遠くの丘・お城・観覧車の足・線路は動かないので、1枚に描いておく
  g.fillStyle = 'rgba(22,16,66,.75)'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, gy - (26 + 14 * Math.sin(x / (70 * u)) + 8 * Math.sin(x / (31 * u) + 2)) * u); g.lineTo(W, H); g.fill();
  const k = castle(), X = v => k.x + v * k.s, Y = v => gy - v * k.s; g.fillStyle = '#17123f';
  g.fillRect(X(-62), Y(62), 124 * k.s, 64 * k.s); for (let i = -6; i < 6; i++) g.fillRect(X(i * 10.4 + 1), Y(68), 6 * k.s, 8 * k.s);
  for (const [x, w, h] of [[-62, 20, 92], [62, 20, 92], [-32, 22, 122], [32, 22, 122], [0, 28, 152]]) { g.fillStyle = '#1c164b'; g.fillRect(X(x - w / 2), Y(h), w * k.s, h * k.s); g.fillStyle = '#3a2a7c'; poly(g, X(x - w * 0.68), Y(h), X(x), Y(h + w * 1.65), X(x + w * 0.68), Y(h)); g.fillStyle = '#b8f27a'; g.fillRect(X(x) - 0.5 * u, Y(h + w * 1.65 + 9), u, 10 * k.s); poly(g, X(x), Y(h + w * 1.65 + 9), X(x + 9), Y(h + w * 1.65 + 6), X(x), Y(h + w * 1.65 + 3)); }
  g.fillStyle = '#0d0a2b'; g.beginPath(); g.arc(X(0), Y(20), 11 * k.s, Math.PI, 0); g.lineTo(X(11), Y(-2)); g.lineTo(X(-11), Y(-2)); g.fill();
  const q = wheel(); g.strokeStyle = '#4a3f9c'; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(q.x - q.r * 0.5, gy + 4); g.lineTo(q.x, q.y); g.lineTo(q.x + q.r * 0.5, gy + 4); g.stroke();
  g.lineWidth = 1.4 * u; g.strokeStyle = 'rgba(120,100,210,.55)'; for (let i = 0; i <= 13; i++) { const [x, y] = rail(i / 13); g.beginPath(); g.moveTo(x, y); g.lineTo(x, gy + 4); g.stroke(); if (i) { const [x0, y0] = rail((i - 1) / 13); g.beginPath(); g.moveTo(x0, (y0 + gy) / 2); g.lineTo(x, y); g.stroke(); } }
  for (const [w0, s] of [[5, '#2c2470'], [2.2, '#ffb3d1']]) { g.lineWidth = w0 * u; g.strokeStyle = s; g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = rail(i / 80); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  const e = g.createLinearGradient(0, gy, 0, H); e.addColorStop(0, '#2f7a4c'); e.addColorStop(Math.min(1, 7 * u / Math.max(1, H - gy)), '#1d3f4a'); e.addColorStop(1, '#0d1030'); g.fillStyle = e; g.fillRect(0, gy, W, H - gy + 1);
}

// ---------- 花火 ----------
// 形ごとの点（まん中が0・外が1くらい）
const HEART = Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU; return [Math.pow(Math.sin(a), 3) * 0.95, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]; });
const STAR = Array.from({ length: 50 }, (_, i) => { const s = i / 5, k = Math.floor(s), f = s - k, P = j => { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }, [x, y] = P(k), [x2, y2] = P(k + 1); return [x + (x2 - x) * f, y + (y2 - y) * f]; });
const APPLE = Array.from({ length: 46 }, (_, i) => { const a = i / 46 * TAU, r = 0.86 - 0.24 * Math.pow(Math.max(0, -Math.sin(a)), 6) + 0.05 * Math.cos(2 * a); return [Math.cos(a) * r * 1.05, Math.sin(a) * r]; });
const KINDS = ['ball', 'ball', 'twin', 'change', 'willow', 'heart', 'star', 'apple', 'spark'];
function dot(x, y, vx, vy, col, life, o) { if (sparks.length < 760) sparks.push({ x, y, px: x, py: y, vx, vy, col, life, t: 0, k: 1.9, g: 17 * u, w: 2.3 * u, tail: 5, ...o }); }
// 光の粒（ぼんやり光る丸）を色ごとに1枚ずつ作っておく
const glint = {}; function glow(col) { if (glint[col]) return glint[col]; const e = document.createElement('canvas'); e.width = e.height = 32; const g = e.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#ffffffcc'); r.addColorStop(0.14, col + 'e6'); r.addColorStop(0.3, col + '4d'); r.addColorStop(0.6, col + '14'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return (glint[col] = e); }
function burst(x, y, size, kind, col) {
  const v = size * u * (tall ? 2.05 : 2.5), tilt = rnd(-0.2, 0.2), ball = (n, s, cl, o) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), z = rnd(-1, 1), r = Math.sqrt(1 - z * z) * s * rnd(0.92, 1.04); dot(x, y, Math.cos(a) * r * v, Math.sin(a) * r * v, cl, rnd(1.4, 2), o); } };
  const shape = (P, cl, o) => P.forEach(([a, b]) => dot(x, y, (a * Math.cos(tilt) - b * Math.sin(tilt)) * v, (a * Math.sin(tilt) + b * Math.cos(tilt)) * v, cl, 2.2, { g: 8 * u, tail: 14, w: 2.8 * u, ...o }));
  const c2 = pick(COL.filter(q => q !== col));
  if (kind === 'ball') { ball(84, 1, col); ball(20, 0.42, '#ffffff'); }
  else if (kind === 'twin') { ball(52, 1, col); ball(34, 0.55, c2); }
  else if (kind === 'change') ball(80, 1, col, { col2: c2 });
  else if (kind === 'willow') ball(66, 0.95, '#ffd98a', { k: 1.45, g: 44 * u, tail: 2.1, slow: 1.6 });
  else if (kind === 'spark') { ball(40, 0.95, col); ball(44, 0.8, '#fff6c9', { blink: true, slow: 1.5 }); }
  else if (kind === 'heart') { shape(HEART, '#ff8fb1'); shape(HEART.filter((_, i) => i % 2).map(([a, b]) => [a * 0.62, b * 0.62]), '#ffd6e4'); }
  else if (kind === 'star') { shape(STAR, '#ffe27a'); ball(16, 0.3, '#ffffff'); }
  else { shape(APPLE, pick(['#9be15d', '#ff7a6b', '#ffb3d1'])); shape([[0.03, -0.72], [0.06, -0.86], [0.1, -1], [0.14, -1.12]], '#d9a066'); shape([[0.22, -1.02], [0.34, -1.12], [0.47, -1.15], [0.58, -1.08], [0.47, -0.97], [0.34, -0.93]], '#6fd13a'); }
  glows.push({ x, y, r: size * u * 2.6, col, t: 0 }); if (glows.length > 14) glows.shift();
  if (opt.bang) opt.bang(size);
}
function shoot(x, y, o = {}) { if (shells.length > 24) return; shells.push({ x, y, x0: o.x0 == null ? x + rnd(-30, 30) * u : o.x0, t: -(o.wait || 0), up: o.up || rnd(0.75, 1), size: o.size || rnd(44, 70), kind: o.kind || pick(KINDS), col: o.col || pick(COL) }); }
// 打ち上げの出し物。メニューが出ている間は、文字にかぶらない両わきを多めにする
const side = () => tall || t < open || Math.random() < 0.25 ? rnd(0.1, 0.9) * W : (Math.random() < 0.5 ? rnd(0.03, 0.17) : rnd(0.83, 0.97)) * W;
const high = () => gy * (tall ? rnd(0.14, 0.52) : rnd(0.12, 0.46));
const PROG = [
  () => { for (let i = 0; i < 5; i++) shoot(side(), high(), { wait: i * 0.75 }); return 4.1; },
  () => { for (let i = 0; i < 7; i++) { const v = i / 6; shoot(W * (0.08 + 0.84 * v), gy * (0.36 - 0.2 * Math.sin(v * Math.PI)), { wait: 0.1 * Math.abs(i - 3), x0: W * 0.5, size: 42, kind: 'ball', col: COL[i % 5], up: 0.9 }); } return 1.7; },   // 扇
  () => { ['heart', 'apple', 'star'].forEach((k, i) => shoot(tall ? W * (0.22 + 0.28 * i) : W * [0.1, 0.31, 0.9][i], gy * [0.34, 0.26, 0.3][i], { wait: i * 0.55, kind: k, size: 58 })); return 2.6; },
  () => { for (let i = 0; i < 4; i++) shoot(side(), high(), { wait: i * 1.05, kind: i % 2 ? 'twin' : 'change', size: rnd(56, 76) }); return 4.2; },
  () => { for (let i = 0; i < 15; i++) shoot(rnd(0.06, 0.94) * W, gy * rnd(0.2, 0.6), { wait: i * 0.13, size: rnd(26, 42), kind: pick(['ball', 'spark', 'change']), up: 0.7 }); for (let i = 0; i < 3; i++) shoot(W * (0.2 + 0.3 * i), gy * 0.24, { wait: 2.3 + i * 0.12, size: 92, kind: 'willow', up: 0.95 }); return 4.6; },   // スターマイン
];
function fire(dt) {
  if (plan.length) { plan[0] -= dt; if (plan[0] <= 0) plan.shift(); return; }
  if (calm) { shoot(side(), high(), { kind: 'ball', size: 40 }); plan = [4]; return; }
  prog = (prog + 1) % PROG.length; plan = [PROG[prog]()];
}

// ---------- 3人のかけっこ ----------
const ACTS = ['apples', 'chase', 'back', 'apples', 'parade'];
function newAct() {
  const kind = ACTS[actN++ % ACTS.length], dir = kind === 'back' ? -1 : 1, n = kind === 'parade' ? 0 : 5;
  act = { kind, dir, x: dir > 0 ? -30 * u : W + (kind === 'back' ? 230 : 30) * u, v: (kind === 'parade' ? 62 : 128) * u, t: 0, ap: Array.from({ length: n }, (_, i) => ({ x: W * (0.12 + 0.19 * i), y: gy - (i % 2 ? 62 : 26) * u, got: false })) };
  if (kind !== 'apples') act.ap = [];
}
const hop = (x, a) => { if (a.kind === 'apples') { for (const p of a.ap) if (p.y < gy - 40 * u) { const d = Math.abs(x - p.x) / (46 * u); if (d < 1) return (1 - d * d) * 34 * u; } return 0; } return a.kind === 'parade' ? Math.abs(Math.sin(a.t * 5 + x * 0.02)) * 9 * u : Math.max(0, Math.sin(x / (38 * u))) * 10 * u; };
function shade(x, y, s, dir) {   // 影の大王の子ぶん：りんごの形の影
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.fillStyle = 'rgba(140,60,220,.28)'; circ(0, -13, 17 + Math.sin(t * 7)); c.fillStyle = '#120a2c'; c.beginPath(); c.ellipse(-3.5, -12, 8.5, 10.5, 0, 0, TAU); c.ellipse(3.5, -12, 8.5, 10.5, 0, 0, TAU); c.fill();
  c.fillStyle = '#ffd23c'; poly(c, -7, -21, -8, -30, -3.5, -25.5, 0, -32, 3.5, -25.5, 8, -30, 7, -21); c.fillStyle = '#ff6b8b'; poly(c, 0, -16, 5, -14, 1, -11.5); poly(c, 6, -14, 11, -16, 10, -11.5); c.fillStyle = '#fff'; poly(c, 1, -7.5, 9.5, -7.5, 8, -4.8, 6.4, -7, 5, -4.8, 3.4, -7, 2.2, -4.8); c.restore();
}
function drawAct() {
  const a = act; if (!a) return; const s = (tall ? 1.75 : 2.05) * u, run = Math.sin(a.t * 17) * 2.2;
  for (const p of a.ap) if (!p.got) { const y = p.y + Math.sin(t * 3 + p.x) * 2.5 * u; c.fillStyle = 'rgba(255,226,122,.22)'; circ(p.x, y, 12 * u); c.fillStyle = '#ffc93c'; circ(p.x - 2 * u, y, 5.6 * u); circ(p.x + 2 * u, y, 5.6 * u); c.fillStyle = '#fff3b8'; circ(p.x - 3 * u, y - 2.4 * u, 1.7 * u); c.fillStyle = '#6fd13a'; c.beginPath(); c.ellipse(p.x + 3.4 * u, y - 7.4 * u, 3.2 * u, 1.6 * u, -0.5, 0, TAU); c.fill(); }
  const order = [lead, (lead + 1) % 3, (lead + 2) % 3], gap = 40 * u;
  if (a.kind === 'back') { const x = a.x - 118 * u; shade(x, gy + Math.sin(a.t * 13) * 3 * u - 3 * u, s * 0.98, -1); c.fillStyle = '#bfe6ff'; for (let i = 0; i < 2; i++) circ(x + (20 + i * 7) * u, gy - (44 - (a.t * 40 + i * 9) % 20) * u, 2 * u); }
  order.forEach((who, i) => {
    const x = a.x - a.dir * i * gap, y = gy - hop(x, a); if (x < -40 * u || x > W + 40 * u) return;
    c.fillStyle = 'rgba(8,8,30,.4)'; c.beginPath(); c.ellipse(x, gy + 2 * u, 12 * u, 2.6 * u, 0, 0, TAU); c.fill();
    if (a.kind === 'back') { for (let k = 3; k > 0; k--) { c.globalAlpha = 0.12 + 0.1 * (3 - k); c.fillStyle = COL[(k + i + Math.floor(t * 12)) % 5]; circ(x + k * 8 * u, y - 13 * s, 8.5 * s); } c.globalAlpha = 0.45; c.fillStyle = COL[(Math.floor(t * 14) + i) % 5]; circ(x, y - 11 * s, 14 * s); c.globalAlpha = 1; }
    c.save(); c.translate(x, y); c.scale(s * a.dir, s); if (y < gy - 12 * u) c.rotate(-0.12); opt.hero(c, who, y < gy - 3 * u ? 2.2 : run * (i % 2 ? -1 : 1)); c.restore();
    if (a.kind === 'parade') { const bx = x + 13 * u, by = y - 62 * u + Math.sin(t * 2 + i) * 2 * u; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.9 * u; c.beginPath(); c.moveTo(x + 7 * u, y - 14 * u); c.quadraticCurveTo(x + 15 * u, y - 34 * u, bx, by + 10 * u); c.stroke(); balloon(bx, by, 9.5 * u, COL[(i * 2 + 1) % 5]); }
  });
  if (a.kind === 'chase') { shade(a.x - 3 * gap - 44 * u, gy - Math.abs(Math.sin(a.t * 6)) * 12 * u, s * 1.35, 1); }
}
function balloon(x, y, r, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r * 0.86, r, 0, 0, TAU); c.fill(); poly(c, x - r * 0.2, y + r * 1.18, x, y + r * 0.9, x + r * 0.2, y + r * 1.18); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.36, r * 0.16, r * 0.28, 0.5, 0, TAU); c.fill(); }

// ---------- 進める ----------
function step(dt) {
  t += dt; fire(dt);
  const to = (SKY[skyTo] || SKY.park).map(rgb), m = Math.min(1, dt * 3); sky = sky.map((p, i) => p.map((v, k) => v + (to[i][k] - v) * m));
  for (const s of shells) { s.t += dt; if (s.t >= s.up) burst(s.x, s.y, s.size, s.kind, s.col); } shells = shells.filter(s => s.t < s.up);
  for (const p of sparks) { p.t += dt; const f = Math.exp(-p.k * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy = p.vy * f + p.g * dt; const q = Math.min(1, dt * p.tail); p.px += (p.x - p.px) * q; p.py += (p.y - p.py) * q; } sparks = sparks.filter(p => p.t < p.life * (p.slow || 1));
  for (const g of glows) g.t += dt; glows = glows.filter(g => g.t < 0.9);
  for (const b of balls) { b.y -= b.v * u * dt; if (b.y < -30 * u) { b.y = gy; b.x = rnd(0, W); } }
  if (!calm && (nextComet -= dt) < 0) { nextComet = rnd(4, 7); comets.push({ x: rnd(0.2, 1) * W, y: rnd(0, 0.25) * gy, t: 0 }); } for (const m2 of comets) m2.t += dt; comets = comets.filter(q => q.t < 0.9);
  if (!act) newAct(); const a = act; if (calm) { a.kind = 'parade'; a.ap = []; } a.t += dt; a.x += a.v * a.dir * dt;
  for (const p of a.ap) if (!p.got && a.x > p.x - 6 * u) { p.got = true; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; dot(p.x, p.y, Math.cos(q) * 60 * u, Math.sin(q) * 60 * u, i % 2 ? '#ffe27a' : '#ffffff', 0.5); } }
  if (a.dir > 0 ? a.x > W + (a.kind === 'chase' ? 250 : 130) * u : a.x < -130 * u) act = null;
}
// ---------- 描く ----------
function draw() {
  c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const g = c.createLinearGradient(0, 0, 0, gy); sky.forEach((p, i) => g.addColorStop([0, 0.55, 1][i], `rgb(${p.map(Math.round)})`)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; for (const [x, y, r, p, v] of stars) { c.globalAlpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * v + p)); c.fillRect(x, y, r, r); } c.globalAlpha = 1;
  const mx = W * (tall ? 0.8 : 0.2), my = gy * (tall ? 0.17 : 0.12), mr = (tall ? 17 : 19) * u; c.fillStyle = 'rgba(255,246,201,.13)'; circ(mx, my, mr * (1.7 + 0.08 * Math.sin(t))); c.fillStyle = '#fff6c9'; circ(mx, my, mr); c.fillStyle = 'rgba(60,50,110,.14)'; circ(mx - mr * 0.3, my - mr * 0.25, mr * 0.28); circ(mx + mr * 0.35, my + mr * 0.3, mr * 0.2);
  c.globalCompositeOperation = 'lighter';
  for (const m of comets) { const k = m.t / 0.9, x = m.x - k * 190 * u, y = m.y + k * 84 * u, l = 46 * u * Math.sin(k * Math.PI), q = c.createLinearGradient(x, y, x + l, y - l * 0.44); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = q; c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * 0.44); c.stroke(); }
  const k = castle();   // お城のうしろから、光の帯
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.42 + Math.sin(t * (calm ? 0.1 : 0.42) + i * 1.9) * 0.26, L = gy * 1.15, x = k.x + (i - 1.5) * 34 * k.s, y = gy - 40 * k.s, q = c.createRadialGradient(x, y, 0, x, y, L); q.addColorStop(0, ['rgba(255,226,122,.3)', 'rgba(143,211,255,.3)', 'rgba(255,143,177,.3)', 'rgba(155,225,93,.26)'][i]); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; poly(c, x, y, x + Math.cos(a - 0.07) * L, y + Math.sin(a - 0.07) * L, x + Math.cos(a + 0.07) * L, y + Math.sin(a + 0.07) * L); }
  for (const q of glows) { const a = 1 - q.t / 0.9, r = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); r.addColorStop(0, q.col); r.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.34 * a * a; c.fillStyle = r; c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); } c.globalAlpha = 1;
  // 花火
  for (const s of shells) if (s.t > 0) { const e = s.t / s.up, f = 1 - Math.pow(1 - e, 2), at = v => [s.x0 + (s.x - s.x0) * v, gy + (s.y - gy) * v], [x, y] = at(f); for (let i = 1; i < 7; i++) { const [a, b] = at(Math.max(0, f - i * 0.02)); c.globalAlpha = 0.6 * (1 - i / 7); c.fillStyle = '#ffd98a'; circ(a + Math.sin(t * 40 + i) * 0.8 * u, b, (2 - i * 0.2) * u); } c.globalAlpha = 1; c.fillStyle = '#fff'; circ(x, y, 1.9 * u); }
  c.lineCap = 'round';
  for (const p of sparks) { const e = p.t / (p.life * (p.slow || 1)); if (p.blink && e > 0.35 && Math.random() < 0.5) continue; c.globalAlpha = e < 0.55 ? 1 : (1 - e) / 0.45; c.strokeStyle = p.col2 && e > 0.38 ? p.col2 : e < 0.05 ? '#ffffff' : p.col; c.lineWidth = p.w * (1 - e * 0.45); const al = c.globalAlpha, s = p.w * (3.7 - 1.6 * e); c.globalAlpha = al * 0.3; c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y); c.stroke(); c.globalAlpha = al * 0.55; c.beginPath(); c.moveTo((p.px + p.x) / 2, (p.py + p.y) / 2); c.lineTo(p.x, p.y); c.stroke(); c.globalAlpha = al; c.drawImage(glow(c.strokeStyle), p.x - s, p.y - s, s * 2, s * 2); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  for (const b of balls) balloon(b.x + Math.sin(t * 0.8 + b.p) * 9 * u, b.y, b.r, b.col);
  c.drawImage(still, 0, 0, W, H);
  // お城の明かり
  const X = v => k.x + v * k.s, Y = v => gy - v * k.s; [[-62, 72], [62, 72], [-32, 100], [-32, 74], [32, 100], [32, 74], [0, 128], [0, 100], [0, 72], [-46, 40], [-20, 40], [20, 40], [46, 40]].forEach(([x, y], i) => { c.globalAlpha = 0.72 + 0.28 * Math.sin(t * 2.2 + i * 1.7); c.fillStyle = COL[Math.floor(t * 0.7 + i) % 5]; c.beginPath(); c.arc(X(x), Y(y), 3.1 * k.s, Math.PI, 0); c.fill(); c.fillRect(X(x - 3.1), Y(y) - 0.4, 6.2 * k.s, 7.4 * k.s); }); c.globalAlpha = 1;
  // 観覧車
  const q = wheel(); c.strokeStyle = '#7a68e0'; c.lineWidth = 3.4 * u; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.stroke(); c.lineWidth = 1.2 * u; c.beginPath(); c.arc(q.x, q.y, q.r * 0.62, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) { const a = t * 0.32 + i * TAU / 12, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r; c.lineWidth = 1.5 * u; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(x, y); c.stroke(); for (let j = 1; j < 5; j++) { c.fillStyle = COL[(Math.floor(t * 5) - j + i + 50) % 5]; circ(q.x + Math.cos(a) * q.r * j / 5, q.y + Math.sin(a) * q.r * j / 5, 1.5 * u); } }
  for (let i = 0; i < 12; i++) { const a = t * 0.32 + i * TAU / 12, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r, r = q.r * 0.115; c.globalAlpha = 0.28; c.fillStyle = COL[i % 5]; circ(x, y + r, r * 1.9); c.globalAlpha = 1; circ(x, y + r, r); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x - r * 0.6, y + r * 0.5, r * 1.2, r * 0.55); }
  c.fillStyle = '#ffe27a'; circ(q.x, q.y, 5 * u);
  // コースター（行ったり来たり）
  const v0 = (Math.sin(t * 0.55) + 1) / 2; for (let i = 0; i < 4; i++) { const v = clamp(v0 * 1.1 - 0.05 + (i - 1.5) * (tall ? 0.105 : 0.062), 0, 1), [x, y] = rail(v), [x2, y2] = rail(v + 0.01); c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y, x2 - x)); const s = (tall ? 0.8 : 1.15) * u; c.fillStyle = COL[i]; c.beginPath(); c.moveTo(-7 * s, -9 * s); c.lineTo(7 * s, -9 * s); c.lineTo(6 * s, -2 * s); c.lineTo(-6 * s, -2 * s); c.fill(); c.fillStyle = ['#9be15d', '#ff7a6b', '#ffb3d1', '#ffe27a'][i]; circ(0, -12 * s, 4 * s); c.restore(); }
  // 豆電球の飾り
  const n = Math.max(3, Math.round(W / (118 * u))), w = W / n; for (let i = 0; i < n; i++) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.9 * u; const y0 = gy - 25 * u; c.beginPath(); c.moveTo(i * w, y0); c.quadraticCurveTo((i + 0.5) * w, y0 + 25 * u, (i + 1) * w, y0); c.stroke(); for (let j = 0; j < 9; j++) { const e = j / 9, lit = (j + i * 9 - Math.floor(t * 5)) % 3 === 0; c.fillStyle = COL[(j + i) % 5]; c.globalAlpha = lit ? 1 : 0.5; circ((i + e) * w, y0 + 50 * u * e * (1 - e), (lit ? 2.7 : 1.8) * u); } c.globalAlpha = 1; }
  drawAct();
  if (tall) {   // 縦長の画面では、手前の湖に花火と遊園地が映る
    const top = gy + 7 * u, n = 30, h = (H - top) / n, sh = gy * 0.97 / n; for (let i = 0; i < n; i++) { c.globalAlpha = 0.46 * (1 - i / n * 0.6); c.save(); c.translate(Math.sin(t * 1.7 + i * 0.55) * (0.6 + i * 0.11) * u - 6 * u, top + (i + 1) * h); c.scale(1, -1); c.drawImage(cv, 0, (gy - (i + 1) * sh) * D, W * D, sh * D, 0, 0, W + 12 * u, h); c.restore(); }
    c.globalAlpha = 0.16; c.fillStyle = '#bfe6ff'; for (let i = 0; i < 26; i++) { const y = top + ((i * 61.7) % 100) / 100 * (H - top), w2 = (14 + (i * 37) % 30) * u; c.fillRect(((i * 97.3 + Math.sin(t * 0.7 + i) * 14) % (W + 40)) - 20, y, w2 * (0.6 + 0.4 * Math.sin(t * 1.6 + i * 2)), 1.2 * u); } c.globalAlpha = 1;
  }
}
return {
  start(o) { opt = o; if (on) return; on = true; t = 0; shells = []; sparks = []; glows = []; comets = []; plan = calm ? [0.5] : []; prog = 0; act = null; actN = 0; },   // 1つめの出し物は扇
  stop() { on = false; shells = []; sparks = []; glows = []; act = null; },
  attach(el) { cv = el; c = el.getContext('2d'); }, resize, theme(k) { skyTo = k; }, lead(i) { lead = i; }, opening(sec) { open = sec; },
  step(dt) { if (on && W) { step(dt); draw(); } },
  tap(x, y) { if (on && y < gy) shoot(x, y, { up: 0.42, size: rnd(46, 66) }); },   // 夜空をさわると、そこに花火
  get on() { return on; }, get busy() { return [shells.length, sparks.length]; },
};
})();

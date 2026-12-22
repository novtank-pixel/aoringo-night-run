// あおりんごナイトラン — 世界の中身（ステージの形・動き・敵・ボス）。画面や音には触らないので、画面なしでも動かして確かめられる。
const WORLD = (() => {
'use strict';
const T = 16, VW = 400, VH = 240;                          // マス目と画面の大きさ
const WALK = 92, RUN = 158, JUMP = 290, STEP = 1 / 120;    // 速さとジャンプ力
const BEAT = 1.6;                                          // 出たり消えたりする床の間隔（秒）
const STAGES = [
  { name: '夜の遊園地', theme: 'park', par: 150 },
  { name: '星くずの箱舟', theme: 'ark', par: 210, boss: 'cloud', bonus: 3000 },
  { name: '海の底の都', theme: 'sea', par: 190, water: true },
  { name: '白い大広間', theme: 'white', par: 210, boss: 'mirror', bonus: 3000 },
  { name: 'ことばの塔', theme: 'tower', par: 240, boss: 'singer', bonus: 4000 },
  { name: '影の大王', theme: 'king', par: 160, boss: 'king', bonus: 8000 },
];
const SOLID = new Set(['#', 'D', 'B', 'G', 'U', 'm', 's', 'w', 'h']);   // D=船の板 m/s/w/h=アイテム入りの箱
const GIFT = { m: 'big', s: 'star', w: 'wing', h: 'heart' };
let S = null;
const isSolid = c => SOLID.has(c);
const tileAt = (tx, ty) => (tx < 0 || tx >= S.cols ? '#' : ty < 0 || ty >= S.rows ? ' ' : S.grid[ty][tx]);
const setTile = (tx, ty, c) => { const r = S.grid[ty]; S.grid[ty] = r.slice(0, tx) + c + r.slice(tx + 1); };
const beatOn = c => (Math.floor(S.time / BEAT) % 2 === 0) === (c === '1');
const isTop = c => c === '=' || c === '~' || ((c === '1' || c === '2') && beatOn(c));   // 上からだけ乗れる床
const ev = (k, x, y, a) => { S.ev.push({ k, x, y, a }); };
const rnd = () => { S.seed = (S.seed * 1103515245 + 12345) & 0x7fffffff; return S.seed / 0x7fffffff; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- ステージの形 ----------
function build(n) {
  const cols = [212, 160, 200, 190, 25, 57][n], floor = 13; let rows = n === 4 ? 84 : 15;
  const G = Array.from({ length: rows }, () => new Array(cols).fill(' ')), ents = [];
  const add = (k, x, y, o) => { ents.push({ k, x, y, ...o }); };
  const set = (x, y, c) => { if (x >= 0 && x < cols && y >= 0 && y < rows) G[y][x] = c; };
  const fill = (x0, x1, y0, y1, c = '#') => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(x, y, c); };
  const g = (x0, x1, top = floor) => fill(x0, x1, top, rows - 1);
  const top = (x0, x1, bot = 1) => fill(x0, x1, 0, bot);          // 天井
  const br = (x, y, w = 1) => fill(x, x + w - 1, y, y, 'B');
  const cl = (x, y, w, c = '=') => fill(x, x + w - 1, y, y, c);
  const sp = (x0, x1, y = 12) => fill(x0, x1, y, y, '^');
  const ap = (x, y) => add('apple', x * T + 8, y * T + 8);
  const row = (x, y, k) => { for (let i = 0; i < k; i++) ap(x + i, y); };
  const arc = (x, y, k, hh) => { for (let i = 0; i < k; i++) { const u = i / (k - 1); ap(x + i, y - hh * 4 * u * (1 - u)); } };
  const gold = (x, y) => add('gold', x * T + 8, y * T + 8);
  const walker = (x, fy = floor, o) => add('walker', x * T + 8, fy * T - 6, { vx: -26, o: 0, ...o });
  const spiky = (x, fy = floor) => add('walker', x * T + 8, fy * T - 6, { vx: -20, o: 0, spike: true });
  const hang = x => add('walker', x * T + 8, 2 * T + 6, { vx: -26, o: 1 });         // 天井を歩く敵
  const flyer = (x, y, amp = 14, o) => add('flyer', x * T + 8, y * T + 8, { y0: y * T + 8, amp, t: 0, ...o });
  const jelly = (x, y, amp = 30, t = 0) => add('jelly', x * T + 8, y * T + 8, { y0: y * T + 8, amp, t });
  const spring = (x, fy = floor) => add('spring', x * T + 8, fy * T - 8, { sq: 0 });
  const check = (x, fy = floor, o = 0) => add('check', x * T + 8, fy * T, { on: false, o });
  const sign = (x, s, fy = floor) => add('sign', x * T + 8, fy * T, { s });
  // 動く足場：w=幅(マス) ax,ay=ゆれ幅(px) p=ひとまわりの秒数
  const plat = (x, y, w, ax, ay, p, o) => add('plat', x * T, y * T, { x0: x * T, y0: y * T, w: w * T, ax, ay, p, t: 0, skin: 'boat', ...o });
  const gate = (x, f) => add('gate', x * T, 0, { f });            // 通ると上下がひっくり返る門（右側の向き f）
  const flow = (x, y, w, hh, fx, fy) => add('flow', x * T, y * T, { w: w * T, h: hh * T, fx, fy });
  const lv = { sx: 5 * T, sy: 13 * T, lock: null, chase: null, rise: null };

  if (n === 0) {
    g(0, 30); row(8, 10, 4); br(14, 9, 3); set(14, 9, 'G'); set(16, 9, 'G'); walker(22); arc(30, 10, 5, 1.5);
    g(34, 58); g(40, 43, 12); g(44, 47, 11); walker(51); walker(55); br(50, 9, 5); set(52, 9, 'G'); set(54, 9, 'm'); gold(52, 6); flyer(60, 10.5);
    g(62, 96); sp(69, 70); spring(75); cl(77, 8, 4); row(77, 7, 4); cl(83, 6, 3); gold(84, 4); walker(81); walker(87); row(88, 12, 4); check(93);
    cl(98, 11, 2); g(101, 108); walker(105); cl(110, 11, 3); cl(115, 9, 3); cl(120, 11, 3); cl(125, 9, 3);
    row(110, 10, 3); row(115, 8, 3); row(120, 10, 3); row(125, 8, 3); flyer(118.5, 10); flyer(129, 11);
    g(131, 160); g(134, 137, 11); g(138, 141, 9); br(144, 9, 7); set(145, 9, 'G'); set(147, 9, 's'); set(149, 9, 'G'); walker(145); walker(148); walker(151);
    sp(154, 155); spring(157); gold(157, 6);
    cl(164, 12, 2); flyer(162, 10.5); flyer(167, 10.5); arc(161, 8, 8, 1.5);
    g(169, 211); walker(172); g(176, 178, 12); g(179, 181, 11); g(182, 184, 10); g(185, 187, 9); row(190, 12, 5); add('goal', 198 * T + 8, 13 * T);
  } else if (n === 1) {
    // 港
    g(0, 19); sign(8, 'しずかに！'); row(9, 9, 3); br(11, 9, 3); set(12, 9, 'm'); walker(16);
    plat(21, 12.2, 3, 34, 0, 4.4); arc(20, 9, 7, 2); g(28, 45); walker(33); walker(36); br(38, 9, 4); set(39, 9, 'G'); set(41, 9, 'G'); g(42, 45, 11); row(42, 10, 4);
    // クジラの背中：しおふきで雲の上へ
    plat(48, 12.3, 5, 0, 5, 3.4, { skin: 'whale', blow: 4.2 }); row(49, 6, 3); cl(53, 4, 4); gold(55, 2.6); row(53, 3, 2);
    g(56, 74); walker(60); sp(64, 65); set(62, 8, 'B'); set(63, 8, 'h'); walker(68); check(72);
    // 波の上の小舟
    plat(76, 12, 3, 0, 26, 3.2); plat(81, 10.5, 3, 30, 0, 3.8); cl(87, 9, 3); row(87, 8, 3); plat(92, 11, 3, 0, 34, 3.6, { t: 1.2 }); flyer(79.5, 7); flyer(90, 7.5); arc(76, 8, 6, 1.5);
    g(97, 113); spiky(101); set(104, 9, 'w'); br(103, 9); br(105, 9); walker(107); cl(108, 5, 3); gold(109, 2.4); row(108, 4, 3); walker(111);
    cl(114, 13, 9, '~'); flyer(118, 9.5); arc(114, 10, 9, 1.5);
    g(123, 131); check(127); sign(129, '船が出るぞ');
    fill(132, 157, 13, 14, 'D'); g(158, 159, 6);
    lv.lock = { at: 134.5 * T, x0: 132.5 * T, x1: 157.5 * T, sail: 17 };
  } else if (n === 2) {
    // 水の中：ジャンプを何度も押して泳ぐ
    top(0, 199, 0); g(0, 199, 14); lv.sy = 14 * T;
    sign(8, 'ジャンプで泳げ', 14); row(11, 8, 4); fill(16, 18, 10, 13); fill(22, 24, 1, 5); arc(17, 8, 7, -1.5);
    add('fish', 27 * T, 6 * T, { vx: -34, t: 0, y0: 6 * T }); add('fish', 33 * T, 10 * T, { vx: -40, t: 1, y0: 10 * T });
    fill(31, 33, 9, 13); set(32, 8, '^'); fill(38, 40, 1, 6); set(39, 7, 'v'); row(35, 9, 3); set(36, 4, 'm'); set(35, 4, 'B'); set(37, 4, 'B'); walker(36, 14);
    fill(45, 58, 5, 6); row(47, 3, 4); gold(53, 2.6); jelly(50, 9.5, 26); jelly(55, 9.5, 26, 1.4); row(47, 12, 9); fill(58, 58, 1, 4);
    // 上へ吹き上げる流れと、横の流れ
    flow(61, 2, 3, 12, 0, -620); fill(65, 67, 6, 13); row(62, 4, 2); row(62, 7, 2); add('fish', 73 * T, 4 * T, { vx: -38, t: 0, y0: 4 * T });
    flow(69, 8, 16, 5, 240, 0); jelly(74, 6, 40); jelly(79, 7, 40, 1); jelly(84, 6, 40, 2); row(70, 11, 5); row(77, 11, 5); set(70, 5, 's'); check(89, 14);
    fill(92, 94, 1, 7); fill(98, 100, 7, 13); fill(104, 106, 1, 7); fill(110, 112, 7, 13); set(99, 6, '^'); set(111, 6, '^'); arc(93, 10, 7, -1); arc(99, 4, 6, 1); arc(105, 10, 7, -1);
    add('fish', 103 * T, 10 * T, { vx: -30, t: 0, y0: 10 * T }); add('fish', 116 * T, 5 * T, { vx: -42, t: 0, y0: 5 * T }); gold(108, 2.2); jelly(116, 8, 36); set(115, 9, 'h');
    spiky(118, 14); check(124, 14); sign(127, 'うしろを見るな', 14);
    // 大きな魚に追われる
    fill(136, 137, 8, 13); fill(143, 144, 1, 7); fill(150, 151, 9, 13); fill(150, 151, 1, 3); fill(157, 158, 1, 8); fill(164, 165, 6, 13); fill(171, 172, 1, 7); fill(171, 172, 12, 13); fill(178, 179, 8, 13);
    arc(134, 5, 6, 1); arc(141, 11, 6, -1); row(148, 6, 5); row(156, 11, 4); arc(162, 3, 6, 0.5); row(170, 9, 4); gold(158, 12); row(176, 5, 5);
    lv.chase = { at: 131 * T, end: 186 * T, v: 72, x: 0, on: false, done: false };
    row(189, 12, 4); add('goal', 195 * T, 14 * T);
  } else if (n === 3) {
    // 天井と床がある大広間：光の門をくぐると上下がひっくり返る
    top(0, 189); g(0, 24); sign(7, '天地無用'); row(9, 12, 3); br(13, 9, 3); set(14, 9, 'G'); walker(17); gate(22, 1);
    row(26, 2, 4); hang(31); hang(35); fill(38, 39, 2, 2, 'v'); row(41, 3, 4); hang(45); set(43, 5, 'm'); gate(50, 0); g(47, 58); gold(34, 6);
    // 音に合わせて出たり消えたりする床
    cl(60, 11, 3, '1'); cl(65, 10, 3, '2'); cl(70, 9, 3, '1'); cl(75, 10, 3, '2'); cl(80, 11, 3, '1'); row(60, 9, 3); row(65, 8, 3); row(70, 7, 3); row(75, 8, 3); row(80, 9, 3); flyer(73.5, 5); gold(71, 4);
    g(84, 98); walker(88); spiky(92); set(90, 9, 'h'); check(95);
    // 天井と床を行ったり来たり
    gate(98, 1); fill(100, 108, 0, 1, ' '); cl(100, 3, 3); cl(105, 3, 4); row(100, 4, 3); row(105, 4, 4); hang(112); hang(115); gate(118, 0); g(116, 126); walker(122); sp(124, 124);
    gate(127, 1); fill(130, 133, 0, 1, ' '); hang(136); fill(138, 139, 2, 2, 'v'); row(134, 3, 4); gold(141, 9); set(142, 5, 's'); hang(145); hang(147); gate(150, 0); g(143, 189); row(151, 12, 3); set(154, 9, 'm'); check(157);
    lv.lock = { at: 163 * T, x0: 162 * T, x1: 187 * T };
  } else if (n === 4) {
    // 上へのぼる塔。下から影がせまる
    fill(0, 0, 0, 83); fill(24, 24, 0, 83); g(0, 24, 81); lv.sx = 4 * T; lv.sy = 81 * T; sign(8, '上へ', 81); row(10, 79, 5); set(12, 77, 'w');
    cl(5, 78, 5); cl(15, 78, 5); cl(18, 75, 5); row(18, 74, 5); cl(10, 72, 6); walker(13, 72); cl(2, 69, 6); row(3, 68, 4); cl(9, 66, 4, '~'); cl(14, 64, 4, '~'); cl(19, 62, 4); spring(21, 62); row(20, 57, 3); row(20, 54, 3);
    cl(12, 55, 7); gold(22, 51); check(15, 55); walker(17, 55); flyer(8, 53, 10);
    plat(4, 54, 3, 24, 0, 3.8, { skin: 'lift' }); cl(2, 51, 3); row(2, 50, 3); plat(8, 49, 3, 0, 38, 4.2, { skin: 'lift' }); cl(13, 46, 4); set(14, 42, 'B'); set(15, 42, 'm'); set(16, 42, 'B'); walker(15, 46);
    cl(19, 44, 3, '1'); cl(20, 41, 3, '2'); cl(15, 38, 4, '1'); cl(9, 36, 4, '2'); row(19, 43, 3); row(20, 40, 3); row(15, 37, 4); row(9, 35, 4); cl(2, 34, 6); check(4, 34); gold(2, 30.5); flyer(12, 32, 16);
    cl(9, 31, 4, '~'); cl(14, 29, 4, '~'); cl(19, 27, 4); spring(21, 27); row(20, 22, 3); row(20, 19, 3); cl(12, 21, 7); spiky(15, 21); flyer(9, 19, 14); cl(3, 19, 6); set(5, 15, 'h'); row(3, 18, 3);
    plat(10, 16, 3, 26, 0, 3.4, { skin: 'lift' }); cl(17, 14, 5, '1'); cl(17, 11, 5, '2'); row(17, 13, 5); row(17, 10, 5); gold(22, 7.5); cl(9, 9, 6); walker(12, 9); cl(2, 7, 6); 
    // 塔のてっぺん：上に16段の舞台を足す（下の段を全部16段ぶん下へずらす）
    for (let i = 0; i < 16; i++) { G.unshift(new Array(cols).fill(' ')); G[0][0] = G[0][24] = '#'; }
    for (const e of ents) { e.y += 16 * T; if (e.y0 !== undefined) e.y0 += 16 * T; }
    lv.sy += 16 * T; rows = 100;
    cl(9, 20, 4); check(12, 20); cl(15, 17, 5); spring(17, 17); cl(1, 13, 23); cl(4, 9, 4); cl(17, 9, 4); row(4, 8, 4); row(17, 8, 4); row(16, 14, 3);
    lv.rise = { from: 88 * T, y: 0, v: 17, on: false };
    lv.lock = { at: 0, top: 13 * T, x0: T, x1: 24 * T };
  } else {
    g(0, 56); top(0, 56); sign(6, 'おやすみ中'); row(8, 12, 4); br(13, 9, 5); set(14, 9, 'm'); set(16, 9, 'h'); walker(18); spiky(23); set(21, 8, 'w'); row(24, 9, 3); gold(26, 5); gold(12, 4); gold(17, 4); cl(24, 7, 4); cl(10, 6, 9); check(28); row(9, 5, 9);
    cl(35, 9, 4); cl(48, 9, 4); cl(35, 5, 4); cl(48, 5, 4);
    lv.lock = { at: 33 * T, x0: 31 * T, x1: 56 * T };
  }
  const grid = G.map(r => r.join(''));
  ents.forEach((e, i) => { e.id = i + 1; });
  let total = ents.filter(e => e.k === 'apple').length; for (const r of grid) for (const c of r) if (c === 'G') total++;
  if (n === 1) total += SAIL.filter(s => s[1] === 'apple').length;
  return { cols, rows, grid, ents, total, ...lv };
}
// 箱舟が走っている間に流れてくる物：[秒, 種類, 高さ(マス), 出る場所の右へのずれ]
const SAIL = [];
for (const [t, y] of [[1.2, 11], [1.45, 10], [1.7, 9.5], [1.95, 10], [2.2, 11], [6.2, 10], [6.45, 9], [6.7, 8.5], [6.95, 9], [7.2, 10], [11.4, 9], [11.65, 8], [11.9, 7.5], [12.15, 8], [12.4, 9]]) SAIL.push([t, 'apple', y]);
for (const [t, y] of [[3, 11], [4.2, 9.5], [5.3, 11], [8.3, 11], [8.9, 9], [9.5, 11], [13, 11], [13.7, 9.6], [14.4, 11]]) SAIL.push([t, 'flyer', y]);
SAIL.push([10.4, 'gold', 7.5], [15.6, 'itemh', 6]);
SAIL.sort((a, b) => a[0] - b[0]);

// ---------- はじめる ----------
function create(n, from) {
  const L = build(n);
  S = {
    n, theme: STAGES[n].theme, water: !!STAGES[n].water, ...L, state: 'play', flip: 0, flipT: 9, ev: [], seed: 4321 + n, nid: 9000,
    h: { x: L.sx, y: L.sy - 14, w: 10, h: 14, vx: 0, vy: 0, onGround: true, face: 1, coyote: 0, buffer: 0, springJump: false, inv: 0, combo: 0, walk: 0, big: false, wing: false, star: 0, air: 0, ride: 0, squash: 0 },
    cam: 0, cy: Math.max(0, L.rows * T - VH), score: 0, apples: 0, golds: 0, hearts: 3, time: 0, clock: 0, hold: 0, boss: null, locked: false, sail: -1, wind: 0, dark: 0, dead: -1, crumb: {}, tr: [], ck: -1,
  };
  S.spawn = { x: S.h.x, fy: L.sy, o: 0 };
  if (from) {
    S.spawn = { ...from }; S.ents.forEach(e => { if (e.k === 'check' && e.id <= from.id) e.on = true; }); S.ck = from.id; respawn();
    S.h.inv = 1;
  }
  S.cam = clampCam(S.h.x - VW * 0.35);
  return S;
}
const clampCam = v => (S.locked && !S.lock.top ? S.lock.x0 : clamp(v, 0, S.cols * T - VW));
function respawn() {
  const h = S.h, p = S.spawn;
  if (S.flip !== p.o) flip();
  h.x = p.x; h.y = (S.flip ? S.rows * T - p.fy : p.fy) - h.h; h.vx = 0; h.vy = 0; h.combo = 0; h.face = 1; h.ride = 0;
  S.cam = clampCam(h.x - VW * 0.35); S.cy = clamp(h.y - VH * 0.6, 0, S.rows * T - VH);
  if (S.chase && !S.chase.done) { S.chase.on = false; }
  if (S.rise) { S.rise.y = p.fy + 150; if (p.fy > S.rise.from) S.rise.on = false; }
}
// 上下をひっくり返す：世界の方を上下に入れ替える（重力はいつも下向きのまま）。絵を描く側が逆さに描く
function flip() {
  const H = S.rows * T, h = S.h, sw = { '^': 'v', v: '^' };
  S.grid = S.grid.slice().reverse().map(r => r.replace(/[\^v]/g, c => sw[c]));
  for (const e of S.ents) {
    if (e.k === 'plat' || e.k === 'gate' || e.k === 'flow') continue;
    e.y = H - e.y; if (e.y0 !== undefined) e.y0 = H - e.y0; if (e.vy) e.vy = -e.vy;
  }
  h.y = H - h.y - h.h; h.vy = -h.vy * 0.3; h.onGround = false; h.coyote = 0; h.ride = 0; h.springJump = false;
  if (S.boss) S.boss.y = H - S.boss.y;
  S.crumb = {}; S.flip ^= 1; S.flipT = 0; ev('flip', h.x, h.y);
}

// ---------- 点・けが・力 ----------
function addScore(v, x, y, label) { S.score += v; ev('pop', x, y, label || String(v)); }
const overlap = (x, y, w, hh) => { const h = S.h; return h.x < x + w && h.x + h.w > x && h.y < y + hh && h.y + h.h > y; };
function hurt(fell) {
  const h = S.h;
  if (S.state !== 'play' || S.dead >= 0) return;
  if (!fell) {
    if (h.inv > 0 || h.star > 0) return;
    if (h.big || h.wing) { if (h.big) size(false); else h.wing = false; h.inv = 1.8; h.vy = -170; ev('shrink', h.x + h.w / 2, h.y); return; }
  }
  S.hearts--;
  if (S.hearts <= 0) { S.hearts = 0; S.state = 'over'; ev('over', h.x, h.y); return; }
  ev('hurt', h.x + h.w / 2, h.y);
  if (fell) respawn(); else { h.vy = S.water ? -90 : -210; h.vx = -h.face * 90; }
  h.inv = 1.8;
}
function size(big) {   // 大きくなる・もどる（足もとは動かさない）
  const h = S.h, cx = h.x + h.w / 2, bottom = h.y + h.h;
  h.big = big; h.w = big ? 14 : 10; h.h = big ? 24 : 14; h.x = cx - h.w / 2; h.y = bottom - h.h;
  const t0 = Math.floor(h.y / T), t1 = Math.floor((bottom - 0.01) / T);
  for (let ty = t0; ty <= t1; ty++) {
    if (isSolid(tileAt(Math.floor(h.x / T), ty))) h.x = (Math.floor(h.x / T) + 1) * T;
    else if (isSolid(tileAt(Math.floor((h.x + h.w) / T), ty))) h.x = Math.floor((h.x + h.w) / T) * T - h.w - 0.001;
  }
}
function power(kind, x, y) {
  const h = S.h; ev('power', x, y, kind); addScore(300, x, y - 10, { big: 'でっかりんご！', star: 'にじの光！ 無敵', wing: 'つばさの葉！ 空中でもう1回とべる', heart: 'ハート回復' }[kind]);
  if (kind === 'big') { if (!h.big) size(true); } else if (kind === 'star') h.star = 9; else if (kind === 'wing') h.wing = true; else S.hearts = Math.min(3, S.hearts + 1);
}
function bump(tx, ty) {
  const c = tileAt(tx, ty), x = tx * T + 8, y = ty * T;
  if (c === 'G') { setTile(tx, ty, 'U'); S.apples++; ev('bump', tx, ty); ev('apple', x, y - 4); addScore(100, x, y - 6); }
  else if (GIFT[c]) { setTile(tx, ty, 'U'); ev('bump', tx, ty); ev('open', x, y); S.ents.push({ k: 'item', t: GIFT[c], x, y: y - 8, vx: GIFT[c] === 'heart' || GIFT[c] === 'wing' ? 0 : 42, vy: S.water ? -40 : -170, id: ++S.nid, age: 0 }); }
  else if (c === 'B' && S.h.big) { setTile(tx, ty, ' '); ev('break', x, y + 8); addScore(50, x, y); }
  else { ev('bump', tx, ty); ev('knock', x, y); }
}
function kill(e, how) {
  const h = S.h; e.dead = true; e.dt = 0;
  if (how === 'star') { addScore(300, e.x, e.y - 12); ev('kill', e.x, e.y, 6); return; }
  h.combo++; const pts = Math.min(3200, 200 * Math.pow(2, h.combo - 1));
  addScore(e.free ? 0 : pts, e.x, e.y - 12, e.free ? '　' : h.combo > 1 ? pts + ' ×' + h.combo + '連' : String(pts));
  ev('kill', e.x, e.y, Math.min(h.combo, 6)); S.hold = 0.035;
  h.vy = S.inJump ? -300 : -210; if (S.water) h.vy = -150; h.springJump = false; h.onGround = false; h.air = 1;
}
// 敵に当たった時：上から踏めば倒す、無敵なら体当たりで倒す
function touch(e, hw, hh, stomp) {
  const h = S.h; if (!overlap(e.x - hw, e.y - hh, hw * 2, hh * 2)) return;
  if (h.star > 0) { kill(e, 'star'); return; }
  if (stomp && h.vy > -30 && h.y + h.h < e.y + 4) { kill(e); return; }
  hurt(false);
}

// ---------- 1コマ進める ----------
function step(inp) {
  const dt = STEP, h = S.h;
  S.clock += dt; S.inJump = inp.jump; S.flipT += dt;
  if (inp.press) h.buffer = 0.12;
  if (S.hold > 0) { S.hold -= dt; return; }
  if (S.state !== 'play') return;
  if (S.dead < 0) S.time += dt; else { S.dead += dt; if (S.dead > 2.6) { S.state = 'clear'; ev('goal', h.x, h.y); return; } }
  if (S.dark > 0) S.dark -= dt;

  // 動く足場（乗っていれば一緒に動く）
  for (const e of S.ents) if (e.k === 'plat') {
    e.t += dt; const u = Math.sin(e.t / e.p * 6.2832), nx = e.x0 + e.ax * u, ny = e.y0 + e.ay * u;
    if (h.ride === e.id) { h.x += nx - e.x; h.y = ny - h.h; }
    e.x = nx; e.y = ny;
    if (e.blow) {   // しおふき
      const b = e.t % e.blow; e.on = b > e.blow - 1.7;
      if (b > e.blow - 1.7 && b - dt <= e.blow - 1.7) ev('blow', e.x + e.w / 2, e.y);
      const cx = e.x + e.w / 2; if (e.on && h.x + h.w > cx - 15 && h.x < cx + 15 && h.y + h.h <= e.y + 3 && h.y > e.y - 140) { h.vy = Math.max(-235, h.vy - 2600 * dt); h.springJump = true; h.ride = 0; }
    }
  }
  // 左右
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), k = S.water ? 0.79 : h.star > 0 ? 1.12 : 1, maxv = (inp.run ? RUN : WALK) * k;
  if (dir !== 0) {
    const opposite = h.vx !== 0 && Math.sign(h.vx) !== dir, acc = opposite && h.onGround ? 900 : (h.onGround ? (inp.run ? 560 : 460) : 340);
    h.vx += dir * acc * dt;
    if (Math.abs(h.vx) > maxv) h.vx = Math.sign(h.vx) * Math.max(maxv, Math.abs(h.vx) - 500 * dt - acc * dt);
    h.face = dir;
  } else { const f = (h.onGround ? 620 : S.water ? 200 : 120) * dt; h.vx = Math.abs(h.vx) <= f ? 0 : h.vx - Math.sign(h.vx) * f; }
  for (const e of S.ents) if (e.k === 'flow' && overlap(e.x, e.y, e.w, e.h)) { h.vx = clamp(h.vx + e.fx * dt, -190, 190); h.vy = Math.max(-170, h.vy + e.fy * dt); }
  // ジャンプ（押すのが少し早くても遅くても拾う）
  if (!inp.press) h.buffer -= dt;
  h.coyote = h.onGround ? 0.09 : h.coyote - dt; if (h.onGround) h.air = 1;
  if (S.water) {
    if (h.buffer > 0) { h.vy = h.onGround ? -165 : -140; h.onGround = false; h.buffer = 0; h.ride = 0; ev('swim', h.x + h.w / 2, h.y + h.h); }
    h.vy = Math.min(h.vy + 330 * dt, inp.jump ? 70 : 105);
  } else {
    if (h.buffer > 0 && h.coyote > 0) { h.vy = -(JUMP + Math.abs(h.vx) * 0.22); h.onGround = false; h.coyote = 0; h.buffer = 0; h.springJump = false; h.ride = 0; ev('jump', h.x + h.w / 2, h.y + h.h); }
    else if (h.buffer > 0 && h.wing && h.air > 0) { h.vy = -JUMP; h.air = 0; h.buffer = 0; h.springJump = false; ev('flap', h.x + h.w / 2, h.y + h.h); }
    const grav = h.vy < 0 ? (h.springJump ? 700 : (inp.jump ? 600 : 1700)) : 1300;
    h.vy = Math.min(h.vy + grav * dt, 380);
  }
  // 横の当たり
  h.x += h.vx * dt;
  {
    const t0 = Math.floor(h.y / T), t1 = Math.floor((h.y + h.h - 0.01) / T);
    if (h.vx > 0 || (h.ride && h.vx >= 0)) { const tx = Math.floor((h.x + h.w) / T); for (let ty = t0; ty <= t1; ty++) if (isSolid(tileAt(tx, ty))) { h.x = tx * T - h.w - 0.001; h.vx = 0; break; } }
    if (h.vx < 0 || h.ride) { const tx = Math.floor(h.x / T); for (let ty = t0; ty <= t1; ty++) if (isSolid(tileAt(tx, ty))) { h.x = (tx + 1) * T; h.vx = 0; break; } }
    if (S.locked) h.x = clamp(h.x, S.lock.x0 + 2, S.lock.x1 - h.w - 2);
  }
  // 縦の当たり
  const prev = h.y + h.h, was = h.onGround, fallV = h.vy; h.y += h.vy * dt; h.onGround = false; const rode = h.ride; h.ride = 0;
  {
    const l = Math.floor(h.x / T), r = Math.floor((h.x + h.w - 0.01) / T);
    if (h.vy > 0) {
      const ty = Math.floor((h.y + h.h) / T);
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(tx, ty);
        if (isSolid(c) || (isTop(c) && prev <= ty * T + 0.01)) {
          h.y = ty * T - h.h; h.vy = 0; h.onGround = true; h.springJump = false;
          if (c === '~' && !S.crumb[tx + ',' + ty]) for (let q = tx; tileAt(q, ty) === '~' && q < tx + 2; q++) S.crumb[q + ',' + ty] = 0.0001;
          break;
        }
      }
      if (!h.onGround) for (const e of S.ents) if (e.k === 'plat' && h.x + h.w > e.x + 1 && h.x < e.x + e.w - 1 && prev <= e.y + 3 && h.y + h.h >= e.y - 0.5) { h.y = e.y - h.h; h.vy = 0; h.onGround = true; h.springJump = false; h.ride = e.id; break; }
    } else if (h.vy < 0) {
      const ty = Math.floor(h.y / T), mid = Math.floor((h.x + h.w / 2) / T);
      for (const tx of [mid, l, r]) if (isSolid(tileAt(tx, ty))) { h.y = (ty + 1) * T; h.vy = 0; bump(tx, ty); break; }
    }
  }
  if (h.onGround && !was) { h.combo = 0; if (fallV > 150 && !rode) ev('land', h.x + h.w / 2, h.y + h.h, fallV); }
  if (h.onGround) h.walk += Math.abs(h.vx) * dt * 0.22;
  if (h.inv > 0) h.inv -= dt;
  if (h.star > 0) { h.star -= dt; if (h.star <= 0) ev('starend', h.x, h.y); }
  for (const key in S.crumb) {   // くずれる床：乗って0.5秒で落ち、3.5秒でもどる
    const a = S.crumb[key], b = a + dt, [tx, ty] = key.split(',').map(Number); S.crumb[key] = b;
    if (a < 0.5 && b >= 0.5) { setTile(tx, ty, ' '); ev('crumble', tx * T + 8, ty * T + 4); }
    if (b > 3.5) { setTile(tx, ty, '~'); delete S.crumb[key]; }
  }
  // とげ
  if (h.inv <= 0 && h.star <= 0) {
    const l = Math.floor(h.x / T), r = Math.floor((h.x + h.w - 0.01) / T);
    out: for (let ty = Math.floor(h.y / T); ty <= Math.floor((h.y + h.h - 1) / T); ty++) for (let tx = l; tx <= r; tx++) {
      const c = tileAt(tx, ty); if ((c === '^' && overlap(tx * T + 3, ty * T + 7, 10, 9)) || (c === 'v' && overlap(tx * T + 3, ty * T, 10, 9))) { hurt(false); break out; }
    }
  }
  if (S.state === 'play' && h.y > S.rows * T + 24) hurt(true);
  if (S.state !== 'play') return;
  stepEnts(dt); if (S.state !== 'play') return;
  if (S.lock && !S.locked && (S.lock.top ? h.onGround && h.y + h.h <= S.lock.top + 1 && h.y > S.lock.top - 40 : h.x > S.lock.at)) lockIn();
  if (S.sail >= 0) sailing(dt);
  if (S.boss) stepBoss(dt);
  if (S.chase) chasing(dt);
  if (S.rise) rising(dt);
  // カメラ
  const target = h.x + h.w / 2 - VW * 0.42 + h.face * 24, ct = clampCam(target);
  S.cam += (ct - S.cam) * Math.min(1, dt * 5);
  if (!S.locked) S.cam = clampCam(S.cam);
  if (S.rows * T > VH) S.cy = clamp(S.cy + ((S.locked ? 0 : h.y - VH * 0.58) - S.cy) * Math.min(1, dt * 5), 0, S.rows * T - VH);
}
function stepEnts(dt) {
  const h = S.h;
  for (const e of S.ents) {
    if (e.gone) continue;
    const active = e.x > S.cam - 60 && e.x < S.cam + VW + 60 && e.y > S.cy - 60 && e.y < S.cy + VH + 60;
    if (e.dead) { e.dt += dt; if (e.dt > 0.35) e.gone = true; continue; }
    if (e.k === 'apple' || e.k === 'gold') {
      if (e.vx) { e.x += e.vx * dt; if (e.x < S.cam - 30) { e.gone = true; continue; } }
      const r = e.k === 'apple' ? 6 : 7;
      if (overlap(e.x - r, e.y - r, r * 2, r * 2)) { e.gone = true; if (r === 6) S.apples++; else S.golds++; ev(e.k, e.x, e.y); addScore(r === 6 ? 100 : 1000, e.x, e.y - 8); }
    } else if (e.k === 'item') {
      e.age += dt; e.vy = Math.min(e.vy + (S.water ? 60 : 520) * dt, S.water ? 30 : 260);
      if (e.t === 'wing' && e.vy > 28) e.vy = 28; if (e.t === 'heart' && e.vy > 40) e.vy = 40;
      e.x += e.vx * dt; if (isSolid(tileAt(Math.floor((e.x + Math.sign(e.vx) * 7) / T), Math.floor(e.y / T)))) e.vx = -e.vx;
      const y2 = e.y + e.vy * dt, ty = Math.floor((y2 + 7) / T), c = tileAt(Math.floor(e.x / T), ty);
      if (e.vy > 0 && (isSolid(c) || (isTop(c) && e.y + 7 <= ty * T + 0.5))) { e.y = ty * T - 7.01; e.vy = e.t === 'star' ? -190 : 0; } else e.y = y2;
      if (e.y > S.rows * T + 30 || e.age > 16) { e.gone = true; continue; }
      if (e.age > 0.25 && overlap(e.x - 8, e.y - 8, 16, 16)) { e.gone = true; power(e.t, e.x, e.y); }
    } else if (e.k === 'walker') {
      if (!active) continue;
      const on = e.o ^ S.flip; e.x += e.vx * dt;
      const fx = Math.floor((e.x + Math.sign(e.vx) * 7) / T), ty = Math.floor(e.y / T), below = tileAt(fx, ty + (on ? -1 : 1));
      if (isSolid(tileAt(fx, ty)) || !(isSolid(below) || (!on && isTop(below)))) e.vx = -e.vx;
      touch(e, 7, 6, !on && !e.spike);
    } else if (e.k === 'flyer') {
      if (!active) continue;
      e.t += dt; e.y = e.y0 + Math.sin(e.t * 2.2) * e.amp; if (e.vx) { e.x += e.vx * dt; if (e.x < S.cam - 40) { e.gone = true; continue; } }
      touch(e, 7, 6, true);
    } else if (e.k === 'fish') {
      if (!active) continue;
      e.t += dt; e.x += e.vx * dt; e.y = e.y0 + Math.sin(e.t * 2) * 12; const fx = Math.floor((e.x + Math.sign(e.vx) * 9) / T); if (isSolid(tileAt(fx, Math.floor(e.y / T)))) e.vx = -e.vx;
      touch(e, 8, 6, true);
    } else if (e.k === 'jelly') {
      e.t += dt; e.y = e.y0 + Math.sin(e.t * 1.5) * e.amp; if (active) touch(e, 7, 8, false);
    } else if (e.k === 'spring') {
      if (e.sq > 0) e.sq -= dt;
      if (h.vy > 0 && h.x + h.w > e.x - 8 && h.x < e.x + 8 && h.y + h.h >= e.y && h.y + h.h <= e.y + 9) { h.y = e.y - h.h; h.vy = -425; h.springJump = true; h.onGround = false; h.air = 1; e.sq = 0.25; ev('spring', e.x, e.y); }
    } else if (e.k === 'check') {
      if (!e.on && (e.o ^ S.flip) === 0 && Math.abs(h.x + h.w / 2 - e.x) < (S.rows > 15 ? 14 : 9999) && h.x + h.w / 2 > e.x - (S.rows > 15 ? 14 : 0) && (S.rows <= 15 || Math.abs(h.y + h.h - e.y) < 30)) {
        e.on = true; S.spawn = { x: e.x - 5, fy: S.flip ? S.rows * T - e.y : e.y, o: e.o, id: e.id }; S.ck = e.id; ev('check', e.x, e.y); ev('pop', e.x, e.y - 44, 'チェックポイント');
      }
    } else if (e.k === 'gate') {
      const right = h.x + h.w / 2 > e.x; if (e.was === undefined) e.was = right;
      if (right !== e.was) { e.was = right; const want = right ? e.f : 1 - e.f; if (S.flip !== want) { flip(); return; } }
    } else if (e.k === 'goal') {
      if (Math.abs(h.x + h.w / 2 - e.x) < 9 && (S.rows <= 15 || Math.abs(h.y + h.h - e.y) < 40) || (S.rows <= 15 && h.x + h.w / 2 > e.x - 6)) { S.state = 'clear'; ev('goal', e.x, e.y); return; }
    } else if (e.k === 'shot') stepShot(e, dt);
    if (S.state !== 'play') return;
  }
  if (S.ents.some(e => e.gone)) S.ents = S.ents.filter(e => !e.gone);
}
// ボスの出す物：wave=床をはう波 bolt=かみなり note=とんでくる破片 hand=床から出る影の手
const shot = (t, x, y, o) => S.ents.push({ k: 'shot', t, x, y, age: 0, id: ++S.nid, ...o });
function stepShot(e, dt) {
  if (e.wait > 0) { e.wait -= dt; return; }
  e.age += dt; e.x += (e.vx || 0) * dt; const m = 20 + (e.hw || 0);
  if (e.age > e.life || (S.locked && (e.x < S.lock.x0 - m || e.x > S.lock.x1 + m))) { e.gone = true; return; }
  if (e.t === 'word') { if (overlap(e.x - e.hw, e.y - e.hh, e.hw * 2, e.hh * 2)) hurt(false); return; }
  if (e.t === 'char') { if (e.age > 0.45) { e.vy = Math.min(190, e.vy + 420 * dt); e.y += e.vy * dt; } else e.y += (18 - e.y) * dt * 8; if (e.y > FLOOR - 6) { ev('letter', e.x, FLOOR); e.gone = true; return; } if (overlap(e.x - 6, e.y - 6, 12, 12)) hurt(false); return; }
  if (e.t === 'donut') { if (overlap(e.x - 8, e.y - 8, 16, 16)) hurt(false); return; }
  if (e.t === 'bolt') { if (overlap(e.x - 9, 0, 18, e.y)) hurt(false); }
  else if (e.t === 'hand') { if (e.age > 0.6 && overlap(e.x - 8, e.y - 40, 16, 40)) hurt(false); }
  else if (e.t === 'wave') { if (overlap(e.x - 6, e.y - 11, 12, 11)) hurt(false); }
  else if (overlap(e.x - 5, e.y - 5, 10, 10)) hurt(false);
}
function lockIn() {
  S.locked = true; ev('lock', S.h.x, S.h.y); S.ents = S.ents.filter(e => !(e.k === 'walker' || e.k === 'flyer') || e.x > S.lock.x0);
  if (S.lock.top) { for (let x = 1; x < 24; x++) setTile(x, 13, '#'); S.rise = null; S.ents = S.ents.filter(e => e.y < 14 * T || e.k === 'check'); }   // 床がとじて舞台になる
  if (S.lock.sail) { S.sail = 0; ev('say', 0, 0, '箱舟、出航！'); } else bossIn();
}
function sailing(dt) {   // 箱舟が夜の海を走る間、敵とりんごが流れてくる
  const a = S.sail; S.sail += dt; S.wind = Math.min(1, S.sail / 2);
  for (const [t, k, y] of SAIL) if (a <= t && S.sail > t) {
    const x = S.lock.x1 + 14, o = { x, y: y * T, id: ++S.nid };
    if (k === 'flyer') S.ents.push({ k, ...o, y0: y * T, amp: 8, t: 0, vx: -78 });
    else if (k === 'itemh') S.ents.push({ k: 'item', t: 'heart', ...o, x: S.lock.x1 - 120, vx: -20, vy: 0, age: 0 });
    else S.ents.push({ k, ...o, vx: -92 });
  }
  if (S.sail > S.lock.sail) { S.sail = -1; bossIn(); }
}
// 追いかけてくる大きな魚
function chasing(dt) {
  const c = S.chase, h = S.h; if (c.done) return;
  if (!c.on) { if (h.x > c.at) { c.on = true; c.x = h.x - 180; ev('chase', c.x, 0); } return; }
  c.x += c.v * dt; if (c.x < h.x - 162) c.x = h.x - 162;
  if (c.x > c.end - 60 || h.x > c.end) { c.done = true; ev('chaseend', c.x, 0); return; }
  if (h.x < c.x + 34) hurt(true);
}
// 塔の下からせまる影
function rising(dt) {
  const r = S.rise, h = S.h;
  if (!r.on) { if (h.y < r.from) { r.on = true; r.y = h.y + 190; ev('rise', h.x, r.y); } return; }
  r.y -= r.v * dt; if (r.y > S.cy + VH + 70) r.y = S.cy + VH + 70;
  if (h.y + h.h > r.y + 8) hurt(true);
}

// ---------- ボス ----------
const FLOOR = 13 * T;
const HP = { cloud: 3, mirror: 3, singer: 3, king: 5 };
const WORDS = ['いいよ、もっと', 'もっといいよ', 'いいよ、もっと', 'ミスタードーナッツ！'];
const b0 = () => (S.lock.x0 + S.lock.x1) / 2;
function bossIn() {
  const t = STAGES[S.n].boss, L = S.lock;
  S.boss = { t, hp: HP[t], max: HP[t], x: (L.x0 + L.x1) / 2, y: -60, vx: 0, vy: 0, st: 'in', a: 0, n: 0, inv: 0, face: -1, hw: 26, hh: t === 'king' ? 28 : t === 'singer' ? 24 : 15, pat: 0 };
  if (t === 'singer') S.boss.side = S.h.x < b0() ? 1 : -1;
  if (t === 'mirror') { Object.assign(S.boss, { x: L.x0 + L.x1 - S.h.x, y: S.h.y + S.h.h, hw: 6, hh: 8 }); S.tr = []; }
  ev('boss', S.boss.x, 0, t);
}
const go = (b, st) => { b.st = st; b.a = 0; };
function bossHit(b) {
  b.hp--; S.hold = 0.11; ev('bosshit', b.x, b.y, b.hp); addScore(500, b.x, b.y - 26);
  S.h.vy = -320; S.h.springJump = true; S.h.onGround = false; S.h.inv = Math.max(S.h.inv, 0.5); S.h.combo = 0;
  if (b.hp <= 0) { S.dead = 0; S.hold = 0.35; S.ents = S.ents.filter(e => e.k !== 'shot' && !e.free); S.dark = 0; b.st = 'dead'; b.a = 0; addScore(STAGES[S.n].bonus, b.x, b.y - 44, STAGES[S.n].bonus + ' 撃破！'); ev('bossdead', b.x, b.y); return; }
  go(b, 'hurt');
}
// ボスに触れた時。weak=踏める状態か safe=横から触れても痛くない状態か
function bossTouch(b, cy, weak, safe) {
  const h = S.h; if (!overlap(b.x - b.hw, cy - b.hh, b.hw * 2, b.hh * 2)) return;
  if (h.vy > -30 && h.y + h.h < cy - b.hh + 12) { if (weak) bossHit(b); else { h.vy = -270; h.springJump = true; ev('knock', h.x, h.y + h.h); } return; }
  if (h.star > 0 && weak) { bossHit(b); return; }
  if (!safe) hurt(false);
}
function stepBoss(dt) {
  const b = S.boss, h = S.h, hx = h.x + h.w / 2, L = S.lock; b.a += dt;
  if (b.st === 'dead') return;
  if (b.t === 'cloud') {
    const high = 60, to = (y, k) => { b.y += (y - b.y) * Math.min(1, dt * k); };
    if (b.st === 'in') { to(high, 2.2); if (b.a > 1.8) go(b, 'hover'); }
    else if (b.st === 'hover') { to(high + Math.sin(S.clock * 3) * 5, 4); b.x += clamp((hx - b.x) * 2.6, -115, 115) * dt; if (b.a > 1.5) { go(b, 'warn'); ev('warn', b.x, b.y); } }
    else if (b.st === 'warn') { if (b.a > 0.65) { shot('bolt', b.x, FLOOR, { life: 0.35 }); ev('bolt', b.x, FLOOR); if (b.hp < 3) for (const s of [-1, 1]) shot('wave', b.x, FLOOR, { vx: s * 98, life: 4 }); b.n++; go(b, 'zap'); } }
    else if (b.st === 'zap') { if (b.a > 0.55) { if (b.n >= 4 - b.hp) { b.n = 0; go(b, 'tired'); } else go(b, 'hover'); } }
    else if (b.st === 'tired') { to(FLOOR - 17, 5); if (b.a > 2.9) go(b, 'rise'); }
    else if (b.st === 'hurt') { if (b.a > 0.7) go(b, 'rise'); }
    else if (b.st === 'rise') { to(high, 3); if (b.a > 1) go(b, 'hover'); }
    b.x = clamp(b.x, L.x0 + 30, L.x1 - 30);
    if (b.st !== 'hurt' && b.st !== 'in' && b.st !== 'rise') bossTouch(b, b.y, b.st === 'tired' && b.a > 0.25, b.st === 'tired');
  } else if (b.t === 'mirror') {
    S.tr.push([h.x + h.w / 2, h.y + h.h, h.face, h.onGround ? 1 : 0, h.walk]); const delay = Math.round([0.62, 0.78, 0.95][b.hp - 1] * 120);
    const p = S.tr[Math.max(0, S.tr.length - 1 - delay)]; if (S.tr.length > 130) S.tr.shift();
    if (b.st !== 'hurt') { b.x = L.x0 + L.x1 - p[0]; b.y = p[1]; b.face = -p[2]; b.walk = p[4]; b.air = !p[3]; } else { b.vy += 700 * dt; b.y += b.vy * dt; }
    if (b.st === 'in') { if (b.a > 1.6) go(b, 'live'); }
    else if (b.st === 'hurt') { if (b.a < dt * 1.5) b.vy = -230; if (b.a > 0.9) { go(b, 'in'); b.a = 0.6; } }
    else {
      b.n += dt; if (b.hp < 3 && b.n > 3.4) { b.n = 0; b.warn = 0.6; ev('warn', b.x, b.y - 10); }
      if (b.warn > 0) { b.warn -= dt; if (b.warn <= 0) { shot('note', b.x, b.y - 8, { vx: Math.sign(hx - b.x || 1) * 125, life: 3.4 }); ev('shoot', b.x, b.y); } }
      b.hw = 7; b.hh = 9; bossTouch(b, b.y - 9, true, false);
    }
  } else if (b.t === 'singer') singer(b, dt, hx, L);
  else king(b, dt, hx, L);
}
// 言葉をとばす歌い手。4つの言葉を順に歌い、歌い終わると息が切れて踏めるようになる
function singer(b, dt, hx, L) {
  const home = b.side > 0 ? L.x1 - 34 : L.x0 + 34, to = (x, y, k) => { b.x += (x - b.x) * Math.min(1, dt * k); b.y += (y - b.y) * Math.min(1, dt * k); }, fast = 3 - b.hp;
  b.face = -b.side;
  if (b.st === 'in') { to(home, 96, 2.6); if (b.a > 1.9) { b.n = 0; go(b, 'breath'); } }
  else if (b.st === 'breath') {   // 息を吸う（言葉の予告）
    to(home, (b.n === 1 ? 118 : 150) + Math.sin(S.clock * 4) * 3, 5); if (b.a - dt <= 0) { b.word = WORDS[b.n]; ev('sing', b.x, b.y - 34, b.n); }
    if (b.a > (b.n === 3 ? 1 : 0.75) - fast * 0.08) {
      const s = WORDS[b.n], v = -b.side * (118 + fast * 20);
      if (b.n < 3) shot('word', b.x - b.side * 30, b.n === 1 ? FLOOR - 76 : FLOOR - 9, { s, vx: v, hw: s.length * 6.4, hh: 7, life: 6 });   // 低い→高い→低い
      else { [...s].forEach((c, i) => shot('char', b.side > 0 ? L.x1 - 22 - i * 36 : L.x0 + 22 + i * 36, -14, { s: c, wait: i * (0.2 - fast * 0.02), vy: 0, life: 7 })); shot('donut', b.x - b.side * 20, FLOOR - 11, { vx: v * 0.95, wait: 2.7, life: 9 }); }
      ev('shout', b.x, b.y, b.n); go(b, 'sing');
    }
  } else if (b.st === 'sing') { to(home, b.y, 3); if (b.a > (b.n === 3 ? 4.6 : 1.15 - fast * 0.12)) { if (++b.n > 3) { go(b, 'tired'); ev('tired', b.x, b.y); } else go(b, 'breath'); } }
  else if (b.st === 'tired') { to(b.side > 0 ? L.x1 - 90 : L.x0 + 90, FLOOR - 24, 5); if (b.a > 3.2) { b.side *= -1; go(b, 'rise'); } }
  else if (b.st === 'hurt') { if (b.a < dt * 1.5) S.ents = S.ents.filter(e => e.k !== 'shot'); if (b.a > 0.7) { b.side *= -1; go(b, 'rise'); } }
  else if (b.st === 'rise') { to(b.a < 0.9 ? b.x : home, 60, 3.4); if (b.a > 1.9) { b.n = 0; go(b, 'breath'); } }
  if (b.st !== 'hurt' && b.st !== 'in' && b.st !== 'rise') bossTouch(b, b.y, b.st === 'tired' && b.a > 0.2, b.st === 'tired');
}
function king(b, dt, hx, L) {
  const ground = FLOOR - b.hh, fall = () => { b.vy += 760 * dt; b.x = clamp(b.x + b.vx * dt, L.x0 + 30, L.x1 - 30); b.y += b.vy * dt; if (b.y >= ground && b.vy > 0) { b.y = ground; b.vy = 0; b.vx = 0; return true; } return false; };
  const rage = b.hp <= 2;
  if (b.st === 'in') { if (fall()) { ev('quake', b.x, FLOOR); go(b, 'idle'); b.a = -0.9; } }
  else if (b.st === 'idle') {
    fall(); b.face = hx < b.x ? -1 : 1;
    if (b.a > (rage ? 0.45 : 0.75)) { const m = ['leap', 'leap', 'shh', 'leap', 'call'][b.pat++ % 5]; if (m === 'leap') { go(b, 'crouch'); ev('warn', b.x, b.y); } else if (m === 'shh') { go(b, 'shh'); ev('shh', b.x, b.y); } else { go(b, 'call'); ev('warn', b.x, b.y); } }
  } else if (b.st === 'crouch') { fall(); if (b.a > 0.5) { b.vy = -345; b.vx = clamp((hx - b.x) / 0.92, -180, 180); go(b, 'leap'); ev('leap', b.x, b.y); } }
  else if (b.st === 'leap') { if (fall()) { ev('quake', b.x, FLOOR); for (const s of [-1, 1]) shot('wave', b.x + s * 22, FLOOR, { vx: s * (rage ? 122 : 100), life: 4 }); go(b, 'dizzy'); } }
  else if (b.st === 'dizzy') { fall(); if (b.a > (rage ? 1.7 : 2.1)) go(b, 'idle'); }
  else if (b.st === 'shh') {   // 音と明かりが消えて、床から影の手が出る
    fall(); if (b.a > 0.9 && b.a - dt <= 0.9) { S.dark = 5.2; b.n = 0; }
    if (b.a > 1.4 && b.a < 5.4) { b.n -= dt; if (b.n <= 0) { b.n = rage ? 0.72 : 0.95; shot('hand', clamp(hx, L.x0 + 10, L.x1 - 10), FLOOR, { life: 1.15 }); } }
    if (b.a > 6.1) go(b, 'idle');
  } else if (b.st === 'call') {
    fall(); if (b.a > 0.6 && b.a - dt <= 0.6) for (const x of [L.x0 + 26, L.x1 - 26]) if (S.ents.filter(e => e.free).length < 4) S.ents.push({ k: 'walker', x, y: FLOOR - 6, vx: x < b.x ? 30 : -30, o: S.flip, free: true, id: ++S.nid });
    if (b.a > 1.1) go(b, 'idle');
  } else if (b.st === 'hurt') { fall(); if (b.a > 0.55) { if (b.hp <= 2) { S.ents = S.ents.filter(e => e.k !== 'shot' && !e.free); flip(); S.h.inv = Math.max(S.h.inv, 1.4); b.vy = 0; go(b, 'in'); } else go(b, 'idle'); } }
  if (b.st !== 'hurt') bossTouch(b, b.y, b.st === 'dizzy', b.st === 'dizzy');
}

function finish() {   // ゴールした時の点の足し算
  const time = Math.max(0, STAGES[S.n].par - Math.floor(S.time)) * 20, heart = S.hearts * 500, all = S.apples >= S.total ? 2000 : 0;
  const base = S.score; S.score += time + heart + all; return { base, time, heart, all };
}
const clone = s => ({ ...s, h: { ...s.h }, ents: s.ents.map(e => ({ ...e })), grid: s.grid.slice(), ev: [], crumb: { ...s.crumb }, spawn: { ...s.spawn }, boss: s.boss && { ...s.boss }, chase: s.chase && { ...s.chase }, rise: s.rise && { ...s.rise }, tr: s.tr.slice() });
return { T, VW, VH, STEP, BEAT, STAGES, FLOOR, create, step, finish, clone, flip, size, power, tileAt, isSolid, beatOn, get S() { return S; }, load(s) { S = s; } };
})();
if (typeof module !== 'undefined') module.exports = WORLD;

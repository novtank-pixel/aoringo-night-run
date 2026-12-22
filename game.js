// あおりんごナイトラン — 横スクロールのジャンプアクション（試作）
(() => {
'use strict';

// ---------- 基本の数字 ----------
const T = 16, COLS = 212, ROWS = 15, VW = 400, VH = 240;   // マス目と画面の大きさ
const WALK = 92, RUN = 158, JUMP = 290, STEP = 1 / 120;    // 速さとジャンプ力
const BEST_KEY = 'aoringo_best_v1';
const $ = id => document.getElementById(id);
const cv = $('cv'), gctx = cv.getContext('2d');
let ctx = gctx;
// 選べる主人公（強さは同じ・見た目だけちがう）
const CHAR_KEY = 'aoringo_char_v1';
const CHARS = [
  { id: 'oomori', name: 'もとーきぃ', apple: '#9be15d', hi: '#e2fbbd', scarf: '#ff6b8b' },
  { id: 'ryo', name: 'りょーちゃん', apple: '#ff7a6b', hi: '#ffd0c8', scarf: '#8fd3ff' },
  { id: 'miniko', name: 'みにぃ', apple: '#ffb3d1', hi: '#ffe9f2', scarf: '#ffe27a', bow: true },   // 水玉の大きなリボンとスカート
];
let charIdx = 0;
try { charIdx = Math.max(0, CHARS.findIndex(c => c.id === localStorage.getItem(CHAR_KEY))); } catch (e) { charIdx = 0; }
const stage = $('stage'), overlay = $('overlay'), panel = $('panel');
let scale = 1;

function resize() {
  const W = innerWidth, H = innerHeight;
  let w, h;
  if (W > H) { h = H; w = Math.min(W, h * 5 / 3); h = w * 3 / 5; }
  else { w = W; h = w * 3 / 5; if (h > H * 0.6) { h = H * 0.6; w = h * 5 / 3; } }
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.fontSize = (w / 40) + 'px';
  overlay.style.fontSize = (w / 40) + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  scale = cv.width / VW;
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 200));

// ---------- 音 ----------
// 音の段階：0＝BGMと効果音 / 1＝効果音だけ（自分の好きな音楽を流しながら遊ぶ時） / 2＝音なし
const SOUND_KEY = 'aoringo_sound_v1', SOUND_ICON = ['♪', '🔔', '×'], SOUND_TEXT = ['BGMと効果音', '効果音だけ', '音なし'];
let ac = null, soundMode = 0;
try { const m = Number(localStorage.getItem(SOUND_KEY)); if (m === 1 || m === 2) soundMode = m; } catch (e) { soundMode = 0; }
function initAudio() {
  try {
    if (soundMode === 2) { if (ac && ac.state === 'running') ac.suspend(); return; }   // 音なしの時は音の機能ごと休ませる（ほかのアプリの音楽をじゃましない）
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { ac = null; }
}
function beep(f0, f1, dur, type = 'square', vol = 0.07, delay = 0) {
  if (!ac || soundMode === 2) return;
  try {
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* 音が出せなくても遊べる */ }
}
const sfx = {
  jump: () => beep(360, 720, 0.14),
  apple: () => beep(990, 1480, 0.08, 'triangle', 0.09),
  gold: () => { beep(880, 880, 0.09, 'triangle', 0.1); beep(1175, 1175, 0.09, 'triangle', 0.1, 0.09); beep(1568, 1568, 0.2, 'triangle', 0.1, 0.18); },
  stomp: n => beep(260 + n * 90, 140 + n * 60, 0.12, 'square', 0.08),
  bump: () => beep(180, 120, 0.07, 'square', 0.06),
  spring: () => beep(240, 960, 0.22, 'triangle', 0.1),
  hurt: () => beep(240, 60, 0.35, 'sawtooth', 0.08),
  check: () => { beep(660, 660, 0.08, 'triangle', 0.09); beep(990, 990, 0.14, 'triangle', 0.09, 0.08); },
  goal: () => [523, 659, 784, 1047, 1319].forEach((f, i) => beep(f, f, 0.16, 'triangle', 0.1, i * 0.11)),
  over: () => [392, 330, 262].forEach((f, i) => beep(f, f, 0.25, 'triangle', 0.09, i * 0.2)),
};
let sndMsgTimer = 0;
function showSoundMode(say) {
  const b = $('mute');
  b.textContent = SOUND_ICON[soundMode];
  b.setAttribute('aria-label', '音：' + SOUND_TEXT[soundMode] + '（押すと切り替え）');
  if (!say) return;
  const m = $('sndmsg');
  if (m) { m.textContent = SOUND_TEXT[soundMode]; m.classList.add('on'); clearTimeout(sndMsgTimer); sndMsgTimer = setTimeout(() => m.classList.remove('on'), 1600); }
}
$('mute').addEventListener('click', () => {
  soundMode = (soundMode + 1) % 3;
  try { localStorage.setItem(SOUND_KEY, String(soundMode)); } catch (e) { /* 保存できなくても使える */ }
  showSoundMode(true); initAudio();
  if (soundMode !== 2 && state !== 'title') startMusic();
});
showSoundMode(false);

// ---------- BGM（このゲーム用に作った曲。既存の曲は使っていない） ----------
// 8分音符を1コマとして、16小節（128コマ）をくり返す。メロディ・ベース・分散和音・太鼓の4つを重ねる。
const BPM = 148, E8 = 60 / BPM / 2, SONG_LEN = 128;
const CHORD = {
  F: { r: 41, a: [65, 69, 72] }, G: { r: 43, a: [67, 71, 74] }, Em: { r: 40, a: [64, 67, 71] },
  Am: { r: 45, a: [69, 72, 76] }, C: { r: 36, a: [64, 67, 72] },
};
const SONG_CH = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C', 'Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'G'];
// 1小節ごとに [音の高さ, 長さ(コマ)] を並べる。0 は休み
const SONG_MEL = [
  [[69, 1], [72, 1], [77, 2], [76, 1], [72, 1], [74, 2]],
  [[74, 1], [71, 1], [79, 2], [77, 1], [74, 1], [76, 2]],
  [[76, 1], [79, 1], [83, 2], [81, 1], [79, 1], [76, 2]],
  [[76, 1], [72, 1], [69, 3], [0, 1], [69, 1], [72, 1]],
  [[77, 2], [76, 1], [77, 1], [81, 2], [79, 1], [77, 1]],
  [[79, 2], [77, 1], [79, 1], [83, 2], [81, 1], [79, 1]],
  [[84, 3], [79, 1], [76, 2], [79, 2]],
  [[84, 4], [0, 2], [79, 1], [81, 1]],
  [[84, 1], [83, 1], [81, 2], [76, 2], [81, 1], [84, 1]],
  [[81, 3], [77, 1], [72, 2], [77, 1], [81, 1]],
  [[79, 1], [76, 1], [72, 2], [76, 1], [79, 1], [84, 2]],
  [[83, 3], [79, 1], [74, 2], [79, 1], [83, 1]],
  [[84, 1], [83, 1], [81, 2], [76, 2], [81, 1], [84, 1]],
  [[86, 2], [84, 1], [81, 1], [77, 2], [81, 2]],
  [[83, 1], [81, 1], [79, 1], [83, 1], [86, 2], [83, 2]],
  [[79, 2], [81, 2], [83, 2], [86, 1], [0, 1]],
];
const MEL_AT = new Array(SONG_LEN).fill(null);
SONG_MEL.forEach((bar, b) => { let p = b * 8; for (const [n, len] of bar) { if (n) MEL_AT[p] = [n, len]; p += len; } });
const BASS_PAT = [0, 0, 12, 0, 0, 12, 7, 12];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function mNote(ctx, out, type, midi, t, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(midi), t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.setValueAtTime(vol * 0.8, t + Math.max(0.02, dur - 0.04));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function mNoise(ctx, out, buf, t, dur, vol, freq) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = 'highpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + dur + 0.02);
}
function mKick(ctx, out, t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
  g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.16);
}
function makeBand(ctx, dest) {   // 音の通り道（全体の音量・メロディ用のやわらかくする部品・太鼓用の雑音）
  const main = ctx.createGain(); main.connect(dest);
  const lead = ctx.createBiquadFilter(); lead.type = 'lowpass'; lead.frequency.value = 2600; lead.connect(main);
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, main, lead, buf };
}
function songStep(b, i, t) {
  const bar = Math.floor(i / 8), k = i % 8, ch = CHORD[SONG_CH[bar]], second = bar >= 8;
  const m = MEL_AT[i];
  if (m) mNote(b.ctx, b.lead, 'square', m[0], t, m[1] * E8 * 0.94, 0.05);
  mNote(b.ctx, b.main, 'triangle', ch.r + BASS_PAT[k], t, E8 * 0.9, 0.11);
  for (let h = 0; h < 2; h++) {   // 16分音符の分散和音
    const n = ch.a[[0, 1, 2, 1][(k * 2 + h) % 4]] + (second ? 12 : 0);
    mNote(b.ctx, b.main, 'triangle', n, t + h * E8 / 2, E8 * 0.45, 0.022);
  }
  if (k === 0 || k === 4 || (k === 5 && second)) mKick(b.ctx, b.main, t);
  if (k === 2 || k === 6) { mNoise(b.ctx, b.main, b.buf, t, 0.11, 0.075, 1400); mNote(b.ctx, b.main, 'triangle', 55, t, 0.06, 0.05); }
  mNoise(b.ctx, b.main, b.buf, t, 0.03, k % 2 ? 0.03 : 0.018, 7000);
  if (i === SONG_LEN - 1) for (let h = 0; h < 2; h++) mNoise(b.ctx, b.main, b.buf, t + h * E8 / 2, 0.08, 0.06, 1400);   // くり返しの前の合図
}
let band = null, mStep = 0, mNext = 0, mTimer = null;
function musicTick() {
  if (!ac || !band) return;
  try {
    if (document.hidden || soundMode !== 0) { mNext = 0; band.main.gain.setTargetAtTime(0, ac.currentTime, 0.05); return; }   // 画面を閉じている間と、BGMなしの時は鳴らさない
    if (ac.state !== 'running') return;
    const now = ac.currentTime;
    if (mNext < now) mNext = now + 0.06;
    while (mNext < now + 0.3) { songStep(band, mStep, mNext); mStep = (mStep + 1) % SONG_LEN; mNext += E8; }
    band.main.gain.setTargetAtTime(state === 'play' ? 0.9 : 0.4, now, 0.15);   // メニューでは小さく
  } catch (e) { /* 曲が鳴らせなくても遊べる */ }
}
function startMusic() {
  if (!ac || mTimer) return;
  try { band = makeBand(ac, ac.destination); band.main.gain.value = soundMode ? 0 : 0.9; mTimer = setInterval(musicTick, 60); } catch (e) { band = null; }
}

// ---------- 全画面 ----------
{
  const fsBtn = $('fs'), root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const now = () => document.fullscreenElement || document.webkitFullscreenElement;
  // 全画面にできない機種（iPhoneなど）ではボタンを出さない
  if (!req || document.fullscreenEnabled === false || document.webkitFullscreenEnabled === false) fsBtn.classList.add('none');
  fsBtn.addEventListener('click', () => {
    initAudio();
    try {
      if (now()) { exit.call(document); return; }
      const p = req.call(root, { navigationUI: 'hide' });
      const lock = () => {
        try { const o = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (o && o.catch) o.catch(() => {}); } catch (e) { /* 横向きに固定できなくても遊べる */ }
      };
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (e) { /* 断られたら今のまま */ }
  });
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 50));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(resize, 50));
}

// ---------- 操作 ----------
const kb = { left: false, right: false, jump: false, run: false };
const tc = { left: false, right: false, jump: false, run: false };
const input = { left: false, right: false, jump: false, run: false };
let jumpQueued = false;
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', KeyZ: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', KeyX: 'run',
};
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') {   // 名前を打っている間はゲームの操作にしない
    if (e.code === 'Enter' && !e.isComposing) e.target.blur();
    return;
  }
  const k = KEYMAP[e.code];
  if (e.code === 'Enter' || (e.code === 'Space' && state !== 'play')) {
    const b = $('go');
    if (b && !overlay.classList.contains('hide')) { e.preventDefault(); b.click(); return; }
  }
  if (!k) return;
  e.preventDefault();
  if (k === 'jump' && !e.repeat && !kb.jump) jumpQueued = true;
  kb[k] = true;
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) kb[k] = false; });
addEventListener('blur', () => { for (const k in kb) kb[k] = false; });

const pad = $('pad'), btns = $('btns'), aL = $('aL'), aR = $('aR'), bA = $('bA'), bB = $('bB');
const padPtrs = new Map(), btnPtrs = new Map();
function padUpdate() {
  const r = pad.getBoundingClientRect(), cx = r.left + r.width / 2;
  let l = false, rt = false;
  padPtrs.forEach(x => { if (x < cx) l = true; else rt = true; });
  tc.left = l; tc.right = rt;
  aL.classList.toggle('on', l); aR.classList.toggle('on', rt);
}
function btnUpdate() {
  const ra = bA.getBoundingClientRect(), rb = bB.getBoundingClientRect();
  const ax = ra.left + ra.width / 2, ay = ra.top + ra.height / 2;
  const bx = rb.left + rb.width / 2, by = rb.top + rb.height / 2;
  const lim = ra.width * 0.7;   // 2つのボタンの間に親指を置くと両方押せる
  let a = false, b = false;
  btnPtrs.forEach(p => {
    const da = Math.hypot(p.x - ax, p.y - ay), db = Math.hypot(p.x - bx, p.y - by);
    if (da < lim) a = true;
    if (db < lim) b = true;
    if (da >= lim && db >= lim) { if (da < db) a = true; else b = true; }
  });
  if (a && !tc.jump) jumpQueued = true;
  tc.jump = a; tc.run = b;
  bA.classList.toggle('on', a); bB.classList.toggle('on', b);
}
function bindZone(el, map, store, update) {
  const down = e => {
    e.preventDefault(); initAudio();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* なくても動く */ }
    map.set(e.pointerId, store(e)); update();
  };
  const move = e => { if (map.has(e.pointerId)) { map.set(e.pointerId, store(e)); update(); } };
  const up = e => { if (map.delete(e.pointerId)) update(); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
bindZone(pad, padPtrs, e => e.clientX, padUpdate);
bindZone(btns, btnPtrs, e => ({ x: e.clientX, y: e.clientY }), btnUpdate);
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// ---------- コース ----------
let grid, ents, totalApples;
const isSolid = c => c === '#' || c === 'B' || c === 'G' || c === 'U';
function tileAt(tx, ty) {
  if (tx < 0 || tx >= COLS) return '#';
  if (ty < 0 || ty >= ROWS) return ' ';
  return grid[ty][tx];
}
function buildLevel() {
  grid = [];
  for (let y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(' '));
  ents = [];
  const set = (x, y, c) => { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) grid[y][x] = c; };
  const g = (x0, x1, top = 13) => { for (let x = x0; x <= x1; x++) for (let y = top; y < ROWS; y++) set(x, y, '#'); };
  const br = (x, y, w = 1) => { for (let i = 0; i < w; i++) set(x + i, y, 'B'); };
  const gift = (x, y) => set(x, y, 'G');
  const cl = (x, y, w) => { for (let i = 0; i < w; i++) set(x + i, y, '='); };
  const sp = (x0, x1, y = 12) => { for (let x = x0; x <= x1; x++) set(x, y, '^'); };
  const ap = (x, y) => ents.push({ k: 'apple', x: x * T + 8, y: y * T + 8 });
  const row = (x, y, n) => { for (let i = 0; i < n; i++) ap(x + i, y); };
  const arc = (x, y, n, h) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); ap(x + i, y - h * 4 * u * (1 - u)); } };
  const gold = (x, y) => ents.push({ k: 'gold', x: x * T + 8, y: y * T + 8 });
  const walker = x => ents.push({ k: 'walker', x: x * T + 8, y: 13 * T - 6, vx: -26 });
  const flyer = (x, y, amp = 14) => ents.push({ k: 'flyer', x: x * T + 8, y: y * T + 8, y0: y * T + 8, amp, t: 0 });
  const spring = x => ents.push({ k: 'spring', x: x * T + 8, y: 13 * T - 8, sq: 0 });

  // 1: はじまりの広場
  g(0, 30); row(8, 10, 4); br(14, 9, 3); gift(14, 9); gift(16, 9); walker(22);
  arc(30, 10, 5, 1.5);
  // 2: 階段とレンガ
  g(34, 58); g(40, 43, 12); g(44, 47, 11); walker(51); walker(55);
  br(50, 9, 5); gift(52, 9); gold(52, 6);
  flyer(60, 10.5);
  // 3: とげとバネ
  g(62, 96); sp(69, 70); spring(75); cl(77, 8, 4); row(77, 7, 4); cl(83, 6, 3); gold(84, 4);
  walker(81); walker(87); row(88, 12, 4);
  ents.push({ k: 'check', x: 93 * T + 8, on: false });
  // 4: 雲わたり
  cl(98, 11, 2); g(101, 108); walker(105);
  cl(110, 11, 3); cl(115, 9, 3); cl(120, 11, 3); cl(125, 9, 3);
  row(110, 10, 3); row(115, 8, 3); row(120, 10, 3); row(125, 8, 3);
  flyer(118.5, 10); flyer(129, 11);
  // 5: 高台と3連の敵
  g(131, 160); g(134, 137, 11); g(138, 141, 9);
  br(144, 9, 7); gift(145, 9); gift(149, 9); walker(145); walker(148); walker(151);
  sp(154, 155); spring(157); gold(157, 6);
  // 6: 連続ふみの谷
  cl(164, 12, 2); flyer(162, 10.5); flyer(167, 10.5); arc(161, 8, 8, 1.5);
  // 7: ゴール前の大階段
  g(169, 211); walker(172);
  g(176, 178, 12); g(179, 181, 11); g(182, 184, 10); g(185, 187, 9);
  row(190, 12, 5);
  ents.push({ k: 'goal', x: 198 * T + 8 });

  totalApples = ents.filter(e => e.k === 'apple').length;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === 'G') totalApples++;
}

// ---------- ゲームの状態 ----------
let state = 'title';   // title / play / clear / over
let h, cam, score, apples, golds, hearts, time, clock = 0, spawn, popups, parts, bumps, endT, fwT, shown, result;
function loadBest() { try { return parseInt(localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { return 0; } }
function saveBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* 保存できなくても続ける */ } }

function reset() {
  buildLevel();
  h = { x: 5 * T, y: 13 * T - 14, w: 10, h: 14, vx: 0, vy: 0, onGround: true, face: 1,
        coyote: 0, buffer: 0, springJump: false, inv: 0, combo: 0, walk: 0 };
  spawn = { x: h.x, y: h.y };
  cam = 0; score = 0; apples = 0; golds = 0; hearts = 3; time = 0;
  popups = []; parts = []; bumps = []; endT = 0; fwT = 0; shown = false; result = null;
  jumpQueued = false;
}
function addScore(v, x, y, label) {
  score += v;
  popups.push({ x, y, s: label || String(v), t: 0 });
}
function puff(x, y, col, n = 6, sp = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.6);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.45, max: 0.45, col, r: 1.6, g: 160 });
  }
}
function firework() {
  const x = cam + 40 + Math.random() * (VW - 80), y = 30 + Math.random() * 80;
  const col = ['#ffe27a', '#ff8fb1', '#9be15d', '#8fd3ff', '#d6a8ff'][Math.floor(Math.random() * 5)];
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * 6.283, v = 55 + Math.random() * 25;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1, max: 1.1, col, r: 1.5, g: 40 });
  }
  beep(700 + Math.random() * 300, 200, 0.25, 'triangle', 0.04);
}
function overlap(x, y, w, hh) { return h.x < x + w && h.x + h.w > x && h.y < y + hh && h.y + h.h > y; }

function loseHeart(fell) {
  hearts--;
  if (hearts <= 0) { endGame(false); return; }
  sfx.hurt();
  if (fell) { h.x = spawn.x; h.y = spawn.y; h.vx = 0; h.vy = 0; h.combo = 0; h.face = 1; cam = clampCam(h.x - VW * 0.35); }
  else { h.vy = -210; h.vx = -h.face * 90; }
  h.inv = 1.6;
}
function endGame(win) {
  state = win ? 'clear' : 'over'; endT = 0; fwT = 0; shown = false;
  const base = score;
  let timeBonus = 0, heartBonus = 0, allBonus = 0;
  if (win) {
    timeBonus = Math.max(0, 150 - Math.floor(time)) * 20;
    heartBonus = hearts * 500;
    allBonus = apples === totalApples ? 2000 : 0;
    score += timeBonus + heartBonus + allBonus;
    sfx.goal();
  } else sfx.over();
  const prev = loadBest();
  if (score > prev) saveBest(score);
  result = { win, base, timeBonus, heartBonus, allBonus, best: Math.max(prev, score), isNew: score > prev && score > 0 };
  if (score > 0) {
    const rec = { name: myName(), score, char: CHARS[charIdx].id, golds, apples, time: Math.floor(time), at: new Date().toISOString(), dev: DEV, v: VER };
    localSave(rec); dbSubmit(rec);
  }
}

// ---------- ランキング ----------
// 家族みんなの順位はページの共有の保存場所に置く。使えない時は、このスマホの中だけの順位にする。
const NAME_KEY = 'aoringo_name_v1', RANK_KEY = 'aoringo_rank_v1';
let playerName = '';
try { playerName = (localStorage.getItem(NAME_KEY) || '').slice(0, 8); } catch (e) { playerName = ''; }
const myName = () => playerName || 'ななし';
let db = null, dbState = 'wait', dbWritable = true, topCache = null, pendingRec = null, panelMode = 'title', panelBack = null;
let homeApi = false;   // 保存係（Google側、または手元の確認用）を使う時 true
const UNSENT_KEY = 'aoringo_unsent_v1';   // まだ送れていない点の控え（電波が悪い時のため）
function unsent() {
  try { const a = JSON.parse(localStorage.getItem(UNSENT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function unsentSave(a) { try { localStorage.setItem(UNSENT_KEY, JSON.stringify(a.slice(0, 20))); } catch (e) { /* 保存できなくても遊べる */ } }
function unsentPut(rec) {
  const a = unsent(), i = a.findIndex(r => r.name === rec.name);
  if (i < 0) a.push(rec); else if (rec.score > (a[i].score || 0)) a[i] = rec;
  unsentSave(a);
}
function unsentDrop(rec) { unsentSave(unsent().filter(r => !(r.name === rec.name && (r.score || 0) <= rec.score))); }
// 公開ページ（github.io）から開いた時は、Google側の保存係を使う。手元の確認用の時は、同じ場所の保存係を使う（本番の順位表に試しの点を入れないため）。
const NET_API = /\.github\.io$/.test(location.hostname) ? 'https://script.google.com/macros/s/AKfycby3tC4PRFIWFOCkQkchboOPa_bLBPY_hsSuvT1NSXkPR8cPYDq9yjG49M4UBOo4gmnUWA/exec' : '';
const VER = 6;   // 画面のすみに出す版の番号（読み込み直せたかを見分けるため）
const DEV = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'other';
async function homeGet() {
  // 毎回ちがう番号を付けて、古い結果を使い回させない（Safariで余計な問い合わせが出る書き方を避ける）
  const r = await withTimeout(fetch((NET_API || 'api/scores') + '?t=' + Date.now()), 20000);
  if (!r.ok) throw new Error('no api');
  const j = await r.json();
  if (!j || !Array.isArray(j.scores)) throw new Error('bad answer');
  return j.scores.filter(d => d && typeof d.name === 'string');
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);
const nameId = n => 'n-' + Array.from(n).map(c => c.codePointAt(0).toString(16)).join('-');
function localRank() {
  try { const a = JSON.parse(localStorage.getItem(RANK_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function localSave(rec) {
  const a = localRank(), i = a.findIndex(r => r.name === rec.name);
  if (i < 0) a.push(rec); else if (rec.score > (a[i].score || 0)) a[i] = rec;
  a.sort((x, y) => y.score - x.score);
  try { localStorage.setItem(RANK_KEY, JSON.stringify(a.slice(0, 30))); } catch (e) { /* 保存できなくても遊べる */ }
}
async function netPost(rec) {
  const r = await withTimeout(fetch(NET_API || 'api/score', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(rec) }), 20000);
  const j = await r.json();
  if (j && Array.isArray(j.scores)) { topCache = j.scores.filter(d => d && typeof d.name === 'string'); return; }
  if (j && j.why === 'score') return;   // 保存係が受け付けない点は、送り直しても同じなので控えから外す
  throw new Error('not saved');
}
let netBusy = false, netAgain = false, refreshAt = 0;
async function checkUpdate() {   // 新しい版が置かれていたら、遊んでいない時に自動で読み込み直す（同じ版には1回だけ）
  try {
    if (document.hidden || state === 'play') return;
    const r = await withTimeout(fetch('ver.txt?t=' + Date.now()), 10000);
    if (!r.ok) return;
    const v = parseInt(await r.text(), 10);
    if (!(v > VER) || sessionStorage.getItem('aoringo_upd') === String(v)) return;
    if (document.hidden || state === 'play') return;
    const a = document.activeElement;
    if (a && a.tagName === 'INPUT') return;   // 名前を打っている最中は待つ
    sessionStorage.setItem('aoringo_upd', String(v));
    location.replace(location.pathname + '?v=' + v);
  } catch (e) { /* 確かめられない時は何もしない */ }
}
async function netSync() {   // 送れていない点を送り直してから、家族の順位を読み直す。失敗しても次の機会にまたやる
  if (netBusy) { netAgain = true; return; }
  netBusy = true; refreshAt = Date.now();
  try {
    for (const rec of unsent()) { await netPost(rec); unsentDrop(rec); }
    topCache = await homeGet(); dbState = 'on';
  } catch (e) { if (dbState !== 'on') dbState = 'retry'; }
  netBusy = false; onRankUpdate();
  if (netAgain) { netAgain = false; netSync(); }
}
async function dbRefresh() {
  try {
    if (homeApi) { await netSync(); return; }
    const q = await withTimeout(db.collection('scores').orderBy('score', 'desc').limit(8).get(), 10000);
    topCache = q.docs.map(d => d.data()).filter(d => d && typeof d.name === 'string');
    onRankUpdate();
  } catch (e) { /* 読めない時は前の表示のまま */ }
}
async function dbSubmit(rec) {
  if (homeApi) { unsentPut(rec); netSync(); return; }   // 先に控えてから送る（送れなくても後で送り直せる）
  if (!db) { if (dbState === 'wait' && (!pendingRec || rec.score > pendingRec.score)) pendingRec = rec; return; }
  try {
    const ref = db.doc('scores/' + nameId(rec.name));
    let snap = await withTimeout(ref.get(), 10000);
    if (!snap.exists && snap.metadata && snap.metadata.fromCache) {   // まだ確かめられていない時は少し待って読み直す
      await new Promise(r => setTimeout(r, 1500));
      snap = await withTimeout(ref.get(), 10000);
    }
    if (!snap.exists && snap.metadata && snap.metadata.fromCache) return;   // 確かめられないまま上書きしない
    const cur = snap.exists ? snap.data() : null;
    if (!cur || rec.score > (Number(cur.score) || 0)) await withTimeout(ref.set(rec), 10000);
    await dbRefresh();
  } catch (e) {
    if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) { dbWritable = false; onRankUpdate(); }
  }
}
(async () => {
  try {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') {   // Claudeのページではない時
      if (NET_API) homeApi = true;             // 公開ページ：Google側の保存係を使う（最初につながらなくても、あきらめない）
      else { try { topCache = await homeGet(); homeApi = true; dbState = 'on'; } catch (e) { dbState = 'off'; } }   // 手元：保存係があれば使う
      if (homeApi) {
        if (pendingRec) { unsentPut(pendingRec); pendingRec = null; }
        netSync();
        setInterval(() => { if (!document.hidden && state !== 'play') netSync(); }, 20000);
        if (NET_API) { checkUpdate(); setInterval(checkUpdate, 60000); }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) netSync(); });
        addEventListener('online', () => netSync());
      } else onRankUpdate();
      return;
    }
    const d = await c.use('db');
    if (!d) { dbState = 'off'; onRankUpdate(); return; }
    db = d; dbState = 'on';
    await dbRefresh();
    if (pendingRec) { const r = pendingRec; pendingRec = null; dbSubmit(r); }
  } catch (e) { dbState = 'off'; onRankUpdate(); }
})();
const rankList = () => (dbState === 'on' && topCache ? topCache : localRank());
function rankLabel() {
  if (dbState === 'on') {
    if (!dbWritable) return '家族みんなの順位（このスマホからは記録できない設定です）';
    return homeApi && unsent().length ? '家族みんなの順位（まだ送れていない点があります。自動で送り直します）' : '家族みんなの順位';
  }
  if (dbState === 'retry') return 'このスマホの順位（家族の順位につながりません。自動でつなぎ直します）';
  return dbState === 'wait' ? 'このスマホの順位（家族の順位を読み込み中）' : 'このスマホだけの順位';
}
function topLineText() {
  const l = rankList();
  if (!l.length) return '';
  return (dbState === 'on' ? '家族の1位　' : 'このスマホの1位　') + String(l[0].name).slice(0, 8) + '　' + Number(l[0].score || 0).toLocaleString('ja-JP') + ' 点';
}
function rankLineText() {
  const i = rankList().findIndex(r => r.name === myName());
  return i < 0 ? '' : 'ランキング ' + (i + 1) + '位（' + myName() + '）';
}
function onRankUpdate() {
  const t = $('topline'), r = $('rankline');
  if (t) t.textContent = topLineText();
  if (r) r.textContent = rankLineText();
  if (panelMode === 'rank') showRank();
}
function showRank() {
  panelMode = 'rank';
  const nodes = [el('h2', 'ランキング'), el('p', rankLabel(), 'small tight')];
  const box = el('div', null, 'rank'), list = rankList().slice(0, 8);
  if (!list.length) box.append(el('p', 'まだ記録がありません', 'small'));
  list.forEach((r, i) => {
    const row = el('div', null, 'rrow' + (r.name === myName() ? ' me' : ''));
    const dot = el('i');
    dot.style.background = (CHARS.find(c => c.id === r.char) || CHARS[0]).apple;
    row.append(el('b', String(i + 1)), dot, el('span', String(r.name).slice(0, 8)), el('em', Number(r.score || 0).toLocaleString('ja-JP')));
    box.append(row);
  });
  const back = el('button', 'もどる');
  back.id = 'back';
  back.addEventListener('click', () => { if (panelBack) panelBack(); });
  panel.replaceChildren(...nodes, box, back);
  overlay.classList.remove('hide');
  if (db || homeApi) dbRefreshSoon();
}
function dbRefreshSoon() {   // 開くたびに読み直す（短い間に何度も読まない）
  const now = Date.now();
  if (now - refreshAt < 5000) return;
  refreshAt = now; dbRefresh();
}
const clampCam = v => Math.max(0, Math.min(COLS * T - VW, v));

function bump(tx, ty) {
  const c = tileAt(tx, ty);
  bumps.push({ tx, ty, t: 0 });
  if (c === 'G') {
    grid[ty][tx] = 'U'; apples++; sfx.apple();
    addScore(100, tx * T + 8, ty * T - 6);
    puff(tx * T + 8, ty * T - 4, '#b8f27a', 8, 70);
  } else sfx.bump();
}

// ---------- 1コマ進める ----------
function step(dt) {
  clock += dt;
  for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter(p => p.life > 0);
  for (const p of popups) p.t += dt;
  popups = popups.filter(p => p.t < 0.9);
  for (const b of bumps) b.t += dt;
  bumps = bumps.filter(b => b.t < 0.18);

  if (state === 'clear' || state === 'over') {
    endT += dt;
    if (state === 'clear') { fwT -= dt; if (fwT <= 0 && endT < 5) { fwT = 0.32; firework(); } }
    if (!shown && endT > (state === 'clear' ? 1.8 : 1.0)) showResult();
    jumpQueued = false;
    return;
  }
  if (state !== 'play') { jumpQueued = false; return; }
  time += dt;

  input.left = kb.left || tc.left; input.right = kb.right || tc.right;
  input.jump = kb.jump || tc.jump; input.run = kb.run || tc.run;

  // 左右
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const maxv = input.run ? RUN : WALK;
  if (dir !== 0) {
    const opposite = h.vx !== 0 && Math.sign(h.vx) !== dir;
    const acc = opposite && h.onGround ? 900 : (h.onGround ? (input.run ? 560 : 460) : 340);
    h.vx += dir * acc * dt;
    if (Math.abs(h.vx) > maxv) h.vx = Math.sign(h.vx) * Math.max(maxv, Math.abs(h.vx) - 500 * dt - acc * dt);
    h.face = dir;
  } else {
    const f = (h.onGround ? 620 : 120) * dt;
    h.vx = Math.abs(h.vx) <= f ? 0 : h.vx - Math.sign(h.vx) * f;
  }
  // ジャンプ（押すのが少し早くても遅くても拾う）
  if (jumpQueued) { h.buffer = 0.12; jumpQueued = false; } else h.buffer -= dt;
  h.coyote = h.onGround ? 0.09 : h.coyote - dt;
  if (h.buffer > 0 && h.coyote > 0) {
    h.vy = -(JUMP + Math.abs(h.vx) * 0.22);
    h.onGround = false; h.coyote = 0; h.buffer = 0; h.springJump = false;
    sfx.jump();
  }
  const grav = h.vy < 0 ? (h.springJump ? 700 : (input.jump ? 600 : 1700)) : 1300;
  h.vy = Math.min(h.vy + grav * dt, 380);

  // 横の当たり
  h.x += h.vx * dt;
  {
    const top = Math.floor(h.y / T), bot = Math.floor((h.y + h.h - 0.01) / T);
    if (h.vx > 0) {
      const tx = Math.floor((h.x + h.w) / T);
      for (let ty = top; ty <= bot; ty++) if (isSolid(tileAt(tx, ty))) { h.x = tx * T - h.w - 0.001; h.vx = 0; break; }
    } else if (h.vx < 0) {
      const tx = Math.floor(h.x / T);
      for (let ty = top; ty <= bot; ty++) if (isSolid(tileAt(tx, ty))) { h.x = (tx + 1) * T; h.vx = 0; break; }
    }
  }
  // 縦の当たり
  const prevBottom = h.y + h.h;
  h.y += h.vy * dt;
  const wasGround = h.onGround;
  h.onGround = false;
  {
    const l = Math.floor(h.x / T), r = Math.floor((h.x + h.w - 0.01) / T);
    if (h.vy > 0) {
      const ty = Math.floor((h.y + h.h) / T);
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(tx, ty);
        if (isSolid(c) || (c === '=' && prevBottom <= ty * T + 0.01)) {
          h.y = ty * T - h.h; h.vy = 0; h.onGround = true; h.springJump = false;
          if (!wasGround) h.combo = 0;
          break;
        }
      }
    } else if (h.vy < 0) {
      const ty = Math.floor(h.y / T), mid = Math.floor((h.x + h.w / 2) / T);
      const order = [mid, l, r];
      for (const tx of order) {
        if (isSolid(tileAt(tx, ty))) { h.y = (ty + 1) * T; h.vy = 0; bump(tx, ty); break; }
      }
    }
  }
  if (h.onGround) h.walk += Math.abs(h.vx) * dt * 0.22;
  if (h.inv > 0) h.inv -= dt;

  // とげ
  if (h.inv <= 0) {
    const l = Math.floor(h.x / T), r = Math.floor((h.x + h.w - 0.01) / T), ty = Math.floor((h.y + h.h - 1) / T);
    for (let tx = l; tx <= r; tx++) {
      if (tileAt(tx, ty) === '^' && overlap(tx * T + 3, ty * T + 7, 10, 9)) { loseHeart(false); break; }
    }
  }
  // 落ちた
  if (state === 'play' && h.y > VH + 24) loseHeart(true);
  if (state !== 'play') return;

  // りんご・敵・しかけ
  for (const e of ents) {
    if (e.gone) continue;
    const active = e.x > cam - 48 && e.x < cam + VW + 48;
    if (e.k === 'apple') {
      if (overlap(e.x - 6, e.y - 6, 12, 12)) { e.gone = true; apples++; sfx.apple(); addScore(100, e.x, e.y - 8); puff(e.x, e.y, '#b8f27a', 5, 50); }
    } else if (e.k === 'gold') {
      if (overlap(e.x - 7, e.y - 7, 14, 14)) { e.gone = true; golds++; sfx.gold(); addScore(1000, e.x, e.y - 8); puff(e.x, e.y, '#ffe27a', 14, 90); }
    } else if (e.k === 'walker' || e.k === 'flyer') {
      if (e.dead) { e.dt += dt; if (e.dt > 0.35) e.gone = true; continue; }
      if (!active) continue;
      if (e.k === 'walker') {
        e.x += e.vx * dt;
        const fx = Math.floor((e.x + Math.sign(e.vx) * 7) / T), ty = Math.floor(e.y / T);
        const below = tileAt(fx, ty + 1);
        if (isSolid(tileAt(fx, ty)) || !(isSolid(below) || below === '=')) e.vx = -e.vx;
      } else { e.t += dt; e.y = e.y0 + Math.sin(e.t * 2.2) * e.amp; }
      if (overlap(e.x - 7, e.y - 6, 14, 12)) {
        if (h.vy > -30 && h.y + h.h < e.y + 4) {
          e.dead = true; e.dt = 0;
          h.combo++;
          const pts = Math.min(3200, 200 * Math.pow(2, h.combo - 1));
          addScore(pts, e.x, e.y - 12, h.combo > 1 ? pts + ' ×' + h.combo + '連' : String(pts));
          sfx.stomp(Math.min(h.combo, 6));
          puff(e.x, e.y, '#d6a8ff', 8, 70);
          h.vy = input.jump ? -300 : -210; h.springJump = false; h.onGround = false;
        } else if (h.inv <= 0) { loseHeart(false); if (state !== 'play') return; }
      }
    } else if (e.k === 'spring') {
      if (e.sq > 0) e.sq -= dt;
      if (h.vy > 0 && h.x + h.w > e.x - 8 && h.x < e.x + 8 && h.y + h.h >= e.y && h.y + h.h <= e.y + 9) {
        h.y = e.y - h.h; h.vy = -425; h.springJump = true; h.onGround = false; e.sq = 0.25; sfx.spring();
      }
    } else if (e.k === 'check') {
      if (!e.on && h.x + h.w / 2 > e.x) { e.on = true; spawn = { x: e.x - 5, y: 13 * T - h.h }; sfx.check(); popups.push({ x: e.x, y: 13 * T - 44, s: 'チェックポイント', t: 0 }); }
    } else if (e.k === 'goal') {
      if (h.x + h.w / 2 > e.x - 6) { endGame(true); return; }
    }
  }
  ents = ents.filter(e => !e.gone);

  const target = h.x + h.w / 2 - VW * 0.42 + h.face * 24;
  cam = clampCam(cam + (target - cam) * Math.min(1, dt * 5));
}

// ---------- 絵 ----------
const stars = [];
{ let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 60; i++) stars.push({ x: rnd() * VW, y: rnd() * 130, r: rnd() < 0.2 ? 1.6 : 1, s: 1 + rnd() * 2, p: rnd() * 6 }); }
const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
function rr(x, y, w, hh, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill();
}
function txt(s, x, y, size = 10, align = 'left', col = '#fff') {
  ctx.font = `700 ${size}px "Hiragino Sans","Noto Sans JP",system-ui,sans-serif`;
  ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,12,40,.9)';
  ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function drawApple(x, y, r, body, hi) {
  ctx.fillStyle = body; circ(x - r * 0.25, y, r * 0.85); circ(x + r * 0.25, y, r * 0.85);
  ctx.fillStyle = hi; circ(x - r * 0.4, y - r * 0.3, r * 0.28);
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + 0.6, y - r * 1.25); ctx.stroke();
  ctx.fillStyle = '#4fbf4f'; ctx.beginPath(); ctx.ellipse(x + r * 0.55, y - r * 1.05, r * 0.45, r * 0.22, -0.5, 0, 6.2832); ctx.fill();
}
function heart(x, y, s, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.6, y - s * 0.9, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 0.9, x + s * 1.3, y + s * 0.1, x, y + s * 0.9); ctx.fill();
}
function drawBG() {
  const gr = ctx.createLinearGradient(0, 0, 0, VH);
  gr.addColorStop(0, '#0b1026'); gr.addColorStop(0.6, '#2a1f63'); gr.addColorStop(1, '#5a2f7a');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = '#fff';
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * s.s + s.p));
    ctx.fillRect(((s.x - cam * 0.04) % VW + VW) % VW, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff6c9'; circ(330 - cam * 0.015, 38, 13);
  ctx.fillStyle = '#0b1026'; ctx.globalAlpha = 0.12; circ(326 - cam * 0.015, 35, 4); ctx.globalAlpha = 1;
  // 遠くのお城と観覧車
  const off = -((cam * 0.18) % 520);
  for (let i = -1; i < 2; i++) {
    const bx = off + i * 520;
    ctx.fillStyle = '#1b1a52';
    ctx.fillRect(bx + 60, 150, 80, 60); ctx.fillRect(bx + 50, 130, 16, 80); ctx.fillRect(bx + 134, 130, 16, 80); ctx.fillRect(bx + 90, 112, 20, 60);
    for (const [tx, ty, w] of [[58, 130, 12], [142, 130, 12], [100, 112, 14]]) {
      ctx.beginPath(); ctx.moveTo(bx + tx - w, ty); ctx.lineTo(bx + tx, ty - w * 2.2); ctx.lineTo(bx + tx + w, ty); ctx.fill();
    }
    ctx.fillStyle = '#ffe27a';
    for (const [wx, wy] of [[72, 165], [92, 165], [112, 165], [128, 165], [99, 128], [56, 145], [141, 145]]) ctx.fillRect(bx + wx, wy, 3, 5);
    const wx = bx + 350, wy = 150, R = 46;
    ctx.strokeStyle = '#1b1a52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wx, wy, R, 0, 6.2832); ctx.stroke();
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) {
      const a = clock * 0.15 + k * 0.7854, cx = wx + Math.cos(a) * R, cy = wy + Math.sin(a) * R;
      ctx.strokeStyle = '#1b1a52'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff'][k % 4]; circ(cx, cy + 3, 3);
    }
    ctx.fillStyle = '#1b1a52'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - 22, 215); ctx.lineTo(wx + 22, 215); ctx.fill();
  }
  // 手前の丘と電球の飾り
  const off2 = -((cam * 0.42) % 160);
  ctx.fillStyle = '#231a55';
  for (let i = -1; i < 5; i++) circ(off2 + i * 160 + 60, 262, 84);
  for (let i = -1; i < 5; i++) {
    const px = off2 + i * 160;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, 150); ctx.quadraticCurveTo(px + 80, 176, px + 160, 150); ctx.stroke();
    for (let k = 1; k < 8; k++) {
      const u = k / 8, x = px + u * 160, y = 150 + 26 * 2 * u * (1 - u);
      ctx.fillStyle = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff'][(k + i + 8) % 4];
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(clock * 3 + k + i); circ(x, y + 1.5, 1.6);
    }
    ctx.globalAlpha = 1;
  }
}
function drawTiles() {
  const x0 = Math.max(0, Math.floor(cam / T)), x1 = Math.min(COLS - 1, Math.floor((cam + VW) / T));
  for (let ty = 0; ty < ROWS; ty++) for (let tx = x0; tx <= x1; tx++) {
    const c = grid[ty][tx]; if (c === ' ') continue;
    let x = tx * T - cam, y = ty * T;
    const b = bumps.find(q => q.tx === tx && q.ty === ty);
    if (b) y -= Math.sin(b.t / 0.18 * Math.PI) * 4;
    if (c === '#') {
      ctx.fillStyle = '#2b2466'; ctx.fillRect(x, y, T + 0.5, T + 0.5);
      if (tileAt(tx, ty - 1) !== '#') {
        ctx.fillStyle = '#7ddc8a'; ctx.fillRect(x, y, T + 0.5, 4);
        ctx.fillStyle = '#4fae62'; ctx.fillRect(x, y + 4, T + 0.5, 1.5);
      } else { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(x + ((tx + ty) % 2 ? 3 : 9), y + 5, 4, 3); }
    } else if (c === 'B') {
      ctx.fillStyle = '#7a4fb3'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = '#5c3990'; ctx.fillRect(x, y + 7.5, T, 1); ctx.fillRect(x, y + 15, T, 1); ctx.fillRect(x + 7.5, y, 1, 7.5); ctx.fillRect(x + 3.5, y + 8, 1, 7); ctx.fillRect(x + 11.5, y + 8, 1, 7);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, T, 1);
    } else if (c === 'G') {
      ctx.fillStyle = '#ffd45a'; rr(x + 0.5, y + 0.5, 15, 15, 2.5);
      ctx.fillStyle = '#ff6b8b'; ctx.fillRect(x + 6.5, y + 0.5, 3, 15); ctx.fillRect(x + 0.5, y + 6.5, 15, 3);
      ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 5 + tx); circ(x + 4, y + 4, 1.2); ctx.globalAlpha = 1;
    } else if (c === 'U') {
      ctx.fillStyle = '#5d5a84'; rr(x + 0.5, y + 0.5, 15, 15, 2.5);
      ctx.fillStyle = '#4a4770'; ctx.fillRect(x + 6.5, y + 0.5, 3, 15); ctx.fillRect(x + 0.5, y + 6.5, 15, 3);
    } else if (c === '=') {
      ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(x - 1, y, T + 2, 7, 3.5);
      ctx.fillStyle = 'rgba(190,210,255,.9)'; rr(x + 1, y + 4, T - 2, 3, 1.5);
    } else if (c === '^') {
      ctx.fillStyle = '#d5d9ea';
      for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 8, y + T); ctx.lineTo(x + k * 8 + 4, y + 6); ctx.lineTo(x + k * 8 + 8, y + T); ctx.fill(); }
    }
  }
}
function drawEnts() {
  for (const e of ents) {
    const x = e.x - cam; if (x < -40 || x > VW + 40) continue;
    if (e.k === 'apple') drawApple(x, e.y + Math.sin(clock * 4 + e.x * 0.05) * 1.5, 5, '#9be15d', '#e2fbbd');
    else if (e.k === 'gold') {
      const y = e.y + Math.sin(clock * 3) * 2;
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(clock * 6); ctx.fillStyle = '#ffe27a'; circ(x, y, 11); ctx.globalAlpha = 1;
      drawApple(x, y, 6.5, '#ffc93c', '#fff3b8');
    } else if (e.k === 'walker') {
      const sq = e.dead ? 0.3 : 1;
      ctx.save(); ctx.translate(x, e.y + 6); ctx.scale(e.vx > 0 ? -1 : 1, sq);
      ctx.fillStyle = '#3a2f6b'; const s = Math.sin(clock * 10) * 1.5; ctx.fillRect(-5 + s, -2, 4, 2); ctx.fillRect(1 - s, -2, 4, 2);
      ctx.fillStyle = '#8a5cd6'; circ(-3, -7, 5); circ(3, -7, 5); circ(0, -10, 5); ctx.fillRect(-7, -7, 14, 5);
      ctx.fillStyle = '#fff'; circ(-3.5, -7.5, 2); circ(1, -7.5, 2);
      ctx.fillStyle = '#221a44'; circ(-4, -7.2, 1); circ(0.5, -7.2, 1);
      ctx.strokeStyle = '#221a44'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(-2.5, -9.6); ctx.moveTo(3, -11); ctx.lineTo(-0.5, -9.6); ctx.stroke();
      ctx.restore();
    } else if (e.k === 'flyer') {
      const sq = e.dead ? 0.3 : 1, f = Math.sin(clock * 14) * 4;
      ctx.save(); ctx.translate(x, e.y); ctx.scale(1, sq);
      ctx.fillStyle = '#c44f8f';
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-13, -3 - f); ctx.lineTo(-9, 4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(13, -3 - f); ctx.lineTo(9, 4); ctx.fill();
      ctx.fillStyle = '#e86aa6'; circ(0, 0, 6);
      ctx.fillStyle = '#fff'; circ(-2.2, -1, 1.8); circ(2.2, -1, 1.8);
      ctx.fillStyle = '#221a44'; circ(-2.2, -0.6, 0.9); circ(2.2, -0.6, 0.9);
      ctx.restore();
    } else if (e.k === 'spring') {
      const d = e.sq > 0 ? 3 : 0;
      ctx.fillStyle = '#8fd3ff'; ctx.fillRect(x - 6, e.y + 3 + d, 2, 5 - d); ctx.fillRect(x + 4, e.y + 3 + d, 2, 5 - d);
      ctx.fillStyle = '#ff6b8b'; rr(x - 8, e.y + d, 16, 4, 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 5, e.y + 1 + d, 10, 1);
    } else if (e.k === 'check') {
      ctx.fillStyle = '#c9c4e8'; ctx.fillRect(x - 1, 13 * T - 30, 2, 30);
      ctx.fillStyle = e.on ? '#ffe27a' : '#6d688f';
      if (e.on) { ctx.globalAlpha = 0.3; circ(x, 13 * T - 34, 11); ctx.globalAlpha = 1; }
      circ(x, 13 * T - 34, 5);
    } else if (e.k === 'goal') {
      const gy = 13 * T;
      ctx.fillStyle = '#ffd45a'; ctx.fillRect(x - 15, gy - 44, 4, 44); ctx.fillRect(x + 11, gy - 44, 4, 44);
      ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, gy - 44, 13, Math.PI, 0); ctx.stroke();
      for (let k = 0; k < 7; k++) { ctx.fillStyle = ['#ff8fb1', '#9be15d', '#8fd3ff'][k % 3]; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 6 + k); circ(x + Math.cos(Math.PI + k * Math.PI / 6) * 13, gy - 44 + Math.sin(Math.PI + k * Math.PI / 6) * 13, 1.8); }
      ctx.globalAlpha = 1;
      txt('ゴール', x, gy - 62, 9, 'center', '#ffe27a');
    }
  }
}
function drawHero() {
  if (h.inv > 0 && state === 'play' && Math.floor(clock * 18) % 2 === 0) return;
  ctx.save(); ctx.translate(h.x + h.w / 2 - cam, h.y + h.h); ctx.scale(h.face, 1);
  const moving = Math.abs(h.vx) > 8, s = h.onGround ? (moving ? Math.sin(h.walk) * 2.2 : 0) : 2.2;
  drawChar(CHARS[charIdx], s, moving);
  ctx.restore();
}
// 足もとを原点にして主人公を描く
function drawChar(ch, s, moving) {
  ctx.fillStyle = ch.bow ? '#f6c531' : '#3a2f6b'; ctx.fillRect(-4 + s, -3, 3, 3); ctx.fillRect(1 - s, -3, 3, 3);
  ctx.fillStyle = '#fff3d6'; rr(-4.5, -9, 9, 7, 2);
  ctx.fillStyle = ch.scarf; ctx.fillRect(-4.5, -9, 9, 1.8); ctx.fillRect(-6.5 - (moving ? 1 : 0), -9, 3, 1.6);
  if (ch.bow) {   // 水玉のスカート
    ctx.fillStyle = '#e8343f';
    ctx.beginPath(); ctx.moveTo(-4.5, -6.2); ctx.lineTo(4.5, -6.2); ctx.lineTo(6, -2.2); ctx.lineTo(-6, -2.2); ctx.fill();
    ctx.fillStyle = '#fff'; circ(-3.2, -3.6, 0.6); circ(0, -4.6, 0.6); circ(3.2, -3.6, 0.6);
  }
  drawApple(0, -13.5, 5.8, ch.apple, ch.hi);
  if (ch.bow) {   // 水玉の大きなリボン
    ctx.fillStyle = '#e8343f';
    ctx.beginPath(); ctx.moveTo(0, -19.4); ctx.lineTo(-6, -22.6); ctx.lineTo(-6, -16.6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -19.4); ctx.lineTo(6, -22.6); ctx.lineTo(6, -16.6); ctx.fill();
    circ(0, -19.4, 1.5);
    ctx.fillStyle = '#fff'; circ(-4, -19.6, 0.65); circ(4, -19.6, 0.65); circ(-2.3, -18.6, 0.45); circ(2.3, -20.4, 0.45);
  }
  ctx.fillStyle = '#1d2a1d'; ctx.fillRect(0.6, -15, 1.4, 2.6); ctx.fillRect(3.4, -15, 1.4, 2.6);
}
function charButton(ch, i) {
  const b = el('button', null, 'ch' + (i === charIdx ? ' on' : ''));
  b.type = 'button';
  const c = document.createElement('canvas');
  c.width = 96; c.height = 96;
  const keep = ctx;
  ctx = c.getContext('2d');
  ctx.setTransform(4, 0, 0, 4, 48, 92);
  drawChar(ch, 0, false);
  ctx = keep;
  b.append(c, el('span', ch.name));
  b.addEventListener('click', () => {
    charIdx = i;
    try { localStorage.setItem(CHAR_KEY, ch.id); } catch (e) { /* 保存できなくても選べる */ }
    b.parentNode.querySelectorAll('.ch').forEach((x, k) => x.classList.toggle('on', k === i));
  });
  return b;
}
function drawHUD() {
  ctx.fillStyle = 'rgba(8,10,36,.45)'; ctx.fillRect(0, 0, VW, 20);
  for (let i = 0; i < 3; i++) heart(12 + i * 13, 9, 5, i < hearts ? '#ff6b8b' : 'rgba(255,255,255,.22)');
  drawApple(58, 11, 4.2, '#9be15d', '#e2fbbd'); txt(apples + '/' + totalApples, 66, 14, 9);
  for (let i = 0; i < 3; i++) {
    if (i < golds) drawApple(112 + i * 13, 11, 4.2, '#ffc93c', '#fff3b8');
    else { ctx.fillStyle = 'rgba(255,255,255,.22)'; circ(112 + i * 13, 11, 4); }
  }
  const t = Math.floor(time);
  txt(Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), 200, 14, 9, 'center');
  txt('スコア ' + score.toLocaleString('ja-JP'), VW - 46, 14, 10, 'right', '#ffe27a');
}
function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBG();
  if (grid) {
    drawTiles(); drawEnts();
    if (state !== 'over' || endT < 0.5) drawHero();
    for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; circ(p.x - cam, p.y, p.r); }
    ctx.globalAlpha = 1;
    for (const p of popups) { ctx.globalAlpha = 1 - Math.max(0, (p.t - 0.5) / 0.4); txt(p.s, p.x - cam, p.y - p.t * 22, 9, 'center', '#fff'); }
    ctx.globalAlpha = 1;
    if (state !== 'title') drawHUD();
  }
}

// ---------- 画面の切り替え ----------
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function setPanel(nodes, label) {
  const go = el('button', label);
  go.id = 'go';
  go.addEventListener('click', start);
  const rk = el('button', 'ランキング', 'sub');
  rk.type = 'button';
  rk.addEventListener('click', showRank);
  const row = el('div', null, 'btnrow');
  row.append(rk, go, el('span', 'ver.' + VER, 'ver'));   // 版の番号（読み込み直せたかの目印）
  panel.replaceChildren(...nodes, row);
  overlay.classList.remove('hide');
}
function charRow() {
  const row = el('div', null, 'chars');
  CHARS.forEach((ch, i) => row.append(charButton(ch, i)));
  return row;
}
function nameBox() {
  const box = el('label', 'なまえ', 'namebox');
  const inp = document.createElement('input');
  inp.id = 'pname'; inp.type = 'text'; inp.maxLength = 8; inp.autocomplete = 'off'; inp.placeholder = 'いれてね';
  inp.value = playerName;
  inp.addEventListener('input', () => {
    playerName = inp.value.trim().slice(0, 8);
    if (playerName) inp.classList.remove('need');
    try { localStorage.setItem(NAME_KEY, playerName); } catch (e) { /* 保存できなくても使える */ }
  });
  box.append(inp);
  return box;
}
function showTitle() {
  panelMode = 'title'; panelBack = showTitle;
  const row = el('div', null, 'row2');
  row.append(charRow(), nameBox());
  const top = el('p', topLineText(), 'small tight');
  top.id = 'topline';
  setPanel([
    el('h1', 'あおりんごナイトラン'),
    el('p', '敵は上から踏む。続けて踏むと点が倍々。金のりんごは3つ。', 'small'),
    row, top,
  ], 'スタート');
  if (db || homeApi) dbRefreshSoon();
}
function showResult() {
  shown = true; panelMode = 'result'; panelBack = showResult;
  const r = result, f = v => v.toLocaleString('ja-JP');
  const t = Math.floor(time), ts = Math.floor(t / 60) + '分' + String(t % 60).padStart(2, '0') + '秒';
  const big = el('p', f(score) + ' 点', 'big');
  big.append(el('span', r.isNew ? '最高記録！' : '最高 ' + f(r.best) + ' 点'));
  const nodes = [
    el('h2', r.win ? 'ゴール！' : 'ゲームオーバー'),
    big,
    el('p', 'りんご ' + apples + '/' + totalApples + '　金のりんご ' + golds + '/3　タイム ' + ts, 'small tight'),
  ];
  if (r.win) nodes.push(el('p', '速さ +' + f(r.timeBonus) + '　ハート +' + f(r.heartBonus) + (r.allBonus ? '　りんご全部 +' + f(r.allBonus) : ''), 'small tight'));
  const rl = el('p', rankLineText(), 'small tight');
  rl.id = 'rankline';
  const row = el('div', null, 'row2');
  row.append(charRow(), nameBox());   // 次の人に交代する時に、ここで名前を変えられる
  nodes.push(rl, row);
  setPanel(nodes, 'もう一回');
}
function start() {
  if (homeApi && !playerName) {   // 順位表で見分けがつくように、名前を入れてもらう
    const inp = $('pname');
    if (inp) { inp.classList.add('need'); inp.focus(); return; }
  }
  initAudio(); startMusic(); reset(); state = 'play'; overlay.classList.add('hide');
}

// ---------- まわす ----------
let last = 0, accu = 0;
function frame(ts) {
  const now = ts / 1000; let d = now - last; last = now;
  if (d > 0.1) d = 0.1;
  accu += d;
  while (accu >= STEP) { step(STEP); accu -= STEP; }
  render();
  requestAnimationFrame(frame);
}
resize(); reset(); showTitle();
requestAnimationFrame(frame);
// 画面が作り直された時に、打ちかけの名前と選んだ主人公を戻す（使える時だけ）
try {
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ name: playerName, char: charIdx }));
  if (hot && hot.ready) hot.ready(d => {
    if (!d) return;
    if (typeof d.name === 'string' && !playerName) playerName = d.name.slice(0, 8);
    if (d.char >= 0 && d.char < CHARS.length) charIdx = d.char;
    if (state === 'title' && panelMode === 'title') showTitle();
  });
} catch (e) { /* なくても動く */ }

// 動作確認用（手元で試す時だけ。公開ページには出さない）
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__game = {
  get s() { return { state, x: h.x, y: h.y, vx: h.vx, vy: h.vy, onGround: h.onGround, score, apples, totalApples, golds, hearts, time, cam }; },
  warp(tx) { h.x = tx * T; h.y = 13 * T - h.h - 40; h.vx = 0; h.vy = 0; cam = clampCam(h.x - VW * 0.4); },
  step(n) { for (let i = 0; i < n; i++) step(STEP); },
  tile: (tx, ty) => tileAt(tx, ty),
  get ents() { return ents; },
  set(k, v) { kb[k] = v; if (k === 'jump' && v) jumpQueued = true; },
  get music() { return { running: !!mTimer, step: mStep, ctx: ac && ac.state, gain: band && band.main.gain.value }; },
  async renderSong() {
    const sr = 44100, oc = new OfflineAudioContext(1, Math.ceil(sr * (SONG_LEN * E8 + 0.5)), sr), b = makeBand(oc, oc.destination);
    b.main.gain.value = 0.9;
    for (let i = 0; i < SONG_LEN; i++) songStep(b, i, 0.05 + i * E8);
    const d = (await oc.startRendering()).getChannelData(0);
    let peak = 0, sum = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; }
    return { seconds: +(d.length / sr).toFixed(1), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(3), data: d };
  },
};
})();

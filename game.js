// あおりんごナイトラン — 横スクロールのジャンプアクション
(() => {
'use strict';

// ---------- 基本の数字 ----------
const { T, VH, STEP } = WORLD, VIEW = WORLD.VW, WIDE = 520;   // マス目と画面の大きさ（world.js）
let VW = VIEW, OX = 0, bgX = 0, padL = 0, padR = 0;   // 描く幅（横長の画面では WIDE まで広げる。動きの計算は VIEW のまま）・広げた分の半分・物語の絵の左端・切り欠きをよける幅

// ---------- iPhone のホーム画面から開いた時 ----------
// iPhone のブラウザは全画面にできないので、ホーム画面に置いてもらう。置き場所ごとに控えが別になるので、名前と進み具合は番地の後ろ（#t=…）に付けて渡す
const HOME = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches), IPHONE = /iPhone|iPod/.test(navigator.userAgent);
try {
  const m = location.hash.match(/^#t=(.+)$/);
  if (m && HOME && !localStorage.getItem('aoringo_run_v2')) {
    const d = JSON.parse(decodeURIComponent(m[1])), nm = String(d.n || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 8), int = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v)) || 0)), six = (a, hi) => (Array.isArray(a) ? a : []).slice(0, 6).map(v => int(v, hi));
    const sv0 = { open: Math.max(1, int(d.o, 6)), seen: {}, by: {} }; for (let i = 0; i < sv0.open; i++) sv0.seen[i] = 1; if (d.e) sv0.end = true; if (nm) sv0.by[nm] = { s: six(d.s, 99999), g: six(d.g, 3) };
    localStorage.setItem('aoringo_run_v2', JSON.stringify(sv0)); if (nm) localStorage.setItem('aoringo_name_v1', nm); if (d.c) localStorage.setItem('aoringo_char_v1', String(d.c).slice(0, 12));
  }
} catch (e) { /* 渡せなくても、最初から遊べる */ }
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
let scale = 1, partyOn = false, partyDone = null, partyAt = 0;   // party＝クリアのお祝いの舞台

function resize() {
  const W = innerWidth, H = innerHeight, safe = getComputedStyle($('safe'));
  let w, h;
  if (W > H) { h = H; w = Math.min(W, h * WIDE / VH); h = Math.min(h, w * 3 / 5); }   // 横長の画面は、左右の端まで広げる
  else { w = W; h = w * 3 / 5; if (h > H * 0.6) { h = H * 0.6; w = h * 5 / 3; } }
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  const em = h / 24, side = Math.max(0, (W - w) / 2), gap = s => Math.max(0, Math.max(parseFloat(s) || 0, W > H ? 12 : 0) - side);   // 画面の角の丸みと切り欠きに、文字やボタンが隠れないようにする
  VW = Math.max(VIEW, Math.min(WIDE, w / h * VH)); OX = (VW - VIEW) / 2; padL = gap(safe.paddingLeft) / h * VH; padR = gap(safe.paddingRight) / h * VH;
  stage.style.setProperty('--ir', gap(safe.paddingRight) + 'px');
  stage.style.fontSize = em + 'px';
  overlay.style.fontSize = em + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  scale = cv.width / VW; if (partyOn) AOSHOW.resize(W, H, window.devicePixelRatio, H * (W <= H ? 0.7 : 0.8), W <= H); else showSize();
}
// はじめの画面の花火大会（show.js）。地面の高さは、縦長の画面ではメニューのすぐ上に合わせる
function showSize() {
  const W = innerWidth, H = innerHeight, port = W <= H; let ground = H * 0.93;
  if (port && panel.classList.contains('ttl')) ground = Math.max(H * 0.3, H - panel.offsetHeight - (parseFloat(getComputedStyle(overlay).paddingBottom) || 0) - 6);
  AOSHOW.resize(W, H, window.devicePixelRatio, ground, port);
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
  flap: () => { beep(520, 1040, 0.12, 'triangle', 0.09); beep(780, 1300, 0.1, 'triangle', 0.05, 0.05); },
  swim: () => beep(220, 420, 0.1, 'sine', 0.1),
  land: () => beep(120, 70, 0.05, 'triangle', 0.06),
  apple: () => beep(990, 1480, 0.08, 'triangle', 0.09),
  gold: () => { beep(880, 880, 0.09, 'triangle', 0.1); beep(1175, 1175, 0.09, 'triangle', 0.1, 0.09); beep(1568, 1568, 0.2, 'triangle', 0.1, 0.18); },
  stomp: n => beep(260 + n * 90, 140 + n * 60, 0.12, 'square', 0.08),
  bump: () => beep(180, 120, 0.07, 'square', 0.06),
  open: () => [659, 784, 1047].forEach((f, i) => beep(f, f * 1.02, 0.08, 'triangle', 0.09, i * 0.06)),
  brk: () => { beep(300, 60, 0.12, 'square', 0.08); beep(900, 200, 0.06, 'sawtooth', 0.04); },
  power: () => [392, 523, 659, 784, 1047].forEach((f, i) => beep(f, f * 1.5, 0.09, 'square', 0.055, i * 0.055)),
  spring: () => beep(240, 960, 0.22, 'triangle', 0.1),
  hurt: () => beep(240, 60, 0.35, 'sawtooth', 0.08),
  shrink: () => [784, 587, 392].forEach((f, i) => beep(f, f * 0.8, 0.08, 'square', 0.06, i * 0.07)),
  check: () => { beep(660, 660, 0.08, 'triangle', 0.09); beep(990, 990, 0.14, 'triangle', 0.09, 0.08); },
  flip: () => { beep(200, 900, 0.28, 'sine', 0.12); beep(900, 300, 0.3, 'triangle', 0.05, 0.05); },
  crumble: () => beep(160, 60, 0.16, 'sawtooth', 0.05),
  blow: () => beep(180, 700, 0.5, 'sine', 0.07),
  warn: () => { beep(880, 880, 0.07, 'square', 0.05); beep(880, 880, 0.07, 'square', 0.05, 0.12); },
  bolt: () => { beep(1800, 60, 0.3, 'sawtooth', 0.09); beep(90, 40, 0.4, 'square', 0.08); },
  quake: () => { beep(110, 30, 0.4, 'square', 0.1); beep(70, 30, 0.5, 'sawtooth', 0.07); },
  leap: () => beep(120, 420, 0.25, 'sawtooth', 0.06),
  shh: () => { for (let i = 0; i < 9; i++) beep(5200 + i * 137, 4300 + i * 91, 0.55, 'sawtooth', 0.008); },
  sing: n => [[523, 659, 784], [784, 659, 880], [523, 659, 784], [784, 1047, 1319, 1568]][n].forEach((f, i) => { beep(f, f * 1.03, 0.13, 'square', 0.05, i * 0.1); beep(f / 2, f / 2, 0.13, 'triangle', 0.08, i * 0.1); }),
  shoot: () => beep(1200, 500, 0.16, 'triangle', 0.08),
  bosshit: () => { beep(700, 90, 0.22, 'square', 0.1); beep(1400, 200, 0.14, 'sawtooth', 0.06); },
  boom: () => { beep(200, 30, 0.35, 'sawtooth', 0.08); beep(500, 60, 0.2, 'square', 0.05); },
  roar: () => { beep(80, 45, 0.9, 'sawtooth', 0.1); beep(118, 60, 0.8, 'square', 0.05); },
  goal: () => [523, 659, 784, 1047, 1319].forEach((f, i) => beep(f, f, 0.16, 'triangle', 0.1, i * 0.11)),
  over: () => [392, 330, 262].forEach((f, i) => beep(f, f, 0.25, 'triangle', 0.09, i * 0.2)),
  page: () => beep(620, 760, 0.06, 'triangle', 0.06),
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
$('mute').addEventListener('click', () => setSound((soundMode + 1) % 3));
function bgmLabel() { const b = $('bgm'); if (!b) return; const on = soundMode === 0; b.textContent = '♪ BGM ' + (on ? 'オン' : 'オフ'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
function setSound(m) {
  soundMode = m;
  try { localStorage.setItem(SOUND_KEY, String(soundMode)); } catch (e) { /* 保存できなくても使える */ }
  showSoundMode(true); bgmLabel(); initAudio();
  if (soundMode !== 2) startMusic();
}
for (const t of ['pointerup', 'click', 'keydown']) document.addEventListener(t, () => { if (soundMode !== 2 && (!ac || ac.state !== 'running' || !mTimer)) { initAudio(); startMusic(); } });   // スマホは、一度さわるまで音を出せない決まり
showSoundMode(false);

// ---------- BGM（このゲーム用に作った曲。既存の曲は使っていない） ----------
// 8分音符を1コマとして、8〜16小節をくり返す。メロディ・ベース・分散和音・太鼓の4つを重ねる。
const CHORD = {
  F: { r: 41, a: [65, 69, 72] }, G: { r: 43, a: [67, 71, 74] }, Em: { r: 40, a: [64, 67, 71] }, Am: { r: 45, a: [69, 72, 76] }, C: { r: 36, a: [64, 67, 72] },
  Dm: { r: 38, a: [65, 69, 74] }, Bb: { r: 46, a: [65, 70, 74] }, Gm: { r: 43, a: [67, 70, 74] }, E: { r: 40, a: [64, 68, 71] }, A: { r: 45, a: [64, 69, 73] },
};
// 1小節ごとに「音の高さ:長さ(コマ)」を並べる。0 は休み
const SONGS = {
  park: { bpm: 148, drum: 2, ch: 'F G Em Am F G C C Am F C G Am F G G', mel: [
    '69:1 72:1 77:2 76:1 72:1 74:2', '74:1 71:1 79:2 77:1 74:1 76:2', '76:1 79:1 83:2 81:1 79:1 76:2', '76:1 72:1 69:3 0:1 69:1 72:1',
    '77:2 76:1 77:1 81:2 79:1 77:1', '79:2 77:1 79:1 83:2 81:1 79:1', '84:3 79:1 76:2 79:2', '84:4 0:2 79:1 81:1',
    '84:1 83:1 81:2 76:2 81:1 84:1', '81:3 77:1 72:2 77:1 81:1', '79:1 76:1 72:2 76:1 79:1 84:2', '83:3 79:1 74:2 79:1 83:1',
    '84:1 83:1 81:2 76:2 81:1 84:1', '86:2 84:1 81:1 77:2 81:2', '83:1 81:1 79:1 83:1 86:2 83:2', '79:2 81:2 83:2 86:1 0:1'] },
  ark: { bpm: 136, drum: 2, ch: 'Dm C Bb C Dm C Bb A', mel: [
    '74:2 77:1 76:1 74:2 69:2', '72:2 76:1 74:1 72:2 67:2', '70:2 74:1 72:1 70:1 72:1 74:2', '76:3 74:1 72:2 76:2',
    '81:3 79:1 77:2 74:2', '79:3 77:1 76:2 72:2', '77:2 76:1 74:1 70:2 74:2', '73:2 76:2 81:3 0:1'] },
  sea: { bpm: 92, drum: 0, lead: 'triangle', slow: true, ch: 'F Em Dm C Bb Am Gm C', mel: [
    '72:3 69:1 77:4', '76:3 71:1 67:4', '74:3 69:1 65:2 69:2', '72:6 0:2', '74:3 70:1 77:4', '76:3 72:1 69:4', '70:2 74:2 79:3 77:1', '76:6 0:2'] },
  white: { bpm: 116, drum: 1, lead: 'triangle', ch: 'C G Am Em F C Dm G', mel: [
    '79:1 76:1 84:2 83:1 84:1 79:2', '79:1 74:1 83:2 81:1 83:1 79:2', '76:1 72:1 81:2 79:1 81:1 76:2', '76:1 71:1 79:2 78:1 79:1 71:2',
    '77:1 72:1 81:2 84:2 81:2', '79:2 76:2 72:2 76:2', '77:1 76:1 77:1 81:1 86:2 84:2', '83:3 79:1 74:4'] },
  tower: { bpm: 146, drum: 2, ch: 'Am F C G Am F Dm E', mel: [
    '76:1 81:1 84:2 83:1 81:1 76:2', '77:1 81:1 84:2 83:1 81:1 77:2', '79:1 84:1 88:2 86:1 84:1 79:2', '79:1 83:1 86:3 0:1 83:1 84:1',
    '88:2 84:1 81:1 84:2 88:2', '89:2 88:1 86:1 84:2 81:2', '86:2 84:1 81:1 77:2 81:2', '80:2 83:2 88:3 0:1'] },
  king: { bpm: 100, drum: 1, ch: 'Am F Dm E', mel: ['69:3 71:1 72:2 71:2', '69:3 65:1 72:4', '74:3 72:1 69:2 65:2', '68:3 71:1 76:4'] },
  boss: { bpm: 166, drum: 3, ch: 'Am Am F E Am Dm E Am', mel: [
    '69:1 0:1 69:1 72:1 71:1 69:1 68:1 69:1', '76:1 0:1 76:1 75:1 76:1 72:1 69:2', '77:1 0:1 77:1 76:1 77:1 81:1 77:2', '76:1 74:1 72:1 71:1 68:2 71:2',
    '81:1 0:1 81:1 84:1 83:1 81:1 80:1 81:1', '86:1 84:1 81:1 77:1 74:2 77:2', '80:1 83:1 86:1 83:1 80:1 76:1 74:1 71:1', '69:4 76:2 81:2'] },
  lull: { bpm: 76, drum: 0, lead: 'triangle', slow: true, ch: 'C G Am F C Dm G C', mel: [
    '76:3 74:1 72:4', '74:3 72:1 71:4', '72:2 76:2 81:4', '79:2 77:2 72:4', '76:3 79:1 84:4', '81:2 79:2 77:4', '74:2 76:2 77:2 71:2', '72:8'] },
};
for (const k in SONGS) {
  const s = SONGS[k]; s.key = k; s.ch = s.ch.split(' '); s.len = s.ch.length * 8; s.e8 = 60 / s.bpm / 2; s.at = new Array(s.len).fill(null);
  s.mel.forEach((bar, b) => { let p = b * 8; for (const q of bar.split(' ')) { const [n, l] = q.split(':').map(Number); if (n) s.at[p] = [n, l]; p += l; } });
}
let song = SONGS.park;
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
function songStep(b, i, t, s = song) {
  const bar = Math.floor(i / 8), k = i % 8, ch = CHORD[s.ch[bar]], second = bar >= s.ch.length / 2, E = s.e8, D = s.drum;
  const m = s.at[i];
  if (m) mNote(b.ctx, b.lead, s.lead || 'square', m[0], t, m[1] * E * 0.94, s.lead ? 0.085 : 0.05);
  if (!s.slow) mNote(b.ctx, b.main, D === 3 ? 'sawtooth' : 'triangle', ch.r + BASS_PAT[k], t, E * 0.9, D === 3 ? 0.05 : 0.11);
  else if (k % 4 === 0) mNote(b.ctx, b.main, 'triangle', ch.r + (k ? 7 : 0), t, E * 3.8, 0.09);
  for (let h = 0; h < (s.slow ? 1 : 2); h++) {   // 分散和音
    const n = ch.a[[0, 1, 2, 1][(s.slow ? k : k * 2 + h) % 4]] + (second ? 12 : 0);
    mNote(b.ctx, b.main, 'triangle', n, t + h * E / 2, E * (s.slow ? 1.4 : 0.45), s.slow ? 0.03 : 0.022);
  }
  if (D) {
    if (k === 0 || k === 4 || (k === 5 && second && D > 1) || (D === 3 && k % 2 === 0)) mKick(b.ctx, b.main, t);
    if (D > 1 && (k === 2 || k === 6)) { mNoise(b.ctx, b.main, b.buf, t, 0.11, 0.075, 1400); mNote(b.ctx, b.main, 'triangle', 55, t, 0.06, 0.05); }
    mNoise(b.ctx, b.main, b.buf, t, 0.03, k % 2 ? 0.03 : 0.018, 7000);
    if (D > 1 && i === s.len - 1) for (let h = 0; h < 2; h++) mNoise(b.ctx, b.main, b.buf, t + h * E / 2, 0.08, 0.06, 1400);   // くり返しの前の合図
  }
}
let band = null, mStep = 0, mNext = 0, mTimer = null;
function setSong(k) { if (song.key === k) return; song = SONGS[k]; mStep = 0; if (ac) mNext = Math.max(mNext, ac.currentTime + 0.1); }
function musicTick() {
  if (!ac || !band) return;
  try {
    if (document.hidden || soundMode !== 0) { mNext = 0; band.main.gain.setTargetAtTime(0, ac.currentTime, 0.05); return; }   // 画面を閉じている間と、BGMなしの時は鳴らさない
    if (ac.state !== 'running') return;
    const now = ac.currentTime;
    if (mNext < now) mNext = now + 0.06;
    while (mNext < now + 0.3) { songStep(band, mStep, mNext); mStep = (mStep + 1) % song.len; mNext += song.e8 * (S && S.h.star > 0 && state === 'play' ? 0.8 : 1); }   // 無敵の間は曲が速くなる
    const quiet = S && S.dark > 0 && state === 'play';
    band.main.gain.setTargetAtTime(partyDone ? 0 : quiet ? 0.06 : state === 'play' ? 0.9 : state === 'story' ? 0.6 : 0.4, now, 0.15);   // メニューでは小さく。大王が明かりを消すと音も消える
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
  // 全画面にできない機種ではボタンを出さない。iPhone では、ホーム画面に置く方法を見せる
  const no = !req || document.fullscreenEnabled === false || document.webkitFullscreenEnabled === false, tip = IPHONE && !HOME;
  if (tip) fsBtn.classList.add('tip'); else if (no) fsBtn.classList.add('none');
  fsBtn.addEventListener('click', () => {
    if (tip) { showGuide(); return; }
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
  if (partyDone && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); if (!e.repeat) partySkip(); return; }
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

// ---------- ゲームの状態 ----------
let state = 'title';   // title / story / play / pause / clear / over
let S = null, sel = 0, clock = 0, popups = [], parts = [], bumps = [], endT = 0, fwT = 0, shown = false, result = null;
let shake = 0, flash = 0, flashCol = '#fff', squash = 0, banner = null, ghost = [], iris = 1, waveT = 0;
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const RAINBOW = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff'];
const BOSS = { cloud: ['かみなり雲', 'ゴロすけ'], mirror: ['鏡のなかの', 'まねっこ影'], singer: ['ことばをとばす歌い手', 'マイク・アップル'], king: ['音と光をのみこむ', '影の大王'] };

// 記録：ステージごとの自己最高点を、なまえ別に持つ。順位表の点は、その合計
const SAVE_KEY = 'aoringo_run_v2';
let sv = null;
function loadSave() {
  try { sv = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { sv = null; }
  if (sv && sv.by) return;
  sv = { open: 1, seen: {}, by: {} };
  let had = false;   // ステージが1つだけだった頃の記録は、ステージ1の点として引き継ぐ
  for (const r of localRank()) if (r && r.name && r.score > 0) { sv.by[r.name] = { s: [r.score], g: [Math.min(3, r.golds || 0)] }; had = true; }
  try { if (Number(localStorage.getItem(BEST_KEY)) > 0) had = true; } catch (e) { /* なければ最初から */ }
  if (had) sv.open = 2;
  writeSave();
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) { /* 保存できなくても続ける */ } }
const recOf = name => sv.by[name] || { s: [], g: [] };
const sum = a => a.reduce((x, y) => x + (y || 0), 0);
const totalOf = name => sum(recOf(name).s);

function begin(n, from, time) {
  S = WORLD.create(n, from); if (time) S.time = time;
  popups = []; parts = []; bumps = []; ghost = []; endT = 0; fwT = 0; shown = false; result = null; shake = 0; flash = 0; squash = 0; iris = 0; jumpQueued = false;
  banner = { a: 'ステージ ' + (n + 1), b: WORLD.STAGES[n].name, t: 0, d: 2 };
  setSong(S.theme);
}
function puff(x, y, col, n = 6, sp = 60, o) {
  if (parts.length > 260) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.6), life = (o && o.life) || 0.45;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life, max: life, col: Array.isArray(col) ? col[i % col.length] : col, r: 1.6, g: 160, ...o });
  }
}
const ring = (x, y, col, r = 26, life = 0.35) => parts.push({ x, y, vx: 0, vy: 0, g: 0, life, max: life, col, ring: r });
function firework() {
  const x = S.cam - OX + 40 + Math.random() * (VW - 80), y = S.cy + 30 + Math.random() * 80, col = RAINBOW[Math.floor(Math.random() * 5)];
  const sy = S.flip ? S.rows * T - y : y;
  for (let k = 0; k < 2; k++) for (let i = 0; i < 30; i++) {
    const a = i / 30 * 6.283, v = (k ? 38 : 68) + Math.random() * 16;
    parts.push({ x, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1, max: 1.1, col: k ? '#fff' : col, r: 1.5, g: S.flip ? -40 : 40 });
  }
  beep(700 + Math.random() * 300, 200, 0.25, 'triangle', 0.04);
}
const shk = v => { if (!calm) shake = Math.max(shake, v); };
const flashOn = (v, c = '#fff') => { flash = Math.max(flash, calm ? v * 0.3 : v); flashCol = c; };

// 世界で起きたことを、音と絵にする
function onEvent(e) {
  const { k, x, y, a } = e;
  if (k === 'pop') popups.push({ x, y, s: a, t: 0 });
  else if (k === 'jump') { sfx.jump(); squash = 1; puff(x, y, 'rgba(255,255,255,.7)', 4, 30, { r: 1.8, g: 0, life: 0.3 }); }
  else if (k === 'flap') { sfx.flap(); squash = 1; puff(x, y, ['#7ddc8a', '#b8f27a'], 9, 60, { g: 40 }); ring(x, y, '#b8f27a', 16); }
  else if (k === 'swim') { sfx.swim(); squash = 0.6; puff(x, y, 'rgba(200,240,255,.8)', 4, 26, { g: -60, life: 0.8, hollow: true }); }
  else if (k === 'land') { squash = -Math.min(1, a / 300); if (a > 250) { sfx.land(); puff(x, y, 'rgba(255,255,255,.6)', 6, 40, { g: 0, life: 0.3 }); } }
  else if (k === 'apple') { sfx.apple(); puff(x, y, '#b8f27a', 8, 70); ring(x, y, '#d9ffb0', 12, 0.25); }
  else if (k === 'gold') { sfx.gold(); puff(x, y, ['#ffe27a', '#fff'], 22, 110, { life: 0.8 }); ring(x, y, '#ffe27a', 34, 0.5); flashOn(0.25, '#ffe27a'); }
  else if (k === 'bump') bumps.push({ tx: x, ty: y, t: 0 });
  else if (k === 'knock') sfx.bump();
  else if (k === 'open') { sfx.open(); ring(x, y, '#8fe9ff', 20); }
  else if (k === 'break') { sfx.brk(); shk(2.5); puff(x, y, ['#7a4fb3', '#a77be0'], 10, 110, { r: 2.6, g: 420, life: 0.6 }); }
  else if (k === 'power') { sfx.power(); flashOn(0.35, a === 'star' ? '#ffe27a' : '#b8f27a'); puff(x, y, RAINBOW, 26, 130, { life: 0.7 }); ring(x, y, '#fff', 44, 0.45); squash = 1; if (a === 'star') banner = { a: '', b: '無敵！', t: 0, d: 1.1 }; }
  else if (k === 'starend') sfx.shrink();
  else if (k === 'shrink') { sfx.shrink(); shk(3); puff(x, y, '#fff', 12, 80); }
  else if (k === 'hurt') { sfx.hurt(); shk(5); flashOn(0.35, '#ff6b8b'); }
  else if (k === 'kill') { sfx.stomp(a); shk(1.2 + a * 0.4); puff(x, y, ['#d6a8ff', '#fff'], 8 + a * 2, 90); ring(x, y, a > 2 ? '#ffe27a' : '#fff', 14 + a * 4, 0.28); }
  else if (k === 'spring') { sfx.spring(); squash = 1; ring(x, y, '#8fd3ff', 20); }
  else if (k === 'check') { sfx.check(); puff(x, y - 34, '#ffe27a', 18, 80, { life: 0.7 }); ring(x, y - 34, '#ffe27a', 30, 0.5); }
  else if (k === 'flip') {
    const H = S.rows * T; for (const p of parts) { p.y = H - p.y; p.vy = -p.vy; } for (const p of popups) p.y = H - p.y; ghost = [];
    sfx.flip(); shk(3); flashOn(0.4, '#c9b8ff'); ring(x, y, '#c9b8ff', 60, 0.5);
  }
  else if (k === 'crumble') { sfx.crumble(); puff(x, y, 'rgba(230,220,255,.8)', 5, 40, { g: 300 }); }
  else if (k === 'blow') { sfx.blow(); }
  else if (k === 'say') banner = { a: '', b: a, t: 0, d: 1.8 };
  else if (k === 'boss') { setSong('boss'); sfx.roar(); shk(4); banner = { a: BOSS[a][0], b: BOSS[a][1], t: 0, d: 2.2, boss: true }; }
  else if (k === 'warn') { sfx.warn(); ring(x, y, '#ffe27a', 40, 0.4); }
  else if (k === 'bolt') { sfx.bolt(); shk(6); flashOn(0.6, '#fff6c9'); puff(x, y, ['#fff6c9', '#8fd3ff'], 18, 130); }
  else if (k === 'shoot') sfx.shoot();
  else if (k === 'leap') sfx.leap();
  else if (k === 'shh') { sfx.shh(); popups.push({ x, y: y - 46, s: 'しーーーっ！！', t: -0.6, big: true }); }
  else if (k === 'sing') { sfx.warn(); ring(x, y + 34, '#b8f27a', 46, 0.5); }
  else if (k === 'shout') { sfx.sing(a); shk(a === 3 ? 6 : 2.5); ring(x, y, '#fff', 50, 0.35); if (a === 3) { flashOn(0.3, '#ffd6e8'); banner = { a: '', b: 'ミスタードーナッツ！', t: 0, d: 1.2 }; } }
  else if (k === 'letter') { sfx.land(); puff(x, y, ['#ffb3d1', '#ffe27a'], 6, 60, { g: 120 }); }
  else if (k === 'tired') sfx.shrink();
  else if (k === 'quake') { sfx.quake(); shk(8); for (const s of [-1, 1]) puff(x + s * 24, y, '#cbbcf0', 9, 100, { g: 200 }); }
  else if (k === 'bosshit') { sfx.bosshit(); shk(8); flashOn(0.5); puff(x, y, RAINBOW, 26, 170, { life: 0.7 }); ring(x, y, '#fff', 60, 0.4); }
  else if (k === 'bossdead') { shk(10); flashOn(0.9); puff(x, y, RAINBOW, 60, 210, { life: 1.2 }); for (let i = 1; i < 4; i++) ring(x, y, RAINBOW[i], 40 * i, 0.5 + i * 0.15); setSong('lull'); }
  else if (k === 'chase') { sfx.roar(); shk(6); banner = { a: 'うしろから…', b: 'にげろ！', t: 0, d: 1.5, boss: true }; setSong('boss'); }
  else if (k === 'chaseend') { sfx.boom(); shk(9); puff(x + 40, 120, ['#cfe9ff', '#fff'], 40, 160, { g: -40, life: 1.2, hollow: true }); setSong('sea'); popups.push({ x: S.h.x, y: S.h.y - 12, s: 'まいた！', t: -0.3, big: true }); }
  else if (k === 'rise') { sfx.roar(); shk(5); banner = { a: '下から…', b: '影がのぼってくる', t: 0, d: 1.6, boss: true }; }
  else if (k === 'goal') endGame(true);
  else if (k === 'over') endGame(false);
}
function endGame(win) {
  state = win ? 'clear' : 'over'; endT = 0; fwT = 0; shown = false;
  let f = { base: S.score, time: 0, heart: 0, all: 0 };
  if (win) { f = WORLD.finish(); sfx.goal(); } else { sfx.over(); shk(6); }
  const name = myName(), mine = sv.by[name] || (sv.by[name] = { s: [], g: [] }), prev = mine.s[S.n] || 0, isNew = S.score > prev;
  if (isNew) mine.s[S.n] = S.score;
  mine.g[S.n] = Math.max(mine.g[S.n] || 0, S.golds);
  const opened = win && S.n + 2 > sv.open && S.n + 1 < WORLD.STAGES.length; if (opened) sv.open = S.n + 2;
  if (win && S.n === WORLD.STAGES.length - 1) sv.end = true;
  writeSave();
  result = { win, first: win && !prev, ...f, best: Math.max(prev, S.score), isNew: isNew && S.score > 0, opened, total: totalOf(name) };
  if (isNew) {
    const rec = { name, score: result.total, char: CHARS[charIdx].id, golds: sum(mine.g), apples: S.apples, time: Math.floor(S.time), at: new Date().toISOString(), dev: DEV, v: VER };
    localSave(rec); dbSubmit(rec);
  }
}

// ---------- ランキング ----------
// 家族みんなの順位はページの共有の保存場所に置く。使えない時は、このスマホの中だけの順位にする。
const NAME_KEY = 'aoringo_name_v1', RANK_KEY = 'aoringo_rank_v1';
let playerName = '';
try {
  playerName = (localStorage.getItem(NAME_KEY) || '').slice(0, 8);
  for (const k of ['hitofude_save_v1', 'tewake_save_v1']) if (!playerName) playerName = String((JSON.parse(localStorage.getItem(k) || '{}') || {}).cur || '').trim().slice(0, 8);   // 姉妹作で使っている名前があれば、入れておく
} catch (e) { /* なければ空のまま */ }
const myName = () => playerName || 'ななし';
let db = null, dbState = 'wait', topCache = null, pendingRec = null;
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
const VER = 17;   // 画面のすみに出す版の番号（読み込み直せたかを見分けるため）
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
    if (document.hidden || state === 'play' || AORINGO.isOpen()) return;
    const r = await withTimeout(fetch('ver.txt?t=' + Date.now()), 10000);
    if (!r.ok) return;
    const v = parseInt(await r.text(), 10);
    if (!(v > VER) || sessionStorage.getItem('aoringo_upd') === String(v)) return;
    if (document.hidden || state === 'play' || AORINGO.isOpen()) return;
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
  } catch (e) { /* 書けない時は、このスマホの記録だけにする */ }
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
}
function showRank() { if (homeApi) netSync(); AORINGO.open('run', myName()); }   // 3つのゲーム共通の画面（ranking.js）
function dbRefreshSoon() {   // 開くたびに読み直す（短い間に何度も読まない）
  const now = Date.now();
  if (now - refreshAt < 5000) return;
  refreshAt = now; dbRefresh();
}

// ---------- 絵 ----------
const TAU = 6.2832;
const stars = [];
{ let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 60; i++) stars.push({ x: rnd() * WIDE, y: rnd() * 150, r: rnd() < 0.2 ? 1.6 : 1, s: 1 + rnd() * 2, p: rnd() * 6 }); }
const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fill(); };
const oval = (x, y, a, b, u = 0) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, u, 0, TAU); ctx.fill(); };
const poly = (...p) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); ctx.fill(); };
const line = (w, col, ...p) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); };
const box = (c, x, y, w, hh) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, hh); };
function rr(x, y, w, hh, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill();
}
function txt(s, x, y, size = 10, align = 'left', col = '#fff') {
  ctx.font = `700 ${size}px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif`;
  ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = size > 14 ? 5 : 2.5; ctx.strokeStyle = 'rgba(10,12,40,.9)';
  ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function wtxt(s, x, y, size, col) { ctx.save(); ctx.translate(x, y); if (S && S.flip) ctx.scale(1, -1); txt(s, 0, 0, size, 'center', col); ctx.restore(); }   // 世界が逆さでも字は正しい向き
function drawApple(x, y, r, body, hi) {
  ctx.fillStyle = body; circ(x - r * 0.25, y, r * 0.85); circ(x + r * 0.25, y, r * 0.85);
  ctx.fillStyle = hi; circ(x - r * 0.4, y - r * 0.3, r * 0.28);
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + 0.6, y - r * 1.25); ctx.stroke();
  ctx.fillStyle = '#4fbf4f'; ctx.beginPath(); ctx.ellipse(x + r * 0.55, y - r * 1.05, r * 0.45, r * 0.22, -0.5, 0, TAU); ctx.fill();
}
function heart(x, y, s, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.6, y - s * 0.9, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 0.9, x + s * 1.3, y + s * 0.1, x, y + s * 0.9); ctx.fill();
}
function starShape(x, y, r, col, u = 0) { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = u - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
function sky(...c) { const g = ctx.createLinearGradient(0, 0, 0, VH); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
function starry(cam, a = 1) {
  ctx.fillStyle = '#fff';
  for (const s of stars) { ctx.globalAlpha = a * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * s.s + s.p))); ctx.fillRect(((s.x - cam * 0.04) % WIDE + WIDE) % WIDE, s.y, s.r, s.r); }
  ctx.globalAlpha = 1;
}
const tile = (cam, k, w, fn) => { const o = -(((cam * k) % w) + w) % w; for (let i = 0; o + i * w < VW + w; i++) fn(o + i * w, i + Math.floor(cam * k / w)); };   // 背景をくり返して並べる
const moon = (x, y, r = 13) => { ctx.fillStyle = 'rgba(255,246,201,.14)'; circ(x, y, r * 1.9); ctx.fillStyle = '#fff6c9'; circ(x, y, r); ctx.fillStyle = 'rgba(11,16,38,.12)'; circ(x - r * 0.3, y - r * 0.25, r * 0.3); circ(x + r * 0.35, y + r * 0.3, r * 0.2); };

// ---------- 背景（ステージごと） ----------
const BG = {
  park(cam, o) {
    sky('#0b1026', '#2a1f63', '#5a2f7a'); starry(cam); moon(330 - cam * 0.015, 38);
    const lit = o.lit === undefined ? 1 : o.lit;   // 物語で明かりが消える時に使う
    tile(cam, 0.18, 520, bx => {
      ctx.fillStyle = '#1b1a52';
      ctx.fillRect(bx + 60, 150, 80, 60); ctx.fillRect(bx + 50, 130, 16, 80); ctx.fillRect(bx + 134, 130, 16, 80); ctx.fillRect(bx + 90, 112, 20, 60);
      for (const [tx, ty, w] of [[58, 130, 12], [142, 130, 12], [100, 112, 14]]) poly(bx + tx - w, ty, bx + tx, ty - w * 2.2, bx + tx + w, ty);
      [[72, 165], [92, 165], [112, 165], [128, 165], [99, 128], [56, 145], [141, 145]].forEach(([wx, wy], i) => box(i / 7 < lit ? '#ffe27a' : '#2a2866', bx + wx, wy, 3, 5));
      const wx = bx + 350, wy = 150, R = 46; ctx.strokeStyle = '#1b1a52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU); ctx.stroke();
      for (let k = 0; k < 8; k++) { const a = clock * 0.15 + k * 0.7854, cx = wx + Math.cos(a) * R, cy = wy + Math.sin(a) * R; line(1.2, '#1b1a52', wx, wy, cx, cy); ctx.fillStyle = k / 8 < lit ? RAINBOW[k % 4] : '#2a2866'; circ(cx, cy + 3, 3); }
      ctx.fillStyle = '#1b1a52'; poly(wx, wy, wx - 22, 215, wx + 22, 215);
    });
    ctx.fillStyle = '#231a55'; tile(cam, 0.42, 160, px => circ(px + 60, 262, 84));
    tile(cam, 0.42, 160, (px, i) => {
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, 150); ctx.quadraticCurveTo(px + 80, 176, px + 160, 150); ctx.stroke();
      for (let k = 1; k < 8; k++) { const u = k / 8; ctx.fillStyle = k / 8 < lit ? RAINBOW[(k + i) % 4] : '#2a2866'; ctx.globalAlpha = lit ? 0.55 + 0.35 * Math.sin(clock * 3 + k + i) : 0.6; circ(px + u * 160, 151.5 + 52 * u * (1 - u), 1.6); }
      ctx.globalAlpha = 1;
    });
  },
  ark(cam, o) {
    const w = o.wind || 0, c = cam + waveT * 90, storm = o.storm || 0; sky(storm ? '#0a0f24' : '#0a1236', storm ? '#1d2747' : '#16356e', storm ? '#33405f' : '#2f7fa0'); if (!storm) starry(cam + waveT * 30); moon(300 - cam * 0.02, 46, 18);
    line(0.7, 'rgba(255,255,255,.35)', 60, 40, 84, 28, 104, 44, 132, 36, 118, 66, 90, 62, 60, 40); [[60, 40], [84, 28], [104, 44], [132, 36], [118, 66], [90, 62]].forEach(([x, y], i) => { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 2 + i); starShape(x, y, 2.6, '#fff6c9'); }); ctx.globalAlpha = 1;   // 舟の形の星座
    box('rgba(255,246,201,.18)', 288 - cam * 0.02, 150, 24, 60);
    tile(c, 0.1, 300, x => { ctx.fillStyle = storm ? 'rgba(60,70,100,.8)' : 'rgba(255,255,255,.1)'; oval(x + 60, 84, 44, 9); oval(x + 88, 78, 26, 9); oval(x + 210, 112, 56, 7); });
    [['#1d4f80', 0.2, 158, 60], ['#184070', 0.38, 176, 48], ['#12305c', 0.62, 196, 40]].forEach(([col, k, y, L], j) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 8) ctx.lineTo(x, y + Math.sin((x + c * k) / L * 3 + clock * (1 + j * 0.4)) * (3 + j + storm * 3) + (w && j === 2 ? -1 : 0)); ctx.lineTo(VW, VH); ctx.fill();
    });
  },
  sea(cam) {
    sky('#1b7f96', '#125a86', '#0c2a5a', '#0a1338');
    for (let i = 0; i < 6; i++) { const x = ((i * 110 - cam * 0.1) % 660 + 660) % 660 - 60; ctx.fillStyle = `rgba(190,255,240,${0.06 + 0.03 * Math.sin(clock + i)})`; poly(x, 0, x + 34, 0, x - 30, VH, x - 96, VH); }
    tile(cam, 0.16, 420, x => {   // 明かりの消えかけた都
      ctx.fillStyle = 'rgba(130,240,230,.1)'; ctx.beginPath(); ctx.arc(x + 160, 214, 108, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#0f2b57'; [[80, 150, 22], [112, 126, 18], [142, 104, 30], [182, 134, 20], [212, 156, 24]].forEach(([a, y, w]) => { ctx.fillRect(x + a, y, w, 90); ctx.beginPath(); ctx.arc(x + a + w / 2, y, w / 2, Math.PI, 0); ctx.fill(); });
      ctx.fillStyle = '#9ff2dd'; [[88, 160], [118, 140], [152, 120], [160, 140], [190, 150], [222, 170]].forEach(([a, y], i) => { ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(clock * 1.3 + i * 2)); rr(x + a, y, 4, 7, 2); }); ctx.globalAlpha = 1;
    });
    tile(cam, 0.4, 230, x => {   // 折れた柱と海草
      ctx.fillStyle = '#0c2350'; ctx.fillRect(x + 30, 150, 16, 90); ctx.fillRect(x + 24, 144, 28, 7); ctx.fillRect(x + 92, 184, 16, 60); poly(x + 92, 184, x + 108, 184, x + 104, 174);
      for (let k = 0; k < 4; k++) { const a = x + 140 + k * 14; ctx.strokeStyle = '#17607a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(a, VH); ctx.quadraticCurveTo(a + Math.sin(clock + k) * 10, 200, a + Math.sin(clock * 1.2 + k) * 14, 168 + k * 8); ctx.stroke(); }
    });
    ctx.strokeStyle = 'rgba(210,250,255,.5)'; ctx.lineWidth = 0.8; for (let i = 0; i < 16; i++) { const y = VH - ((clock * (14 + i % 5 * 5) + i * 37) % (VH + 20)), x = ((i * 53 - cam * 0.5 + Math.sin(clock + i) * 6) % VW + VW) % VW; ctx.beginPath(); ctx.arc(x, y, 1.2 + i % 3, 0, TAU); ctx.stroke(); }
  },
  white(cam) {
    sky('#7b7fae', '#a9a5cc', '#8d88b8');
    tile(cam, 0.22, 200, (x, i) => {   // 高い窓
      ctx.fillStyle = '#c9c8e4'; ctx.fillRect(x + 40, 70, 60, 120); ctx.beginPath(); ctx.arc(x + 70, 70, 30, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#4a5a9c'; ctx.fillRect(x + 45, 72, 50, 114); ctx.beginPath(); ctx.arc(x + 70, 72, 25, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin(clock * 2 + k + i); circ(x + 52 + k * 9, 66 + (k * 37 + i * 13) % 90, 0.9); } ctx.globalAlpha = 1;
      box('#c9c8e4', x + 68.5, 47, 3, 140); box('#c9c8e4', x + 45, 118, 50, 3);
    });
    tile(cam, 0.45, 260, x => {   // 柱とカーテン、シャンデリア
      ctx.fillStyle = '#d9d8ee'; ctx.fillRect(x, 32, 22, 180); ctx.fillStyle = '#bdbbdc'; ctx.fillRect(x + 15, 32, 7, 180); ctx.fillRect(x - 5, 32, 32, 6); ctx.fillRect(x - 5, 200, 32, 8);
      ctx.fillStyle = 'rgba(236,236,250,.75)'; ctx.beginPath(); ctx.moveTo(x + 22, 32); ctx.quadraticCurveTo(x + 70, 60, x + 34, 208); ctx.lineTo(x + 22, 208); ctx.fill();
      const s = Math.sin(clock * 1.1 + x * 0.01) * 4, a = x + 145; line(1, '#5a5788', a, 32, a + s, 74); ctx.fillStyle = '#6d6a9c'; oval(a + s, 76, 26, 4); for (let k = -2; k < 3; k++) { ctx.fillStyle = 'rgba(255,240,190,.3)'; circ(a + s + k * 11, 70, 6); ctx.fillStyle = '#fff3c4'; circ(a + s + k * 11, 70, 2.2); }
    });
  },
  tower(cam, o) {
    const u = o.up === undefined ? 0.4 : o.up; sky(u > 0.6 ? '#0d1140' : '#1c1440', u > 0.6 ? '#3b2f86' : '#4a2566', u > 0.6 ? '#e08a8f' : '#7a3a5c'); starry(cam, 0.4 + u * 0.6); if (u > 0.55) moon(300, 40 + (1 - u) * 60, 20);
    const sc = o.cy || 0; ctx.save(); ctx.translate(OX, 0); ctx.fillStyle = 'rgba(20,14,60,.55)'; ctx.fillRect(40, 0, 320, VH);
    for (let r = -1; r < 6; r++) { const y = r * 56 + (-(sc * 0.5) % 56 + 56) % 56; ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(40, y, 320, 2); for (let k = 0; k < 3; k++) { const x = 90 + k * 100 + (Math.floor((sc * 0.5) / 56) + r) % 2 * 30; ctx.fillStyle = 'rgba(255,214,140,.22)'; ctx.fillRect(x, y + 18, 14, 24); ctx.beginPath(); ctx.arc(x + 7, y + 18, 7, Math.PI, 0); ctx.fill(); } }
    ctx.restore(); ctx.textAlign = 'center'; ctx.font = '700 15px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; const W = 'あいうえおかきくけこさしすせそたちつてとなにぬねの';   // のぼっていく言葉
    for (let i = 0; i < 16; i++) { const y = VH + 20 - ((clock * (10 + i % 4 * 5) + i * 41 + sc * 0.3) % (VH + 40) + VH + 40) % (VH + 40); ctx.fillStyle = `rgba(255,236,190,${0.14 + 0.12 * Math.sin(clock + i)})`; ctx.save(); ctx.translate((i * 67) % VW, y); ctx.rotate(Math.sin(clock * 0.5 + i) * 0.4); ctx.fillText(W[(i * 7) % W.length], 0, 0); ctx.restore(); }
  },
  king(cam, o) {
    const dawn = o.dawn || 0; sky(dawn ? '#2b2f7a' : '#07061c', dawn ? '#b0628f' : '#1c0f3d', dawn ? '#ffc27a' : '#3f1550'); starry(cam, dawn ? 0.4 : 1);
    for (let j = 0; j < 3; j++) { ctx.fillStyle = `rgba(${[150, 90, 220][j]},${[90, 160, 90][j]},255,.09)`; ctx.beginPath(); ctx.moveTo(0, 40 + j * 16); for (let x = 0; x <= VW; x += 20) ctx.lineTo(x, 46 + j * 18 + Math.sin(x / 50 + clock * 0.6 + j) * 14); for (let x = VW; x >= 0; x -= 20) ctx.lineTo(x, 92 + j * 18 + Math.sin(x / 60 + clock * 0.5 + j * 2) * 16); ctx.fill(); }
    moon(310 - cam * 0.03, 60, 24); if (!dawn) { ctx.fillStyle = '#120a2c'; poly(300 - cam * 0.03, 34, 316 - cam * 0.03, 58, 306 - cam * 0.03, 66, 322 - cam * 0.03, 86, 314 - cam * 0.03, 64, 324 - cam * 0.03, 56); }
    tile(cam, 0.3, 340, x => { ctx.fillStyle = dawn ? '#5a3a78' : '#0d0824'; ctx.fillRect(x + 60, 120, 190, 100); [[60, 84], [110, 62], [160, 40], [206, 66], [240, 92]].forEach(([a, y]) => { ctx.fillRect(x + a - 10, y, 20, 140); poly(x + a - 14, y, x + a, y - 34, x + a + 14, y); }); ctx.fillStyle = dawn ? '#ffe9a8' : '#6b2f7a'; [[60, 100], [110, 84], [160, 64], [206, 88], [240, 112]].forEach(([a, y]) => rr(x + a - 2, y, 4, 9, 2)); });
  },
};
const drawBG = (t, cam = 0, o = {}) => { ctx.save(); ctx.translate(bgX, 0); BG[t](cam, o); if (state === 'story' && t === 'ark') box('#12305c', 0, VH, VW, 20); ctx.restore(); };

// ---------- 床や箱 ----------
const SKIN = {   // 地面の色：[中, 縁, 縁の影]
  park: ['#2b2466', '#7ddc8a', '#4fae62'], ark: ['#2a2f63', '#e2c98a', '#a98d56'], sea: ['#143a63', '#5fd6c4', '#2f9b98'],
  white: ['#5f5b94', '#ffffff', '#d3cff0'], tower: ['#4a2f66', '#ffcf8a', '#b9824f'], king: ['#1d1238', '#a26be0', '#5f3a96'],
};
function drawTiles() {
  const g = S.grid, skin = SKIN[S.theme], up = S.flip ? 1 : -1;
  const x0 = Math.floor(S.cam / T) - 1, x1 = Math.floor((S.cam + VW) / T) + 1, y0 = Math.max(0, Math.floor(S.cy / T) - 1), y1 = Math.min(S.rows - 1, Math.floor((S.cy + VH) / T) + 1);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const gx = Math.max(0, Math.min(S.cols - 1, tx)), c = g[ty][gx]; if (c === ' ' || (gx !== tx && c !== '#' && c !== 'D')) continue;
    const x = tx * T; let y = ty * T;
    const b = bumps.length && bumps.find(q => q.tx === tx && q.ty === ty); if (b) y -= Math.sin(b.t / 0.18 * Math.PI) * 5;
    if (c === '#') {
      box(skin[0], x, y, T + 0.5, T + 0.5); const open = d => ty + d >= 0 && ty + d < S.rows && !WORLD.isSolid(g[ty + d][gx]);
      if (open(up)) { if (up < 0) { box(skin[1], x, y, T + 0.5, 4); box(skin[2], x, y + 4, T + 0.5, 1.5); } else { box(skin[1], x, y + T - 4, T + 0.5, 4); box(skin[2], x, y + T - 5.5, T + 0.5, 1.5); } }
      else if (open(-up)) box(skin[2], x, up < 0 ? y + T - 3 : y, T + 0.5, 3);
      else box('rgba(255,255,255,.05)', x + ((tx + ty) % 2 ? 3 : 9), y + 5, 4, 3);
      if (S.theme === 'white' && (tx + ty) % 2) box('rgba(255,255,255,.09)', x, y, T, T);
    } else if (c === 'D') { box('#7b5230', x, y, T + 0.5, T + 0.5); box('#b98450', x, y, T + 0.5, 3); box('rgba(0,0,0,.2)', x + (ty % 2 ? 4 : 12), y + 3, 1, 13); }
    else if (c === 'B') {
      box('#7a4fb3', x, y, T, T);
      ctx.fillStyle = '#5c3990'; ctx.fillRect(x, y + 7.5, T, 1); ctx.fillRect(x, y + 15, T, 1); ctx.fillRect(x + 7.5, y, 1, 7.5); ctx.fillRect(x + 3.5, y + 8, 1, 7); ctx.fillRect(x + 11.5, y + 8, 1, 7);
      box('rgba(255,255,255,.18)', x, y, T, 1);
    } else if (c === 'G' || c === 'U') {
      ctx.fillStyle = c === 'G' ? '#ffd45a' : '#5d5a84'; rr(x + 0.5, y + 0.5, 15, 15, 2.5);
      ctx.fillStyle = c === 'G' ? '#ff6b8b' : '#4a4770'; ctx.fillRect(x + 6.5, y + 0.5, 3, 15); ctx.fillRect(x + 0.5, y + 6.5, 15, 3);
      if (c === 'G') { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 5 + tx); circ(x + 4, y + 4, 1.2); ctx.globalAlpha = 1; }
    } else if (WORLD.isSolid(c)) {   // アイテムの箱
      const u = 0.5 + 0.5 * Math.sin(clock * 5); ctx.fillStyle = `rgba(143,233,255,${0.18 + 0.2 * u})`; rr(x - 2, y - 2, 20, 20, 5);
      ctx.fillStyle = '#28b4d8'; rr(x + 0.5, y + 0.5, 15, 15, 2.5); ctx.fillStyle = '#c9f6ff'; for (const [a, d] of [[2.5, 2.5], [13.5, 2.5], [2.5, 13.5], [13.5, 13.5]]) circ(x + a, y + d, 1); wtxt('？', x + 8, y + 8 + (S.flip ? -4 : 4), 10, '#fff');
    } else if (c === '=') {
      ctx.fillStyle = S.theme === 'white' ? '#fff' : S.theme === 'tower' ? '#ffe3b8' : 'rgba(255,255,255,.92)'; rr(x - 1, y, T + 2, 7, 3.5);
      ctx.fillStyle = S.theme === 'tower' ? '#c98f5a' : 'rgba(170,190,240,.9)'; rr(x + 1, y + 4, T - 2, 3, 1.5);
    } else if (c === '~') {   // くずれる床
      const a = S.crumb[tx + ',' + ty] || 0, j = a ? Math.sin(clock * 60 + tx) * 1.2 : 0; ctx.fillStyle = '#d9b3ff'; rr(x + j, y, T - 1, 6, 2); ctx.fillStyle = '#8f63c9'; rr(x + 1 + j, y + 4, T - 3, 3, 1.5); line(0.8, '#5c3990', x + 5 + j, y, x + 8 + j, y + 3, x + 6 + j, y + 6);
    } else if (c === '1' || c === '2') {   // 拍に合わせて出たり消えたりする床
      const on = WORLD.beatOn(c), left = WORLD.BEAT - S.time % WORLD.BEAT, col = c === '1' ? '#ff8fb1' : '#8fd3ff';
      if (on) { ctx.globalAlpha = left < 0.45 && Math.floor(clock * 14) % 2 ? 0.45 : 1; ctx.fillStyle = col; rr(x, y, T - 0.5, 7, 2); box('rgba(255,255,255,.6)', x + 2, y + 1, T - 5, 1.5); }
      else { ctx.globalAlpha = left < 0.45 ? 0.7 : 0.35; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.strokeRect(x + 1, y + 1, T - 2, 5); ctx.setLineDash([]); }
      ctx.globalAlpha = 1;
    } else if (c === '^' || c === 'v') {
      ctx.fillStyle = '#e4e7f5'; for (let k = 0; k < 2; k++) if (c === '^') poly(x + k * 8, y + T, x + k * 8 + 4, y + 6, x + k * 8 + 8, y + T); else poly(x + k * 8, y, x + k * 8 + 4, y + 10, x + k * 8 + 8, y);
      box('#8b8fae', x, c === '^' ? y + T - 2 : y, T, 2);
    }
  }
}

// ---------- 敵や道具（足もとや中心を原点にして描く） ----------
const eyes = (x, y, gap, r, look = 0, blink) => { ctx.fillStyle = '#fff'; circ(x - gap, y, r); circ(x + gap, y, r); ctx.fillStyle = '#221a44'; circ(x - gap + look, y + r * 0.15, r * 0.5); circ(x + gap + look, y + r * 0.15, r * 0.5); };
const DRAW = {
  apple(e) { drawApple(0, Math.sin(clock * 4 + e.x * 0.05) * 1.5, 5, '#9be15d', '#e2fbbd'); },
  gold() { ctx.globalAlpha = 0.25 + 0.15 * Math.sin(clock * 6); ctx.fillStyle = '#ffe27a'; circ(0, 0, 12); ctx.globalAlpha = 1; ctx.save(); ctx.rotate(clock * 0.8); ctx.fillStyle = 'rgba(255,226,122,.35)'; for (let k = 0; k < 6; k++) { ctx.rotate(TAU / 6); poly(-1.5, 0, 0, -16, 1.5, 0); } ctx.restore(); drawApple(0, Math.sin(clock * 3) * 2, 6.5, '#ffc93c', '#fff3b8'); },
  item(e) {
    const u = Math.min(1, e.age * 5); ctx.scale(u, u); ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.12 * Math.sin(clock * 8)})`; circ(0, 0, 12);
    if (e.t === 'big') { drawApple(0, 0, 8, '#6fd13a', '#e2fbbd'); ctx.fillStyle = '#fff'; poly(0, -5, 4, 0, 1.5, 0, 1.5, 5, -1.5, 5, -1.5, 0, -4, 0); }
    else if (e.t === 'star') { starShape(0, 0, 9.5, '#fff', clock * 2); starShape(0, 0, 8, RAINBOW[Math.floor(clock * 10) % 5], clock * 2); eyes(0, 0, 2, 1.4); }
    else if (e.t === 'wing') { const f = Math.sin(clock * 9) * 0.35; ctx.fillStyle = '#7ddc8a'; oval(-5, -2, 7, 3, 0.5 + f); oval(5, -2, 7, 3, -0.5 - f); ctx.fillStyle = '#fff'; circ(0, 0, 2.6); }
    else heart(0, 0, 7, '#ff6b8b');
  },
  walker(e) {
    ctx.translate(0, 6); ctx.scale(e.vx > 0 ? -1 : 1, 1); ctx.fillStyle = '#3a2f6b'; const s = Math.sin(clock * 10 + e.id) * 1.5; ctx.fillRect(-5 + s, -2, 4, 2); ctx.fillRect(1 - s, -2, 4, 2);
    if (e.spike) { ctx.fillStyle = '#ffe9a8'; for (let k = -2; k < 3; k++) poly(k * 3 - 2, -10 + Math.abs(k), k * 3.6, -17 + Math.abs(k) * 1.6, k * 3 + 2, -10 + Math.abs(k)); }
    ctx.fillStyle = e.spike ? '#d9553f' : e.free ? '#2c1f52' : '#8a5cd6'; circ(-3, -7, 5); circ(3, -7, 5); circ(0, -10, 5); ctx.fillRect(-7, -7, 14, 5);
    ctx.fillStyle = '#fff'; circ(-3.5, -7.5, 2); circ(1, -7.5, 2); ctx.fillStyle = '#221a44'; circ(-4, -7.2, 1); circ(0.5, -7.2, 1); line(1, '#221a44', -6, -11, -2.5, -9.6); line(1, '#221a44', 3, -11, -0.5, -9.6);
  },
  flyer() {
    const f = Math.sin(clock * 14) * 4; ctx.fillStyle = '#c44f8f'; poly(-4, 0, -13, -3 - f, -9, 4); poly(4, 0, 13, -3 - f, 9, 4); ctx.fillStyle = '#e86aa6'; circ(0, 0, 6); eyes(0, -1, 2.2, 1.8);
  },
  fish(e) { ctx.scale(e.vx > 0 ? -1 : 1, 1); const f = Math.sin(clock * 12) * 3; ctx.fillStyle = '#e8793f'; poly(7, 0, 14, -5 + f, 14, 5 + f); ctx.fillStyle = '#ff9d5c'; oval(0, 0, 9, 6.5); ctx.fillStyle = '#fff3d6'; oval(-1, 2.5, 6, 3); ctx.fillStyle = '#e8793f'; poly(-2, -5, 4, -10, 5, -4); ctx.fillStyle = '#fff'; circ(-4.5, -1.5, 2.2); ctx.fillStyle = '#221a44'; circ(-5, -1.3, 1.1); line(1, '#221a44', -7, -4.6, -3, -3.6); },
  jelly(e) { const q = 1 + Math.sin(clock * 3 + e.x) * 0.1; ctx.fillStyle = 'rgba(214,168,255,.22)'; circ(0, 0, 15); for (let k = -2; k < 3; k++) { ctx.strokeStyle = 'rgba(230,190,255,.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(k * 3, 2); ctx.quadraticCurveTo(k * 3 + Math.sin(clock * 4 + k) * 4, 8, k * 3 + Math.sin(clock * 4 + k + 1) * 3, 14); ctx.stroke(); } ctx.fillStyle = '#c79bff'; ctx.beginPath(); ctx.ellipse(0, 2, 9 * q, 10 / q, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff6c9'; poly(-1, -6, 3, -2, 0.5, -2, 2, 2, -3, -2.5, -0.5, -2.5); },
  spring(e) { const d = e.sq > 0 ? 3 : 0; box('#8fd3ff', -6, 3 + d, 2, 5 - d); box('#8fd3ff', 4, 3 + d, 2, 5 - d); ctx.fillStyle = '#ff6b8b'; rr(-8, d, 16, 4, 2); box('#fff', -5, 1 + d, 10, 1); },
  check(e) { box('#c9c4e8', -1, -30, 2, 30); ctx.fillStyle = e.on ? '#ffe27a' : '#6d688f'; if (e.on) { ctx.globalAlpha = 0.3 + 0.1 * Math.sin(clock * 5); circ(0, -34, 12); ctx.globalAlpha = 1; } circ(0, -34, 5.5); box('#5a4a2a', -3, -41, 6, 2); box('#5a4a2a', -3, -29, 6, 2); },
  goal(e) {
    box('#ffd45a', -15, -44, 4, 44); box('#ffd45a', 11, -44, 4, 44); ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -44, 13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = `rgba(255,240,180,${0.2 + 0.1 * Math.sin(clock * 4)})`; ctx.fillRect(-11, -44, 22, 44);
    for (let k = 0; k < 7; k++) { ctx.fillStyle = RAINBOW[k % 4]; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 6 + k); circ(Math.cos(Math.PI + k * Math.PI / 6) * 13, -44 + Math.sin(Math.PI + k * Math.PI / 6) * 13, 1.8); } ctx.globalAlpha = 1; wtxt('ゴール', 0, -62, 9, '#ffe27a');
  },
  sign(e) { box('#7b5230', -1.5, -16, 3, 16); const w = e.s.length * 9 + 10; ctx.fillStyle = '#b98450'; rr(-w / 2, -33, w, 17, 3); ctx.fillStyle = '#fff3d6'; rr(-w / 2 + 2, -31, w - 4, 13, 2); ctx.font = '800 9px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#4a2f16'; ctx.fillText(e.s, 0, -21); },
  gate() {
    const g = ctx.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, 'rgba(190,160,255,0)'); g.addColorStop(0.5, `rgba(230,215,255,${0.75 + 0.2 * Math.sin(clock * 6)})`); g.addColorStop(1, 'rgba(190,160,255,0)'); ctx.fillStyle = g; ctx.fillRect(-16, 0, 32, VH);
    for (let i = 0; i < 6; i++) { const y = (i * 42 + clock * 50) % VH, d = i % 2 ? 1 : -1; ctx.fillStyle = '#fff'; poly(d * 6 - 4, y, d * 6 + 4, y, d * 6, y + d * 7); }
  },
  flow(e) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, e.w, e.h); ctx.clip(); ctx.fillStyle = 'rgba(180,250,255,.13)'; ctx.fillRect(0, 0, e.w, e.h); ctx.strokeStyle = 'rgba(210,255,255,.6)'; ctx.lineWidth = 1.4; for (let i = 0; i < 12; i++) { if (e.fy) { const x = (i * 17) % e.w, y = e.h - (clock * 130 + i * 41) % (e.h + 20); ctx.beginPath(); ctx.moveTo(x - 3, y + 4); ctx.lineTo(x, y); ctx.lineTo(x + 3, y + 4); ctx.stroke(); } else { const y = (i * 17) % e.h, x = (clock * 130 + i * 53) % (e.w + 20); ctx.beginPath(); ctx.moveTo(x - 4, y - 3); ctx.lineTo(x, y); ctx.lineTo(x - 4, y + 3); ctx.stroke(); } } ctx.restore(); },
  plat(e) {
    const w = e.w; if (e.skin === 'whale') {
      ctx.fillStyle = '#2c4a86'; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(w / 2, -5, w + 4, 3); ctx.quadraticCurveTo(w + 14, 22, w - 10, 34); ctx.lineTo(4, 34); ctx.quadraticCurveTo(-18, 20, -6, 4); ctx.fill(); ctx.fillStyle = '#4b74bd'; ctx.beginPath(); ctx.moveTo(0, 3); ctx.quadraticCurveTo(w / 2, -4, w, 3); ctx.lineTo(w - 4, 7); ctx.quadraticCurveTo(w / 2, 1, 4, 7); ctx.fill();
      ctx.fillStyle = '#2c4a86'; poly(w + 6, 16, w + 26, 4 + Math.sin(clock * 3) * 3, w + 22, 20); ctx.fillStyle = '#fff'; circ(6, 16, 2.6); ctx.fillStyle = '#12183f'; circ(5.4, 16.4, 1.4);
      const b = e.t % e.blow, soon = b > e.blow - 2.4 && !e.on; if (soon) { ctx.fillStyle = 'rgba(210,245,255,.8)'; for (let k = 0; k < 3; k++) circ(w / 2 - 6 + k * 6, -3 - (clock * 20 + k * 5) % 12, 1.6); }
      if (e.on) { for (let k = 0; k < 26; k++) { const u = (clock * 2.2 + k / 26) % 1; ctx.fillStyle = `rgba(210,245,255,${0.85 - u * 0.6})`; circ(w / 2 + Math.sin(k * 7) * (4 + u * 13), -u * 128, 3.2 - u * 1.4); } }
    } else if (e.skin === 'lift') { ctx.fillStyle = '#ffd45a'; rr(0, 0, w, 7, 3); ctx.fillStyle = '#a9742c'; rr(2, 5, w - 4, 3, 1.5); ctx.fillStyle = '#fff6c9'; for (let k = 0; k < 3; k++) circ(8 + k * (w - 16) / 2, 3, 1.4); }
    else { ctx.fillStyle = '#7b5230'; ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(w + 3, 2); ctx.quadraticCurveTo(w - 4, 16, w - 10, 16); ctx.lineTo(10, 16); ctx.quadraticCurveTo(4, 16, -3, 2); ctx.fill(); box('#c99a63', -4, 0, w + 8, 4); starShape(w / 2, 10, 3.6, '#ffe27a'); }
  },
  shot(e) {
    if (e.wait > 0) return;
    if (e.t === 'word') { const j = Math.sin(clock * 20) * 0.8; ctx.translate(0, j); ctx.fillStyle = 'rgba(255,255,255,.16)'; rr(-e.hw - 5, -12, e.hw * 2 + 10, 24, 12); ctx.save(); txt(e.s, 0, 5, 14, 'center', e.y < 160 ? '#ffb3d1' : '#b8f27a'); ctx.restore(); return; }
    if (e.t === 'char') { ctx.rotate(Math.sin(clock * 9 + e.x) * 0.25); txt(e.s, 0, 6, 17, 'center', RAINBOW[Math.floor(e.x / 36) % 5]); return; }
    if (e.t === 'donut') { ctx.rotate(e.x / 10); ctx.fillStyle = '#c98a4b'; circ(0, 0, 11); ctx.fillStyle = '#ff9fc4'; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = 9.3 + Math.sin(a * 6) * 0.9; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); for (let i = 0; i < 9; i++) { ctx.fillStyle = ['#fff', '#8fe9ff', '#ffe27a'][i % 3]; ctx.fillRect(Math.cos(i * 0.7) * 6.6 - 1, Math.sin(i * 0.7) * 6.6 - 0.6, 2.2, 1.2); } ctx.fillStyle = '#241a4a'; circ(0, 0, 3.6); return; }
    if (e.t === 'bolt') { const a = 1 - e.age / e.life; ctx.globalAlpha = a; for (const [w, c] of [[14, 'rgba(255,230,120,.5)'], [5, '#fff6c9'], [2, '#fff']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(0, -e.y + 70); for (let k = 1; k < 7; k++) ctx.lineTo(k === 6 ? 0 : Math.sin(k * 9 + e.id) * 9, -e.y + 70 + (e.y - 70) * k / 6); ctx.stroke(); } ctx.globalAlpha = 1; }
    else if (e.t === 'wave') { const f = Math.sin(clock * 22) * 2; ctx.scale(e.vx > 0 ? 1 : -1, 1); ctx.fillStyle = S.theme === 'king' ? '#b06bff' : '#ffe27a'; poly(-9, 0, -4, -7 + f, -1, -3, 4, -14 - f, 9, 0); ctx.fillStyle = '#fff'; poly(-3, 0, 2, -8 - f, 5, 0); }
    else if (e.t === 'hand') { const u = e.age < 0.6 ? e.age / 0.6 : 1; if (e.age < 0.6) { ctx.fillStyle = `rgba(190,120,255,${0.35 + 0.35 * Math.sin(clock * 30)})`; oval(0, 0, 14 * u, 3.5); } else { const q = Math.min(1, (e.age - 0.6) * 9) * (e.age > e.life - 0.15 ? Math.max(0, (e.life - e.age) / 0.15) : 1); ctx.scale(1, q); ctx.fillStyle = '#5a2f8f'; ctx.fillRect(-6, -28, 12, 28); circ(0, -30, 8); for (let k = -1; k < 2; k++) rr(k * 5.5 - 2.2, -44 + Math.abs(k) * 4, 4.4, 14, 2.2); ctx.fillStyle = '#caa0ff'; circ(0, -30, 3); } }
    else { ctx.rotate(clock * 9); ctx.fillStyle = 'rgba(255,255,255,.35)'; circ(0, 0, 8); ctx.fillStyle = '#eef2ff'; poly(0, -7, 5, 0, 0, 7, -5, 0); ctx.fillStyle = '#9fb0e8'; poly(0, -7, 5, 0, 0, 0); }
  },
};
function drawEnts() {
  if (S.theme === 'ark' && S.lock) drawArk(S.lock.x0 - 8, 13 * T, S.lock.x1 - S.lock.x0 + 16, S.sail >= 0 || S.boss);
  for (const pass of [0, 1]) for (const e of S.ents) {
    const back = e.k === 'gate' || e.k === 'flow' || e.k === 'sign' || e.k === 'check' || e.k === 'goal' || e.k === 'plat'; if (back === !!pass) continue;
    if (e.x + (e.w || 0) < S.cam - 60 || e.x > S.cam + VW + 60 || e.y + (e.h || 0) < S.cy - 260 || e.y > S.cy + VH + 260) continue;
    ctx.save(); ctx.translate(e.x, e.y);
    if (e.k !== 'gate' && e.k !== 'flow' && e.k !== 'item' && e.k !== 'shot' && ((e.o || 0) ^ S.flip)) ctx.scale(1, -1);
    if (e.dead) { ctx.translate(0, 6); ctx.scale(1.25, 0.28); ctx.translate(0, -6); ctx.globalAlpha = 1 - e.dt / 0.4; }
    DRAW[e.k](e); ctx.restore();
  }
}
function drawArk(x, y, w, sail) {   // 星くずの箱舟（甲板の後ろの船体と帆）
  const m = x + w / 2; ctx.fillStyle = '#5a3a20'; ctx.beginPath(); ctx.moveTo(x - 26, y - 14); ctx.lineTo(x + 6, y + 2); ctx.lineTo(x + w - 6, y + 2); ctx.lineTo(x + w + 34, y - 26); ctx.quadraticCurveTo(x + w + 6, y + 44, x + w - 40, y + 50); ctx.lineTo(x + 30, y + 50); ctx.quadraticCurveTo(x - 10, y + 40, x - 26, y - 14); ctx.fill();
  for (const [mx, hh] of [[m - 90, 118], [m + 70, 150]]) {
    box('#7b5230', mx - 2, y - hh, 4, hh); const b = 8 + Math.sin(clock * 1.6 + mx) * 3 + (sail ? 8 : 0); ctx.fillStyle = '#f3ecd6'; ctx.beginPath(); ctx.moveTo(mx - 34, y - hh + 8); ctx.lineTo(mx + 34, y - hh + 8); ctx.quadraticCurveTo(mx + 34 + b, y - hh + 44, mx + 30, y - hh + 78); ctx.lineTo(mx - 38, y - hh + 78); ctx.quadraticCurveTo(mx - 30 + b, y - hh + 44, mx - 34, y - hh + 8); ctx.fill();
    ctx.globalAlpha = 0.55; drawApple(mx + b / 2, y - hh + 44, 13, '#8fcf6a', '#d9f5c0'); ctx.globalAlpha = 1; ctx.fillStyle = '#ff6b8b'; poly(mx, y - hh, mx + 16, y - hh + 4 + Math.sin(clock * 6) * 2, mx, y - hh + 9);
  }
  for (let i = 0; i < 12; i++) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 3 + i * 1.7); starShape(x + 10 + i * w / 12, y + 26 + (i % 2) * 8, 2.6, '#ffe27a'); } ctx.globalAlpha = 1;
}

// ---------- ボス ----------
function cloudBoss(x, y, mood) {
  ctx.save(); ctx.translate(x, y); const tired = mood === 'tired' || mood === 'hurt', q = 1 + Math.sin(clock * (tired ? 7 : 3)) * 0.04; ctx.scale(q, 2 - q);
  ctx.fillStyle = mood === 'hurt' ? '#ff9db0' : mood === 'warn' && Math.floor(clock * 16) % 2 ? '#ffe27a' : tired ? '#8d93b8' : '#59608f'; for (const [a, b, r] of [[-22, 3, 11], [-10, -7, 13], [6, -9, 14], [20, 1, 12], [0, 5, 14]]) circ(a, b, r); rr(-31, 2, 62, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,.14)'; circ(-12, -12, 6); circ(4, -15, 5);
  if (tired) { line(1.8, '#1c2040', -11, -4, -5, 1); line(1.8, '#1c2040', -5, -4, -11, 1); line(1.8, '#1c2040', 5, -4, 11, 1); line(1.8, '#1c2040', 11, -4, 5, 1); ctx.fillStyle = '#1c2040'; oval(0, 8, 4, 3); } else { eyes(0, -1, 8, 4.2, 0); line(2.2, '#1c2040', -14, -8, -4, -4.5); line(2.2, '#1c2040', 14, -8, 4, -4.5); ctx.fillStyle = '#1c2040'; rr(-6, 7, 12, 3, 1.5); ctx.fillStyle = '#fff'; poly(-4, 7, -2, 10, 0, 7); poly(1, 7, 3, 10, 5, 7); }
  ctx.fillStyle = '#ffe27a'; poly(-24, 13, -16, 13, -19, 18, -14, 18, -24, 27, -21, 20, -26, 20); poly(16, 13, 24, 13, 21, 18, 26, 18, 16, 27, 19, 20, 14, 20); ctx.restore();
  if (tired) for (let k = 0; k < 3; k++) { const a = clock * 4 + k * 2.1; starShape(x + Math.cos(a) * 22, y - 22 + Math.sin(a) * 5, 3.4, '#ffe27a'); }
}
// 影の大王。足もとが原点。mood: idle crouch leap dizzy shh call hurt
function kingBoss(mood, face = 1, hp = 5) {
  const dizzy = mood === 'dizzy', q = mood === 'crouch' ? 0.78 : mood === 'leap' ? 1.12 : dizzy ? 0.9 : 1 + Math.sin(clock * 2.4) * 0.02; ctx.scale(1 / Math.sqrt(q), q);
  ctx.fillStyle = `rgba(150,90,255,${0.13 + 0.05 * Math.sin(clock * 5)})`; circ(0, -30, 46);
  ctx.fillStyle = mood === 'hurt' ? '#8a4fc0' : '#170d2e'; ctx.beginPath(); ctx.moveTo(-30, 0); for (let k = 0; k < 6; k++) ctx.quadraticCurveTo(-25 + k * 10, -5 + Math.sin(clock * 5 + k) * 2, -20 + k * 10, 0); ctx.quadraticCurveTo(30, -34, 18, -50); ctx.quadraticCurveTo(0, -64, -18, -50); ctx.quadraticCurveTo(-30, -34, -30, 0); ctx.fill();
  ctx.strokeStyle = '#7d4bc4'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-29, -4); ctx.quadraticCurveTo(-29, -36, -18, -50); ctx.quadraticCurveTo(0, -64, 18, -50); ctx.quadraticCurveTo(29, -36, 29, -4); ctx.stroke();
  ctx.fillStyle = '#ffd45a'; poly(-14, -53, -17, -68, -8, -60, 0, -72, 8, -60, 17, -68, 14, -53); ctx.fillStyle = '#ff6b8b'; circ(0, -58, 2.2);
  const lx = face * 4; ctx.fillStyle = '#ffe9a8';
  if (dizzy || mood === 'hurt') { for (const s of [-1, 1]) { line(2, '#ffe9a8', s * 8 - 4, -42, s * 8 + 4, -35); line(2, '#ffe9a8', s * 8 + 4, -42, s * 8 - 4, -35); } }
  else { const r = hp <= 2 ? '#ff6b6b' : '#ffe9a8'; ctx.fillStyle = r; poly(lx - 14, -42, lx - 3, -38, lx - 5, -34, lx - 12, -35); poly(lx + 14, -42, lx + 3, -38, lx + 5, -34, lx + 12, -35); }
  line(1.2, '#6d4a9a', lx - 13, -31, lx - 8, -29.5, lx - 4, -31); line(1.2, '#6d4a9a', lx + 4, -31, lx + 8, -29.5, lx + 13, -31);   // 目の下のくま（よく見ると、ねぶそく）
  if (mood === 'shh') { ctx.fillStyle = '#7d4bc4'; rr(lx - 2, -32, 4, 13, 2); circ(lx, -18, 5); }
  if (mood === 'call') { ctx.fillStyle = '#7d4bc4'; circ(-32, -44, 5); circ(32, -44, 5); }
  if (dizzy) for (let k = 0; k < 4; k++) { const a = clock * 4 + k * 1.57; starShape(Math.cos(a) * 26, -74 + Math.sin(a) * 6, 4, '#ffe27a'); }
}
// 大きなりんごの歌い手（中心が原点）
function singerBoss(mood, face, word) {
  const tired = mood === 'tired' || mood === 'hurt', sing = mood === 'sing', q = mood === 'breath' ? 1.12 + Math.sin(clock * 20) * 0.015 : sing ? 1 + Math.sin(clock * 18) * 0.05 : tired ? 0.92 + Math.sin(clock * 6) * 0.03 : 1 + Math.sin(clock * 3) * 0.02;
  if (!tired) for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(255,240,170,.13)'; poly(s * 44, -110, s * 6 - 34, 24, s * 6 + 34, 24); }   // スポットライト
  ctx.scale(face, 1); ctx.fillStyle = '#3a2f6b'; oval(-9, 23, 7, 4); oval(9, 23, 7, 4); ctx.save(); ctx.scale(q, 2 - q > 0.85 ? 2 - q : 0.85);
  drawApple(0, 0, 25, mood === 'hurt' ? '#ff9db0' : '#8ee04e', '#e2fbbd'); ctx.fillStyle = '#ff8fb1'; circ(-12, 5, 4); circ(16, 5, 4);
  if (tired) { for (const x of [-5, 11]) { line(2.2, '#1d2a1d', x - 4, -8, x + 4, -1); line(2.2, '#1d2a1d', x + 4, -8, x - 4, -1); } ctx.fillStyle = '#7a2a3a'; oval(4, 9, 5, 4 + Math.sin(clock * 9)); ctx.fillStyle = '#9fe0ff'; oval(-17, -10, 2.4, 4); }
  else { ctx.fillStyle = '#1d2a1d'; if (sing) { ctx.strokeStyle = '#1d2a1d'; ctx.lineWidth = 2.4; for (const x of [-4, 12]) { ctx.beginPath(); ctx.arc(x, -3, 4, Math.PI * 1.1, -0.3); ctx.stroke(); } } else { oval(-4, -5, 2.6, 5); oval(12, -5, 2.6, 5); } ctx.fillStyle = '#7a2a3a'; const o = sing ? 7 + Math.sin(clock * 22) * 2.5 : 2; oval(5, 10, sing ? 7 : 4, o); if (sing) { ctx.fillStyle = '#ff8f9f'; oval(5, 10 + o * 0.5, 4.4, o * 0.36); } }
  ctx.fillStyle = '#e8343f'; poly(0, 23, -10, 18, -10, 29); poly(0, 23, 10, 18, 10, 29); circ(0, 23.5, 2.6); ctx.restore();   // 蝶ネクタイ
  ctx.save(); ctx.translate(23, 14); ctx.rotate(tired ? 1.4 : -0.5); box('#2a2540', -2, 0, 4, 15); ctx.fillStyle = '#c9cfe6'; circ(0, -2, 5); ctx.strokeStyle = '#7d83a6'; ctx.lineWidth = 0.7; for (let i = -1; i < 2; i++) { ctx.beginPath(); ctx.moveTo(-4.4, -2 + i * 2.4); ctx.lineTo(4.4, -2 + i * 2.4); ctx.stroke(); } ctx.restore();
  ctx.scale(face, 1); if (mood === 'breath' && word) { ctx.font = '800 9px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; const w = ctx.measureText(word).width + 14, bx = Math.max(-1e9, face > 0 ? 12 : -12); ctx.fillStyle = '#fff'; rr(bx - w / 2, -52, w, 16, 7); poly(-3, -37, 4, -37, 0, -31); ctx.textAlign = 'center'; ctx.fillStyle = '#2a1f4a'; ctx.fillText(word, bx, -41); }
  if (tired) for (let k = 0; k < 3; k++) { const a = clock * 4 + k * 2.1; starShape(Math.cos(a) * 24, -36 + Math.sin(a) * 5, 4, '#ffe27a'); }
}
function drawBoss() {
  const b = S.boss; if (!b) return;
  if (b.st === 'dead') { if (S.dead > 1.4) return; ctx.globalAlpha = 1 - S.dead / 1.5; }
  const jx = b.st === 'hurt' || b.st === 'dead' ? Math.sin(clock * 70) * 3 : 0;
  if (b.t === 'cloud') cloudBoss(b.x + jx, b.y, b.st === 'dead' ? 'hurt' : b.st);
  else if (b.t === 'singer') { ctx.save(); ctx.translate(b.x + jx, b.y); singerBoss(b.st === 'dead' ? 'hurt' : b.st, b.face || 1, b.word); ctx.restore(); }
  else if (b.t === 'mirror') {
    ctx.save(); ctx.translate(b.x + jx, b.y); ctx.scale(b.face || 1, 1); ctx.fillStyle = 'rgba(190,150,255,.25)'; circ(0, -11, 16 + Math.sin(clock * 7) * 1.5);
    if (b.st === 'in' && Math.floor(clock * 14) % 2) ctx.globalAlpha = 0.35; shadowChar(CHARS[charIdx], b.air ? 2.2 : Math.sin(b.walk || 0) * 2.2); ctx.restore();
    if (b.warn > 0) wtxt('！', b.x, b.y - 28, 13, '#ff6b8b');
  } else { ctx.save(); ctx.translate(b.x + jx, b.y + b.hh); kingBoss(b.st, b.face, b.hp); ctx.restore(); }
  ctx.globalAlpha = 1;
}
function shadowChar(ch, s) {   // 主人公と同じ形の影
  ctx.fillStyle = '#231640'; ctx.fillRect(-4 + s, -3, 3, 3); ctx.fillRect(1 - s, -3, 3, 3); rr(-4.5, -9, 9, 7, 2); ctx.fillRect(-6.5, -9, 3, 1.6); circ(-1.5, -13.5, 5); circ(1.5, -13.5, 5); if (ch.bow) { poly(0, -19.4, -6, -22.6, -6, -16.6); poly(0, -19.4, 6, -22.6, 6, -16.6); poly(-4.5, -6.2, 4.5, -6.2, 6, -2.2, -6, -2.2); }
  ctx.fillStyle = '#ff5c7a'; ctx.fillRect(0.4, -15, 1.8, 2.8); ctx.fillRect(3.4, -15, 1.8, 2.8);
}
function drawChase() {
  const c = S.chase; if (!c || !c.on || c.done && c.x < 0) return; if (c.done) c.x -= 2.5;
  ctx.save(); ctx.translate(c.x + 34, 120 + Math.sin(clock * 3) * 5); const m = 26 + Math.sin(clock * 7) * 12;   // 大きく開いたり閉じたりする口
  ctx.fillStyle = '#0a1230'; oval(-120, 0, 128, 112); ctx.fillStyle = '#131f4a'; oval(-132, -10, 104, 84); ctx.fillStyle = '#5a1f4a'; ctx.beginPath(); ctx.moveTo(4, -m); ctx.quadraticCurveTo(-80, 0, 4, m); ctx.quadraticCurveTo(-24, 0, 4, -m); ctx.fill();
  ctx.fillStyle = '#eef6ff'; for (let k = 0; k < 6; k++) { const u = k / 5, x = 4 - u * 44; poly(x - 5, -m * (1 - u * 0.75), x + 3, -m * (1 - u * 0.75), x - 1, -m * (1 - u * 0.75) + 11); poly(x - 5, m * (1 - u * 0.75), x + 3, m * (1 - u * 0.75), x - 1, m * (1 - u * 0.75) - 11); }
  ctx.fillStyle = '#ffe27a'; circ(-40, -48, 13); ctx.fillStyle = '#1a0f2e'; circ(-36, -47, 6); line(5, '#0a1230', -58, -66, -24, -56); ctx.strokeStyle = '#24366e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-50, -96); ctx.quadraticCurveTo(20, -128, 26, -70); ctx.stroke(); ctx.fillStyle = `rgba(160,255,220,${0.3 + 0.2 * Math.sin(clock * 6)})`; circ(26, -66, 15); ctx.fillStyle = '#d5fff0'; circ(26, -66, 5); ctx.restore();
}
function drawRise() {
  const r = S.rise; if (!r || !r.on) return; const y = r.y; ctx.fillStyle = '#0c0620'; ctx.beginPath(); ctx.moveTo(S.cam - 5, y + 320); for (let x = 0; x <= VW + 10; x += 8) ctx.lineTo(S.cam + x - 5, y + Math.sin(x / 22 + clock * 3) * 6 + Math.sin(x / 9 - clock * 5) * 2); ctx.lineTo(S.cam + VW + 5, y + 320); ctx.fill();
  ctx.strokeStyle = '#8a4fe0'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let x = 0; x <= VW + 10; x += 8) ctx.lineTo(S.cam + x - 5, y + Math.sin(x / 22 + clock * 3) * 6 + Math.sin(x / 9 - clock * 5) * 2); ctx.stroke();
  for (let i = 0; i * 68 < VW - 50; i++) { const x = S.cam + 30 + i * 68, u = Math.sin(clock * 1.7 + i * 2); ctx.fillStyle = '#0c0620'; rr(x - 4, y - 14 - u * 8, 8, 40, 4); circ(x, y - 15 - u * 8, 6); if (i % 2) { ctx.fillStyle = '#ff6b8b'; circ(x - 14, y + 18, 2); circ(x - 7, y + 18, 2); } }
}

// ---------- 主人公 ----------
function drawHero() {
  const h = S.h; if (h.inv > 0 && h.star <= 0 && state === 'play' && S.dead < 0 && Math.floor(clock * 18) % 2 === 0) return;
  const k = h.big ? 1.62 : 1, moving = Math.abs(h.vx) > 8, s = S.water && !h.onGround ? Math.sin(clock * 9) * 2.4 : h.onGround ? (moving ? Math.sin(h.walk) * 2.2 : 0) : 2.2, cx = h.x + h.w / 2, fy = h.y + h.h;
  if (h.star > 0) { ghost.forEach((g, i) => { ctx.save(); ctx.globalAlpha = 0.32 * (i + 1) / ghost.length; ctx.translate(g[0], g[1]); ctx.scale(g[2] * k, k); ctx.fillStyle = RAINBOW[i % 5]; circ(-1.5, -13.5, 5.5); circ(1.5, -13.5, 5.5); rr(-4.5, -9, 9, 9, 2); ctx.restore(); }); const blink = h.star < 2 && Math.floor(clock * 10) % 2; if (!blink) { ctx.globalAlpha = 0.4; ctx.fillStyle = RAINBOW[Math.floor(clock * 14) % 5]; circ(cx, fy - 11 * k, 15 * k); ctx.globalAlpha = 1; } }
  ctx.save(); ctx.translate(cx, fy); ctx.scale(h.face * k * (1 - squash * 0.16), k * (1 + squash * 0.18)); if (S.water && !h.onGround) ctx.rotate(moving ? 0.35 : 0);
  if (h.wing) { const f = h.air ? Math.sin(clock * 12) * 0.25 : 0.7; ctx.fillStyle = '#7ddc8a'; oval(-8, -9, 6.5, 2.8, 0.5 + f); ctx.fillStyle = '#b8f27a'; oval(-7, -6.5, 5, 2.2, 0.1 + f); }
  drawChar(CHARS[charIdx], s, moving); ctx.restore();
}
// 足もとを原点にして主人公を描く
function drawChar(ch, s, moving) {
  ctx.fillStyle = ch.bow ? '#f6c531' : '#3a2f6b'; ctx.fillRect(-4 + s, -3, 3, 3); ctx.fillRect(1 - s, -3, 3, 3);
  ctx.fillStyle = '#fff3d6'; rr(-4.5, -9, 9, 7, 2);
  ctx.fillStyle = ch.scarf; ctx.fillRect(-4.5, -9, 9, 1.8); ctx.fillRect(-6.5 - (moving ? 1 : 0), -9, 3, 1.6);
  if (ch.bow) {   // 水玉のスカート
    ctx.fillStyle = '#e8343f'; poly(-4.5, -6.2, 4.5, -6.2, 6, -2.2, -6, -2.2);
    ctx.fillStyle = '#fff'; circ(-3.2, -3.6, 0.6); circ(0, -4.6, 0.6); circ(3.2, -3.6, 0.6);
  }
  drawApple(0, -13.5, 5.8, ch.apple, ch.hi);
  if (ch.bow) {   // 水玉の大きなリボン
    ctx.fillStyle = '#e8343f'; poly(0, -19.4, -6, -22.6, -6, -16.6); poly(0, -19.4, 6, -22.6, 6, -16.6); circ(0, -19.4, 1.5);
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
    b.parentNode.querySelectorAll('.ch').forEach((x, k) => x.classList.toggle('on', k === i)); AOSHOW.lead(i);
  });
  return b;
}
function drawHUD() {
  const h = S.h; box('rgba(8,10,36,.45)', 0, 0, VW, 20); ctx.save(); ctx.translate(padL, 0);
  for (let i = 0; i < 3; i++) heart(12 + i * 13, 9, i < S.hearts && S.hearts === 1 ? 5 + Math.sin(clock * 9) : 5, i < S.hearts ? '#ff6b8b' : 'rgba(255,255,255,.22)');
  drawApple(58, 11, 4.2, '#9be15d', '#e2fbbd'); txt(S.apples + '/' + S.total, 66, 14, 9);
  for (let i = 0; i < 3; i++) if (i < S.golds) drawApple(118 + i * 13, 11, 4.2, '#ffc93c', '#fff3b8'); else { ctx.fillStyle = 'rgba(255,255,255,.22)'; circ(118 + i * 13, 11, 4); }
  const t = Math.floor(S.time);
  txt(Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), VW / 2 + 5 - padL, 14, 9, 'center');
  txt('スコア ' + S.score.toLocaleString('ja-JP'), VW - 46 - padR - padL, 14, 10, 'right', '#ffe27a');
  let x = 8; if (h.star > 0) { starShape(x + 6, 31, 6.5, RAINBOW[Math.floor(clock * 10) % 5]); box('rgba(8,10,36,.6)', x + 16, 28, 52, 6); box('#ffe27a', x + 17, 29, 50 * h.star / 9, 4); x += 78; }
  if (h.big) { drawApple(x + 6, 32, 5.5, '#6fd13a', '#e2fbbd'); x += 18; } if (h.wing) { ctx.fillStyle = '#7ddc8a'; oval(x + 3, 31, 6, 2.6, 0.5); oval(x + 11, 31, 6, 2.6, -0.5); x += 20; }
  ctx.restore();
  const b = S.boss; if (b) { txt(BOSS[b.t][1], VW / 2 - 78, 34, 9, 'right', '#fff'); box('rgba(8,10,36,.7)', VW / 2 - 72, 26, 144, 9); for (let i = 0; i < b.max; i++) box(i < b.hp ? (b.hp <= 2 && Math.floor(clock * 6) % 2 ? '#ffb0c0' : '#ff6b8b') : 'rgba(255,255,255,.14)', VW / 2 - 70 + i * 140 / b.max, 28, 140 / b.max - 2, 5); }
  if (S.sail >= 0) { const u = S.sail / S.lock.sail; box('rgba(8,10,36,.7)', VW / 2 - 72, 27, 144, 6); box('#8fd3ff', VW / 2 - 70, 28.5, 140 * u, 3); ctx.fillStyle = '#ffe27a'; poly(VW / 2 - 70 + 140 * u - 5, 27, VW / 2 - 70 + 140 * u + 6, 27, VW / 2 - 70 + 140 * u + 3, 33, VW / 2 - 70 + 140 * u - 3, 33); }
}
function drawBanner() {
  if (!banner) return; const b = banner, a = Math.min(1, b.t * 6, (b.d - b.t) * 4); if (a <= 0) return;
  const slide = (1 - Math.min(1, b.t * 6)) * 60; ctx.globalAlpha = a * 0.72; ctx.fillStyle = b.boss ? '#4a0f2e' : '#0b1026'; const hh = b.a ? 50 : 34; ctx.fillRect(0, 98 - hh / 2, VW, hh); ctx.globalAlpha = a; if (b.boss) { ctx.fillStyle = '#ff6b8b'; ctx.fillRect(0, 98 - hh / 2, VW, 2); ctx.fillRect(0, 96 + hh / 2, VW, 2); }
  if (b.a) txt(b.a, VW / 2 - slide, 90, 10, 'center', '#ffd6e0'); txt(b.b, VW / 2 + slide, b.a ? 113 : 105, 21, 'center', b.boss ? '#fff' : '#b8f27a'); ctx.globalAlpha = 1;
}
// 広げた画面では、動きの計算に使うカメラより左から描く（ステージの外は、端の床をのばして見せる）
function render() {
  if (partyOn) return;   // お祝いの間は show.js が描く
  if (!S || !OX) { paint(); return; }
  const c = S.cam; S.cam = c - OX; try { paint(); } finally { S.cam = c; }
}
function paint() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (state === 'story') { drawScene(); return; }
  if (!S || state === 'title') return;   // はじめの画面は show.js が描く
  const done = S.dead >= 0 || state === 'clear';
  drawBG(S.theme, S.cam, { wind: S.wind, storm: S.boss && S.n === 1 && !done ? 1 : 0, cy: S.cy, up: 1 - S.cy / Math.max(1, S.rows * T - VH), dawn: S.n === 5 && done ? 1 : 0 });
  ctx.save();
  if (shake > 0) ctx.translate(Math.sin(clock * 91) * shake * 0.7, Math.cos(clock * 77) * shake * 0.6);
  if (S.sail >= 0 || (S.n === 1 && S.boss)) { ctx.translate(VW / 2, VH); ctx.rotate(Math.sin(clock * 1.3) * (calm ? 0 : 0.012)); ctx.translate(-VW / 2, -VH + Math.sin(clock * 1.7) * 2); }   // 船のゆれ
  ctx.translate(-S.cam, -S.cy);
  if (S.flip) { ctx.translate(0, S.rows * T); ctx.scale(1, -1); }   // 逆さの間は、絵の方をひっくり返して見せる
  drawTiles(); drawEnts(); drawBoss(); drawChase();
  if (state !== 'over' || endT < 0.5) drawHero();
  drawRise();
  for (const p of parts) {
    const u = Math.max(0, p.life / p.max); ctx.globalAlpha = u;
    if (p.ring) { ctx.strokeStyle = p.col; ctx.lineWidth = 0.6 + 3 * u; ctx.beginPath(); ctx.arc(p.x, p.y, p.ring * (1 - u * u), 0, TAU); ctx.stroke(); }
    else if (p.hollow) { ctx.strokeStyle = p.col; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.4, 0, TAU); ctx.stroke(); } else { ctx.fillStyle = p.col; circ(p.x, p.y, p.r * (0.5 + 0.5 * u)); }
  }
  ctx.globalAlpha = 1;
  for (const p of popups) { const t = Math.max(0, p.t); ctx.globalAlpha = 1 - Math.max(0, (t - 0.5) / 0.4); wtxt(p.s, p.x, p.y - t * 22 * (S.flip ? -1 : 1), p.big ? 17 : 9, p.big ? '#e9d5ff' : '#fff'); }
  ctx.globalAlpha = 1; ctx.restore();
  if (S.theme === 'sea') { ctx.fillStyle = 'rgba(60,190,220,.09)'; ctx.fillRect(0, 0, VW, VH); }
  if (S.dark > 0 && !done) {   // 大王が明かりを消す：まわりだけ見える
    const a = Math.min(1, (5.2 - S.dark) * 3, S.dark * 2), hx = S.h.x + 5 - S.cam, hy = S.flip ? S.rows * T - S.h.y - 7 : S.h.y + 7, g = ctx.createRadialGradient(hx, hy, 14, hx, hy, 82); g.addColorStop(0, 'rgba(4,2,16,0)'); g.addColorStop(1, `rgba(4,2,16,${0.95 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (const e of S.ents) if (e.k === 'shot' && e.t === 'hand') { ctx.fillStyle = `rgba(200,130,255,${a * 0.8})`; oval(e.x - S.cam, S.flip ? S.rows * T - e.y : e.y, 13, 3); }
    const b = S.boss; if (b) { ctx.fillStyle = `rgba(255,233,168,${a})`; const by = S.flip ? S.rows * T - b.y + 8 : b.y - 8; circ(b.x - S.cam - 6, by, 2.4); circ(b.x - S.cam + 6, by, 2.4); }
  }
  if (flash > 0) { ctx.globalAlpha = Math.min(0.85, flash); ctx.fillStyle = flashCol; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
  if (iris < 1) { const hx = S.h.x + 5 - S.cam, hy = S.h.y + 7 - S.cy, r = iris * iris * 600; ctx.fillStyle = '#060818'; ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(hx, hy, r, 0, TAU, true); ctx.fill(); }   // 丸く開く場面転換
  drawHUD(); drawBanner();
}

// ---------- クリアのお祝い ----------
// ゴール → 専用の舞台（show.js）→ おしゃべり → 結果。さわるといつでも飛ばせる
const smile = (x, y, s) => { ctx.strokeStyle = '#2a1f4a'; ctx.lineWidth = s * 0.34; ctx.lineCap = 'round'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(x + k * s * 1.5, y, s * 0.7, Math.PI * 1.05, -0.15); ctx.stroke(); } ctx.fillStyle = '#7a2a3a'; ctx.beginPath(); ctx.arc(x, y + s * 0.7, s * 0.95, 0, Math.PI); ctx.fill(); ctx.fillStyle = 'rgba(255,120,150,.6)'; circ(x - s * 2.7, y + s, s * 0.6); circ(x + s * 2.7, y + s, s * 0.6); };
const lamp = (on, x, y, r, col) => { if (on) { ctx.globalAlpha = 0.35; ctx.fillStyle = col; circ(x, y, r * 2.4); ctx.globalAlpha = 1; } ctx.fillStyle = on ? col : 'rgba(30,24,80,.85)'; circ(x, y, r); if (on) { ctx.fillStyle = 'rgba(255,255,255,.8)'; circ(x, y, r * 0.45); } };
const win1 = (on, x, y, w, h, off = '#2a2866') => { ctx.fillStyle = on ? '#ffe27a' : off; ctx.fillRect(x, y, w, h); ctx.beginPath(); ctx.arc(x + w / 2, y, w / 2, Math.PI, 0); ctx.fill(); };
const at = (x, y, s, f, r = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(s, s); f(); ctx.restore(); };
const note = (x, y, s, col) => { ctx.fillStyle = col; oval(x, y, s, s * 0.75, -0.4); ctx.fillRect(x + s * 0.62, y - s * 3, s * 0.36, s * 3); poly(x + s * 0.62, y - s * 3, x + s * 2.1, y - s * 2, x + s * 0.98, y - s * 1.9); };
const jolly = (x, y, s, t) => at(x, y + Math.sin(t * 4) * 1.6, s, () => { ctx.fillStyle = '#eef1ff'; for (const [a, b, r] of [[-22, 3, 11], [-10, -7, 13], [6, -9, 14], [20, 1, 12], [0, 5, 14]]) circ(a, b, r); rr(-31, 2, 62, 13, 6); smile(0, -1, 5); }, Math.sin(t * 4) * 0.08);   // にっこりした、かみなり雲
const song1 = (x, y, s, t) => at(x, y - Math.abs(Math.sin(t * 4.36)) * 3, s, () => singerBoss('sing', 1));
const twin = (x, y, s, t) => at(x, y - Math.abs(Math.sin(t * 4.36 + 1)) * 5, s, () => { ctx.fillStyle = 'rgba(214,168,255,.4)'; circ(0, -11, 14); shadowChar(CHARS[charIdx], Math.sin(t * 9) * 2); });
// 舞台のうしろの出し物（ステージごと）。横120・地面の高さ72の広さに描く。n＝ともった明かりの数（0〜12）
const RIDE = [
  (n, t) => {   // 空中ブランコ
    const sp = Math.min(1, n / 8), seat = i => { const a = t * 1.25 + i * TAU / 10, z = Math.sin(a), x0 = 60 + Math.cos(a) * 31, y0 = 19 + z * 4, x = 60 + Math.cos(a) * (32 + 17 * sp), y = 50 - 7 * sp + z * 8, s = 1 + z * 0.16; line(0.5, 'rgba(255,255,255,.65)', x0, y0, x - 2, y - 3); line(0.5, 'rgba(255,255,255,.65)', x0, y0, x + 2, y - 3); ctx.fillStyle = RAINBOW[i % 5]; rr(x - 3.6 * s, y + 1.6 * s, 7.2 * s, 2.2 * s, 1); drawApple(x, y - 1.6 * s, 3.4 * s, ['#9be15d', '#ff7a6b', '#ffb3d1', '#ffe27a', '#8fd3ff'][i % 5], '#fff'); };
    for (let i = 0; i < 10; i++) if (Math.sin(t * 1.25 + i * TAU / 10) < 0) seat(i);
    ctx.fillStyle = '#6a4fd0'; poly(56, 16, 64, 16, 67, 72, 53, 72); for (let i = 0; i < 5; i++) { ctx.fillStyle = RAINBOW[(i + Math.floor(t * 3)) % 5]; rr(55 - i * 0.4, 24 + i * 9.5, 10 + i * 0.8, 3, 1.5); } ctx.fillStyle = '#4a37a8'; oval(60, 71, 26, 4);
    ctx.fillStyle = '#7d4be0'; oval(60, 18, 35, 6.5); for (let i = 0; i < 10; i++) { const a = -Math.PI + i * Math.PI / 10; ctx.fillStyle = i % 2 ? '#fff3d6' : '#ff8fb1'; poly(60, -3, 60 + Math.cos(a) * 34, 15 + Math.sin(a) * 1.5, 60 + Math.cos(a + Math.PI / 10) * 34, 15 + Math.sin(a + Math.PI / 10) * 1.5); }
    for (let i = 0; i < 12; i++) lamp(i < n, 26.5 + i * 6.1, 17.5 + Math.sin((i + 0.5) / 12 * Math.PI) * 5, (i + Math.floor(t * 5)) % 3 ? 1.3 : 1.8, RAINBOW[i % 5]); starShape(60, -6, 6, '#ffe27a', Math.sin(t) * 0.3);
    for (let i = 0; i < 10; i++) if (Math.sin(t * 1.25 + i * TAU / 10) >= 0) seat(i);
  },
  (n, t) => {   // 箱舟と虹
    ctx.lineCap = 'butt'; for (let i = 0; i < 5; i++) { ctx.strokeStyle = RAINBOW[i]; ctx.globalAlpha = 0.85; ctx.lineWidth = 3.1; ctx.beginPath(); ctx.arc(60, 68, 57 - i * 3, Math.PI, Math.PI + Math.PI * Math.max(0.001, n / 12)); ctx.stroke(); } ctx.globalAlpha = 1;
    at(59, 71 + Math.sin(t * 1.7), 0.36, () => drawArk(-130, -40, 260, true), Math.sin(t * 1.3) * 0.035);
    for (let i = 0; i < 12; i++) lamp(i < n, 20 + i * 7.2, 57.5 + Math.sin(i / 11 * Math.PI) * 3 + Math.sin(t * 1.7), 1.3, RAINBOW[(i + Math.floor(t * 4)) % 5]);
    ['#2f7fc0', '#1f5f9c'].forEach((col, j) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 74); for (let x = 0; x <= 120; x += 4) ctx.lineTo(x, 66 + j * 3 + Math.sin(x / 7 + t * (2 + j) * (j ? -1 : 1)) * 1.7 + Math.pow(Math.abs(x - 60) / 60, 4) * 6); ctx.lineTo(120, 74); ctx.fill(); });
    jolly(102, 12, 0.5, t);
  },
  (n, t) => {   // 鐘の鳴る、海の都
    ctx.fillStyle = 'rgba(120,240,230,.2)'; ctx.beginPath(); ctx.arc(60, 72, 57, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(220,255,250,.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(60, 72, 57, Math.PI, 0); ctx.stroke();
    [[12, 44, 15], [28, 32, 16], [76, 32, 16], [93, 44, 15]].forEach(([x, y, w], i) => { ctx.fillStyle = i % 3 ? '#2c6fa8' : '#235a94'; ctx.fillRect(x, y, w, 72 - y); ctx.fillStyle = '#5fd6c4'; ctx.beginPath(); ctx.arc(x + w / 2, y, w / 2 + 1, Math.PI, 0); ctx.fill(); lamp(n > i * 3, x + w / 2, y - w / 2 - 2, 1.6, '#ffe27a'); });
    [[14.5, 52], [20.5, 52], [14.5, 62], [31, 42], [37, 42], [34, 54], [79, 42], [85, 42], [82, 54], [96, 52], [102, 52], [102, 62]].forEach(([x, y], i) => win1(i < n, x, y, 3.6, 5, '#163a6c'));
    ctx.fillStyle = '#e8f6ff'; ctx.fillRect(45, 26, 4.5, 46); ctx.fillRect(70.5, 26, 4.5, 46); ctx.beginPath(); ctx.arc(60, 26, 15, Math.PI, 0); ctx.arc(60, 26, 10.5, 0, Math.PI, true); ctx.fill(); starShape(60, 9, 4.5, '#ffe27a');
    const r = Math.sin(t * 4.36) * 0.42 * Math.min(1, n / 6); at(60, 18, 0.62, () => { ctx.fillStyle = '#b07a22'; circ(-Math.sin(r) * 10, 45, 5); ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.moveTo(-20, 42); ctx.quadraticCurveTo(-14, 34, -13, 18); ctx.quadraticCurveTo(-11, 2, 0, 1); ctx.quadraticCurveTo(11, 2, 13, 18); ctx.quadraticCurveTo(14, 34, 20, 42); ctx.fill(); ctx.fillStyle = '#fff3b0'; rr(-8, 9, 4, 22, 2); box('#e09a2a', -20, 40, 40, 4); }, r);
    if (n > 5) for (const k of [-1, 1]) for (let i = 0; i < 2; i++) { const q = (t * 1.4 + i * 0.5) % 1; ctx.strokeStyle = `rgba(255,240,170,${1 - q})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(60, 34, 18 + q * 20, k > 0 ? -0.5 : Math.PI - 0.5, k > 0 ? 0.5 : Math.PI + 0.5); ctx.stroke(); }
    for (let i = 0; i < 6; i++) { const a = t * 0.7 + i * TAU / 6, x = 60 + Math.cos(a) * 50, y = 34 + Math.sin(a * 2) * 9, d = Math.sin(a) > 0 ? -1 : 1; ctx.fillStyle = RAINBOW[i % 5]; oval(x, y, 4, 2.5); poly(x - d * 3, y, x - d * 7, y - 2.8, x - d * 7, y + 2.8); ctx.fillStyle = '#1a2a4a'; circ(x + d * 2, y - 0.5, 0.6); }
    ctx.strokeStyle = 'rgba(230,255,255,.8)'; ctx.lineWidth = 0.6; for (let i = 0; i < 12; i++) { const y = 72 - (t * (9 + i % 4 * 3) + i * 17) % 78; ctx.beginPath(); ctx.arc(8 + (i * 37) % 106 + Math.sin(t * 2 + i) * 2, y, 1 + i % 3 * 0.7, 0, TAU); ctx.stroke(); }
  },
  (n, t) => {   // 鏡の大広間
    for (const x of [4, 92]) { ctx.fillStyle = '#d9d8ee'; ctx.fillRect(x, 20, 24, 52); ctx.beginPath(); ctx.arc(x + 12, 20, 12, Math.PI, 0); ctx.fill(); win1(true, x + 3.5, 21, 17, 47); ctx.fillStyle = '#5a68b8'; ctx.fillRect(x + 3.5, 21, 17, 47); ctx.beginPath(); ctx.arc(x + 12, 21, 8.5, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 2 + x); starShape(x + 6 + (i * 7) % 13, 22 + i * 9, 1.5, '#fff6c9'); } ctx.globalAlpha = 1; box('#d9d8ee', x + 11, 13, 2, 56); box('#d9d8ee', x + 3, 42, 18, 2); }
    ctx.fillStyle = '#e0a83a'; oval(60, 38, 27, 35); ctx.fillStyle = '#ffe9a8'; oval(60, 38, 25, 33); const g = ctx.createLinearGradient(36, 5, 84, 72); g.addColorStop(0, '#9fc4ff'); g.addColorStop(0.5, '#e6dcff'); g.addColorStop(1, '#b08ff0'); ctx.fillStyle = g; oval(60, 38, 22.5, 30.5);
    twin(60, 62, 1.75, t); ctx.fillStyle = 'rgba(255,255,255,.4)'; poly(46, 20, 52, 13, 44, 52, 40, 46); for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - q; heart(60 + (i - 1) * 13 + Math.sin(t * 2 + i) * 2, 32 - q * 22, 3, '#ff8fb1'); } ctx.globalAlpha = 1;
    for (let i = 0; i < 12; i++) { const a = -Math.PI * 1.12 + i * Math.PI * 1.24 / 11; lamp(i < n, 60 + Math.cos(a) * 27, 38 + Math.sin(a) * 35, (i + Math.floor(t * 5)) % 2 ? 1.5 : 2, RAINBOW[i % 5]); }
    for (const x of [30, 90]) { const a = x + Math.sin(t * 1.2) * 1.5; line(0.8, '#fff3d6', x, -2, a, 6); ctx.fillStyle = '#e0a83a'; oval(a, 8, 8, 1.6); for (let i = -1; i < 2; i++) lamp(n > 6 + i, a + i * 6, 5.5, 1.3, '#fff3c4'); }
  },
  (n, t) => {   // ことばの塔の歌い手
    [[22, 58, 76, 'もっと'], [31, 43, 58, 'いいよ']].forEach(([x, y, w, s], j) => { ctx.fillStyle = j ? '#a8507a' : '#7a3f8c'; rr(x, y, w, 14.4, 2.5); ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(x, y, w, 3, 1.5); [...s].forEach((ch, i) => { const on = i + j * 3 < n / 2, cx = x + w * (i + 0.5) / 3; ctx.fillStyle = on ? '#fff3d6' : '#4a2566'; rr(cx - 7, y + 1.4, 14, 11.6, 3); ctx.font = '800 10px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = on ? '#c0394f' : '#8a6aa8'; ctx.fillText(ch, cx, y + 7.6 - (on ? Math.abs(Math.sin(t * 4.36 + i)) * 0.8 : 0)); }); });
    for (let i = 0; i < 12; i++) lamp(i < n, i < 6 ? 34 + i * 10.4 : 25 + (i - 6) * 14, i < 6 ? 42 : 57.6, 1.2, RAINBOW[(i + Math.floor(t * 4)) % 5]);
    song1(60, 23, 0.72, t); for (let i = 0; i < 7; i++) { const q = (t * 0.34 + i / 7) % 1, d = i % 2 ? 1 : -1; ctx.globalAlpha = Math.min(1, (1 - q) * 2); note(60 + d * (20 + q * 34), 26 - q * 30 + Math.sin(t * 3 + i) * 3, 2.4, RAINBOW[i % 5]); } ctx.globalAlpha = 1;
  },
  (n, t) => {   // 明かりのもどったお城に、みんなが集まる
    ctx.fillStyle = '#6a4fae'; ctx.fillRect(20, 34, 80, 38); for (let i = 0; i < 9; i++) ctx.fillRect(21 + i * 9, 30, 5, 5);
    [[20, 26, 14], [40, 14, 15], [60, 4, 18], [80, 14, 15], [100, 26, 14]].forEach(([x, y, w], i) => { ctx.fillStyle = i % 2 ? '#7d5fc8' : '#8f70dc'; ctx.fillRect(x - w / 2, y, w, 72 - y); ctx.fillStyle = '#ff8fb1'; poly(x - w * 0.68, y, x, y - w * 1.05, x + w * 0.68, y); ctx.fillStyle = '#ffe27a'; const f = y - w * 1.05; ctx.fillRect(x - 0.4, f - 6, 0.8, 7); poly(x, f - 6, x + 6, f - 4 + Math.sin(t * 6 + i), x, f - 2); });
    [[60, 12], [40, 22], [80, 22], [20, 34], [100, 34], [57, 24], [63, 24], [40, 36], [80, 36], [20, 47], [100, 47], [60, 37]].forEach(([x, y], i) => win1(i < n, x - 1.9, y, 3.8, 5.4, '#33246e'));
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(60, 57, 10, Math.PI, 0); ctx.lineTo(70, 72); ctx.lineTo(50, 72); ctx.fill();
    jolly(11, 6, 0.36, t); twin(110, 24, 0.9, t); song1(13, 58, 0.4, t);
    at(62, 72, 0.95, () => papa(0, 0, 'sleep', 1.25)); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.font = `800 ${4 + q * 5}px "Kaisei Decol",serif`; ctx.fillText('Z', 40 - q * 9, 58 - q * 16); } ctx.globalAlpha = 1;
    at(104, 73, 0.62, () => cradle(0, 0, true));
  },
];
const WINS = ['夜の遊園地を かけぬけた！', 'かみなり雲が わらった！', '海の都の 鐘がなった！', 'まねっこ影と なかよし！', '塔に 歌声がもどった！', '明かりと音が もどった！'];
function celebrate(next) {
  const n = S.n, last = n === WORLD.STAGES.length - 1, use = f => (c, ...v) => { const keep = ctx; ctx = c; try { f(...v); } finally { ctx = keep; } };
  partyDone = next; partyOn = true; partyAt = performance.now(); parts = []; panel.className = ''; panel.replaceChildren(); overlay.className = 'hide'; document.body.classList.add('party'); $('skip').classList.add('on'); AOSHOW.lead(charIdx);
  AOSHOW.party({ level: last ? 2 : result.first ? 1 : 0, title: last ? '全面クリア！' : 'クリア！', sub: WINS[n], stars: S.golds, sky: PSKY[n], hero: use((i, s) => drawChar(CHARS[i], s, true)), ride: use((k, t) => RIDE[n](k, t)), bang: () => { beep(150 + Math.random() * 40, 46, 0.32, 'triangle', 0.05); beep(1500 + Math.random() * 900, 500, 0.12, 'triangle', 0.007, 0.05); }, end: partyFin,
    mark: use((x, y, r, on) => { if (!on) { ctx.fillStyle = 'rgba(58,20,120,.75)'; circ(x - r * 0.2, y + r * 0.15, r * 0.95); circ(x + r * 0.2, y + r * 0.15, r * 0.95); ctx.fillStyle = 'rgba(255,255,255,.2)'; circ(x - r * 0.2, y + r * 0.15, r * 0.75); circ(x + r * 0.2, y + r * 0.15, r * 0.75); return; } at(x, y + r * 0.15, r / 10, () => drawApple(0, 0, 10, '#ffd23c', '#fffbe0')); }),
    cue: (k, m, d, top) => {
      const hit = (len, vol, f) => { if (band && ac && soundMode !== 2) try { mNoise(ac, ac.destination, band.buf, ac.currentTime, len, vol, f); } catch (e) { /* 鳴らせなくても進む */ } };
      if (k === 'note') { const f = hz(m); if (top) { beep(f, f, d + 0.12, 'triangle', 0.12); beep(f * 2, f * 2, d * 0.7, 'triangle', 0.03); beep(f / 2, f / 2, d, 'triangle', 0.045); } else { beep(f, f, d, 'triangle', 0.14); hit(0.05, 0.05, 5000); } }
      else if (k === 'char') { beep(420 + m * 60, 900 + m * 80, 0.09, 'triangle', 0.07); hit(0.05, 0.05, 2500); }
      else if (k === 'star') [1, 1.5, 2].forEach((q, i) => beep(988 * q * [1, 1.122, 1.335][m - 1], 988 * q * [1, 1.122, 1.335][m - 1], 0.4, 'triangle', 0.07, i * 0.04));
      else { beep(260, 70, 0.14, 'triangle', 0.12); hit(0.2, 0.12, 900); }
    } });
  resize();
}
// 舞台の空の色（上・中・下）
const PSKY = [['#080c28', '#2a1f6c', '#a0489a'], ['#07123c', '#1d4c94', '#59b4cc'], ['#04203c', '#0f6488', '#4accb8'], ['#1b1d52', '#5a58a8', '#c9b4ea'], ['#1a1048', '#75357e', '#f0987f'], ['#171b58', '#8a4594', '#ffb37a']];
function partyFin() { $('skip').classList.remove('on'); const f = partyDone; partyDone = null; if (f) f(); }   // 終わった・飛ばした → おしゃべりへ。花火と踊りは、うしろで続く
function partySkip() { if (partyDone && performance.now() - partyAt > 600) AOSHOW.skip(); }   // ジャンプを連打していた指では、飛ばさない
function partyOff() { if (!partyOn) return; partyOn = false; partyDone = null; $('skip').classList.remove('on'); AOSHOW.stop(); document.body.classList.remove('party'); }
$('skip').addEventListener('click', partySkip);

// ---------- 物語 ----------
// [絵の名前, 文]。i 番目のステージの前に STORY[i] を見せる。最後は STORY[6]
const STORY = [
  [['p1', 'ここは、夜だけ開くひみつの遊園地。\nりんごの3人は、今夜も遊びに来ました。'], ['p2', 'ところが、明かりがひとつ、またひとつ消えていきます。\nいつもの音楽も、聞こえなくなりました。'], ['p3', '「影の大王のしわざだ！」\n3人は、明かりと音を取りもどす旅に出ました。']],
  [['a1', '観覧車のてっぺんから、海が見えました。\n星くずでできた箱舟が、もうすぐ港を出るそうです。'], ['a2', '港の立て札には、大きく「しずかに！」。\nいったい、だれが書いたのでしょう。']],
  [['s1', '「大きな音を出すなって、大王に言われてるんだ…」\n雲がしょんぼりした、そのとき。大波が箱舟をのみこみました。'], ['s2', '海の底には、明かりの消えた都。\n町じゅうの鐘に、ふわふわの布が巻いてありました。']],
  [['w1', '大きな泡に乗って、着いたのはまっ白な大広間。\nここでは、床と天井がときどき入れかわります。'], ['w2', 'おくの鏡の中で、だれかがこちらを見ています。\n…あれ？　自分と、おなじ動き？']],
  [['t1', '鏡の影は、人さし指を口に当てて消えました。\n「しーっ」'], ['t2', '残る道は「ことばの塔」。みんなが飲みこんだ言葉が、\n積み上がってできた塔です。てっぺんから、歌声が聞こえます。']],
  [['k0', '「いいよ、もっと…って、しまった！　大きな声は\n大王に止められてたんだった」　歌い手は口をおさえました。'], ['k1', '塔のてっぺん、雲の上のまっ黒なお城。\n扉に、小さな札が下がっています。「おやすみ中」'], ['k2', '「入ってくるなー！」\n影の大王が、なぜか小さな声でどなりました。']],
  [['e1', '大王の黒いマントが、はらりと落ちました。\n中から出てきたのは…目の下にくまのある、お父さん？'], ['e2', '「たのむ、静かにしてくれ。三日三晩泣いて、\nいま、やっと寝たところなんだ…」'], ['e3', '3人は、世界でいちばん小さな声で子守歌を歌いました。\n明かりが、ひとつずつ戻ってきます。'],
    ['e4', 'ドーーーン！！\nうっかり、お祝いの花火が上がりました。「あっ」'], ['e5', '赤ちゃんは目を開けて…きゃっきゃと笑いました。\nどうやら、静かすぎて眠れなかったようです。'], ['e6', '大王は、その場で三日ぶりに眠りました。\nそのいびきが、遊園地でいちばん大きな音でした。'], ['e6', 'おしまい\n（どのステージも、いつでも遊べます）']],
];
let story = null;   // {list, i, t, then}
function showStory(k, then) { partyOff(); story = { list: STORY[k], i: 0, t: 0, then, boom: false }; state = 'story'; stage.classList.remove('play'); setSong(k === 6 ? 'lull' : k === 0 ? 'park' : WORLD.STAGES[k].theme); storyPage(); }
function storyPage() {
  const s = story; s.t = 0; s.boom = false; const [, text] = s.list[s.i], p = el('p'); text.split('\n').forEach((l, i) => { if (i) p.append(el('br')); p.append(l); });
  const go = el('button', s.i === s.list.length - 1 ? (s.list === STORY[6] ? 'おわり' : 'はじめる') : 'つぎへ'), skip = el('button', 'とばす', 'sub'), row = el('div', null, 'btnrow'); go.id = 'go';
  go.addEventListener('click', e => { e.stopPropagation(); storyNext(); }); skip.type = 'button'; skip.addEventListener('click', e => { e.stopPropagation(); storyEnd(); });
  row.append(skip, el('span', (s.i + 1) + '/' + s.list.length, 'ver'), go); panel.replaceChildren(p, row); panel.className = 'story'; overlay.className = 'story';
}
function storyNext() { initAudio(); startMusic(); sfx.page(); if (++story.i < story.list.length) storyPage(); else storyEnd(); }
function storyEnd() { const f = story.then; story = null; f(); }
overlay.addEventListener('click', e => { if (state === 'story' && !(e.target.closest && e.target.closest('button'))) storyNext(); });   // ボタン以外の場所を押しても進む

const trio = (x, y, hop = 0, k = 2.2) => CHARS.forEach((c, i) => { ctx.save(); ctx.translate(x + i * 17 * k, y - Math.abs(Math.sin(clock * 5 + i)) * hop); ctx.scale(k, k); drawChar(c, 0); ctx.restore(); });
const ground = (c, e, y = 148) => { box(c, bgX, y, VW, VH + 20 - y); box(e, bgX, y, VW, 4); };
const bubbleSay = (x, y, s, col = '#fff') => { ctx.font = '800 13px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; const w = ctx.measureText(s).width + 18; ctx.fillStyle = col; rr(x - w / 2, y - 14, w, 22, 10); poly(x - 5, y + 7, x + 5, y + 7, x - 2, y + 15); ctx.textAlign = 'center'; ctx.fillStyle = '#2a1f4a'; ctx.fillText(s, x, y + 2); };
function papa(x, y, mode, k = 2.4) {   // 大王の正体：ねぶそくのお父さん
  ctx.save(); ctx.translate(x, y); if (mode === 'sleep') { ctx.translate(-10, -9); ctx.rotate(-1.45); ctx.translate(0, 14); } ctx.scale(k, k);
  ctx.fillStyle = '#8fb4e8'; rr(-6, -13, 12, 12, 3); ctx.fillStyle = '#fff'; for (let i = -1; i < 2; i++) ctx.fillRect(i * 4 - 0.5, -13, 1, 12); ctx.fillStyle = '#6b5a4a'; ctx.fillRect(-5, -2, 4, 2.4); ctx.fillRect(1, -2, 4, 2.4);
  drawApple(0, -19, 8, '#e06a5a', '#ffc9be'); ctx.fillStyle = '#ffd45a'; ctx.save(); ctx.translate(5, -27); ctx.rotate(0.35); poly(-4, 0, -5, -5, -2, -3, 0, -6, 2, -3, 5, -5, 4, 0); ctx.restore();
  if (mode === 'sleep') { line(0.9, '#2a1210', -5, -19, -1.6, -19); line(0.9, '#2a1210', 1.6, -19, 5, -19); ctx.fillStyle = '#7a2a22'; oval(0, -14.6, 1.8, 1.4 + Math.sin(clock * 3) * 0.7); }
  else { ctx.fillStyle = '#fff'; oval(-3.2, -19.5, 2, mode === 'shock' ? 2.6 : 1.3); oval(3.2, -19.5, 2, mode === 'shock' ? 2.6 : 1.3); ctx.fillStyle = '#2a1210'; circ(-3.2, -19.3, 0.8); circ(3.2, -19.3, 0.8); line(0.7, '#7d3f6a', -5.2, -16.9, -3.2, -16.2, -1.4, -16.9); line(0.7, '#7d3f6a', 1.4, -16.9, 3.2, -16.2, 5.2, -16.9); ctx.fillStyle = '#7a2a22'; if (mode === 'shock') oval(0, -13.6, 1.6, 2); else rr(-1.6, -14, 3.2, 0.9, 0.4); }
  ctx.restore();
}
function cradle(x, y, awake) {
  const r = Math.sin(clock * 1.6) * 0.07; ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.strokeStyle = '#b98450'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -26, 28, 0.5, Math.PI - 0.5); ctx.stroke(); ctx.fillStyle = '#d9a066'; ctx.beginPath(); ctx.moveTo(-26, -26); ctx.lineTo(26, -26); ctx.quadraticCurveTo(20, -6, 12, -6); ctx.lineTo(-12, -6); ctx.quadraticCurveTo(-20, -6, -26, -26); ctx.fill();
  drawApple(0, -31, 9, '#c9f29a', '#f2ffdf'); ctx.fillStyle = '#ff9db0'; circ(-6, -29, 1.6); circ(6, -29, 1.6); if (awake) { ctx.fillStyle = '#1d2a1d'; circ(-3, -32, 1.4); circ(3, -32, 1.4); ctx.fillStyle = '#c0394f'; ctx.beginPath(); ctx.arc(0, -29.5, 2.8, 0, Math.PI); ctx.fill(); } else { ctx.strokeStyle = '#1d2a1d'; ctx.lineWidth = 0.9; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3, -32, 1.6, 0.2, Math.PI - 0.2); ctx.stroke(); } }
  ctx.fillStyle = '#fff3d6'; rr(-22, -25, 44, 9, 4); ctx.fillStyle = '#8fd3ff'; for (let i = 0; i < 4; i++) circ(-15 + i * 10, -20.5, 1.6); ctx.restore();
}
const bell = (x, y) => { ctx.fillStyle = '#c99a3a'; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.quadraticCurveTo(x - 18, y - 42, x, y - 44); ctx.quadraticCurveTo(x + 18, y - 42, x + 22, y); ctx.fill(); ctx.fillStyle = '#f4d3e2'; rr(x - 25, y - 24, 50, 18, 8); rr(x - 20, y - 36, 40, 12, 6); ctx.fillStyle = '#ff8fb1'; for (let i = 0; i < 5; i++) heart(x - 18 + i * 9, y - 15, 2.4, '#ff8fb1'); };
const boomAt = (x, y, r, u, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.globalAlpha = Math.max(0, 1 - u); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, p = r * Math.sqrt(u), q = p * 0.7; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q + u * u * 12); ctx.lineTo(x + Math.cos(a) * p, y + Math.sin(a) * p + u * u * 14); ctx.stroke(); } ctx.globalAlpha = 1; };
const shadeAll = a => { ctx.fillStyle = `rgba(4,3,18,${a})`; ctx.fillRect(bgX, 0, VW, VH + 20); };
const SCENE = {
  p1(t) { drawBG('park', clock * 5); ground('#2b2466', '#7ddc8a'); trio(150, 150, 5); },
  p2(t) { const l = Math.max(0, 1 - t / 2.4); drawBG('park', 60, { lit: l }); shadeAll(0.35 * (1 - l)); ground('#1d1848', '#3f7a58'); trio(150, 150); if (l < 0.3) bubbleSay(196, 86, '？？'); },
  p3(t) { drawBG('park', 60, { lit: 0 }); shadeAll(0.4); ctx.save(); ctx.translate(286, 170 - Math.min(1, t) * 14); ctx.scale(2.1, 2.1); kingBoss('idle', -1); ctx.restore(); ground('#1d1848', '#3f7a58'); trio(60, 150, 3); },
  a1(t) { drawBG('ark', clock * 8, { wind: 0 }); ctx.save(); ctx.translate(40, Math.sin(clock * 1.2) * 3); ctx.scale(0.8, 0.8); drawArk(110, 158, 260, true); ctx.restore(); ctx.fillStyle = '#2a2f63'; poly(bgX, 120, 96, 132, 96, 260, bgX, 260); trio(8, 128, 2, 1.7); },
  a2() { drawBG('ark', 30); ground('#2a2f63', '#e2c98a'); ctx.save(); ctx.translate(262, 150); ctx.scale(2.6, 2.6); DRAW.sign({ s: 'しずかに！' }); ctx.restore(); trio(70, 150); bubbleSay(112, 84, '？'); },
  s1(t) { drawBG('ark', clock * 30, { storm: 1 }); ctx.save(); ctx.translate(150, 130); ctx.rotate(-0.12 + Math.sin(clock * 2) * 0.05); ctx.scale(0.6, 0.6); drawArk(-120, 0, 250, true); ctx.restore(); ctx.save(); ctx.translate(320, 64); ctx.scale(1.4, 1.4); cloudBoss(0, 0, 'tired'); ctx.restore(); const u = Math.min(1, t / 3.5); ctx.fillStyle = '#1c5b8c'; ctx.beginPath(); ctx.moveTo(-20 + bgX, VH + 20); ctx.quadraticCurveTo(-20 + u * 130, 190 - u * 190, 60 + u * 170, 60 - u * 10); ctx.quadraticCurveTo(20 + u * 150, 96, 130 + u * 170, VH); ctx.fill(); ctx.strokeStyle = '#d5f3ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20 + u * 60, 150 - u * 90); ctx.quadraticCurveTo(30 + u * 100, 60 - u * 40, 60 + u * 170, 60 - u * 10); ctx.stroke(); },
  s2() { drawBG('sea', clock * 6); ground('#143a63', '#5fd6c4'); bell(262, 148); bell(338, 148); trio(70, 146, 3); },
  w1() { drawBG('white', clock * 10); ground('#8480b3', '#fff'); CHARS.forEach((c, i) => { const x = 110 + i * 88, y = 92 + Math.sin(clock * 1.5 + i * 2) * 10; ctx.save(); ctx.translate(x, y + 18); ctx.rotate(i === 1 ? Math.PI : 0); if (i === 1) ctx.translate(0, 34); ctx.scale(2.2, 2.2); drawChar(c, 0); ctx.restore(); ctx.fillStyle = 'rgba(200,240,255,.22)'; circ(x, y, 34); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.stroke(); ctx.fillStyle = '#fff'; oval(x - 14, y - 18, 6, 3, -0.7); }); },
  w2(t) { drawBG('white', 40); ground('#8480b3', '#fff'); mirror(292); ctx.save(); ctx.translate(292, 142); ctx.scale(-3, 3); shadowChar(CHARS[charIdx], Math.sin(clock * 6) * 2); ctx.restore(); ctx.save(); ctx.translate(120, 150); ctx.scale(3, 3); drawChar(CHARS[charIdx], Math.sin(clock * 6) * 2); ctx.restore(); },
  t1(t) { drawBG('white', 40); ground('#8480b3', '#fff'); mirror(200); ctx.globalAlpha = Math.max(0.12, 1 - t / 4); ctx.save(); ctx.translate(200, 142); ctx.scale(3.4, 3.4); shadowChar(CHARS[charIdx], 0); ctx.fillStyle = '#6a45a8'; rr(2.6, -13.4, 1.6, 5, 0.8); circ(3.4, -8, 2); ctx.restore(); ctx.globalAlpha = 1; bubbleSay(278, 74, 'しーっ'); },
  t2(t) { drawBG('tower', 0, { up: 0.5, cy: 400 - t * 24 }); box('#4a2f66', bgX, 150, 130 - bgX, 110); box('#ffcf8a', bgX, 150, 130 - bgX, 4); trio(24, 152, 3, 1.9); for (let i = 0; i < 4; i++) { ctx.fillStyle = '#ffe3b8'; rr(170 + i * 54, 126 - i * 30, 44, 7, 3.5); } ctx.fillStyle = '#0c0620'; ctx.beginPath(); ctx.moveTo(bgX, VH + 20); const y = 200 - Math.min(26, t * 9); for (let x = bgX; x <= bgX + VW + 8; x += 8) ctx.lineTo(x, y + Math.sin(x / 22 + clock * 3) * 7); ctx.lineTo(bgX + VW + 8, VH + 20); ctx.fill(); },
  k0() { drawBG('tower', 0, { up: 0.95 }); ground('#4a2f66', '#ffcf8a'); ctx.save(); ctx.translate(286, 112); ctx.scale(1.4, 1.4); singerBoss('idle', -1); ctx.fillStyle = '#5fb52e'; rr(-15, 6, 18, 8, 4); ctx.restore(); trio(60, 150, 2); bubbleSay(112, 84, '大王？'); },
  k1() { drawBG('king'); ground('#1d1238', '#a26be0'); ctx.fillStyle = '#0d0824'; rr(214, 20, 130, 150, 12); ctx.fillStyle = '#3a2466'; ctx.fillRect(232, 58, 94, 90); ctx.beginPath(); ctx.arc(279, 58, 47, Math.PI, 0); ctx.fill(); line(2, '#0d0824', 279, 12, 279, 148); ctx.fillStyle = '#ffd45a'; circ(271, 100, 3); circ(287, 100, 3); ctx.save(); ctx.translate(279, 100); ctx.rotate(Math.sin(clock * 1.5) * 0.05); ctx.fillStyle = '#fff3d6'; rr(-36, -34, 72, 22, 4); ctx.font = '800 14px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5a3a8a'; ctx.fillText('おやすみ中', 0, -18); ctx.restore(); trio(60, 150); },
  k2(t) { drawBG('king'); ground('#1d1238', '#a26be0'); ctx.save(); ctx.translate(290, 150); ctx.scale(1.9, 1.9); kingBoss('idle', -1); ctx.restore(); ctx.font = '700 8px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif'; bubbleSay(178, 52, 'はいってくるなー…（小声）'); trio(30, 150); },
  e1(t) { drawBG('king', 0, { dawn: 0 }); ground('#1d1238', '#a26be0'); papa(260, 150, t > 1.4 ? 'tired' : 'shock'); const u = Math.min(1, t / 1.4); ctx.save(); ctx.translate(260 + u * 62, 150); ctx.rotate(u * 0.5); ctx.globalAlpha = 1 - u * 0.15; ctx.scale(1.3, 1.3 - u * 1.02); if (u < 1) kingBoss('idle', -1); else { ctx.fillStyle = '#170d2e'; ctx.beginPath(); ctx.ellipse(0, -10, 34, 22, 0, 0, TAU); ctx.fill(); } ctx.restore(); ctx.globalAlpha = 1; trio(60, 150); if (t > 1.6) bubbleSay(108, 84, 'えっ'); },
  e2(t) { drawBG('king', 0, { dawn: 0 }); ground('#1d1238', '#a26be0'); cradle(320, 150, false); txt('すぅ…', 344, 92 + Math.sin(clock * 2) * 3, 11, 'center', '#cfe9ff'); papa(228, 150, 'tired'); trio(50, 150); },
  e3(t) { const l = Math.min(1, t / 3.5); drawBG('park', 60, { lit: l }); shadeAll(0.3 * (1 - l)); ground('#2b2466', '#7ddc8a'); trio(40, 150, 2); papa(236, 150, 'tired'); cradle(326, 150, false); for (let i = 0; i < 6; i++) { const u = (t * 0.35 + i / 6) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); txt('♪', 90 + i * 16 + u * 100, 100 - u * 50 + Math.sin(i + clock * 2) * 6, 13, 'center', RAINBOW[i % 5]); } ctx.globalAlpha = 1; },
  e4(t) { drawBG('park', 60); const u = Math.min(1, t / 1.5); if (story && !story.boom && t > 0.15) { story.boom = true; sfx.quake(); sfx.boom(); flashOn(0.9); shk(8); } boomAt(120, 60, 76, u, '#ff8fb1'); boomAt(250, 48, 92, Math.max(0, Math.min(1, u * 1.1 - 0.1)), '#ffe27a'); boomAt(340, 74, 60, Math.max(0, u - 0.05), '#9be15d'); ground('#2b2466', '#7ddc8a'); trio(40, 150); papa(236, 150, 'shock'); cradle(326, 150, false); if (t > 1) bubbleSay(82, 84, 'あっ'); },
  e5(t) { drawBG('park', clock * 5); [0, 1, 2].forEach(i => { const u = (clock * 0.5 + i / 3) % 1; boomAt(70 + i * 120, 50 + i % 2 * 18, 48, u, RAINBOW[(i + Math.floor(clock * 0.5 + i / 3)) % 5]); }); ground('#2b2466', '#7ddc8a'); trio(40, 150, 7); papa(236, 150, 'shock'); cradle(326, 150, true); bubbleSay(322, 82, 'きゃっきゃっ'); },
  e6(t) { drawBG('park', clock * 5); [0, 1].forEach(i => { const u = (clock * 0.4 + i / 2) % 1; boomAt(100 + i * 180, 44, 46, u, RAINBOW[(i * 2 + Math.floor(clock * 0.4 + i / 2)) % 5]); }); ground('#2b2466', '#7ddc8a'); trio(26, 150, 6); papa(250, 150, 'sleep'); cradle(338, 150, true); for (let i = 0; i < 3; i++) { const u = (clock * 0.45 + i / 3) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); txt(i % 2 ? 'グォォ' : 'ンガー', 178 - u * 30, 120 - u * 62, 12 + u * 12, 'center', '#ffe27a'); } ctx.globalAlpha = 1; },
};
function mirror(x) { ctx.fillStyle = '#ffd45a'; oval(x, 84, 50, 70); ctx.fillStyle = '#4b4a86'; oval(x, 84, 43, 63); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.save(); ctx.translate(x - 14, 60); ctx.rotate(0.5); ctx.fillRect(-4, -30, 8, 70); ctx.fillRect(9, -30, 3, 70); ctx.restore(); }
function drawScene() {
  if (!story) return; const s = story; box('#0b1026', 0, 0, VW, VH); ctx.save(); ctx.translate(OX, -20); bgX = -OX; if (shake > 0) ctx.translate(Math.sin(clock * 91) * shake * 0.7, Math.cos(clock * 77) * shake * 0.6);
  SCENE[s.list[s.i][0]](s.t); bgX = 0; ctx.restore(); const a = Math.max(0, 1 - s.t * 3); if (a) shadeAll(a); if (flash > 0) { ctx.globalAlpha = Math.min(0.85, flash); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}

// ---------- 画面の切り替え ----------
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
// 題名は1文字ずつはずむ
function logo(s) { const h = el('h1'); h.setAttribute('aria-label', s); [...s].forEach((ch, i) => { const a = el('span', null, 'l'), b = el('i', ch); a.style.setProperty('--i', i); a.setAttribute('aria-hidden', 'true'); a.append(b); h.append(a); }); return h; }
function subBtn(label, fn) { const b = el('button', label, 'sub'); b.type = 'button'; b.addEventListener('click', fn); return b; }
function setPanel(nodes, label, act, subs) {
  const go = el('button', label);
  go.id = 'go'; go.addEventListener('click', act);
  const row = el('div', null, 'btnrow');
  row.append(...subs, go, el('span', 'ver.' + VER, 'ver'));   // 版の番号（読み込み直せたかの目印）
  panel.className = ''; overlay.className = '';
  panel.replaceChildren(...nodes, row);
}
function charRow() {
  const row = el('div', null, 'chars');
  CHARS.forEach((ch, i) => row.append(charButton(ch, i)));
  return row;
}
function nameBox() {
  const wrap = el('label', 'なまえ', 'namebox');
  const inp = document.createElement('input');
  inp.id = 'pname'; inp.type = 'text'; inp.maxLength = 8; inp.autocomplete = 'off'; inp.placeholder = 'いれてね';
  inp.value = playerName;
  inp.addEventListener('input', () => {
    playerName = inp.value.trim().slice(0, 8);
    if (playerName) inp.classList.remove('need');
    try { localStorage.setItem(NAME_KEY, playerName); } catch (e) { /* 保存できなくても使える */ }
    if (state === 'title') { stageInfo(); }
  });
  wrap.append(inp);
  return wrap;
}
const fmt = v => v.toLocaleString('ja-JP');
function stageRow() {   // ステージえらび
  const row = el('div', null, 'stages');
  WORLD.STAGES.forEach((s, i) => {
    const open = i < sv.open, b = el('button', null, 'st t-' + s.theme + (i === sel ? ' on' : '') + (open ? '' : ' lock')); b.type = 'button';
    b.append(el('b', open ? String(i + 1) : '🔒'), el('span', open ? s.name : '？？？')); b.setAttribute('aria-label', 'ステージ' + (i + 1) + (open ? ' ' + s.name : '（まだ開いていません）'));
    b.addEventListener('click', () => { if (!open) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } sel = i; row.childNodes.forEach((x, k) => x.classList.toggle('on', k === i)); stageInfo(); AOSHOW.theme(s.theme); });
    row.append(b);
  });
  return row;
}
function stageInfo() {
  const p = $('stinfo'); if (!p) return; const r = recOf(myName()), b = r.s[sel] || 0;
  p.textContent = 'ステージ' + (sel + 1) + '　' + (b ? '最高 ' + fmt(b) + ' 点　金 ' + (r.g[sel] || 0) + '/3' : 'まだ記録なし') + '　合計 ' + fmt(sum(r.s)) + ' 点';
}
function showTitle() {
  AOTALK.stop(); partyOff();
  state = 'title'; stage.classList.remove('play'); story = null; S = null; sel = Math.min(sel, sv.open - 1); setSong('park');
  const row = el('div', null, 'row2');
  row.append(charRow(), nameBox());
  const top = el('p', topLineText(), 'small tight'), info = el('p', '', 'small tight');
  top.id = 'topline'; info.id = 'stinfo';
  setPanel([logo('あおりんごナイトラン'), stageRow(), info, row, top], 'スタート', () => start(), [subBtn('ランキング', showRank), subBtn('おはなし', () => { initAudio(); startMusic(); showStory(sel, () => (sel === 5 && sv.end ? showStory(6, showTitle) : showTitle())); })]);
  panel.classList.add('ttl'); panel.append(AORINGO.links('run')); stageInfo();
  const bg = subBtn('', () => setSound(soundMode === 0 ? 1 : 0)); bg.id = 'bgm'; panel.querySelector('button.sub').before(bg); bgmLabel();   // スタート前にBGMを入り切りする
  if (db || homeApi) dbRefreshSoon();
  showOn(); if (!opened) opening();
}
// はじめて開いた時だけ：花火と題名を見せてから、メニューを出す（さわるとすぐ出る）
let opened = false, openT = 0;
function opening() {
  opened = true; if (calm) return; panel.classList.add('op'); AOSHOW.opening(4.2); openT = setTimeout(openDone, 4200);
}
function openDone() {   // さわった指が、出てきたボタンまで押してしまわないように、少しだけ待つ
  clearTimeout(openT); AOSHOW.opening(0); if (!panel.classList.contains('op')) return;
  panel.classList.replace('op', 'hold'); setTimeout(() => panel.classList.remove('hold'), 380);
}
function showOn() {
  document.body.classList.add('ttl'); showSize(); AOSHOW.theme(WORLD.STAGES[sel].theme); AOSHOW.lead(charIdx);
  AOSHOW.start({ bang: size => { if (AORINGO.isOpen()) return; const v = Math.min(0.03, size / 2600); beep(150 + Math.random() * 40, 46, 0.32, 'triangle', v * 1.6); beep(1500 + Math.random() * 900, 500, 0.12, 'triangle', v * 0.22, 0.05); },
    hero: (c, i, s) => { const keep = ctx; ctx = c; try { drawChar(CHARS[i], s, true); } finally { ctx = keep; } } });
}
if (window.ResizeObserver) new ResizeObserver(() => { if (state === 'title' && AOSHOW.on) showSize(); }).observe(panel);   // 順位の行などがあとから出たら、地面の高さを合わせ直す
function showOff() { openDone(); AOSHOW.stop(); document.body.classList.remove('ttl'); }
document.addEventListener('pointerdown', e => {
  if (state !== 'title' || AORINGO.isOpen() || $('guide').className) return;
  if (panel.classList.contains('op')) { openDone(); initAudio(); startMusic(); return; }
  if (!e.target.closest('button,input,label,a')) { initAudio(); startMusic(); AOSHOW.tap(e.clientX, e.clientY); }
});
function showResult() {
  shown = true;
  const r = result, t = Math.floor(S.time), ts = Math.floor(t / 60) + '分' + String(t % 60).padStart(2, '0') + '秒', n = S.n, last = n === WORLD.STAGES.length - 1;
  const big = el('p', fmt(S.score) + ' 点', 'big');
  big.append(el('span', r.isNew ? '最高記録！' : '最高 ' + fmt(r.best) + ' 点'));
  const nodes = [
    el('h2', r.win ? (last ? '全ステージクリア！' : 'ステージ' + (n + 1) + ' クリア！') : 'ゲームオーバー'), big,
    el('p', 'りんご ' + S.apples + '/' + S.total + '　金のりんご ' + S.golds + '/3　タイム ' + ts, 'small tight'),
  ];
  if (r.win) nodes.push(el('p', '速さ +' + fmt(r.time) + '　ハート +' + fmt(r.heart) + (r.all ? '　りんご全部 +' + fmt(r.all) : ''), 'small tight'));
  if (r.opened) nodes.push(el('p', 'ステージ' + (n + 2) + '「' + WORLD.STAGES[n + 1].name + '」が開きました！', 'tight newst'));
  const rl = el('p', '全ステージ合計 ' + fmt(r.total) + ' 点', 'small tight'), rk = el('span', rankLineText()); rk.id = 'rankline'; rl.append('　', rk); nodes.push(rl);
  const again = () => { if (needName()) return; play(n); }, subs = [subBtn('ステージえらび', () => { sel = r.opened ? n + 1 : n; showTitle(); })];
  if (!r.win && S.ck >= 0) {   // とちゅうの旗から続ける（点は0から。ステージは開く）
    const from = { ...S.spawn, id: S.ck }, time = S.time; subs.push(subBtn('最初から', again)); setPanel(nodes, '旗からつづける', () => { initAudio(); go2(n, from, time); }, subs);
  } else if (r.win && !last) { subs.push(subBtn('もう一回', again)); setPanel(nodes, 'つぎのステージへ', () => { sel = n + 1; start(); }, subs); }
  else setPanel(nodes, 'もう一回', again, subs);
  if (!r.win) panel.insertBefore(AOTALK.mini(AOSERIFU.runOver(charIdx)), panel.children[2]);
  panel.classList.add('res'); panel.append(AORINGO.links('run'));
  if (r.win) { panel.classList.add('hold'); setTimeout(() => panel.classList.remove('hold'), 380); }   // おしゃべりを送った指が、ボタンまで押してしまわないように
}
// iPhone 用の案内：ホーム画面に置くと、上下のバーが消えて画面いっぱいになる
function showGuide() {
  pause(); const g = $('guide'), r = recOf(playerName), ol = el('ol');
  try { history.replaceState(null, '', '#t=' + encodeURIComponent(JSON.stringify({ n: playerName, c: CHARS[charIdx].id, o: sv.open, e: sv.end ? 1 : 0, s: r.s, g: r.g }))); } catch (e) { /* 引き継げなくても開ける */ }
  for (const t of ['Safariの共有ボタン（四角に上向きの矢印）を押します。見えない時は「…」の中にあります。', '「ホーム画面に追加」をえらび、「追加」を押します。', 'ホーム画面にできた青りんごの絵から開いて、スマホを横向きにします。']) ol.append(el('li', t));
  const b = el('button', 'とじる'); b.type = 'button'; b.addEventListener('click', () => { g.className = ''; });
  const box = el('div'); box.append(el('h2', 'iPhoneで画面いっぱいに遊ぶには'), ol, el('p', '名前とクリアしたステージは、そのまま引きつぎます。'), b); g.replaceChildren(box); g.className = 'on';
}
function needName() {   // 順位表で見分けがつくように、名前を入れてもらう
  if (!homeApi || playerName) return false;
  const inp = $('pname'); if (inp) { inp.classList.add('need'); inp.focus(); return true; } return false;
}
function start() {
  if (needName()) return;
  initAudio(); startMusic(); const n = sel;
  if (!sv.seen[n]) showStory(n, () => { sv.seen[n] = 1; writeSave(); play(n); }); else play(n);
}
function play(n) { initAudio(); startMusic(); go2(n); }
function go2(n, from, time) { partyOff(); begin(n, from, time); state = 'play'; panel.className = ''; overlay.className = 'hide'; stage.classList.add('play'); }
function pause() {
  if (state !== 'play' || S.state !== 'play' || S.dead >= 0) return; state = 'pause';
  setPanel([el('h2', 'ひとやすみ'), el('p', 'ステージ' + (S.n + 1) + '「' + WORLD.STAGES[S.n].name + '」', 'small tight')], 'つづける', () => { state = 'play'; overlay.className = 'hide'; jumpQueued = false; }, [subBtn('やめてタイトルへ', () => { sel = S.n; showTitle(); }), subBtn('最初から', () => play(S.n))]);
}
$('pause').addEventListener('click', () => { initAudio(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- まわす ----------
let last = 0, accu = 0;
function fxStep(d) {
  clock += d; if (story) story.t += d;
  if (state === 'pause') return;
  shake = Math.max(0, shake - d * 22 - shake * d * 3); flash = Math.max(0, flash - d * 2.6); squash *= Math.exp(-d * 11); iris = Math.min(1, iris + d * 1.9);
  if (banner && (banner.t += d) > banner.d) banner = null;
  if (S) waveT += d * (S.wind || 0) * 1.3;
  for (const p of parts) { p.life -= d; p.x += p.vx * d; p.y += p.vy * d; p.vy += (p.g || 0) * d; } parts = parts.filter(p => p.life > 0);
  for (const p of popups) p.t += d; popups = popups.filter(p => p.t < 0.9);
  for (const b of bumps) b.t += d; bumps = bumps.filter(b => b.t < 0.18);
  if (S && S.h.star > 0 && state === 'play') { const h = S.h; ghost.push([h.x + h.w / 2, h.y + h.h, h.face]); if (ghost.length > 9) ghost.shift(); if (Math.random() < 0.4) puff(h.x + h.w / 2, h.y + h.h / 2, RAINBOW[Math.floor(Math.random() * 5)], 1, 30, { g: 20 }); } else if (ghost.length) ghost = [];
  if (S && S.dead >= 0 && S.dead < 1.6 && Math.random() < d * 9) { const b = S.boss, x = b.x + (Math.random() - 0.5) * 60, y = b.y + (Math.random() - 0.5) * 50; puff(x, y, RAINBOW, 12, 110, { life: 0.6 }); ring(x, y, '#fff', 26); sfx.boom(); shk(5); }
  if (state === 'clear' || state === 'over') {
    endT += d; if (state === 'clear') { fwT -= d; if (fwT <= 0 && endT < 6 && !partyOn) { fwT = 0.32; firework(); } }
    if (!shown && endT > (state === 'clear' ? 1.7 : 1.1)) { shown = true; const mine = S, chat = () => AOTALK.play({ lines: result.first ? AOSERIFU.run(mine.n) : [AOSERIFU.runAgain(charIdx)], sky: mine.n === 5 ? 'park' : WORLD.STAGES[mine.n].theme, snd: (f, d, v, delay, type, to) => beep(f, to || f, d, type || 'sine', v, delay || 0), done: () => { if (S === mine && state === 'clear') showResult(); } });
      if (state === 'clear' && S.n === WORLD.STAGES.length - 1) showStory(6, () => { S = mine; state = 'clear'; endT = 9; celebrate(chat); }); else if (state === 'clear') celebrate(chat); else showResult(); }
  }
}
function tick() {
  for (const k in input) input[k] = kb[k] || tc[k];
  input.press = jumpQueued; jumpQueued = false;
  WORLD.step(input); const l = S.ev; S.ev = []; for (const e of l) onEvent(e);
}
function frame(ts) {
  const now = ts / 1000; let d = now - last; last = now;
  if (d > 0.1) d = 0.1;
  if (window.__freeze) { requestAnimationFrame(frame); return; }
  accu += d;
  while (accu >= STEP) { if (state === 'play') tick(); accu -= STEP; }
  if (state !== 'title' && AOSHOW.on && !partyOn) showOff();
  fxStep(d); render(); AOSHOW.step(d);
  requestAnimationFrame(frame);
}
AOSHOW.attach($('show')); resize(); loadSave(); sel = Math.min(sv.open, WORLD.STAGES.length) - 1; showTitle();
requestAnimationFrame(frame);
// 画面が作り直された時に、打ちかけの名前と選んだ主人公を戻す（使える時だけ）
try {
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ name: playerName, char: charIdx }));
  if (hot && hot.ready) hot.ready(d => {
    if (!d) return;
    if (typeof d.name === 'string' && !playerName) playerName = d.name.slice(0, 8);
    if (d.char >= 0 && d.char < CHARS.length) charIdx = d.char;
    if (state === 'title') showTitle();
  });
} catch (e) { /* なくても動く */ }

// 動作確認用（手元で試す時だけ。公開ページには出さない）
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__game = {
  get S() { return S; }, get state() { return state; }, get sv() { return sv; }, get result() { return result; }, SONGS, STORY,
  begin(n, from) { go2(n, from); },
  story(k, i) { showStory(k, showTitle); for (let j = 0; j < i; j++) { story.i++; storyPage(); } story.t = 3; },
  // 自動の遊び手の動き（tools/solve.js の書き出し）を画面で再生する。to=何コマ目まで
  replay(d, to) {
    go2(d.n); let c = 0; const lim = to || 1e9;
    for (const a of d.seq) for (let i = 0; i < d.ticks && c < lim && state === 'play'; i++, c++) { WORLD.step({ left: a[0] < 0, right: a[0] > 0, run: !!a[1], jump: a[2] > 0, press: a[2] === 2 && i === 0 }); const l = S.ev; S.ev = []; for (const e of l) onEvent(e); if (c % 2 === 0) fxStep(1 / 60); }
    return { c, state, x: S.h.x, score: S.score, hearts: S.hearts };
  },
  fx(d) { fxStep(d); }, render,
  get party() { return { on: partyOn, wait: !!partyDone }; }, win(n, golds, first) { go2(n); if (first) delete recOf(myName()).s[n]; S.golds = golds; S.score = 30000; S.apples = 40; S.state = 'clear'; endGame(true); },
  set(k, v) { kb[k] = v; if (k === 'jump' && v) jumpQueued = true; },
  get music() { return { running: !!mTimer, step: mStep, song: song.key, ctx: ac && ac.state, gain: band && band.main.gain.value }; },
  async renderSong(k) {
    const s = SONGS[k || 'park'], sr = 44100, oc = new OfflineAudioContext(1, Math.ceil(sr * (s.len * s.e8 + 0.5)), sr), b = makeBand(oc, oc.destination);
    b.main.gain.value = 0.9;
    for (let i = 0; i < s.len; i++) songStep(b, i, 0.05 + i * s.e8, s);
    const d = (await oc.startRendering()).getChannelData(0);
    let peak = 0, sq = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sq += a * a; }
    return { song: s.key, seconds: +(d.length / sr).toFixed(1), peak: +peak.toFixed(3), rms: +Math.sqrt(sq / d.length).toFixed(3) };
  },
};
})();

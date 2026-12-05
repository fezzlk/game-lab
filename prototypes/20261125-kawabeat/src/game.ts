import { P, VIEW_W, VIEW_H } from './params';
import { Round, type DiscardResult, type Grade, type Status } from './round';
import { discardPoints, keepsCombo, pointsDelta } from './score';
import { HONOR_KANJI, SUIT_KANJI, isRedId, numOf, suitOf, tileName, toCounts, typeOf, typesOf } from './tiles';
import { scoreText } from './yaku';
import { evaluateDiscards, shanten } from './shanten';
import type { Input } from './input';
import type { Sfx, Layers } from './audio';

export type State = 'title' | 'intro' | 'play' | 'ending' | 'result';

const FONT = 'system-ui, "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif';
const SUIT_COLOR = ['#c0392b', '#1f6fb5', '#1e8449'];
/** 字牌の色：東南西北＝黒、白＝枠だけ、發＝緑、中＝赤 */
const HONOR_COLOR = ['#222', '#222', '#222', '#222', '#3a6fb0', '#1e8449', '#c0392b'];
const RED_FIVE = '#e0301e';

// --- レイアウト（論理解像度 960×540） ---
const TILE_W = 56, TILE_H = 78, TILE_STEP = 58;
const HAND_X = 48, HAND_Y = 400, DRAWN_X = HAND_X + 13 * TILE_STEP + 24;
const RIVER_W = 28, RIVER_H = 38, RIVER_COLS = 14;
const BAR_X = 64, BAR_W = 832, BAR_Y = 246;
const handX = (i: number): number => (i < 13 ? HAND_X + i * TILE_STEP : DRAWN_X);
/** リーチボタン（聴牌のときだけ出す） */
const RIICHI_BTN = { x: 812, y: 300, w: 124, h: 52 };

interface Popup { x: number; y: number; text: string; color: string; age: number }
interface Confetti { x: number; y: number; vx: number; vy: number; c: string; r: number; a: number }

const GRADE_TEXT: Record<Grade, [string, string]> = {
  best: ['◎ 最善！', '#ffe27a'],
  good: ['○ いい手', '#9be28a'],
  ok: ['△ 遠回り', '#cfd6e6'],
  bad: ['× シャンテンが戻った', '#ff8f8f'],
  safe: ['🛡 安全を選んだ', '#8fd3ff'],
};

export class Game {
  state: State = 'title';
  round!: Round;
  /** 局の頭からのフレーム数（拍の基準） */
  frame = 0;
  turnStart = 0;
  /** 次の拍で切る牌（14枚中の位置）。ない間は null */
  queued: number | null = null;
  cursor = 13;
  last: DiscardResult | null = null;
  lastFrame = -999;
  combo = 0;
  /** 局の練習点（牌効率の練習。点棒とは別） */
  practice = 0;
  /** 練習点の合計 */
  practiceTotal = 0;
  /** 持ち点（実際の点棒） */
  points = P.startPoints;
  /** 持ち点の最高 */
  best = P.startPoints;
  roundNo = 0;
  /** 局の点棒の収支 */
  roundScore = 0;
  /** リーチボタンを押して、リーチする打牌を選んでいるところ */
  riichiArmed = false;
  stats = { discards: 0, best: 0, quick: 0, risky: 0, timeouts: 0, riichiDiscards: 0 };
  handShanten = 8;
  endFrame = 0;
  shake = 0;
  riichiFlash = 0;
  popups: Popup[] = [];
  confetti: Confetti[] = [];
  private fixedSeed: number | null = null;
  private beatIndex = 0;
  private lastHover = '';
  /** 結果画面に入ってからのフレーム（連打で結果を飛ばさないための入力ロック用） */
  resultFrames = 0;

  constructor(private input: Input, private sfx: Sfx) {
    const q = new URLSearchParams(location.search).get('seed');
    if (q !== null) this.fixedSeed = Number(q) || 1;
    try { this.best = Number(localStorage.getItem('kawabeat.bestPoints') ?? '0') || P.startPoints; } catch { /* 無視 */ }
  }

  /** 1拍のフレーム数 */
  get fpb(): number { return Math.round(3600 / P.bpm); }
  get tiles14(): number[] { return this.round.tiles14(); }
  /** いまのツモからの経過フレーム */
  get sinceTurn(): number { return this.frame - this.turnStart; }

  // ---------------------------------------------------------------- 進行

  /** 新しい局を始める（配牌を見せるカウントインから） */
  startRound(seed?: number): void {
    const s = seed ?? (this.fixedSeed !== null ? this.fixedSeed + this.roundNo : Math.floor(Math.random() * 1e9));
    this.round = new Round(s);
    this.roundNo++;
    this.frame = 0;
    this.beatIndex = 0;
    this.queued = null;
    this.cursor = 13;
    this.last = null;
    this.lastFrame = -999;
    this.combo = 0;
    this.practice = 0;
    this.stats = { discards: 0, best: 0, quick: 0, risky: 0, timeouts: 0, riichiDiscards: 0 };
    this.popups = [];
    this.confetti = [];
    this.handShanten = shanten(toCounts(typesOf(this.round.hand)));
    this.riichiArmed = false;
    this.sfx.start();
    this.state = P.introBeats > 0 ? 'intro' : 'play';
    this.turnStart = P.introBeats * this.fpb;
  }

  /** 次の拍で切る牌を決める（拍が来るまでは何度でも変えられる） */
  queue(index: number): void {
    if (this.state !== 'play' || this.round.myRiichi) return; // リーチ後は自動でツモ切り
    const n = this.tiles14.length;
    if (index < 0 || index >= n) return;
    if (this.riichiArmed && !this.round.riichiOptions().includes(index)) return; // 聴牌が崩れる牌ではリーチできない
    this.cursor = index;
    this.queued = index;
  }

  /** 牌効率の最善の打牌の位置（14枚中）。自動操作での確認用（`?autotest`） */
  bestDiscardIndex(): number {
    const t = this.round.types14();
    return t.indexOf(evaluateDiscards(t, this.round.unseen())[0].tile);
  }

  /** リーチボタン：押すとリーチする打牌を選ぶ状態になる（もう一度押すと取り消し） */
  toggleRiichi(): void {
    if (this.state !== 'play' || this.round.riichiOptions().length === 0) return;
    this.riichiArmed = !this.riichiArmed;
    if (this.riichiArmed && this.queued !== null && !this.round.riichiOptions().includes(this.queued)) this.queued = null;
  }

  private layers(): Layers {
    const r = this.round;
    return { bass: this.handShanten <= 2, pad: this.handShanten <= 1, lead: this.handShanten <= 0, tension: r.riichi };
  }

  private onBeatFrame(): void {
    if (this.frame % this.fpb !== 0) return;
    if (this.state === 'intro' || this.state === 'play' || this.state === 'ending') {
      const l: Layers = this.state === 'ending' ? { bass: false, pad: false, lead: false, tension: false } : this.layers();
      this.sfx.beat(this.beatIndex++, this.fpb / 60, l);
    }
  }

  update(): void {
    const { taps, keys } = this.input;
    this.shake = Math.max(0, this.shake - 1);
    this.riichiFlash = Math.max(0, this.riichiFlash - 1);
    for (const p of this.popups) p.age++;
    this.popups = this.popups.filter((p) => p.age < 60);
    for (const c of this.confetti) { c.x += c.vx; c.y += c.vy; c.vy += 0.15; c.a += 0.1; }
    this.confetti = this.confetti.filter((c) => c.y < VIEW_H + 20);
    if (keys.includes('KeyM')) this.sfx.toggleMute();

    switch (this.state) {
      case 'title': this.frame++; this.updateTitle(taps, keys); break;
      case 'intro':
        this.onBeatFrame();
        this.frame++;
        if (this.frame >= P.introBeats * this.fpb) { this.state = 'play'; this.turnStart = this.frame; }
        break;
      case 'play': this.updatePlay(taps, keys); break;
      case 'ending':
        this.onBeatFrame();
        this.frame++;
        // 20F たったらタップで結果へ進める（自動でも 90F で進む）
        if (this.frame - this.endFrame > 90 || (this.frame - this.endFrame > 20 && (taps.length > 0 || keys.includes('Space')))) {
          this.state = 'result'; this.resultFrames = 0;
        }
        break;
      case 'result':
        this.frame++;
        this.resultFrames++;
        if (this.resultFrames > 20 && (taps.length > 0 || keys.some((k) => k === 'Space' || k === 'Enter'))) this.startRound();
        break;
    }
  }

  private updateTitle(taps: { x: number; y: number }[], keys: string[]): void {
    for (const k of keys) {
      if (k === 'Digit1') P.beatsPerTurn = 4;
      if (k === 'Digit2') P.beatsPerTurn = 8;
      if (k === 'Space' || k === 'Enter') { this.startRound(); return; }
    }
    for (const t of taps) {
      if (inRect(t, MODE_BTN[0])) P.beatsPerTurn = 4;
      else if (inRect(t, MODE_BTN[1])) P.beatsPerTurn = 8;
      else { this.startRound(); return; }
    }
  }

  private updatePlay(taps: { x: number; y: number }[], keys: string[]): void {
    const n = this.tiles14.length;
    for (const k of keys) {
      if (k === 'ArrowLeft') this.cursor = (this.cursor + n - 1) % n;
      else if (k === 'ArrowRight') this.cursor = (this.cursor + 1) % n;
      else if (k === 'Space' || k === 'Enter' || k === 'ArrowDown' || k === 'KeyZ') this.queue(this.cursor);
      else if (k === 'ArrowUp' || k === 'Escape') { this.queued = null; this.riichiArmed = false; }
      else if (k === 'KeyR') this.toggleRiichi();
    }
    for (const t of taps) {
      if (inRect(t, RIICHI_BTN) && this.round.riichiOptions().length > 0) { this.toggleRiichi(); continue; }
      const i = this.tileAt(t.x, t.y);
      if (i >= 0) this.queue(i);
    }
    // マウスが動いたときだけ、カーソルをマウスの下の牌に合わせる（キー操作を上書きしない）
    const h = this.input.hover;
    const hk = h ? `${h.x},${h.y}` : '';
    if (h && hk !== this.lastHover && taps.length === 0) { const i = this.tileAt(h.x, h.y); if (i >= 0) this.cursor = i; }
    this.lastHover = hk;

    this.onBeatFrame();
    this.frame++;
    const since = this.sinceTurn;
    if (since > 0 && since % this.fpb === 0) {
      const k = since / this.fpb;
      if (this.round.myRiichi) this.discardNow(n - 1, true, k, true); // リーチ後：次の拍でツモ切り
      else if (this.queued !== null) this.discardNow(this.queued, false, k);
      else if (k >= P.beatsPerTurn) this.discardNow(n - 1, true, k);
    }
  }

  /** 手牌の位置（0〜13）を画面座標から求める。なければ -1 */
  tileAt(x: number, y: number): number {
    if (y < HAND_Y - 40 || y > HAND_Y + TILE_H + 30) return -1;
    const n = this.tiles14.length;
    for (let i = 0; i < n; i++) {
      const hx = handX(i);
      if (x >= hx - 1 && x < hx + TILE_STEP - 1) return i;
    }
    return -1;
  }

  private discardNow(index: number, auto: boolean, k: number, riichiTsumogiri = false): void {
    const r = this.round;
    const wasRiichi = r.riichi;
    const tile = typeOf(this.tiles14[index]);
    const declare = !auto && this.riichiArmed && r.riichiOptions().includes(index);
    const res = r.discard(index, auto, declare);
    this.riichiArmed = false;
    if (declare) {
      this.popups.push({ x: 700, y: 280, text: 'リーチ！', color: '#ff8f8f', age: 0 });
      this.sfx.riichi();
      this.shake = 8;
    }
    this.last = res;
    this.lastFrame = this.frame;
    this.queued = null;
    this.stats.discards++;
    if (res.grade === 'best') this.stats.best++;
    if (auto && !riichiTsumogiri) this.stats.timeouts++;
    if (wasRiichi) {
      this.stats.riichiDiscards++;
      if (res.danger === 'risky') this.stats.risky++;
    }
    const quick = !auto && k <= P.quickBeats;
    if (quick && res.grade !== 'bad') this.stats.quick++;
    // リーチ後のツモ切りは採点しない（コンボはそのまま）
    const pts = riichiTsumogiri ? 0 : discardPoints(res.grade, quick, this.combo);
    this.practice += pts;
    if (!riichiTsumogiri) this.combo = keepsCombo(res.grade, auto) ? this.combo + 1 : 0;
    const slot = r.river.length - 1;
    const px = 520 + (slot % RIVER_COLS) * (RIVER_W + 1) + RIVER_W / 2;
    const py = 108 + Math.floor(slot / RIVER_COLS) * (RIVER_H + 4);
    if (pts > 0) this.popups.push({ x: px, y: py, text: `+${pts}`, color: GRADE_TEXT[res.grade][1], age: 0 });
    if (auto && !riichiTsumogiri) this.sfx.timeout(); else this.sfx.discard(tile, res.grade);

    if (!wasRiichi && r.riichi) {
      this.riichiFlash = 60;
      this.shake = 12;
      this.sfx.riichi();
    }
    if (r.status === 'playing') {
      this.turnStart = this.frame;
      this.cursor = Math.min(this.cursor, this.tiles14.length - 1); // 前回の位置を引き継ぐ
      this.handShanten = shanten(toCounts(typesOf(r.hand)));
    } else {
      this.finish(r.status);
    }
  }

  private finish(status: Exclude<Status, 'playing'>): void {
    const r = this.round;
    this.state = 'ending';
    this.endFrame = this.frame;
    this.roundScore = pointsDelta({ status, result: r.result, tenpai: r.isTenpai(), myRiichi: r.myRiichi });
    this.points += this.roundScore;
    // 放銃は自分の選択ミスなので、その局の練習点も失う
    if (status === 'dealtIn') this.practice = 0;
    this.practiceTotal += this.practice;
    if (this.points > this.best) {
      this.best = this.points;
      try { localStorage.setItem('kawabeat.bestPoints', String(this.best)); } catch { /* 無視 */ }
    }
    if (status === 'win') {
      this.sfx.win();
      const colors = ['#ffe27a', '#ff8f8f', '#8fd3ff', '#9be28a', '#ffffff'];
      for (let i = 0; i < 90; i++) {
        this.confetti.push({
          x: 480 + (Math.random() - 0.5) * 200, y: 300, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 8,
          c: colors[i % colors.length], r: 4 + Math.random() * 4, a: Math.random() * 6,
        });
      }
    } else if (status === 'draw') this.sfx.draw();
    else { this.sfx.lose(); this.shake = 24; }
  }

  // ---------------------------------------------------------------- 描画

  draw(g: CanvasRenderingContext2D): void {
    g.save();
    if (this.shake > 0) g.translate((Math.random() - 0.5) * this.shake * 0.8, (Math.random() - 0.5) * this.shake * 0.8);
    this.drawTable(g);
    if (this.state === 'title') this.drawTitle(g);
    else {
      this.drawHud(g);
      this.drawRivers(g);
      this.drawBeatBar(g);
      if (this.state !== 'result') { this.drawFeedback(g); this.drawHand(g); }
      if (this.state === 'intro') this.drawIntro(g);
      if (this.state === 'ending' || this.state === 'result') this.drawBanner(g);
      if (this.state === 'result') this.drawResult(g);
    }
    for (const p of this.popups) {
      g.globalAlpha = 1 - p.age / 60;
      text(g, p.text, p.x, p.y - p.age * 0.8, 20, p.color, 'center', 800);
    }
    g.globalAlpha = 1;
    for (const c of this.confetti) {
      g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.fillStyle = c.c; g.fillRect(-c.r, -c.r / 2, c.r * 2, c.r); g.restore();
    }
    if (this.riichiFlash > 0) {
      g.fillStyle = `rgba(200,30,30,${(this.riichiFlash / 60) * 0.35})`;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    g.restore();
  }

  private drawTable(g: CanvasRenderingContext2D): void {
    const riichi = this.state !== 'title' && this.round?.riichi;
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, riichi ? '#3b1d27' : '#0f4a38');
    grad.addColorStop(1, riichi ? '#1f1017' : '#082a21');
    g.fillStyle = grad;
    g.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    // 拍に合わせた背景の脈動
    const ph = (this.frame % this.fpb) / this.fpb;
    g.fillStyle = `rgba(255,255,255,${0.05 * (1 - ph)})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  private drawHud(g: CanvasRenderingContext2D): void {
    const r = this.round;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, VIEW_W, 40);
    text(g, `第${this.roundNo}局`, 20, 27, 18, '#e8f3ee', 'left', 700);
    text(g, `残りツモ ${r.turnsLeft()}`, 130, 27, 18, '#e8f3ee', 'left', 700);
    text(g, this.combo >= 2 ? `${this.combo} コンボ  ×${(1 + Math.min(P.comboMax, this.combo * P.comboStep)).toFixed(1)}` : '', 330, 27, 18, '#ffe27a', 'left', 800);
    text(g, `練習点 ${this.practice}`, 540, 27, 16, '#cfe8dc', 'left', 600);
    // ドラ表示牌
    text(g, 'ドラ表示', 650, 27, 13, '#cfe8dc', 'left', 600);
    drawTile(g, r.doraIndicator, 712, 6, 22, 30, {});
    text(g, `持ち点 ${this.points.toLocaleString()}`, VIEW_W - 20, 27, 20, '#ffffff', 'right', 800);
  }

  private drawRivers(g: CanvasRenderingContext2D): void {
    const r = this.round;
    panel(g, 24, 52, 440, 150, r.riichi ? 'rgba(120,20,30,0.45)' : 'rgba(0,0,0,0.25)');
    text(g, '相手の河', 38, 74, 14, '#f0d9d9', 'left', 700);
    if (r.riichi) {
      // リーチ棒
      g.fillStyle = '#f4f4f4'; g.fillRect(124, 63, 70, 8);
      g.fillStyle = '#d02424'; g.beginPath(); g.arc(159, 67, 3, 0, Math.PI * 2); g.fill();
      text(g, 'リーチ！', 204, 76, 17, '#ff8f8f', 'left', 800);
    }
    r.oppRiver.forEach((t, i) => {
      const x = 36 + (i % RIVER_COLS) * (RIVER_W + 1), y = 86 + Math.floor(i / RIVER_COLS) * (RIVER_H + 4);
      drawTile(g, t, x, y, RIVER_W, RIVER_H, {});
    });

    panel(g, 496, 52, 440, 150, r.myRiichi ? 'rgba(20,60,120,0.45)' : 'rgba(0,0,0,0.25)');
    text(g, '自分の河', 510, 74, 14, '#d9efe6', 'left', 700);
    if (r.myRiichi) {
      g.fillStyle = '#f4f4f4'; g.fillRect(596, 63, 70, 8);
      g.fillStyle = '#d02424'; g.beginPath(); g.arc(631, 67, 3, 0, Math.PI * 2); g.fill();
      text(g, 'リーチ中（自動でツモ切り）', 676, 76, 15, '#8fd3ff', 'left', 800);
    }
    r.river.forEach((t, i) => {
      const x = 508 + (i % RIVER_COLS) * (RIVER_W + 1), y = 86 + Math.floor(i / RIVER_COLS) * (RIVER_H + 4);
      const newest = i === r.river.length - 1 && this.frame - this.lastFrame < 12;
      drawTile(g, t, x, y, RIVER_W, RIVER_H, { hl: newest });
    });
  }

  private drawBeatBar(g: CanvasRenderingContext2D): void {
    const N = P.beatsPerTurn, fpb = this.fpb;
    const playing = this.state === 'play';
    const prog = playing ? Math.min(1, this.sinceTurn / (N * fpb)) : 0;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(g, BAR_X, BAR_Y, BAR_W, 22, 11); g.fill();
    // 残り時間（最後の拍は赤くして急かす）
    const lastBeat = playing && this.sinceTurn >= (N - 1) * fpb;
    g.fillStyle = lastBeat ? '#e0524a' : '#52c7a0';
    roundRect(g, BAR_X, BAR_Y, Math.max(22, BAR_W * (1 - prog)), 22, 11); g.fill();
    const ph = (this.frame % fpb) / fpb;
    for (let k = 1; k <= N; k++) {
      const x = BAR_X + (BAR_W * k) / N;
      const next = playing && k === Math.floor(this.sinceTurn / fpb) + 1;
      g.fillStyle = next ? '#fff' : 'rgba(255,255,255,0.5)';
      g.fillRect(x - 2, BAR_Y - 4, 4, 30);
      if (next) {
        g.strokeStyle = `rgba(255,255,255,${1 - ph})`; g.lineWidth = 3;
        g.beginPath(); g.arc(x, BAR_Y + 11, 10 + ph * 22, 0, Math.PI * 2); g.stroke();
      }
    }
    text(g, '← 持ち時間（拍）', BAR_X, BAR_Y - 8, 11, '#a8c9bd', 'left', 500);
    if (playing) {
      const msg = this.round.myRiichi ? 'リーチ中：和了牌を引けばツモ和了'
        : this.queued !== null
          ? `▶ 次の拍で ${tileName(typeOf(this.tiles14[this.queued]))} を切る${this.riichiArmed ? '（リーチ）' : ''}`
          : this.riichiArmed ? 'リーチする牌を選ぶ（聴牌を保てる牌だけ）'
            : N * fpb - this.sinceTurn <= fpb ? '切らないとツモ切り！' : '切る牌を選ぶ（次の拍で実行）';
      text(g, msg, BAR_X + BAR_W, BAR_Y - 8, 13, this.queued !== null ? '#ffe27a' : '#d9efe6', 'right', 700);
    }
  }

  private drawFeedback(g: CanvasRenderingContext2D): void {
    const r = this.round;
    // シャンテン数
    // ツモ牌があるときは14枚で数える（最善の打牌をしたあとのシャンテン。リーチできるなら聴牌と出る）
    const sh = shanten(toCounts(r.types14()));
    g.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(g, 24, 290, 190, 76, 12); g.fill();
    text(g, 'あと', 40, 322, 15, '#cfe8dc', 'left', 600);
    text(g, sh <= 0 ? '聴牌' : String(sh), 120, 338, sh <= 0 ? 38 : 48, sh <= 0 ? '#ffe27a' : '#ffffff', 'center', 900);
    text(g, sh <= 0 ? '' : '枚で聴牌', 150, 322, 15, '#cfe8dc', 'left', 600);
    text(g, 'シャンテン', 40, 356, 12, '#9fc4b5', 'left', 500);

    // 直前の打牌の講評
    const l = this.last;
    if (l && this.state !== 'intro') {
      const [label, color] = GRADE_TEXT[l.grade];
      const age = this.frame - this.lastFrame;
      g.globalAlpha = age < 8 ? 0.6 + age / 20 : 1;
      const head = l.auto ? (r.myRiichi && !l.riichi ? 'リーチ中のツモ切り' : '時間切れ（ツモ切り）') : l.riichi ? `リーチ！ ${label}` : label;
      text(g, `${tileName(typeOf(l.tile))}　${head}`, 240, 318, 24, l.auto && !r.myRiichi ? '#ff8f8f' : color, 'left', 800);
      g.globalAlpha = 1;
      let detail = `受け入れ ${l.ukeire}枚`;
      if (l.grade !== 'best' && l.grade !== 'safe') detail += `　最善は ${tileName(l.bestTile)}（${l.bestUkeire}枚）`;
      if (l.danger === 'genbutsu') detail += '　現物';
      else if (l.danger === 'suji') detail += '　筋（目安・絶対ではない）';
      else if (l.danger === 'risky') detail += '　危険牌！ 通った';
      text(g, detail, 240, 346, 15, '#cfe8dc', 'left', 600);
    } else if (this.state !== 'intro') {
      text(g, '配牌をよく見て、いらない牌を切ろう', 240, 322, 20, '#d9efe6', 'left', 700);
    }
  }

  private drawHand(g: CanvasRenderingContext2D): void {
    const r = this.round;
    const tiles = this.tiles14;
    const playing = this.state === 'play';
    tiles.forEach((t, i) => {
      const isDrawn = i === 13 && r.drawn >= 0;
      let y = HAND_Y;
      if (playing && i === this.cursor) y -= 8;
      if (playing && i === this.queued) y -= 18;
      const x = handX(i);
      if (isDrawn && this.state === 'play') {
        const a = Math.min(1, this.sinceTurn / 6);
        y -= (1 - a) * 30;
      }
      const dim = playing && this.riichiArmed && !r.riichiOptions().includes(i);
      drawTile(g, t, x, y, TILE_W, TILE_H, { hl: playing && i === this.queued, cursor: playing && i === this.cursor, dim });
      // 安全牌のヒント（リーチ中）
      if (playing && r.riichi && P.safeHint) {
        const d = r.dangerOf(typeOf(t));
        if (d === 'genbutsu') text(g, '○', x + TILE_W / 2, y - 6, 20, '#8fe29a', 'center', 900);
        else if (d === 'suji') text(g, '△', x + TILE_W / 2, y - 6, 18, '#ffe27a', 'center', 900);
      }
      if (playing && i === this.cursor) {
        g.fillStyle = '#ffe27a';
        g.beginPath(); g.moveTo(x + TILE_W / 2 - 8, y + TILE_H + 12); g.lineTo(x + TILE_W / 2 + 8, y + TILE_H + 12); g.lineTo(x + TILE_W / 2, y + TILE_H + 4); g.fill();
      }
    });
    if (r.drawn >= 0 && (this.state === 'play' || this.state === 'ending' || this.state === 'result')) {
      text(g, 'ツモ', DRAWN_X + TILE_W / 2, HAND_Y + TILE_H + 28, 12, '#9fc4b5', 'center', 600);
    }
    // リーチボタン（聴牌を保てる打牌があるときだけ）
    if (playing && r.riichiOptions().length > 0) {
      const b = RIICHI_BTN;
      g.fillStyle = this.riichiArmed ? '#ff6b6b' : 'rgba(255,107,107,0.25)';
      roundRect(g, b.x, b.y, b.w, b.h, 12); g.fill();
      g.strokeStyle = '#ff8f8f'; g.lineWidth = 2; roundRect(g, b.x, b.y, b.w, b.h, 12); g.stroke();
      text(g, this.riichiArmed ? '取り消し' : 'リーチ', b.x + b.w / 2, b.y + 34, 22, this.riichiArmed ? '#2a0000' : '#ffd6d6', 'center', 900);
    }
    if (playing) {
      text(g, '←→で選ぶ　Space / タップで切る（次の拍で実行）　R：リーチ　M：消音', VIEW_W / 2, 524, 13, '#8fb5a6', 'center', 500);
    }
  }

  private drawIntro(g: CanvasRenderingContext2D): void {
    const left = Math.ceil((P.introBeats * this.fpb - this.frame) / this.fpb);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 214, VIEW_W, 70);
    text(g, `第${this.roundNo}局　${left}…`, VIEW_W / 2, 262, 34, '#fff', 'center', 900);
  }

  private drawBanner(g: CanvasRenderingContext2D): void {
    const r = this.round;
    const map: Record<string, [string, string]> = {
      win: ['和了！（ツモ）', '#ffe27a'],
      dealtIn: ['ロン！ 放銃…', '#ff6b6b'],
      oppTsumo: ['相手のツモ和了…', '#ff6b6b'],
      draw: ['流局', '#cfe8dc'],
    };
    const [label, color] = map[r.status] ?? ['', '#fff'];
    const a = Math.min(1, (this.frame - this.endFrame) / 10);
    g.fillStyle = `rgba(0,0,0,${0.5 * a})`;
    g.fillRect(0, 196, VIEW_W, 90);
    g.globalAlpha = a;
    text(g, label, VIEW_W / 2, 258, 54 - (1 - a) * 20, color, 'center', 900);
    g.globalAlpha = 1;
  }

  private drawResult(g: CanvasRenderingContext2D): void {
    const r = this.round;
    g.fillStyle = 'rgba(5,15,12,0.95)';
    roundRect(g, 120, 290, 720, 236, 16); g.fill();
    // 最後の手牌（和了形・放銃した手）
    // 和了・流局は自分の手、放銃・相手ツモは相手の手（＋当たり牌）を見せる
    const lost = r.status === 'dealtIn' || r.status === 'oppTsumo';
    const fin = lost ? [...r.oppHand, r.status === 'dealtIn' ? r.river[r.river.length - 1] : -1].filter((x) => x >= 0) : r.tiles14();
    const fw = 30, x0 = VIEW_W / 2 - (fin.length * (fw + 2)) / 2;
    fin.forEach((t, i) => drawTile(g, t, x0 + i * (fw + 2) + (i === 13 ? 8 : 0), 298, fw, 42, { hl: r.status === 'win' }));
    const lines: string[] = [];
    const res = r.result;
    const yakuLine = (): string => (res!.yakuman.length ? res!.yakuman.join('・') : res!.yaku.map(([n, h]) => `${n}${h}`).join('　'));
    const ura = r.myRiichi ? `　裏ドラ表示 ${tileName(typeOf(r.uraIndicator))}` : '';
    if (r.status === 'win' && res) {
      lines.push(`${yakuLine()}`);
      lines.push(`${scoreText(res)}（計 ${res.total.toLocaleString()}）　ドラ表示 ${tileName(typeOf(r.doraIndicator))}${ura}`);
    } else if (r.status === 'draw') {
      lines.push(`流局　${r.isTenpai() ? '聴牌（罰符なし）' : `ノーテン罰符 −${P.notenPenalty}`}${r.myRiichi ? `　リーチ棒 −${P.riichiCost}` : ''}`);
      lines.push(`相手の待ち：${r.oppWaits.map(tileName).join(' ')}`);
    } else if (res) {
      const hit = r.status === 'dealtIn' ? `${tileName(typeOf(r.river[r.river.length - 1]))} が当たり牌…` : 'ツモられた';
      lines.push(`相手の待ち：${r.oppWaits.map(tileName).join(' ')}（${hit}）　相手の役：${yakuLine()}`);
      lines.push(`${scoreText(res)}　あなたの支払い ${r.status === 'dealtIn' ? res.ron : res.tsumoNonDealer}${r.myRiichi ? `＋リーチ棒 ${P.riichiCost}` : ''}`);
    }
    lines.push(`練習点 +${this.practice}（牌効率の最善 ${this.stats.best}/${this.stats.discards}　即決 ${this.stats.quick}　時間切れ ${this.stats.timeouts}　リーチ後の危険牌 ${this.stats.risky}/${this.stats.riichiDiscards}）`);
    text(g, `局の収支 ${this.roundScore >= 0 ? '+' : ''}${this.roundScore.toLocaleString()}`, VIEW_W / 2, 372, 26, this.roundScore >= 0 ? '#ffe27a' : '#ff8f8f', 'center', 900);
    lines.forEach((s, i) => text(g, s, VIEW_W / 2, 398 + i * 20, 13, '#d9efe6', 'center', 600));
    text(g, `持ち点 ${this.points.toLocaleString()}　最高 ${this.best.toLocaleString()}　練習点の合計 ${this.practiceTotal}`, VIEW_W / 2, 482, 17, '#fff', 'center', 800);
    const blink = Math.floor(this.frame / 30) % 2 === 0;
    text(g, 'タップ / Space で次の局', VIEW_W / 2, 512, 17, blink ? '#ffe27a' : '#b9a45a', 'center', 800);
  }

  private drawTitle(g: CanvasRenderingContext2D): void {
    text(g, '河ビート', VIEW_W / 2, 130, 84, '#ffe27a', 'center', 900);
    text(g, 'リズムに乗って切る、気軽な一人麻雀', VIEW_W / 2, 176, 24, '#e8f3ee', 'center', 700);
    const demo = [3, 4, 5, 12, 13, 14, 27, 27, 27, 33, 33].map((t, i) => t * 4 + (t % 9 === 4 && t < 27 && i === 4 ? 0 : 1));
    demo.forEach((t, i) => drawTile(g, t, 270 + i * 38, 204 + Math.sin((this.frame + i * 6) / 14) * 4, 34, 48, {}));
    const rows = [
      '毎拍ごとに牌をツモって、いらない牌を1枚切る。役と点数は実際の麻雀（字牌・赤ドラあり）',
      '牌を選ぶと次の拍で切れる。聴牌したら「リーチ」（R）。手が育つほど音も厚くなる',
      '途中で相手がリーチ。当たり牌を切ると放銃！ 現物（○）は安全、筋・字牌の3枚見え（△）は目安',
    ];
    rows.forEach((s, i) => text(g, s, VIEW_W / 2, 296 + i * 26, 15, '#cfe8dc', 'center', 600));
    MODE_BTN.forEach((b, i) => {
      const on = (i === 0 && P.beatsPerTurn === 4) || (i === 1 && P.beatsPerTurn === 8);
      g.fillStyle = on ? '#ffe27a' : 'rgba(255,255,255,0.15)';
      roundRect(g, b.x, b.y, b.w, b.h, 10); g.fill();
      text(g, i === 0 ? 'ふつう（4拍）' : 'じっくり（8拍）', b.x + b.w / 2, b.y + 28, 18, on ? '#2a2200' : '#e8f3ee', 'center', 800);
    });
    const blink = Math.floor(this.frame / 30) % 2 === 0;
    text(g, 'タップ / Space ではじめる', VIEW_W / 2, 470, 26, blink ? '#fff' : '#9fb5ad', 'center', 900);
    text(g, '1 / 2 でテンポ切り替え', VIEW_W / 2, 500, 13, '#8fb5a6', 'center', 500);
  }
}

const MODE_BTN = [
  { x: 300, y: 388, w: 170, h: 44 },
  { x: 490, y: 388, w: 170, h: 44 },
];
const inRect = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }): boolean =>
  p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

// ---------------------------------------------------------------- 描画の道具

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign, weight: number): void {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(s, x, y);
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  g.fillStyle = fill;
  roundRect(g, x, y, w, h, 12); g.fill();
}

/** 牌を描く（id は 0〜135。種類は id÷4、赤5は赤字） */
function drawTile(g: CanvasRenderingContext2D, id: number, x: number, y: number, w: number, h: number, o: { hl?: boolean; cursor?: boolean; dim?: boolean }): void {
  const t = typeOf(id);
  const depth = Math.max(2, h * 0.07);
  g.fillStyle = '#b79b5a';
  roundRect(g, x, y + depth, w - 2, h - depth, 5); g.fill();
  g.fillStyle = o.hl ? '#fff3b8' : '#fbf6e6';
  roundRect(g, x, y, w - 2, h - depth, 5); g.fill();
  if (o.cursor) { g.strokeStyle = '#ffe27a'; g.lineWidth = 3; roundRect(g, x, y, w - 2, h - depth, 5); g.stroke(); }
  const fh = h - depth, cx = x + (w - 2) / 2;
  if (t >= 27) {
    const k = t - 27, col = HONOR_COLOR[k];
    if (k === 4) {
      // 白：枠だけ
      g.strokeStyle = col; g.lineWidth = Math.max(1.5, w * 0.06);
      g.strokeRect(x + w * 0.22, y + fh * 0.2, w * 0.52, fh * 0.6);
    } else {
      text(g, HONOR_KANJI[k], cx, y + fh * 0.68, fh * 0.5, col, 'center', 900);
    }
  } else {
    const red = isRedId(id, P.redFives === 1);
    const col = red ? RED_FIVE : SUIT_COLOR[suitOf(t)];
    text(g, String(numOf(t)), cx, y + fh * 0.58, fh * 0.52, col, 'center', 900);
    text(g, SUIT_KANJI[suitOf(t)], cx, y + fh * 0.9, fh * 0.28, col, 'center', 800);
    if (red) { g.fillStyle = RED_FIVE; g.beginPath(); g.arc(x + w - 8, y + 6, Math.max(2, w * 0.05), 0, Math.PI * 2); g.fill(); }
  }
  if (o.dim) { g.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(g, x, y, w - 2, h - depth, 5); g.fill(); }
}

import { P, VIEW_W, VIEW_H } from './params';
import { SONG, buildLines, padKana, songEndBeat, type Line } from './lyrics';
import { Session, type LineRun, type Rank, type Verdict, type Judged } from './session';
import { Sfx } from './audio';
import { Input, type InEvent } from './input';

type Scene = 'title' | 'play' | 'result';
type Mode = 'full' | 'practice';

interface Button { x: number; y: number; w: number; h: number; action: () => void }
interface Pop { x: number; y: number; text: string; color: string; f0: number; size: number }
interface Spark { x: number; y: number; vx: number; vy: number; f0: number; color: string }
interface LineResult { line: number; rank: Rank; ratio: number; score: number; perfects: number; t: number }

const FONT = '"Hiragino Sans","Noto Sans JP","Yu Gothic","WenQuanYi Zen Hei",system-ui,sans-serif';
const MORA_W = 72;
const WORD_GAP = 22;
const LY = 215; // 歌詞の高さ
const RY = 292; // ローマ字の高さ

const VERDICT_COLOR: Record<Verdict, string> = { perfect: '#ffd84a', early: '#6fd3ff', late: '#ff9f5a', miss: '#7b7f9e' };
const VERDICT_TEXT: Record<Verdict, string> = { perfect: 'ぴったり！', early: 'はやい', late: 'おそい', miss: 'ミス' };
const RANK_COLOR: Record<Rank, string> = { S: '#ffd84a', A: '#ff9fd0', B: '#6fd3ff', C: '#9aa3c7' };

/** 曲の時計。本番は音の時計、`?autotest` では 1 update = 1/60 秒（自動操縦の確認用） */
const MANUAL_CLOCK = new URLSearchParams(location.search).has('autotest');

export class Game {
  scene: Scene = 'title';
  mode: Mode = 'full';
  practiceLine = 0;
  session: Session = new Session([]);
  lines: Line[] = buildLines(P.bpm);
  /** 曲の頭からの秒（いまの曲時刻） */
  now = 0;
  /** 描画用の通しフレーム */
  frame = 0;
  lastResult: LineResult | null = null;
  results: LineResult[] = [];
  /** 全部の行を終えた曲時刻 */
  finishedAt: number | null = null;

  private base = 0;
  private fromBeat = 0;
  private startAt = 0;
  private manualFrames = 0;
  private buttons: Button[] = [];
  private padRects: { kana: string; x: number; y: number; w: number; h: number }[] = [];
  private padFlash = new Map<string, number>();
  private pops: Pop[] = [];
  private sparks: Spark[] = [];
  private shake = 0;
  private layoutCache = new Map<number, number[]>();
  private resultFrame = 0;

  constructor(private input: Input, private sfx: Sfx) {}

  // ------------------------------------------------------------ 進行

  update(): void {
    this.frame++;
    const events = this.input.drain();
    if (this.scene === 'play') this.updatePlay(events);
    else this.updateMenu(events);
  }

  private startPlay(mode: Mode, line = 0): void {
    this.mode = mode;
    this.practiceLine = line;
    this.lines = buildLines(P.bpm);
    const sel = mode === 'full' ? this.lines : [this.lines[line]];
    this.session = new Session(sel);
    this.results = [];
    this.lastResult = null;
    this.finishedAt = null;
    this.pops = [];
    this.sparks = [];
    this.layoutCache.clear();
    // 練習は直前の 1 小節（カウントイン）から。最初の文字がすぐ来る（リトライは迅速に #116）
    const fromBeat = mode === 'full' ? 0 : Math.max(0, this.lines[line].startBeat - 3);
    this.fromBeat = fromBeat;
    const toBeat = mode === 'full' ? songEndBeat() : this.lines[line].endBeat + 2;
    this.base = (fromBeat * 60) / P.bpm;
    this.manualFrames = 0;
    if (MANUAL_CLOCK) {
      this.startAt = 0;
    } else {
      this.sfx.unlock();
      this.startAt = this.sfx.playMusic(this.lines, fromBeat, toBeat);
    }
    this.now = this.clockNow();
    this.scene = 'play';
  }

  private clockNow(): number {
    if (MANUAL_CLOCK) return this.base + this.manualFrames / 60;
    const ctx = this.sfx.ctx;
    if (!ctx) return this.base;
    return this.base + (ctx.currentTime - this.startAt) - this.sfx.latency() - P.audioOffsetMs / 1000;
  }

  private toTitle(): void {
    this.sfx.stopMusic();
    this.scene = 'title';
  }

  private updatePlay(events: InEvent[]): void {
    if (MANUAL_CLOCK) this.manualFrames++;
    this.now = this.clockNow();
    const t = this.now;
    for (const ev of events) {
      // キーを押した瞬間の曲時刻（フレームの区切りに丸めない）
      const te = MANUAL_CLOCK ? t : t - (performance.now() - ev.ts) / 1000;
      if (ev.kind === 'letter') {
        this.session.key(ev.letter, te);
      } else if (ev.kind === 'tap') {
        const hit = this.buttons.find((b) => inside(b, ev.x, ev.y));
        if (hit) { hit.action(); if (this.scene !== 'play') return; continue; }
        const pad = this.padRects.find((r) => inside(r, ev.x, ev.y));
        if (pad) { this.padFlash.set(pad.kana, this.frame); this.session.kana(pad.kana, te); }
      } else if (ev.code === 'Escape') {
        this.toTitle();
        return;
      }
    }
    if (this.scene !== 'play') return;
    this.session.tick(t);
    this.handleEvents();
    if (this.session.finished) {
      this.finishedAt ??= t;
      // 最後の行の結果を少し見せてから結果画面へ
      if (t - this.finishedAt > P.lineResultSec + 0.4) this.toResult();
    }
    // 粒子
    this.sparks = this.sparks.filter((s) => this.frame - s.f0 < 40);
    this.pops = this.pops.filter((p) => this.frame - p.f0 < 20);
    if (this.shake > 0) this.shake--;
  }

  private handleEvents(): void {
    for (const e of this.session.drain()) {
      if (e.kind === 'judge') {
        const line = this.lines[e.line];
        const x = this.moraX(line, e.judged.index);
        this.showJudge(x, e.judged, line.moras[e.judged.index].deg);
      } else if (e.kind === 'typo') {
        this.sfx.typo();
        this.shake = 6;
      } else if (e.kind === 'lineDone') {
        const r: LineResult = { line: e.line, rank: e.rank, ratio: e.ratio, score: e.score, perfects: e.perfects, t: this.now };
        this.lastResult = r;
        this.results.push(r);
        this.sfx.rank(e.rank);
      }
    }
  }

  private showJudge(x: number, j: Judged, deg: number): void {
    this.sfx.sing(deg, j.verdict);
    const extra = j.diffMs === null || j.verdict === 'perfect' ? '' : ` ${j.diffMs > 0 ? '+' : ''}${Math.round(j.diffMs)}`;
    this.pops.length = 0;
    this.pops.push({ x, y: LY - 62, text: VERDICT_TEXT[j.verdict] + extra, color: VERDICT_COLOR[j.verdict], f0: this.frame, size: j.verdict === 'perfect' ? 26 : 20 });
    if (j.verdict === 'perfect') {
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10 + this.frame;
        this.sparks.push({ x, y: LY - 8, vx: Math.cos(a) * (2 + (i % 3)), vy: Math.sin(a) * (2 + (i % 3)) - 1, f0: this.frame, color: i % 2 ? '#ffd84a' : '#fff6c0' });
      }
    }
  }

  private toResult(): void {
    this.sfx.stopMusic();
    this.scene = 'result';
    this.resultFrame = this.frame;
  }

  private updateMenu(events: InEvent[]): void {
    for (const ev of events) {
      if (ev.kind === 'tap') {
        const hit = this.buttons.find((b) => inside(b, ev.x, ev.y));
        if (hit && (this.scene === 'title' || this.frame - this.resultFrame > 12)) hit.action();
        continue;
      }
      const key = ev.kind === 'letter' ? ev.letter : ev.code;
      if (key === 'm') { this.sfx.unlock(); this.sfx.toggleMute(); continue; }
      if (key === 'g') { this.sfx.toggleGuide(); continue; }
      const digit = /^Digit([1-9])$/.exec(key)?.[1];
      if (digit && Number(digit) <= SONG.lines.length && (this.scene === 'title' || this.frame - this.resultFrame > 12)) { this.startPlay('practice', Number(digit) - 1); return; }
      if (this.scene === 'title') {
        if (key === 'Space' || key === 'Enter') { this.startPlay('full'); return; }
      } else if (this.frame - this.resultFrame > 12) {
        if (key === 'Space' || key === 'Enter' || key === 'r') { this.retry(); return; }
        if (key === 'Escape') { this.scene = 'title'; return; }
      }
    }
  }

  private retry(): void {
    if (this.mode === 'full') this.startPlay('full');
    else this.startPlay('practice', this.practiceLine);
  }

  // ------------------------------------------------------------ 描画

  draw(g: CanvasRenderingContext2D): void {
    this.buttons = [];
    this.padRects = [];
    g.save();
    if (this.shake > 0) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.drawBackground(g);
    if (this.scene === 'title') this.drawTitle(g);
    else if (this.scene === 'play') this.drawPlay(g);
    else this.drawResult(g);
    g.restore();
  }

  private drawBackground(g: CanvasRenderingContext2D): void {
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#0b1030');
    grad.addColorStop(1, '#2a1a5c');
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    // 星（歌詞の背景。判定のないものは控えめに #030）
    for (let i = 0; i < 40; i++) {
      const x = (i * 197) % VIEW_W;
      const y = (i * 89) % 330;
      const tw = 0.3 + 0.2 * Math.sin(this.frame / 30 + i);
      g.fillStyle = `rgba(200,210,255,${tw})`;
      g.fillRect(x, y, 2, 2);
    }
    // 拍の脈動（下から）
    if (this.scene === 'play') {
      const beat = (this.now * P.bpm) / 60;
      const f = beat - Math.floor(beat);
      g.fillStyle = `rgba(120,140,255,${0.14 * (1 - f)})`;
      g.fillRect(0, VIEW_H - 40 - 30 * (1 - f), VIEW_W, 70);
    }
  }

  private text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 700): void {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  private chip(g: CanvasRenderingContext2D, label: string, x: number, y: number, w: number, h: number, action: () => void, opt: { fill?: string; color?: string; stroke?: string; size?: number } = {}): void {
    g.fillStyle = opt.fill ?? 'rgba(255,255,255,0.12)';
    roundRect(g, x, y, w, h, 10);
    g.fill();
    if (opt.stroke) { g.strokeStyle = opt.stroke; g.lineWidth = 3; roundRect(g, x, y, w, h, 10); g.stroke(); }
    this.text(g, label, x + w / 2, y + h / 2 + 1, opt.size ?? 18, opt.color ?? '#e8ecff');
    this.buttons.push({ x, y, w, h, action });
  }

  private toggles(g: CanvasRenderingContext2D): void {
    this.chip(g, `ガイド音 ${this.sfx.guideOn ? 'ON' : 'OFF'} (G)`, 690, 14, 150, 34, () => this.sfx.toggleGuide(), { size: 14 });
    this.chip(g, `音 ${this.sfx.muted ? 'OFF' : 'ON'} (M)`, 850, 14, 96, 34, () => { this.sfx.unlock(); this.sfx.toggleMute(); }, { size: 14 });
  }

  private drawTitle(g: CanvasRenderingContext2D): void {
    this.toggles(g);
    this.text(g, 'うたタイピング', 480, 92, 60, '#fff');
    this.text(g, `「${SONG.title}」 ─ 歌の拍に、打ち終わりをぴったり合わせる`, 480, 148, 20, '#c8d0ff');
    // 見本（輪が縮んで重なる瞬間が拍）
    const demoT = (this.frame % 90) / 90;
    const cx = 480, cy = 240;
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 32, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = demoT > 0.85 ? '#ffd84a' : 'rgba(255,255,255,0.8)'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, 32 + 30 * (1 - demoT), 0, Math.PI * 2); g.stroke();
    this.text(g, 'ほ', cx, cy, 44, '#fff');
    this.text(g, 'ho', cx + 64, cy, 26, '#ffd84a', 'left');
    const lines = [
      '光る輪が縮んで重なる瞬間に、その文字を打ち終える（PC：ローマ字　ん は nn ／ スマホ：かなボタン）',
      'ぴったりが続くと ×倍率が上がる。ずれたり打ち間違えると、その行は ×1 のまま',
    ];
    lines.forEach((s, i) => this.text(g, s, 480, 326 + i * 26, 16, '#dfe4ff', 'center', 500));
    this.chip(g, 'はじめる　(Space)', 300, 384, 360, 60, () => this.startPlay('full'), { fill: '#ffd84a', color: '#2a1a5c', size: 28 });
    this.text(g, '1行だけ練習', 130, 494, 16, '#c8d0ff', 'right');
    for (let i = 0; i < SONG.lines.length; i++) {
      this.chip(g, `${i + 1}`, 148 + i * 64, 472, 52, 44, () => this.startPlay('practice', i), { size: 22 });
    }
    this.text(g, '数字キー 1〜6 でもその行から練習', 560 + 30, 492, 14, '#9aa3c7', 'left', 500);
  }

  // 1 行の文字の x 座標（中央寄せ）
  private layout(line: Line): number[] {
    let xs = this.layoutCache.get(line.index);
    if (xs) return xs;
    const words = line.moras.filter((m) => m.wordEnd).length;
    const total = line.moras.length * MORA_W + (words - 1) * WORD_GAP;
    let x = VIEW_W / 2 - total / 2 + MORA_W / 2;
    xs = line.moras.map((m) => {
      const cur = x;
      x += MORA_W + (m.wordEnd ? WORD_GAP : 0);
      return cur;
    });
    this.layoutCache.set(line.index, xs);
    return xs;
  }

  private moraX(line: Line, i: number): number { return this.layout(line)[i]; }

  private drawPlay(g: CanvasRenderingContext2D): void {
    const t = this.now;
    const s = this.session;
    const cur = s.current;
    const shown = cur && s.previewing(cur, t) ? cur : null;
    const nextRun = shown ? s.runs.find((r) => r.line.index > shown.line.index) : cur;

    // 上のバー
    this.chip(g, '← もどる (Esc)', 14, 14, 130, 34, () => this.toTitle(), { size: 14 });
    this.text(g, `SCORE ${s.score}`, 170, 31, 22, '#fff', 'left');
    this.drawBeatDots(g, t);
    this.toggles(g);

    // 倍率
    const run = shown ?? s.runs.filter((r) => r.done).at(-1) ?? null;
    if (run) this.drawMult(g, run, shown !== null);

    if (shown) {
      this.drawLine(g, shown, t);
      if (nextRun) this.drawPreview(g, nextRun.line);
    } else if (this.lastResult && t - this.lastResult.t < P.lineResultSec + 0.4) {
      this.drawLineResult(g, this.lastResult);
      if (cur) this.drawPreview(g, cur.line);
    } else if (cur) {
      // 曲の頭のカウントイン：曲名と、拍の数え
      this.text(g, SONG.title, 480, 180, 54, '#fff');
      const beat = Math.floor((t * P.bpm) / 60) - this.fromBeat;
      this.text(g, beat < 0 ? '' : String(Math.min(4, beat + 1)), 480, 250, 60, '#ffd84a');
      this.drawPreview(g, cur.line);
    }

    // 浮かぶ文字と粒子
    for (const p of this.pops) {
      const a = 1 - (this.frame - p.f0) / 20;
      g.globalAlpha = Math.max(0, a);
      this.text(g, p.text, p.x, p.y - (this.frame - p.f0) * 0.4, p.size, p.color);
    }
    g.globalAlpha = 1;
    for (const sp of this.sparks) {
      const age = this.frame - sp.f0;
      g.globalAlpha = 1 - age / 40;
      g.fillStyle = sp.color;
      g.fillRect(sp.x + sp.vx * age, sp.y + sp.vy * age + age * age * 0.04, 6, 6);
    }
    g.globalAlpha = 1;

    if (this.input.touchMode) this.drawPad(g);
    else this.text(g, 'キーボードでローマ字を打つ（ん は nn）', 480, 470, 16, '#9aa3c7', 'center', 500);
  }

  private drawBeatDots(g: CanvasRenderingContext2D, t: number): void {
    const beat = (t * P.bpm) / 60;
    const idx = beat < 0 ? -1 : Math.floor(beat) % 4;
    for (let i = 0; i < 4; i++) {
      const on = i === idx;
      g.fillStyle = on ? (i === 0 ? '#ffd84a' : '#fff') : 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.arc(480 + (i - 1.5) * 26, 31, on ? 8 : 5, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawMult(g: CanvasRenderingContext2D, run: LineRun, live: boolean): void {
    const x = 840, y = 120;
    const broken = run.broken;
    g.fillStyle = broken ? 'rgba(120,125,160,0.35)' : 'rgba(255,216,74,0.28)';
    roundRect(g, x - 90, y - 34, 180, 68, 12);
    g.fill();
    this.text(g, `×${run.mult}`, x, y - 10, 40, broken ? '#9aa3c7' : '#ffd84a');
    this.text(g, broken ? 'この行は ×1 固定' : live ? `ぴったり ${run.streak} 連続` : '', x, y + 24, 13, broken ? '#c8c8dc' : '#fff1b0', 'center', 500);
    this.text(g, `${run.line.index + 1}/${SONG.lines.length} 行目`, 90, 120, 18, '#c8d0ff', 'left');
    if (this.mode === 'practice') this.text(g, '練習', 90, 148, 16, '#ff9fd0', 'left');
  }

  private drawLine(g: CanvasRenderingContext2D, run: LineRun, t: number): void {
    const line = run.line;
    const xs = this.layout(line);
    line.moras.forEach((m, i) => {
      const x = xs[i];
      const res = run.results[i];
      const isCur = i === run.idx;
      // 目標の円
      if (!res) {
        g.strokeStyle = isCur ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.25)';
        g.lineWidth = 3;
        g.beginPath(); g.arc(x, LY, 32, 0, Math.PI * 2); g.stroke();
        // 縮む輪（先の 2 文字ぶんまで）
        const dt = m.time - t;
        if (i - run.idx <= 1 && dt < P.approachSec && dt > -P.lateMs / 1000) {
          const k = Math.max(0, dt) / P.approachSec;
          const near = Math.abs(dt) <= P.perfectMs / 1000;
          g.strokeStyle = near ? '#ffd84a' : `rgba(255,255,255,${0.9 - 0.4 * k})`;
          g.lineWidth = near ? 6 : 4;
          g.beginPath(); g.arc(x, LY, 32 + 24 * k, 0, Math.PI * 2); g.stroke();
        }
      }
      // かな
      const color = res ? VERDICT_COLOR[res.verdict] : isCur ? '#ffffff' : '#9fb0ff';
      this.text(g, m.kana, x, LY, 42, color);
      // 歌のカーソル：音の長さに沿って下線が伸びる
      const prog = Math.min(1, Math.max(0, (t - m.time) / (m.durBeats * 60 / P.bpm)));
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x - 26, LY + 38, 52, 4);
      if (prog > 0) { g.fillStyle = res ? VERDICT_COLOR[res.verdict] : '#fff'; g.fillRect(x - 26, LY + 38, 52 * prog, 4); }
    });
    // 打っているローマ字
    if (!run.done) {
      const m = line.moras[run.idx];
      const x = xs[run.idx];
      const spell = m.romaji.find((r) => r.startsWith(run.buffer)) ?? m.romaji[0];
      g.font = `700 36px ${FONT}`;
      const full = spell;
      const w = g.measureText(full).width;
      g.textAlign = 'left';
      g.fillStyle = '#ffd84a';
      g.fillText(spell.slice(0, run.buffer.length), x - w / 2, RY);
      const w1 = g.measureText(spell.slice(0, run.buffer.length)).width;
      g.fillStyle = '#ffffff';
      g.fillText(spell.slice(run.buffer.length), x - w / 2 + w1, RY);
    }
  }

  private drawPreview(g: CanvasRenderingContext2D, line: Line): void {
    this.text(g, `つぎ：${line.text}`, 480, 352, 22, 'rgba(200,210,255,0.8)', 'center', 500);
  }

  private drawLineResult(g: CanvasRenderingContext2D, r: LineResult): void {
    this.text(g, r.rank, 480, 190, 120, RANK_COLOR[r.rank]);
    this.text(g, `${r.line + 1}行目　ぴったり ${r.perfects}/10　+${r.score}`, 480, 275, 24, '#fff');
  }

  private drawPad(g: CanvasRenderingContext2D): void {
    const kana = padKana();
    const cols = 10, w = 84, h = 34, gap = 5;
    const x0 = (VIEW_W - (cols * w + (cols - 1) * gap)) / 2;
    const y0 = 372;
    const cr = this.session.current;
    const target = cr && !cr.done ? cr.line.moras[cr.idx].kana : '';
    kana.forEach((k, i) => {
      const x = x0 + (i % cols) * (w + gap);
      const y = y0 + Math.floor(i / cols) * (h + gap);
      const flash = this.frame - (this.padFlash.get(k) ?? -99) < 6;
      g.fillStyle = flash ? '#ffd84a' : 'rgba(255,255,255,0.16)';
      roundRect(g, x, y, w, h, 8);
      g.fill();
      if (k === target) { g.strokeStyle = '#ffd84a'; g.lineWidth = 3; roundRect(g, x, y, w, h, 8); g.stroke(); }
      this.text(g, k, x + w / 2, y + h / 2 + 1, 22, flash ? '#2a1a5c' : '#fff');
      this.padRects.push({ kana: k, x, y, w, h });
    });
  }

  private drawResult(g: CanvasRenderingContext2D): void {
    this.toggles(g);
    const s = this.session;
    const full = this.mode === 'full';
    this.text(g, full ? 'けっか' : `${this.practiceLine + 1}行目の練習`, 480, 62, 34, '#fff');
    const rank = full ? s.rank : s.runs[0].rank;
    const pop = Math.min(1, (this.frame - this.resultFrame) / 14);
    g.save();
    g.translate(190, 220);
    g.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    this.text(g, rank, 0, 0, 170, RANK_COLOR[rank]);
    g.restore();
    this.text(g, `${s.score} 点`, 190, 340, 34, '#fff');
    this.text(g, full ? (s.cleared ? 'クリア！' : 'あと少し。苦手な行を練習しよう') : '', 190, 382, 18, s.cleared ? '#ffd84a' : '#c8d0ff', 'center', 500);

    // 行ごとのランク。タップでその行を練習
    const worst = full ? s.runs.reduce((a, r) => (r.ratio < a.ratio ? r : a), s.runs[0]) : null;
    this.text(g, full ? '行ごとのランク（タップ／数字キーで練習）' : '', 640, 112, 16, '#c8d0ff', 'center', 500);
    const rows = full ? s.runs : [];
    rows.forEach((r, i) => {
      const y = 134 + i * 52;
      const isWorst = worst === r && r.rank !== 'S';
      this.chip(g, '', 400, y, 480, 44, () => this.startPlay('practice', r.line.index), { stroke: isWorst ? '#ffd84a' : undefined });
      this.text(g, `${r.line.index + 1}`, 424, y + 23, 20, '#c8d0ff');
      this.text(g, r.line.text, 456, y + 23, 18, '#fff', 'left', 500);
      this.text(g, `${Math.round(r.ratio * 100)}%`, 780, y + 23, 16, '#c8d0ff');
      this.text(g, r.rank, 850, y + 23, 30, RANK_COLOR[r.rank]);
      if (isWorst) this.text(g, '← ここを練習', 396, y + 23, 13, '#ffd84a', 'right');
    });
    if (!full) {
      const r = s.runs[0];
      this.text(g, `ぴったり ${r.perfects}/10　ミスタイプ ${r.typos}`, 640, 180, 22, '#fff');
      const dm = r.results.filter((x): x is Judged => !!x && x.diffMs !== null && x.verdict !== 'perfect');
      this.text(g, dm.length ? `ずれた文字：${dm.map((x) => r.line.moras[x.index].kana + (x.diffMs! > 0 ? '+' : '') + Math.round(x.diffMs!)).join(' ')}` : 'ずれなし！', 640, 224, 16, '#c8d0ff', 'center', 500);
    }
    const by = full ? 470 : 330;
    this.chip(g, 'もう一度 (Enter)', 400, by, 230, 52, () => this.retry(), { fill: '#ffd84a', color: '#2a1a5c', size: 22 });
    this.chip(g, 'タイトル (Esc)', 650, by, 230, 52, () => { this.scene = 'title'; }, { size: 20 });
  }
}

function inside(b: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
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

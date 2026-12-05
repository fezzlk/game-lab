import { P } from './params';
import { PREVIEW_SEC, type Line } from './lyrics';

export type Verdict = 'perfect' | 'early' | 'late' | 'miss';
export type Rank = 'S' | 'A' | 'B' | 'C';

export interface Judged {
  index: number;
  verdict: Verdict;
  /** 打ち終わりと歌の拍のずれ（ms。マイナスは早い）。ミスは null */
  diffMs: number | null;
  points: number;
}

export type PressResult =
  | { kind: 'ignored' }
  | { kind: 'typo' }
  | { kind: 'progress' }
  | { kind: 'judged'; judged: Judged };

export type SessionEvent =
  | { kind: 'judge'; line: number; judged: Judged }
  | { kind: 'typo'; line: number }
  | { kind: 'progress'; line: number }
  | { kind: 'lineDone'; line: number; rank: Rank; ratio: number; score: number; perfects: number };

/** 倍率：ぴったりが続くほど上がる。ずれた行は ×1 で固定（次の行まで取り戻せない） */
export function multAt(streak: number, broken: boolean): number {
  if (broken) return 1;
  return Math.min(P.maxMult, 1 + Math.floor(streak / P.streakPerLevel));
}

/** 全部ぴったりのときの1行の点（ランクの分母） */
export function idealLineScore(moraCount: number): number {
  let s = 0;
  for (let i = 0; i < moraCount; i++) s += P.basePoints * multAt(i, false);
  return s;
}

export function lineRank(ratio: number, allPerfect: boolean): Rank {
  if (allPerfect) return 'S';
  if (ratio >= P.lineRankA) return 'A';
  if (ratio >= P.lineRankB) return 'B';
  return 'C';
}

export function totalRank(ratio: number): Rank {
  if (ratio >= P.rankS) return 'S';
  if (ratio >= P.rankA) return 'A';
  if (ratio >= P.rankB) return 'B';
  return 'C';
}

/** 1行ぶんの入力と採点。時刻 t は曲の頭からの秒 */
export class LineRun {
  idx = 0;
  buffer = '';
  streak = 0;
  broken = false;
  score = 0;
  typos = 0;
  perfects = 0;
  results: (Judged | null)[];
  /** ミス直後のこの時刻まで、残りの打鍵は打ち間違いに数えない（途中まで打っていた文字の残り） */
  private graceT = -Infinity;
  readonly maxScore: number;

  constructor(readonly line: Line) {
    this.results = line.moras.map(() => null);
    this.maxScore = idealLineScore(line.moras.length);
  }

  get done(): boolean { return this.idx >= this.line.moras.length; }
  get mult(): number { return multAt(this.streak, this.broken); }
  get ratio(): number { return this.score / this.maxScore; }
  get rank(): Rank { return lineRank(this.ratio, this.perfects === this.line.moras.length && this.typos === 0); }
  /** 入力を受け付け始める時刻 */
  get openT(): number { return this.line.moras[0].time - P.earlyMs / 1000; }
  get closeT(): number { return this.line.moras[this.line.moras.length - 1].time + P.lateMs / 1000; }

  /** 時間切れの文字をミスにする */
  tick(t: number): Judged[] {
    const out: Judged[] = [];
    while (!this.done && t > this.line.moras[this.idx].time + P.lateMs / 1000) {
      out.push(this.settle('miss', null));
    }
    return out;
  }

  /** ローマ字 1 文字 */
  press(letter: string, t: number): PressResult {
    if (this.done) return { kind: 'ignored' };
    const m = this.line.moras[this.idx];
    // 拍よりずっと前の入力は無視（先に打ち込んで押し切れないように）
    if (t < m.time - P.earlyMs / 1000) return { kind: 'ignored' };
    const next = this.buffer + letter;
    const cands = m.romaji.filter((r) => r.startsWith(next));
    if (cands.length === 0) return t < this.graceT ? { kind: 'ignored' } : this.typo();
    this.buffer = next;
    if (m.romaji.includes(next)) return { kind: 'judged', judged: this.complete(t) };
    return { kind: 'progress' };
  }

  /** かなパッドの 1 タップ（1文字ぶん） */
  pressKana(kana: string, t: number): PressResult {
    if (this.done) return { kind: 'ignored' };
    const m = this.line.moras[this.idx];
    if (t < m.time - P.earlyMs / 1000) return { kind: 'ignored' };
    if (kana !== m.kana) return t < this.graceT ? { kind: 'ignored' } : this.typo();
    return { kind: 'judged', judged: this.complete(t) };
  }

  private typo(): PressResult {
    this.typos++;
    if (P.typoBreaks) { this.streak = 0; this.broken = true; }
    return { kind: 'typo' };
  }

  private complete(t: number): Judged {
    const diff = (t - this.line.moras[this.idx].time) * 1000;
    const verdict: Verdict = Math.abs(diff) <= P.perfectMs ? 'perfect' : diff < 0 ? 'early' : 'late';
    return this.settle(verdict, diff);
  }

  private settle(verdict: Verdict, diffMs: number | null): Judged {
    let points = 0;
    if (verdict === 'perfect') {
      points = P.basePoints * this.mult;
      if (!this.broken) this.streak++;
      this.perfects++;
    } else {
      points = verdict === 'miss' ? 0 : P.offPoints;
      this.streak = 0;
      this.broken = true;
    }
    if (verdict === 'miss') this.graceT = this.line.moras[this.idx].time + P.lateMs / 1000 + 0.2;
    const judged: Judged = { index: this.idx, verdict, diffMs, points };
    this.results[this.idx] = judged;
    this.score += points;
    this.idx++;
    this.buffer = '';
    return judged;
  }
}

/** 曲全体（または練習の1行）の進行。上から順に行を処理する */
export class Session {
  readonly runs: LineRun[];
  private events: SessionEvent[] = [];
  private reported = new Set<number>();

  constructor(lines: Line[]) {
    this.runs = lines.map((l) => new LineRun(l));
  }

  get finished(): boolean { return this.runs.every((r) => r.done); }
  /** いま入力を受ける行（まだ終わっていない最初の行） */
  get current(): LineRun | null { return this.runs.find((r) => !r.done) ?? null; }
  get score(): number { return this.runs.reduce((a, r) => a + r.score, 0); }
  get maxScore(): number { return this.runs.reduce((a, r) => a + r.maxScore, 0); }
  get ratio(): number { return this.score / this.maxScore; }
  get rank(): Rank { return totalRank(this.ratio); }
  get cleared(): boolean { return this.ratio >= P.rankB; }

  drain(): SessionEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** 毎フレーム呼ぶ（時間切れの処理） */
  tick(t: number): void {
    // 古い行から順に、時間切れの文字をミスにする（行が終わったら次の行へ）
    for (let r = this.current; r; r = this.current) {
      for (const j of r.tick(t)) this.events.push({ kind: 'judge', line: r.line.index, judged: j });
      this.afterRun(r);
      if (!r.done) break;
    }
  }

  key(letter: string, t: number): PressResult {
    this.tick(t);
    const r = this.current;
    if (!r || t < r.openT) return { kind: 'ignored' };
    return this.handle(r, r.press(letter, t));
  }

  kana(kana: string, t: number): PressResult {
    this.tick(t);
    const r = this.current;
    if (!r || t < r.openT) return { kind: 'ignored' };
    return this.handle(r, r.pressKana(kana, t));
  }

  /** 歌詞を見せ始めてよい時刻か（行の最初の文字の少し前） */
  previewing(run: LineRun, t: number): boolean {
    return t >= run.line.moras[0].time - PREVIEW_SEC;
  }

  private handle(r: LineRun, res: PressResult): PressResult {
    const line = r.line.index;
    if (res.kind === 'judged') this.events.push({ kind: 'judge', line, judged: res.judged });
    else if (res.kind === 'typo') this.events.push({ kind: 'typo', line });
    else if (res.kind === 'progress') this.events.push({ kind: 'progress', line });
    this.afterRun(r);
    return res;
  }

  private afterRun(r: LineRun): void {
    if (r.done && !this.reported.has(r.line.index)) {
      this.reported.add(r.line.index);
      this.events.push({ kind: 'lineDone', line: r.line.index, rank: r.rank, ratio: r.ratio, score: r.score, perfects: r.perfects });
    }
  }
}

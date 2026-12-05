import { NUM_TYPES, toCounts } from './tiles';

/**
 * シャンテン数と和了の形。TsumoAI（app/domain/shanten.py・decomposition.py）に合わせている。
 * 13枚で聴牌＝0、14枚で和了形＝-1。字牌は順子・搭子にならない。
 *
 * 速さのため、萬子・筒子・索子・字牌の4つのまとまりごとに「作れる（面子数, 搭子数）の組」を求めて覚えておき、
 * それを組み合わせる（まとまりの形の種類は限られるので、覚えておけばほぼ一瞬になる）。
 */
type MT = [m: number, t: number];

/** 良い組だけを残す（面子も搭子も多い方が常に良い） */
function pareto(list: MT[]): MT[] {
  const out: MT[] = [];
  for (const [m, t] of list) {
    if (list.some(([m2, t2]) => (m2 > m && t2 >= t) || (m2 >= m && t2 > t))) continue;
    if (!out.some(([m2, t2]) => m2 === m && t2 === t)) out.push([m, t]);
  }
  return out;
}

const suitMemo = new Map<number, MT[]>();
/** 数牌1色（9種の枚数）で作れる（面子, 搭子）の組 */
function suitOptions(c: number[]): MT[] {
  let key = 0;
  for (let i = 0; i < 9; i++) key = key * 5 + c[i];
  const hit = suitMemo.get(key);
  if (hit) return hit;
  const found: MT[] = [];
  const rec = (start: number, m: number, t: number): void => {
    let i = start;
    while (i < 9 && c[i] === 0) i++;
    if (i >= 9) { found.push([m, t]); return; }
    if (c[i] >= 3) { c[i] -= 3; rec(i, m + 1, t); c[i] += 3; }
    if (i <= 6 && c[i + 1] > 0 && c[i + 2] > 0) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, m + 1, t); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) { c[i] -= 2; rec(i, m, t + 1); c[i] += 2; }
    if (i <= 7 && c[i + 1] > 0) { c[i]--; c[i + 1]--; rec(i, m, t + 1); c[i]++; c[i + 1]++; }
    if (i <= 6 && c[i + 2] > 0) { c[i]--; c[i + 2]--; rec(i, m, t + 1); c[i]++; c[i + 2]++; }
    c[i]--; rec(i, m, t); c[i]++; // この牌は孤立として扱う
  };
  rec(0, 0, 0);
  const res = pareto(found);
  suitMemo.set(key, res);
  return res;
}

/** 字牌（7種の枚数）：刻子と対子（搭子扱い）だけ */
function honorOptions(c: number[]): MT[] {
  let m = 0, t = 0;
  for (const n of c) { if (n >= 3) m++; else if (n === 2) t++; }
  return [[m, t]];
}

function groupOptions(counts: readonly number[]): MT[][] {
  return [
    suitOptions(counts.slice(0, 9)), suitOptions(counts.slice(9, 18)), suitOptions(counts.slice(18, 27)),
    honorOptions(counts.slice(27, 34)),
  ];
}

function bestFrom(groups: MT[][], head: number): number {
  let best = 8;
  for (const a of groups[0]) for (const b of groups[1]) for (const c of groups[2]) for (const d of groups[3]) {
    const m = a[0] + b[0] + c[0] + d[0];
    const t = a[1] + b[1] + c[1] + d[1];
    best = Math.min(best, 8 - 2 * m - Math.min(t, 4 - m) - head);
  }
  return best;
}

/** 通常形（4面子1雀頭）のシャンテン数 */
export function shantenNormal(counts: readonly number[]): number {
  let best = bestFrom(groupOptions(counts), 0);
  const c = [...counts];
  for (let i = 0; i < NUM_TYPES; i++) {
    if (c[i] < 2) continue;
    c[i] -= 2;
    best = Math.min(best, bestFrom(groupOptions(c), 1));
    c[i] += 2;
  }
  return best;
}

/** 七対子のシャンテン数（同じ牌4枚は2対子と数えない：異なる7種が要る） */
export function shantenChiitoi(counts: readonly number[]): number {
  let pairs = 0, kinds = 0;
  for (const n of counts) { if (n >= 2) pairs++; if (n >= 1) kinds++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

export const YAOCHU = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** 国士無双のシャンテン数 */
export function shantenKokushi(counts: readonly number[]): number {
  let kinds = 0, pair = 0;
  for (const t of YAOCHU) { if (counts[t] > 0) kinds++; if (counts[t] >= 2) pair = 1; }
  return 13 - kinds - pair;
}

const memo = new Map<string, number>();
/** 同じ形は何度も聞かれる（受け入れの計算）のでメモする */
export function shanten(counts: readonly number[]): number {
  const key = counts.join('');
  let v = memo.get(key);
  if (v === undefined) {
    v = Math.min(shantenNormal(counts), shantenChiitoi(counts), shantenKokushi(counts));
    if (memo.size > 200000) memo.clear();
    memo.set(key, v);
  }
  return v;
}

/** 14枚が和了形か */
export const isWin = (counts: readonly number[]): boolean => shanten(counts) === -1;

/** 数牌は近くに牌がある種類、字牌は持っている種類だけが通常形・七対子を進められる。国士は么九牌 */
function candidates(c: readonly number[]): number[] {
  const out = new Set<number>();
  for (let t = 0; t < NUM_TYPES; t++) {
    if (c[t] > 0) out.add(t);
    if (t < 27 && c[t] > 0) {
      const pos = t % 9;
      for (let d = -2; d <= 2; d++) {
        const p = pos + d;
        if (p >= 0 && p <= 8) out.add(t + d);
      }
    }
  }
  if (shantenKokushi(c) <= 2) for (const t of YAOCHU) out.add(t);
  return [...out].sort((a, b) => a - b);
}

/** 13枚の手牌の待ち（足すと和了になる牌の種類） */
export function waitsOf(c13: readonly number[]): number[] {
  const c = [...c13];
  const out: number[] = [];
  for (let t = 0; t < NUM_TYPES; t++) {
    if (c[t] >= 4) continue;
    c[t]++;
    if (isWin(c)) out.push(t);
    c[t]--;
  }
  return out;
}

/** 受け入れ（引くとシャンテンが進む牌）と、その見えていない残り枚数の合計 */
export function ukeire(c13: readonly number[], unseen: readonly number[]): { tiles: number[]; count: number } {
  const base = shanten(c13);
  const c = [...c13];
  const tiles: number[] = [];
  let count = 0;
  for (const t of candidates(c)) {
    if (unseen[t] <= 0 || c[t] >= 4) continue;
    c[t]++;
    if (shanten(c) < base) { tiles.push(t); count += unseen[t]; }
    c[t]--;
  }
  return { tiles, count };
}

export interface DiscardEval { tile: number; shanten: number; ukeire: number }

/** 14枚（種類）から1枚切る選択肢を、牌効率の良い順に並べる（シャンテン小→受け入れ大） */
export function evaluateDiscards(types14: readonly number[], unseen: readonly number[]): DiscardEval[] {
  const c = toCounts(types14);
  const out: DiscardEval[] = [];
  for (const tile of [...new Set(types14)].sort((a, b) => a - b)) {
    c[tile]--;
    out.push({ tile, shanten: shanten(c), ukeire: ukeire(c, unseen).count });
    c[tile]++;
  }
  return out.sort((a, b) => a.shanten - b.shanten || b.ukeire - a.ukeire || a.tile - b.tile);
}

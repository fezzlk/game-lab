import { NUM_TYPES, sortTiles, toCounts } from './tiles';

/** 通常形（4面子1雀頭）のシャンテン数。13枚で聴牌＝0、14枚で和了形＝-1 */
export function shantenNormal(counts: readonly number[]): number {
  const c = [...counts];
  let best = 8;
  let head = 0;
  const rec = (start: number, m: number, t: number): void => {
    let i = start;
    while (i < NUM_TYPES && c[i] === 0) i++;
    if (i >= NUM_TYPES) {
      const taatsu = Math.min(t, 4 - m);
      best = Math.min(best, 8 - 2 * m - taatsu - head);
      return;
    }
    const pos = i % 9;
    if (c[i] >= 3) { c[i] -= 3; rec(i, m + 1, t); c[i] += 3; }
    if (pos <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--; rec(i, m + 1, t); c[i]++; c[i + 1]++; c[i + 2]++;
    }
    if (c[i] >= 2) { c[i] -= 2; rec(i, m, t + 1); c[i] += 2; }
    if (pos <= 7 && c[i + 1] > 0) { c[i]--; c[i + 1]--; rec(i, m, t + 1); c[i]++; c[i + 1]++; }
    if (pos <= 6 && c[i + 2] > 0) { c[i]--; c[i + 2]--; rec(i, m, t + 1); c[i]++; c[i + 2]++; }
    c[i]--; rec(i, m, t); c[i]++; // この牌は孤立として扱う
  };
  head = 0;
  rec(0, 0, 0);
  for (let i = 0; i < NUM_TYPES; i++) {
    if (c[i] >= 2) { c[i] -= 2; head = 1; rec(0, 0, 0); c[i] += 2; }
  }
  return best;
}

/** 七対子のシャンテン数 */
export function shantenChiitoi(counts: readonly number[]): number {
  let pairs = 0, kinds = 0;
  for (const n of counts) { if (n >= 2) pairs++; if (n >= 1) kinds++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

const memo = new Map<string, number>();
/** 同じ形は何度も聞かれる（受け入れの計算）のでメモする */
export function shanten(counts: readonly number[]): number {
  const key = counts.join('');
  let v = memo.get(key);
  if (v === undefined) {
    v = Math.min(shantenNormal(counts), shantenChiitoi(counts));
    if (memo.size > 200000) memo.clear();
    memo.set(key, v);
  }
  return v;
}

/** 14枚が和了形か */
export const isWin = (counts: readonly number[]): boolean => shanten(counts) === -1;

/** 近くに牌がある種類だけが、通常形のシャンテンを進められる */
function candidates(c: readonly number[]): number[] {
  const out: number[] = [];
  for (let t = 0; t < NUM_TYPES; t++) {
    const pos = t % 9;
    let near = c[t] > 0;
    for (let d = -2; d <= 2 && !near; d++) {
      const p = pos + d;
      if (p >= 0 && p <= 8 && c[t + d] > 0) near = true;
    }
    if (near) out.push(t);
  }
  return out;
}

/** 13枚の手牌の待ち（足すと和了になる牌の種類） */
export function waitsOf(c13: readonly number[]): number[] {
  const c = [...c13];
  const out: number[] = [];
  for (const t of candidates(c)) {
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

/** 14枚から1枚切る選択肢を、牌効率の良い順に並べる（シャンテン小→受け入れ大） */
export function evaluateDiscards(tiles14: readonly number[], unseen: readonly number[]): DiscardEval[] {
  const c = toCounts(tiles14);
  const out: DiscardEval[] = [];
  for (const tile of sortTiles([...new Set(tiles14)])) {
    c[tile]--;
    out.push({ tile, shanten: shanten(c), ukeire: ukeire(c, unseen).count });
    c[tile]++;
  }
  return out.sort((a, b) => a.shanten - b.shanten || b.ukeire - a.ukeire || a.tile - b.tile);
}

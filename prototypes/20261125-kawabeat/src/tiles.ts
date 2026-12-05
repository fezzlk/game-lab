/** 牌は 0〜26 の数。0〜8＝萬子1〜9、9〜17＝筒子、18〜26＝索子（字牌なし） */
export const NUM_TYPES = 27;
export const suitOf = (t: number): number => Math.floor(t / 9);
export const numOf = (t: number): number => (t % 9) + 1;
export const SUIT_CHAR = ['m', 'p', 's'] as const;
export const SUIT_KANJI = ['萬', '筒', '索'] as const;
export const tileName = (t: number): string => `${numOf(t)}${SUIT_CHAR[suitOf(t)]}`;
export const isTerminal = (t: number): boolean => numOf(t) === 1 || numOf(t) === 9;

export function toCounts(tiles: readonly number[]): number[] {
  const c = new Array<number>(NUM_TYPES).fill(0);
  for (const t of tiles) c[t]++;
  return c;
}

export const sortTiles = (tiles: readonly number[]): number[] => [...tiles].sort((a, b) => a - b);

/** "123m456p11s" のような表記から牌の列を作る（テストと検証用） */
export function parseHand(s: string): number[] {
  const out: number[] = [];
  let digits: number[] = [];
  for (const ch of s) {
    if (ch >= '0' && ch <= '9') digits.push(Number(ch));
    else {
      const suit = SUIT_CHAR.indexOf(ch as 'm');
      if (suit < 0) continue;
      for (const d of digits) out.push(suit * 9 + d - 1);
      digits = [];
    }
  }
  return out;
}

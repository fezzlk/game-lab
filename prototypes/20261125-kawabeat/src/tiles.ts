/**
 * 牌。TsumoAI（app/domain/tiles.py）と同じ並びで扱う。
 * - 種類 0〜33：0〜8 萬子1〜9、9〜17 筒子、18〜26 索子、27〜30 東南西北、31〜33 白發中
 * - 1枚ずつは ID 0〜135（種類×4＋何枚目）で持つ。各色の5の1枚目（ID の4で割った余りが0）が赤5
 */
export const NUM_TYPES = 34;
export const EAST = 27, SOUTH = 28, WEST = 29, NORTH = 30, HAKU = 31, HATSU = 32, CHUN = 33;

export const typeOf = (id: number): number => id >> 2;
export const isRedId = (id: number, redFives: boolean): boolean =>
  redFives && (id & 3) === 0 && typeOf(id) < 27 && typeOf(id) % 9 === 4;

export const isHonor = (t: number): boolean => t >= 27;
export const suitOf = (t: number): number => (t < 27 ? Math.floor(t / 9) : 3);
export const numOf = (t: number): number => (t < 27 ? (t % 9) + 1 : 0);
export const isTerminal = (t: number): boolean => t < 27 && (t % 9 === 0 || t % 9 === 8);
export const isTerminalOrHonor = (t: number): boolean => isHonor(t) || isTerminal(t);
export const isSimple = (t: number): boolean => !isTerminalOrHonor(t);

export const SUIT_CHAR = ['m', 'p', 's'] as const;
export const SUIT_KANJI = ['萬', '筒', '索'] as const;
export const HONOR_KANJI = ['東', '南', '西', '北', '白', '發', '中'] as const;
/** TsumoAI の表記（1m, E, P=白, F=發, C=中） */
export const HONOR_CODE = ['E', 'S', 'W', 'N', 'P', 'F', 'C'] as const;

export const tileName = (t: number): string => (t < 27 ? `${numOf(t)}${SUIT_CHAR[suitOf(t)]}` : HONOR_KANJI[t - 27]);
export const tileCode = (t: number): string => (t < 27 ? `${numOf(t)}${SUIT_CHAR[suitOf(t)]}` : HONOR_CODE[t - 27]);
export function codeToType(code: string): number {
  const h = HONOR_CODE.indexOf(code as 'E');
  if (h >= 0) return 27 + h;
  return SUIT_CHAR.indexOf(code[1] as 'm') * 9 + Number(code[0]) - 1;
}

/** 種類の枚数表 */
export function toCounts(types: readonly number[]): number[] {
  const c = new Array<number>(NUM_TYPES).fill(0);
  for (const t of types) c[t]++;
  return c;
}

/** ID の列を種類の列にする */
export const typesOf = (ids: readonly number[]): number[] => ids.map(typeOf);
/** ID を種類順（同じ種類は赤5が先）に並べる */
export const sortIds = (ids: readonly number[]): number[] => [...ids].sort((a, b) => a - b);

/** ドラ表示牌の次がドラ（9→1、北→東、中→白） */
export function doraOf(indicator: number): number {
  if (indicator < 27) return indicator % 9 === 8 ? indicator - 8 : indicator + 1;
  if (indicator <= NORTH) return indicator === NORTH ? EAST : indicator + 1;
  return indicator === CHUN ? HAKU : indicator + 1;
}

/**
 * "123m456p11z" のような表記から種類の列を作る（テストと検証用）。
 * z は 1〜7＝東南西北白發中。0 または r 付き（r5m）は赤5として数えず、種類は5
 */
export function parseHand(s: string): number[] {
  const out: number[] = [];
  let digits: number[] = [];
  for (const ch of s) {
    if (ch >= '0' && ch <= '9') digits.push(ch === '0' ? 5 : Number(ch));
    else if (ch === 'z') { for (const d of digits) out.push(27 + d - 1); digits = []; }
    else {
      const suit = SUIT_CHAR.indexOf(ch as 'm');
      if (suit < 0) continue;
      for (const d of digits) out.push(suit * 9 + d - 1);
      digits = [];
    }
  }
  return out;
}

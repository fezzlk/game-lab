import { P } from './params';
import { isTerminal, suitOf } from './tiles';
import { shantenChiitoi } from './shanten';
import type { Grade } from './round';

export interface Yaku { names: string[]; mult: number }

/** 和了形（14枚の枚数表）の簡易役。役なしでも和了は和了（気軽に遊ぶため） */
export function yakuOf(counts: readonly number[]): Yaku {
  const names: string[] = [];
  let mult = 1;
  const used: number[] = [];
  counts.forEach((n, t) => { if (n > 0) used.push(t); });
  if (shantenChiitoi(counts) === -1) { names.push('七対子'); mult += P.chiitoiBonus; }
  if (used.every((t) => !isTerminal(t))) { names.push('断幺九'); mult += P.tanyaoBonus; }
  if (used.every((t) => suitOf(t) === suitOf(used[0]))) { names.push('清一色'); mult += P.chinitsuBonus; }
  return { names, mult };
}

/** 1回の打牌で貯まる練習点。コンボで倍率がつく（切れた打牌では 0 点でコンボも切れる） */
export function discardPoints(grade: Grade, quick: boolean, combo: number): number {
  const base = grade === 'best' ? P.bestPoints : grade === 'good' ? P.goodPoints : grade === 'safe' ? P.safePoints : 0;
  if (base === 0) return 0;
  const mult = 1 + Math.min(P.comboMax, combo * P.comboStep);
  return Math.round((base + (quick ? P.quickPoints : 0)) * mult);
}

/** コンボが続く打牌か */
export const keepsCombo = (grade: Grade, auto: boolean): boolean => !auto && (grade === 'best' || grade === 'good' || grade === 'safe');

export interface RoundSummary {
  status: 'win' | 'dealtIn' | 'oppTsumo' | 'draw';
  /** 打牌ごとの練習点の合計 */
  practice: number;
  yakuMult: number;
  /** 和了したときの残りツモ */
  turnsLeft: number;
  tenpai: boolean;
}

/** 局の得点。放銃だけが練習点も失う（自分の選択ミスなので。相手のツモは運なので練習点を残す） */
export function scoreRound(s: RoundSummary): number {
  switch (s.status) {
    case 'win': return Math.round(P.winBase * s.yakuMult) + s.turnsLeft * P.speedBonus + s.practice;
    case 'draw': return P.survivePoints + (s.tenpai ? P.tenpaiPoints : 0) + s.practice;
    case 'oppTsumo': return s.practice - P.oppTsumoPenalty; // 運の局なので、積んだ練習点は残す
    case 'dealtIn': return -P.dealInPenalty;
  }
}

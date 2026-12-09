import { P } from './params';
import type { Grade } from './round';
import type { ScoreResult } from './yaku';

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
  /** 和了・放銃・相手ツモの点数（相手の手のときは相手の点数） */
  result: ScoreResult | null;
  /** 流局のとき自分が聴牌か */
  tenpai: boolean;
  /** 自分がリーチしたか（リーチ棒 1000 点を出している） */
  myRiichi: boolean;
}

/**
 * 局の点棒の収支（実際の点数）。自分は子。
 * - 和了：受け取る合計（リーチ棒は戻るので差し引きなし）
 * - 放銃：相手のロンの点数を払う
 * - 相手のツモ：子の支払い分を払う
 * - 流局：ノーテンなら罰符（相手はいつも聴牌）
 * リーチ棒は和了しなかった局では失う
 */
export function pointsDelta(s: RoundSummary): number {
  const stick = s.myRiichi ? P.riichiCost : 0;
  switch (s.status) {
    case 'win': return s.result?.total ?? 0;
    case 'dealtIn': return -(s.result?.ron ?? 0) - stick;
    case 'oppTsumo': return -(s.result?.tsumoNonDealer ?? 0) - stick;
    case 'draw': return (s.tenpai ? 0 : -P.notenPenalty) - stick;
  }
}

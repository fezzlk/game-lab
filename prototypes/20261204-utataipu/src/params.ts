/**
 * 調整値はすべてここに集める（桜井氏の動画 #046「調整をしやすくする仕組み」）。
 * 時間は秒・ms、距離は px（論理解像度 960×540）。
 * `?debug` を付けて開くと、ここの値をスライダーで実行中に変えられる（#193）。
 * 注意：テンポ・判定幅はプレイを始めるたびに読み直される。
 */
export const P = {
  // --- 曲 ---
  /** 【テンポ】BPM。遅くするほど練習しやすい */
  bpm: 100,
  /** 【ガイド音の大きさ】歌のメロディ（0〜1） */
  guideVol: 0.5,
  /** 【伴奏の大きさ】0〜1 */
  backVol: 0.6,
  /** 【音のずれの補正】ms。プラスにすると判定を遅らせる（音が遅れて聞こえる環境用） */
  audioOffsetMs: 0,

  // --- 判定（歌の拍と、打ち終わった瞬間のずれ） ---
  /** 【ぴったりの幅】ms。この範囲なら「ぴったり」 */
  perfectMs: 80,
  /** 【はやいの幅】ms。拍よりこれ以上前に打った文字は無視される（先打ちで押し切れない） */
  earlyMs: 260,
  /** 【おそいの幅】ms。拍からこれを過ぎると「ミス」になって次の文字へ */
  lateMs: 220,

  // --- 採点 ---
  /** 【基本点】ぴったり1文字の点（倍率の前） */
  basePoints: 100,
  /** 【ずれ点】はやい・おそいの点（倍率なし） */
  offPoints: 30,
  /** 【倍率が上がる文字数】ぴったりがこの文字数続くごとに倍率が1上がる */
  streakPerLevel: 3,
  /** 【倍率の上限】 */
  maxMult: 4,
  /** 【ミスタイプで倍率が切れる】1＝切れる（その行は×1固定）、0＝切れない */
  typoBreaks: 1,

  // --- ランク ---
  /** 【行ランクAの線】その行の理想点に対する割合 */
  lineRankA: 0.7,
  /** 【行ランクBの線】 */
  lineRankB: 0.4,
  /** 【総合ランクSの線】 */
  rankS: 0.95,
  /** 【総合ランクAの線】 */
  rankA: 0.75,
  /** 【総合ランクBの線＝クリアライン】 */
  rankB: 0.5,

  // --- 画面 ---
  /** 【輪が縮み始めるまで】秒。拍のこの秒数前から、文字のまわりの輪が縮んで合図になる */
  approachSec: 0.9,
  /** 【行結果を見せる時間】秒 */
  lineResultSec: 1.5,
};

export type ParamKey = keyof typeof P;

/** デバッグパネル用のスライダー範囲 */
export const PARAM_RANGE: Partial<Record<ParamKey, [number, number, number]>> = {
  bpm: [60, 160, 1],
  guideVol: [0, 1, 0.05],
  backVol: [0, 1, 0.05],
  audioOffsetMs: [-200, 300, 5],
  perfectMs: [20, 200, 5],
  earlyMs: [80, 500, 10],
  lateMs: [80, 500, 10],
  basePoints: [10, 500, 10],
  offPoints: [0, 100, 5],
  streakPerLevel: [1, 8, 1],
  maxMult: [1, 8, 1],
  typoBreaks: [0, 1, 1],
  lineRankA: [0.3, 1, 0.05],
  lineRankB: [0.1, 1, 0.05],
  rankS: [0.5, 1, 0.01],
  rankA: [0.3, 1, 0.01],
  rankB: [0.1, 1, 0.01],
  approachSec: [0.3, 2, 0.05],
  lineResultSec: [0.5, 3, 0.1],
};

/** 論理解像度 */
export const VIEW_W = 960;
export const VIEW_H = 540;

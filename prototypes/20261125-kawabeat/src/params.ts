/**
 * 調整値はすべてここに集める（桜井氏の動画 #046「調整をしやすくする仕組み」）。
 * 時間の単位は 60fps 固定ステップの 1 フレーム。`?debug` で実行中に変えられる。
 */
export const P = {
  // --- テンポ ---
  /** 【テンポ】BPM。1拍＝3600÷BPM フレーム（#025 ゲームに合ったテンポ感） */
  bpm: 88,
  /** 【1手の拍数】ツモってからこの拍数のうちに切る。間に合わないとツモ切り */
  beatsPerTurn: 4,
  /** 【始まる前の拍数】配牌を見せるカウントイン */
  introBeats: 2,

  // --- 局 ---
  /** 【ツモ回数】この回数で流局 */
  maxTurns: 18,
  /** 【相手のリーチ最速】自分の何回目の打牌のあとにリーチするか（最小） */
  riichiTurnMin: 8,
  /** 【相手のリーチ最遅】 */
  riichiTurnMax: 12,
  /** 【相手の待ちの最大枚数】山に残っている当たり牌がこれより多い局は作り直す（相手が強すぎないように） */
  oppWaitMaxCopies: 4,
  /** 【配牌の最低シャンテン】これ未満の配牌は配り直す（何もしないで和了できないように） */
  minDealShanten: 2,
  /** 【配牌の最高シャンテン】これより悪い配牌は配り直す（字牌が入ってばらばらな配牌が増えたため） */
  maxDealShanten: 3,

  // --- 点数（実際の麻雀の点数。自分は子。TsumoAI の計算に合わせる） ---
  /** 【赤ドラ】1で各色の5を1枚ずつ赤5にする */
  redFives: 1,
  /** 【最初の持ち点】 */
  startPoints: 25000,
  /** 【リーチ棒】リーチで出す点数（和了すると戻る） */
  riichiCost: 1000,
  /** 【ノーテン罰符】流局でノーテンのとき払う点数（相手はいつも聴牌） */
  notenPenalty: 1000,

  // --- 練習点（牌効率の練習。点棒とは別に積む） ---
  /** 【最善の打牌】牌効率が最善（シャンテンも受け入れも最大）のとき */
  bestPoints: 30,
  /** 【まずまずの打牌】シャンテンは最善で受け入れが最善の75%以上 */
  goodPoints: 15,
  /** 【ベタオリ】リーチ中に現物を切った（効率より安全を選んだ） */
  safePoints: 40,
  /** 【即決ボーナス】この拍数以内に決めた（#025 テンポ） */
  quickPoints: 10,
  /** 【即決とみなす拍数】 */
  quickBeats: 2,
  /** 【コンボ1つあたりの倍率】 */
  comboStep: 0.1,
  /** 【コンボ倍率の上限】 */
  comboMax: 2,

  // --- 補助 ---
  /** 【安全牌のヒント】1で、リーチ中に現物（○）と筋（△）を手牌に表示する */
  safeHint: 1,
  /** 【音量】 */
  volume: 0.5,
};

export type ParamKey = keyof typeof P;

export const PARAM_RANGE: Partial<Record<ParamKey, [number, number, number]>> = {
  bpm: [60, 140, 1],
  beatsPerTurn: [1, 12, 1],
  introBeats: [0, 8, 1],
  maxTurns: [8, 24, 1],
  oppWaitMaxCopies: [1, 12, 1],
  maxDealShanten: [2, 6, 1],
  riichiTurnMin: [2, 12, 1],
  riichiTurnMax: [2, 14, 1],
  redFives: [0, 1, 1],
  startPoints: [1000, 50000, 1000],
  riichiCost: [0, 3000, 100],
  notenPenalty: [0, 3000, 100],
  bestPoints: [0, 300, 10],
  goodPoints: [0, 300, 10],
  safePoints: [0, 300, 10],
  quickPoints: [0, 200, 5],
  quickBeats: [1, 8, 1],
  comboStep: [0, 0.5, 0.01],
  comboMax: [0, 5, 0.1],
  safeHint: [0, 1, 1],
  volume: [0, 1, 0.05],
};

export const VIEW_W = 960;
export const VIEW_H = 540;

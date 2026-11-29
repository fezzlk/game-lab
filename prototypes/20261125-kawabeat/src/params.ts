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
  oppWaitMaxCopies: 5,
  /** 【配牌の最低シャンテン】これ未満の配牌は配り直す（何もしないで和了できないように） */
  minDealShanten: 2,

  // --- 採点 ---
  /** 【和了の基本点】 */
  winBase: 1000,
  /** 【断幺九の加算倍率】 */
  tanyaoBonus: 0.5,
  /** 【七対子の加算倍率】 */
  chiitoiBonus: 1,
  /** 【清一色の加算倍率】 */
  chinitsuBonus: 2,
  /** 【早和了ボーナス】残りツモ1回あたり */
  speedBonus: 60,
  /** 【最善の打牌】牌効率が最善（シャンテンも受け入れも最大）のとき */
  bestPoints: 100,
  /** 【まずまずの打牌】シャンテンは最善で受け入れが最善の75%以上 */
  goodPoints: 50,
  /** 【ベタオリ】リーチ中に現物を切った（効率より安全を選んだ） */
  safePoints: 70,
  /** 【即決ボーナス】この拍数以内に決めた（#025 テンポ） */
  quickPoints: 30,
  /** 【即決とみなす拍数】 */
  quickBeats: 2,
  /** 【コンボ1つあたりの倍率】 */
  comboStep: 0.1,
  /** 【コンボ倍率の上限】 */
  comboMax: 2,
  /** 【流局で聴牌】 */
  tenpaiPoints: 300,
  /** 【流局で生き残り】 */
  survivePoints: 300,
  /** 【放銃の失点】 */
  dealInPenalty: 500,
  /** 【相手のツモ和了の失点】 */
  oppTsumoPenalty: 300,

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
  riichiTurnMin: [2, 12, 1],
  riichiTurnMax: [2, 14, 1],
  winBase: [100, 5000, 100],
  speedBonus: [0, 200, 5],
  bestPoints: [0, 300, 10],
  goodPoints: [0, 300, 10],
  safePoints: [0, 300, 10],
  quickPoints: [0, 200, 5],
  quickBeats: [1, 8, 1],
  comboStep: [0, 0.5, 0.01],
  comboMax: [0, 5, 0.1],
  tenpaiPoints: [0, 1000, 50],
  survivePoints: [0, 1000, 50],
  dealInPenalty: [0, 3000, 50],
  oppTsumoPenalty: [0, 3000, 50],
  safeHint: [0, 1, 1],
  volume: [0, 1, 0.05],
};

export const VIEW_W = 960;
export const VIEW_H = 540;

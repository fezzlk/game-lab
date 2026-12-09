import { P } from './params';
import { makeRng } from './rng';
import {
  EAST, NUM_TYPES, SOUTH, WEST, isHonor, isRedId, numOf, sortIds, suitOf, toCounts, typeOf, typesOf,
} from './tiles';
import { evaluateDiscards, isWin, shanten, waitsOf } from './shanten';
import { scoreHand, type ScoreResult, type WinContext } from './yaku';

export type Status = 'playing' | 'win' | 'dealtIn' | 'oppTsumo' | 'draw';
/** best＝最善 / good＝まずまず / ok＝シャンテンは保った / bad＝シャンテンが戻った / safe＝効率より安全を選んだ */
export type Grade = 'best' | 'good' | 'ok' | 'bad' | 'safe';
export type Danger = 'none' | 'genbutsu' | 'suji' | 'risky';

export interface DiscardResult {
  /** 切った牌の ID */
  tile: number;
  grade: Grade;
  shanten: number;
  ukeire: number;
  /** 最善の牌の種類 */
  bestTile: number;
  bestUkeire: number;
  danger: Danger;
  auto: boolean;
  /** この打牌でリーチした */
  riichi: boolean;
  status: Status;
}

/**
 * 1 局の進行（DOM を使わない純粋なロジック）。自分（南家・子）と、リーチしてくる相手（西家・子）だけの一人麻雀。
 * 場は東場。牌は ID（種類×4＋何枚目）で持つ。和了は自分のツモと相手のツモ・ロンだけ
 */
export class Round {
  /** 手牌（13枚の ID、並べ替え済み）。ツモ牌は drawn に分けて持つ */
  hand: number[];
  /** ツモ牌の ID。ない間は -1 */
  drawn = -1;
  wall: number[];
  river: number[] = [];
  oppRiver: number[] = [];
  /** 相手の手（13枚の ID） */
  oppHand: number[];
  /** 相手の待ち（種類） */
  oppWaits: number[];
  /** ドラ表示牌・裏ドラ表示牌（ID） */
  doraIndicator: number;
  uraIndicator: number;
  /** 相手の河（リーチ前の分、事前に決めた ID）。自分の k 打目のあとに k 枚目まで見える */
  private oppPreRiver: number[];
  riichiAt: number;
  /** 相手のリーチ */
  riichi = false;
  /** 自分のリーチ */
  myRiichi = false;
  /** 自分がリーチした打牌の巡目（一発の判定用） */
  private myRiichiTurn = -1;
  turn = 0;
  status: Status = 'playing';
  initialShanten: number;
  /** 局の結果の点数（和了・放銃・相手ツモのとき） */
  result: ScoreResult | null = null;
  /** true なら牌効率の採点を省く（でたらめに切るだけのシミュレーションを速くする）。ゲームでは使わない */
  skipGrading = false;

  constructor(public readonly seed: number) {
    const rng = makeRng(seed);
    const shuffle = <T>(a: T[]): T[] => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const lo = Math.min(P.riichiTurnMin, P.riichiTurnMax), hi = Math.max(P.riichiTurnMin, P.riichiTurnMax);
    for (;;) {
      this.riichiAt = lo + Math.floor(rng() * (hi - lo + 1));
      const pool = shuffle(Array.from({ length: 136 }, (_, i) => i));
      // 相手の聴牌形を種類で作り、山から同じ種類の牌を抜いて手にする
      const opp = makeTenpaiHand(rng);
      const oppIds: number[] = [];
      let ok = true;
      for (const t of opp.hand) {
        const i = pool.findIndex((id) => typeOf(id) === t);
        if (i < 0) { ok = false; break; }
        oppIds.push(pool.splice(i, 1)[0]);
      }
      if (!ok) continue;
      // ドラ表示牌と裏ドラ表示牌（王牌から）
      const doraIndicator = pool.pop()!;
      const uraIndicator = pool.pop()!;
      // 相手の河：待ち牌は含めない（フリテンの形＝現物はロンされない）
      const pre: number[] = [];
      for (let i = 0; i < pool.length && pre.length < this.riichiAt; ) {
        if (opp.waits.includes(typeOf(pool[i]))) { i++; continue; }
        pre.push(pool.splice(i, 1)[0]);
      }
      // 自分の配牌（シャンテンが小さすぎれば配り直す）
      let hand: number[] = [];
      for (let k = 0; k < 40; k++) {
        hand = pool.slice(0, 13);
        const sh = shanten(toCounts(typesOf(hand)));
        if (sh >= P.minDealShanten && sh <= Math.max(P.minDealShanten, P.maxDealShanten)) break;
        shuffle(pool);
      }
      const dealSh = shanten(toCounts(typesOf(hand)));
      if (dealSh < P.minDealShanten || dealSh > Math.max(P.minDealShanten, P.maxDealShanten)) continue;
      const wall = pool.slice(13);
      const copies = wall.filter((id) => opp.waits.includes(typeOf(id))).length;
      if (copies < 1 || copies > P.oppWaitMaxCopies) continue; // 待ちが山にない局、多すぎる局は作り直す
      this.oppHand = sortIds(oppIds);
      this.oppWaits = opp.waits;
      this.oppPreRiver = pre;
      this.doraIndicator = doraIndicator;
      this.uraIndicator = uraIndicator;
      this.hand = sortIds(hand);
      this.wall = wall;
      this.initialShanten = shanten(toCounts(typesOf(hand)));
      break;
    }
    this.startTurn();
  }

  /** 手牌＋ツモ牌の ID（ツモ牌が最後） */
  tiles14(): number[] { return this.drawn < 0 ? [...this.hand] : [...this.hand, this.drawn]; }
  /** 手牌＋ツモ牌の種類 */
  types14(): number[] { return typesOf(this.tiles14()); }

  /** 見えていない牌の残り枚数（種類ごと。自分の手・両方の河・ドラ表示牌から数える） */
  unseen(): number[] {
    const c = toCounts(typesOf([...this.tiles14(), ...this.river, ...this.oppRiver, this.doraIndicator]));
    return c.map((n) => 4 - n);
  }

  /** リーチ者に対する安全度（種類で判定）。リーチ前は 'none' */
  dangerOf(t: number): Danger {
    if (!this.riichi) return 'none';
    const riverTypes = typesOf(this.oppRiver);
    if (riverTypes.includes(t)) return 'genbutsu';
    if (isHonor(t)) {
      // 字牌に筋はない。場に3枚見えていれば単騎・双碰でしか当たらないので「ほぼ安全」
      return 4 - this.unseen()[t] >= 3 ? 'suji' : 'risky';
    }
    const n = numOf(t), s = suitOf(t) * 9;
    const has = (m: number): boolean => m >= 1 && m <= 9 && riverTypes.includes(s + m - 1);
    // 筋：1〜3 は +3 側、7〜9 は -3 側が河にあれば。4〜6 は両側が河にあるときだけ（片側だけでは中の形が残る）
    const suji = n <= 3 ? has(n + 3) : n >= 7 ? has(n - 3) : has(n - 3) && has(n + 3);
    return suji ? 'suji' : 'risky';
  }

  private redCount(ids: readonly number[]): number {
    return ids.filter((id) => isRedId(id, P.redFives === 1)).length;
  }

  private winContext(winType: 'tsumo' | 'ron', seatWind: number, ids: readonly number[], riichi: boolean, ippatsu: boolean): WinContext {
    return {
      winType, seatWind, roundWind: EAST, riichi, ippatsu,
      doraIndicators: [typeOf(this.doraIndicator)],
      uraIndicators: [typeOf(this.uraIndicator)],
      akaCount: this.redCount(ids),
    };
  }

  /** 引く牌が残っていれば引く。和了形ならツモ和了、尽きていれば流局 */
  private startTurn(): void {
    if (this.turn >= P.maxTurns || this.wall.length === 0) { this.status = 'draw'; return; }
    this.drawn = this.wall.pop()!;
    this.turn++;
    const ids = this.tiles14();
    if (isWin(toCounts(typesOf(ids)))) {
      const ippatsu = this.myRiichi && this.turn === this.myRiichiTurn + 1;
      // 門前のツモなので門前清自摸和が必ず付く（役なしにはならない）
      this.result = scoreHand(typesOf(ids), typeOf(this.drawn), this.winContext('tsumo', SOUTH, ids, this.myRiichi, ippatsu));
      this.status = 'win';
    }
  }

  /** 残りツモ */
  turnsLeft(): number { return Math.max(0, P.maxTurns - this.turn); }

  /** 流局のとき聴牌か */
  isTenpai(): boolean { return this.drawn < 0 && shanten(toCounts(typesOf(this.hand))) === 0; }

  /** リーチできる打牌（14枚の何枚目か）。聴牌を保てる打牌だけ。リーチ済み・最後のツモでは空 */
  riichiOptions(): number[] {
    if (this.myRiichi || this.drawn < 0 || this.status !== 'playing' || this.turnsLeft() < 1) return [];
    const types = this.types14();
    const out: number[] = [];
    types.forEach((_, i) => {
      const rest = [...types];
      rest.splice(i, 1);
      if (shanten(toCounts(rest)) === 0) out.push(i);
    });
    return out;
  }

  /** 14枚の i 枚目（0〜13、13 がツモ牌）を切る。declareRiichi なら、この打牌でリーチ */
  discard(index: number, auto = false, declareRiichi = false): DiscardResult {
    if (this.status !== 'playing') throw new Error('round is over');
    if (declareRiichi && !this.riichiOptions().includes(index)) throw new Error('cannot riichi with this discard');
    if (this.myRiichi && !auto && index !== this.tiles14().length - 1) throw new Error('after riichi, only tsumogiri');
    const ids = this.tiles14();
    const id = ids[index];
    const tile = typeOf(id);
    const types = typesOf(ids);
    const evals = this.skipGrading ? [{ tile, shanten: 0, ukeire: 0 }] : evaluateDiscards(types, this.unseen());
    const best = evals[0];
    const mine = evals.find((e) => e.tile === tile)!;
    const danger = this.dangerOf(tile);
    let grade: Grade;
    if (this.skipGrading) grade = 'ok';
    else if (mine.shanten === best.shanten && mine.ukeire === best.ukeire) grade = 'best';
    else if (mine.shanten === best.shanten && mine.ukeire >= best.ukeire * 0.75) grade = 'good';
    else if (mine.shanten === best.shanten) grade = 'ok';
    else grade = 'bad';
    if (grade !== 'best' && danger === 'genbutsu') grade = 'safe';

    ids.splice(index, 1);
    this.hand = sortIds(ids);
    this.drawn = -1;
    this.river.push(id);
    if (declareRiichi) { this.myRiichi = true; this.myRiichiTurn = this.turn; }

    if (this.riichi && this.oppWaits.includes(tile)) {
      this.status = 'dealtIn';
      const oppIds = [...this.oppHand, id];
      this.result = scoreHand(typesOf(oppIds), tile, this.winContext('ron', WEST, oppIds, true, false));
    } else if (!this.riichi) {
      const k = this.river.length;
      this.oppRiver = this.oppPreRiver.slice(0, Math.min(k, this.riichiAt));
      if (k >= this.riichiAt) this.riichi = true;
      this.startTurn();
    } else {
      const t = this.wall.pop();
      if (t === undefined) this.status = 'draw';
      else if (this.oppWaits.includes(typeOf(t))) {
        this.status = 'oppTsumo';
        const oppIds = [...this.oppHand, t];
        this.result = scoreHand(typesOf(oppIds), typeOf(t), this.winContext('tsumo', WEST, oppIds, true, false));
      } else { this.oppRiver.push(t); this.startTurn(); }
    }
    return {
      tile: id, grade, shanten: mine.shanten, ukeire: mine.ukeire, bestTile: best.tile, bestUkeire: best.ukeire,
      danger, auto, riichi: declareRiichi, status: this.status,
    };
  }

  /** 時間切れ・リーチ後：ツモ牌をそのまま切る */
  autoDiscard(): DiscardResult { return this.discard(this.tiles14().length - 1, true); }
}

/** 聴牌の手牌（13枚、種類）を作る：4面子1雀頭から1枚抜く。字牌も刻子・雀頭に使う */
export function makeTenpaiHand(rng: () => number): { hand: number[]; waits: number[] } {
  for (;;) {
    const c = new Array<number>(NUM_TYPES).fill(0);
    const tiles: number[] = [];
    const add = (ts: number[]): boolean => {
      for (const t of ts) if (c[t] + ts.filter((x) => x === t).length > 4) return false;
      ts.forEach((t) => { c[t]++; tiles.push(t); });
      return true;
    };
    let ok = true;
    for (let m = 0; m < 4 && ok; m++) {
      if (rng() < 0.7) {
        const s = Math.floor(rng() * 3), n = Math.floor(rng() * 7);
        ok = add([s * 9 + n, s * 9 + n + 1, s * 9 + n + 2]);
      } else {
        const t = Math.floor(rng() * NUM_TYPES);
        ok = add([t, t, t]);
      }
    }
    if (!ok) continue;
    const h = Math.floor(rng() * NUM_TYPES);
    if (!add([h, h])) continue;
    tiles.splice(Math.floor(rng() * tiles.length), 1);
    const waits = waitsOf(toCounts(tiles));
    if (waits.length === 0) continue;
    return { hand: [...tiles].sort((a, b) => a - b), waits };
  }
}

import { P } from './params';
import { makeRng } from './rng';
import { NUM_TYPES, numOf, sortTiles, suitOf, toCounts } from './tiles';
import { evaluateDiscards, isWin, shanten, waitsOf } from './shanten';

export type Status = 'playing' | 'win' | 'dealtIn' | 'oppTsumo' | 'draw';
/** best＝最善 / good＝まずまず / ok＝シャンテンは保った / bad＝シャンテンが戻った / safe＝効率より安全を選んだ */
export type Grade = 'best' | 'good' | 'ok' | 'bad' | 'safe';
export type Danger = 'none' | 'genbutsu' | 'suji' | 'risky';

export interface DiscardResult {
  tile: number;
  grade: Grade;
  shanten: number;
  ukeire: number;
  bestTile: number;
  bestUkeire: number;
  danger: Danger;
  auto: boolean;
  status: Status;
}

/** 1 局の進行（DOM を使わない純粋なロジック）。自分の手牌＋1人の相手（リーチ者）だけの一人麻雀 */
export class Round {
  /** 手牌（13枚、並べ替え済み）。ツモ牌は drawn に分けて持つ */
  hand: number[];
  /** ツモ牌。ない間は -1 */
  drawn = -1;
  wall: number[];
  river: number[] = [];
  oppRiver: number[] = [];
  oppHand: number[];
  oppWaits: number[];
  /** 相手の河（リーチ前の分も含む、事前に決めた）。自分の k 打目のあとに k 枚目まで見える */
  private oppPreRiver: number[];
  riichiAt: number;
  riichi = false;
  turn = 0;
  status: Status = 'playing';
  initialShanten: number;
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
      const opp = makeTenpaiHand(rng);
      const pool: number[] = [];
      const left = [4, ...new Array<number>(NUM_TYPES - 1).fill(4)];
      for (const t of opp.hand) left[t]--;
      left.forEach((n, t) => { for (let i = 0; i < n; i++) pool.push(t); });
      shuffle(pool);
      // 相手の河：待ち牌は含めない（フリテンの形＝現物はロンされない）
      const pre: number[] = [];
      for (let i = 0; i < pool.length && pre.length < this.riichiAt; ) {
        if (opp.waits.includes(pool[i])) { i++; continue; }
        pre.push(pool[i]);
        pool.splice(i, 1);
      }
      // 自分の配牌（シャンテンが小さすぎれば配り直す）
      let hand: number[] = [];
      for (let k = 0; k < 40; k++) {
        hand = pool.slice(0, 13);
        if (shanten(toCounts(hand)) >= P.minDealShanten) break;
        shuffle(pool);
      }
      if (shanten(toCounts(hand)) < P.minDealShanten) continue;
      const wall = pool.slice(13);
      const copies = wall.filter((t) => opp.waits.includes(t)).length;
      if (copies < 1 || copies > P.oppWaitMaxCopies) continue; // 待ちが山にない局、多すぎる局は作り直す
      this.oppHand = opp.hand;
      this.oppWaits = opp.waits;
      this.oppPreRiver = pre;
      this.hand = sortTiles(hand);
      this.wall = wall;
      this.initialShanten = shanten(toCounts(hand));
      break;
    }
    this.startTurn();
  }

  /** 手牌＋ツモ牌（ツモ牌が最後） */
  tiles14(): number[] { return this.drawn < 0 ? [...this.hand] : [...this.hand, this.drawn]; }

  /** 見えていない牌の残り枚数（自分の手牌・ツモ牌・両方の河から数える） */
  unseen(): number[] {
    const c = toCounts([...this.tiles14(), ...this.river, ...this.oppRiver]);
    return c.map((n) => 4 - n);
  }

  /** リーチ者に対する安全度。リーチ前は 'none' */
  dangerOf(t: number): Danger {
    if (!this.riichi) return 'none';
    if (this.oppRiver.includes(t)) return 'genbutsu';
    const n = numOf(t), s = suitOf(t) * 9;
    const has = (m: number): boolean => m >= 1 && m <= 9 && this.oppRiver.includes(s + m - 1);
    // 筋：1〜3 は +3 側、7〜9 は -3 側が河にあれば。4〜6 は両側が河にあるときだけ（片側だけでは中の形が残る）
    const suji = n <= 3 ? has(n + 3) : n >= 7 ? has(n - 3) : has(n - 3) && has(n + 3);
    return suji ? 'suji' : 'risky';
  }

  /** 引く牌が残っていれば引く。和了形ならツモ和了、尽きていれば流局 */
  private startTurn(): void {
    if (this.turn >= P.maxTurns || this.wall.length === 0) { this.status = 'draw'; return; }
    this.drawn = this.wall.pop()!;
    this.turn++;
    if (isWin(toCounts(this.tiles14()))) this.status = 'win';
  }

  /** 残りツモ */
  turnsLeft(): number { return Math.max(0, P.maxTurns - this.turn); }

  /** 流局のとき聴牌か */
  isTenpai(): boolean { return this.drawn < 0 && shanten(toCounts(this.hand)) === 0; }

  /** 14枚の i 枚目（0〜13、13 がツモ牌）を切る */
  discard(index: number, auto = false): DiscardResult {
    if (this.status !== 'playing') throw new Error('round is over');
    const tiles = this.tiles14();
    const tile = tiles[index];
    const evals = this.skipGrading ? [{ tile, shanten: 0, ukeire: 0 }] : evaluateDiscards(tiles, this.unseen());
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

    tiles.splice(index, 1);
    this.hand = sortTiles(tiles);
    this.drawn = -1;
    this.river.push(tile);

    if (this.riichi && this.oppWaits.includes(tile)) {
      this.status = 'dealtIn';
    } else if (!this.riichi) {
      const k = this.river.length;
      this.oppRiver = this.oppPreRiver.slice(0, Math.min(k, this.riichiAt));
      if (k >= this.riichiAt) this.riichi = true;
      this.startTurn();
    } else {
      const t = this.wall.pop();
      if (t === undefined) this.status = 'draw';
      else if (this.oppWaits.includes(t)) this.status = 'oppTsumo';
      else { this.oppRiver.push(t); this.startTurn(); }
    }
    return {
      tile, grade, shanten: mine.shanten, ukeire: mine.ukeire, bestTile: best.tile, bestUkeire: best.ukeire,
      danger, auto, status: this.status,
    };
  }

  /** 時間切れ：ツモ牌をそのまま切る */
  autoDiscard(): DiscardResult { return this.discard(this.tiles14().length - 1, true); }
}

/** 聴牌の手牌（13枚）を作る：4面子1雀頭から1枚抜く */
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
    return { hand: sortTiles(tiles), waits };
  }
}

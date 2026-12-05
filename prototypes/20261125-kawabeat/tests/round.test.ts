import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 120000 });
import { Round } from '../src/round';
import { P } from '../src/params';
import { shanten, waitsOf, evaluateDiscards } from '../src/shanten';
import { toCounts } from '../src/tiles';
import { makeRng } from '../src/rng';
import { scoreRound, discardPoints, yakuOf } from '../src/score';
import { parseHand } from '../src/tiles';

type Bot = (r: Round, rng: () => number) => number;

function play(seed: number, bot: Bot, grading = false) {
  const r = new Round(seed);
  r.skipGrading = !grading;
  const rng = makeRng(seed * 7 + 1);
  let guard = 0;
  while (r.status === 'playing' && guard++ < 100) r.discard(bot(r, rng));
  return r;
}
const winRate = (n: number, bot: Bot, grading = false) => {
  let w = 0;
  for (let s = 1; s <= n; s++) if (play(s, bot, grading).status === 'win') w++;
  return w / n;
};
const doNothing: Bot = (r) => r.tiles14().length - 1; // 時間切れのツモ切りだけ
const randomBot: Bot = (r, rng) => Math.floor(rng() * r.tiles14().length);
const leftmost: Bot = () => 0; // 連打（いつも同じ位置）
const efficient: Bot = (r) => {
  const t = r.tiles14();
  const best = evaluateDiscards(t, r.unseen())[0].tile;
  return t.indexOf(best);
};

describe('局の進行', () => {
  it('同じ種からは同じ局になる', () => {
    const a = new Round(42), b = new Round(42);
    expect(a.hand).toEqual(b.hand);
    expect(a.oppWaits).toEqual(b.oppWaits);
    expect(a.drawn).toBe(b.drawn);
  });
  it('配牌は13枚で、最低シャンテンを守る', () => {
    for (let s = 1; s <= 50; s++) {
      const r = new Round(s);
      expect(r.hand.length).toBe(13);
      expect(r.initialShanten).toBeGreaterThanOrEqual(P.minDealShanten);
    }
  });
  it('相手は本当に聴牌していて、待ちは山に残っている', () => {
    for (let s = 1; s <= 50; s++) {
      const r = new Round(s);
      expect(shanten(toCounts(r.oppHand))).toBe(0);
      expect(waitsOf(toCounts(r.oppHand)).sort()).toEqual([...r.oppWaits].sort());
      expect(r.wall.some((t) => r.oppWaits.includes(t))).toBe(true);
    }
  });
  it('相手の河に待ち牌は出ない（現物は安全）', () => {
    for (let s = 1; s <= 30; s++) {
      const r = play(s, efficient);
      for (const t of r.oppRiver) expect(r.oppWaits).not.toContain(t);
    }
  });
  it('リーチ後に待ち牌を切ると放銃で終わる', () => {
    const r = new Round(3);
    let n = 0;
    while (!r.riichi && n++ < 30) r.discard(0);
    expect(r.riichi).toBe(true);
    // 待ち牌を手に入れて切る（局の状態を直接作る）
    r.hand = [...r.hand.slice(0, 12), r.oppWaits[0]].sort((a, b) => a - b);
    r.drawn = r.hand[0] === r.oppWaits[0] ? r.hand[1] : r.hand[0];
    r.status = 'playing';
    const idx = r.tiles14().indexOf(r.oppWaits[0]);
    const res = r.discard(idx);
    expect(res.status).toBe('dealtIn');
    expect(res.danger).toBe('risky');
  });
  it('現物は genbutsu、筋は suji と判定する', () => {
    const r = new Round(5);
    r.riichi = true;
    r.oppRiver = [3, 9 + 4]; // 4m, 5p
    expect(r.dangerOf(3)).toBe('genbutsu');
    expect(r.dangerOf(6)).toBe('suji'); // 7m（4m の筋）
    expect(r.dangerOf(0)).toBe('suji'); // 1m
    expect(r.dangerOf(9 + 1)).toBe('suji'); // 2p（5p の筋）
    expect(r.dangerOf(18 + 4)).toBe('risky');
    // 4・5・6 は片側だけでは筋にならない（1m だけが河にあるとき 4m は危険）
    r.oppRiver = [0];
    expect(r.dangerOf(3)).toBe('risky');
    r.oppRiver = [0, 6];
    expect(r.dangerOf(3)).toBe('suji');
  });
});

describe('ずるい遊び方では回避できない（#006 リスクとリターン）', () => {
  it('何もしない（ツモ切りだけ）では和了できない', () => {
    expect(winRate(100, doNothing)).toBe(0);
  });
  it('連打・でたらめでは、ほとんど和了できない', () => {
    expect(winRate(80, leftmost)).toBeLessThan(0.1);
    expect(winRate(80, randomBot)).toBeLessThan(0.1);
  });
  it('牌効率どおりに切ると、でたらめよりずっと和了できる', () => {
    const e = winRate(30, efficient);
    expect(e).toBeGreaterThan(0.15);
    expect(e).toBeGreaterThan(winRate(30, randomBot) * 3);
  }, 120000);
  it('リーチ後に危険牌を切り続けると放銃し、現物を切れば避けられる', () => {
    const rate = (pick: (r: Round, rng: () => number) => number) => {
      let dealt = 0;
      for (let s = 1; s <= 100; s++) if (play(s, pick).status === 'dealtIn') dealt++;
      return dealt / 100;
    };
    const byDanger = (want: (d: string) => boolean): Bot => (r, rng) => {
      const t = r.tiles14();
      const idx = t.map((x, i) => (want(r.dangerOf(x)) ? i : -1)).filter((i) => i >= 0);
      return idx.length ? idx[Math.floor(rng() * idx.length)] : Math.floor(rng() * t.length);
    };
    const reckless = rate(byDanger((d) => d === 'risky' || d === 'none'));
    const careful = rate(byDanger((d) => d === 'genbutsu'));
    expect(reckless).toBeGreaterThan(0.1);
    expect(careful).toBeLessThan(reckless / 2);
  });
  it('ツモ回数が尽きれば流局になる', () => {
    const r = play(9, doNothing);
    expect(['draw', 'oppTsumo']).toContain(r.status);
  });
});

describe('採点', () => {
  it('局の得点：和了 ＞ 流局聴牌 ＞ 流局 ＞ 相手ツモ ＞ 放銃', () => {
    const base = { practice: 0, yakuMult: 1, turnsLeft: 0 };
    const win = scoreRound({ ...base, status: 'win', tenpai: false });
    const drawT = scoreRound({ ...base, status: 'draw', tenpai: true });
    const draw = scoreRound({ ...base, status: 'draw', tenpai: false });
    const tsumo = scoreRound({ ...base, status: 'oppTsumo', tenpai: false });
    const ron = scoreRound({ ...base, status: 'dealtIn', tenpai: false });
    expect(win).toBeGreaterThan(drawT);
    expect(drawT).toBeGreaterThan(draw);
    expect(draw).toBeGreaterThan(tsumo);
    expect(tsumo).toBeGreaterThan(ron);
  });
  it('相手のツモは運なので練習点は残る', () => {
    const v = scoreRound({ status: 'oppTsumo', practice: 500, yakuMult: 1, turnsLeft: 0, tenpai: false });
    expect(v).toBe(500 - P.oppTsumoPenalty);
  });
  it('放銃では練習点も失う', () => {
    expect(scoreRound({ status: 'dealtIn', practice: 900, yakuMult: 1, turnsLeft: 0, tenpai: false })).toBe(-P.dealInPenalty);
  });
  it('打牌点：悪い手は0点、コンボと即決で増える', () => {
    expect(discardPoints('bad', true, 5)).toBe(0);
    expect(discardPoints('ok', true, 5)).toBe(0);
    expect(discardPoints('best', false, 0)).toBe(P.bestPoints);
    expect(discardPoints('best', true, 0)).toBe(P.bestPoints + P.quickPoints);
    expect(discardPoints('best', false, 5)).toBeGreaterThan(discardPoints('best', false, 0));
    expect(discardPoints('best', false, 100)).toBe(Math.round(P.bestPoints * (1 + P.comboMax)));
  });
  it('役：断幺九・七対子・清一色', () => {
    expect(yakuOf(toCounts(parseHand('234m456m678m234p55s'))).names).toEqual(['断幺九']);
    expect(yakuOf(toCounts(parseHand('11223344556677m'))).names).toContain('清一色');
    expect(yakuOf(toCounts(parseHand('1133m2244p5566s77s'))).names).toContain('七対子');
    expect(yakuOf(toCounts(parseHand('123m456m789m123p11s'))).mult).toBe(1);
  });
});

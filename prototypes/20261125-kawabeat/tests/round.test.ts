import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 120000 });
import { Round } from '../src/round';
import { P } from '../src/params';
import { shanten, waitsOf, evaluateDiscards } from '../src/shanten';
import { toCounts, typeOf, typesOf, doraOf, isRedId, parseHand } from '../src/tiles';
import { makeRng } from '../src/rng';
import { pointsDelta, discardPoints } from '../src/score';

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
  const t = r.types14();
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
      expect(shanten(toCounts(typesOf(r.oppHand)))).toBe(0);
      expect(waitsOf(toCounts(typesOf(r.oppHand))).sort()).toEqual([...r.oppWaits].sort());
      expect(r.wall.some((t) => r.oppWaits.includes(typeOf(t)))).toBe(true);
    }
  });
  it('相手の河に待ち牌は出ない（現物は安全）', () => {
    for (let s = 1; s <= 30; s++) {
      const r = play(s, efficient);
      for (const t of r.oppRiver) expect(r.oppWaits).not.toContain(typeOf(t));
    }
  });
  it('リーチ後に待ち牌を切ると放銃で終わり、相手の手の実際のロンの点数が付く', () => {
    const r = new Round(3);
    let n = 0;
    while (!r.riichi && n++ < 30) r.discard(0);
    expect(r.riichi).toBe(true);
    // 待ち牌（まだどこにも見えていない ID）を手に入れて切る（局の状態を直接作る）
    const seen = new Set([...r.tiles14(), ...r.river, ...r.oppRiver, ...r.oppHand, r.doraIndicator]);
    const waitId = Array.from({ length: 136 }, (_, i) => i).find((id) => r.oppWaits.includes(typeOf(id)) && !seen.has(id))!;
    r.drawn = waitId;
    r.status = 'playing';
    const res = r.discard(r.tiles14().length - 1);
    expect(res.status).toBe('dealtIn');
    expect(res.danger).toBe('risky');
    expect(r.result).not.toBeNull();
    expect(r.result!.ron).toBeGreaterThanOrEqual(1000); // 立直が付くので必ず役がある
    expect(r.result!.yaku.map((y) => y[0])).toContain('立直');
  });
  it('現物は genbutsu、筋は suji と判定する', () => {
    const r = new Round(5);
    r.riichi = true;
    const id = (t: number) => t * 4 + 1; // 赤でない1枚
    r.oppRiver = [id(3), id(9 + 4)]; // 4m, 5p
    expect(r.dangerOf(3)).toBe('genbutsu');
    expect(r.dangerOf(6)).toBe('suji'); // 7m（4m の筋）
    expect(r.dangerOf(0)).toBe('suji'); // 1m
    expect(r.dangerOf(9 + 1)).toBe('suji'); // 2p（5p の筋）
    expect(r.dangerOf(18 + 4)).toBe('risky');
    // 4・5・6 は片側だけでは筋にならない（1m だけが河にあるとき 4m は危険）
    r.oppRiver = [id(0)];
    expect(r.dangerOf(3)).toBe('risky');
    r.oppRiver = [id(0), id(6)];
    expect(r.dangerOf(3)).toBe('suji');
    // 字牌に筋はない。現物でなければ、場に3枚見えていなければ危険
    r.oppRiver = [id(27)];
    expect(r.dangerOf(27)).toBe('genbutsu');
    expect(r.dangerOf(31)).toBe('risky');
    r.oppRiver = [id(31), 31 * 4 + 2]; // 白が2枚河に
    r.hand = [31 * 4 + 3, ...r.hand.slice(1)]; // 3枚目を自分が持つ
    expect(r.dangerOf(31)).toBe('genbutsu');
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
    // 字牌が入り18巡では和了しにくい（実際の麻雀に近い）。効率どおりで約18%
    const e = winRate(60, efficient);
    expect(e).toBeGreaterThan(0.1);
    expect(e).toBeGreaterThan(winRate(30, randomBot) * 3);
  }, 120000);
  it('リーチ後に危険牌を切り続けると放銃し、現物を切れば避けられる', () => {
    const rate = (pick: (r: Round, rng: () => number) => number) => {
      let dealt = 0;
      for (let s = 1; s <= 100; s++) if (play(s, pick).status === 'dealtIn') dealt++;
      return dealt / 100;
    };
    const byDanger = (want: (d: string) => boolean): Bot => (r, rng) => {
      const t = r.types14();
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

describe('牌・ドラ・リーチ', () => {
  it('山は136枚で、同じ牌は4枚まで。字牌がある', () => {
    const r = new Round(11);
    const all = [...r.hand, ...(r.drawn >= 0 ? [r.drawn] : []), ...r.wall, ...r.oppHand, r.doraIndicator, r.uraIndicator];
    expect(new Set(all).size).toBe(all.length);
    const c = toCounts(typesOf(all));
    expect(Math.max(...c)).toBeLessThanOrEqual(4);
    expect(c.slice(27).some((n) => n > 0)).toBe(true);
  });
  it('赤5は各色の5の1枚目', () => {
    expect([16, 52, 88].every((id) => isRedId(id, true))).toBe(true);
    expect(isRedId(17, true)).toBe(false);
    expect(isRedId(16, false)).toBe(false);
  });
  it('ドラ表示牌の次がドラ（9→1、北→東、中→白）', () => {
    expect(doraOf(8)).toBe(0);
    expect(doraOf(3)).toBe(4);
    expect(doraOf(30)).toBe(27);
    expect(doraOf(33)).toBe(31);
    expect(doraOf(31)).toBe(32);
  });
  it('リーチは聴牌を保てる打牌のときだけできる', () => {
    for (let s = 1; s <= 200; s++) {
      const r = new Round(s);
      r.skipGrading = true;
      let guard = 0;
      while (r.status === 'playing' && guard++ < 30) {
        const opts = r.riichiOptions();
        for (const i of opts) {
          const t = r.types14();
          t.splice(i, 1);
          expect(shanten(toCounts(t))).toBe(0);
        }
        if (opts.length) {
          r.discard(opts[0], false, true);
          expect(r.myRiichi).toBe(true);
          // リーチ後はツモ切りしかできない
          if (r.status === 'playing') {
            expect(r.riichiOptions()).toEqual([]);
            expect(() => r.discard(0)).toThrow();
          }
          return;
        }
        r.discard(evaluateDiscards(r.types14(), r.unseen())[0] ? r.types14().indexOf(evaluateDiscards(r.types14(), r.unseen())[0].tile) : 0);
      }
    }
    throw new Error('200局でリーチできる局がなかった');
  });
  it('リーチして和了すると、立直が付き、次のツモなら一発', () => {
    let found = false;
    for (let s = 1; s <= 400 && !found; s++) {
      const r = new Round(s);
      r.skipGrading = true;
      let guard = 0;
      while (r.status === 'playing' && guard++ < 40) {
        if (!r.myRiichi && r.riichiOptions().length) { r.discard(r.riichiOptions()[0], false, true); continue; }
        if (r.myRiichi) { r.autoDiscard(); continue; }
        r.discard(r.types14().indexOf(evaluateDiscards(r.types14(), r.unseen())[0].tile));
      }
      if (r.status === 'win' && r.myRiichi) {
        found = true;
        const names = r.result!.yaku.map((y) => y[0]);
        expect(names).toContain('立直');
        expect(names).toContain('門前清自摸和');
      }
    }
    expect(found).toBe(true);
  });
  it('ツモ和了には必ず役があり、点数が付く', () => {
    let wins = 0;
    for (let s = 1; s <= 60; s++) {
      const r = play(s, efficient);
      if (r.status !== 'win') continue;
      wins++;
      expect(r.result).not.toBeNull();
      expect(r.result!.total).toBeGreaterThanOrEqual(1000);
    }
    expect(wins).toBeGreaterThan(0);
  });
});

describe('採点', () => {
  const res = (over: object) => ({ han: 1, fu: 30, yaku: [], yakuman: [], dora: 0, akaDora: 0, uraDora: 0, label: '通常', ron: 0, tsumoDealer: 0, tsumoNonDealer: 0, total: 0, ...over });
  it('局の収支は実際の点数', () => {
    expect(pointsDelta({ status: 'win', result: res({ total: 5200 }), tenpai: false, myRiichi: true })).toBe(5200);
    expect(pointsDelta({ status: 'dealtIn', result: res({ ron: 3900 }), tenpai: false, myRiichi: false })).toBe(-3900);
    expect(pointsDelta({ status: 'oppTsumo', result: res({ tsumoNonDealer: 700, tsumoDealer: 1300 }), tenpai: false, myRiichi: false })).toBe(-700);
    expect(pointsDelta({ status: 'draw', result: null, tenpai: true, myRiichi: false })).toBe(0);
    expect(pointsDelta({ status: 'draw', result: null, tenpai: false, myRiichi: false })).toBe(-P.notenPenalty);
  });
  it('リーチ棒は和了しなかった局では失う', () => {
    expect(pointsDelta({ status: 'draw', result: null, tenpai: true, myRiichi: true })).toBe(-P.riichiCost);
    expect(pointsDelta({ status: 'dealtIn', result: res({ ron: 2000 }), tenpai: false, myRiichi: true })).toBe(-2000 - P.riichiCost);
  });
  it('打牌点：悪い手は0点、コンボと即決で増える', () => {
    expect(discardPoints('bad', true, 5)).toBe(0);
    expect(discardPoints('ok', true, 5)).toBe(0);
    expect(discardPoints('best', false, 0)).toBe(P.bestPoints);
    expect(discardPoints('best', true, 0)).toBe(P.bestPoints + P.quickPoints);
    expect(discardPoints('best', false, 5)).toBeGreaterThan(discardPoints('best', false, 0));
    expect(discardPoints('best', false, 100)).toBe(Math.round(P.bestPoints * (1 + P.comboMax)));
  });
  it('parseHand は字牌（z）に対応する', () => {
    expect(parseHand('123m11z77z')).toEqual([0, 1, 2, 27, 27, 33, 33]);
  });
});

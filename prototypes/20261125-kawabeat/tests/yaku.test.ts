import { describe, it, expect } from 'vitest';
import fixtures from './fixtures/tsumoai_scores.json';
import { scoreHand, scoreText } from '../src/yaku';
import { codeToType, EAST, parseHand } from '../src/tiles';

interface Fx {
  name: string; tiles: string[]; win: string; winType: 'tsumo' | 'ron'; seat: string; riichi: boolean; ippatsu: boolean;
  dora: string[]; ura: string[]; aka: number;
  expect: { han: number; fu: number; label: string; yaku: [string, number][]; yakuman: string[]; dora: number; akaDora: number; uraDora: number; ron: number; tsumoDealer: number; tsumoNonDealer: number; total: number };
}

describe('役・符・点数（TsumoAI の計算と突き合わせ）', () => {
  for (const f of fixtures as Fx[]) {
    it(f.name, () => {
      const r = scoreHand(f.tiles.map(codeToType), codeToType(f.win), {
        winType: f.winType, seatWind: codeToType(f.seat), roundWind: EAST, riichi: f.riichi, ippatsu: f.ippatsu,
        doraIndicators: f.dora.map(codeToType), uraIndicators: f.ura.map(codeToType), akaCount: f.aka,
      });
      expect(r).not.toBeNull();
      const e = f.expect;
      expect([...r!.yakuman].sort()).toEqual(e.yakuman);
      expect([...r!.yaku].sort()).toEqual(e.yaku);
      expect({ han: r!.han, fu: r!.fu, label: r!.label, ron: r!.ron, d: r!.tsumoDealer, n: r!.tsumoNonDealer, total: r!.total })
        .toEqual({ han: e.han, fu: e.fu, label: e.label, ron: e.ron, d: e.tsumoDealer, n: e.tsumoNonDealer, total: e.total });
    });
  }
});

describe('和了できない手', () => {
  const ctx = { winType: 'tsumo' as const, seatWind: 28, roundWind: EAST, riichi: false, ippatsu: false, doraIndicators: [], uraIndicators: [], akaCount: 0 };
  it('和了形でなければ null', () => {
    expect(scoreHand(parseHand('123m456p789s1234z'), 27, ctx)).toBeNull();
  });
  it('ロンでドラしかない手は和了できない（役なし）', () => {
    const t = parseHand('123m456p789s11z555s'); // 東の雀頭だけでは役にならない
    expect(t.length).toBe(14);
    expect(scoreHand(t, 22, { ...ctx, winType: 'ron', doraIndicators: [21] })).toBeNull();
  });
  it('点数の表記', () => {
    const r = scoreHand(parseHand('234m567p345678s22p'), 25, ctx)!;
    expect(scoreText(r)).toBe('20符3翻 700-1300');
  });
});

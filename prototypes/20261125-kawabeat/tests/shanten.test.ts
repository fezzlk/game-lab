import { describe, it, expect } from 'vitest';
import { parseHand, toCounts } from '../src/tiles';
import { shanten, isWin, waitsOf, evaluateDiscards, shantenChiitoi } from '../src/shanten';

const c = (s: string) => toCounts(parseHand(s));

describe('シャンテン数', () => {
  it('和了形は -1', () => {
    expect(shanten(c('123m456m789m123p11s'))).toBe(-1);
    expect(isWin(c('123m456m789m123p11s'))).toBe(true);
  });
  it('聴牌は 0、1つ手前は 1', () => {
    expect(shanten(c('123m456m789m123p1s'))).toBe(0);
    expect(shanten(c('123m456m789m13p1s5s'))).toBe(1);
  });
  it('七対子の和了形・聴牌', () => {
    expect(isWin(c('1133m1155p1122s44s'.replace('44s', '4s4s')))).toBe(true);
    expect(shantenChiitoi(c('113355m1122p7s9s'))).toBe(1);
  });
  it('ばらばらの手牌は大きい', () => {
    expect(shanten(c('1469m147p258s1m2p'))).toBeGreaterThanOrEqual(5);
  });
  it('待ちを求める：両面・嵌張・単騎', () => {
    expect(waitsOf(c('123m456m789m45p11s')).sort()).toEqual([11, 14]); // 3p 6p
    expect(waitsOf(c('123m456m789m46p11s'))).toEqual([13]); // 5p
    expect(waitsOf(c('123m456m789m123p1s'))).toEqual([18]); // 1s
  });
});

describe('牌効率', () => {
  it('孤立した牌を切るのが最善', () => {
    const tiles = parseHand('123m456m789m12p55s9s'); // 14枚（9s が孤立）
    const unseen = new Array(27).fill(4);
    const ev = evaluateDiscards(tiles, unseen);
    expect(ev[0].tile).toBe(26); // 9s
    expect(ev[0].shanten).toBe(0);
    // 面子を壊す切り方は悪い
    const bad = ev.find((e) => e.tile === 0)!; // 1m
    expect(bad.shanten).toBeGreaterThan(ev[0].shanten);
  });
  it('受け入れは見えていない枚数で数える', () => {
    const tiles = parseHand('123m456m789m12p55s9s');
    const all = new Array(27).fill(4);
    const few = [...all]; few[11] = 0; // 3p が見えている
    const a = evaluateDiscards(tiles, all)[0];
    const b = evaluateDiscards(tiles, few)[0];
    expect(b.ukeire).toBeLessThan(a.ukeire);
  });
});

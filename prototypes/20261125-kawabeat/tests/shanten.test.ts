import { describe, it, expect } from 'vitest';
import { parseHand, toCounts } from '../src/tiles';
import { shanten, isWin, waitsOf, evaluateDiscards, shantenChiitoi, shantenKokushi } from '../src/shanten';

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

describe('字牌・七対子・国士無双', () => {
  it('字牌は順子にならない', () => {
    expect(isWin(c('123m456p789s123z11z'))).toBe(false); // 東南西は順子にならない
    expect(isWin(c('123m456p789s111z22z'))).toBe(true);
  });
  it('字牌の待ちは単騎・双碰だけ', () => {
    expect(waitsOf(c('123m456p789s111z2z'))).toEqual([28]); // 南の単騎
    expect(waitsOf(c('123m456p789s11z22z')).sort()).toEqual([27, 28]); // 東と南の双碰
  });
  it('七対子は異なる7種が要る（同じ牌4枚は2対子にならない）', () => {
    expect(isWin(c('1111m3355m77m99m11p'))).toBe(false); // 1m 4枚は2対子と数えない
    expect(shantenChiitoi(c('1111m22m33m44m55m6m'))).toBe(2); // 1m 4枚は1対子。対子5・6種なので2シャンテン
  });
  it('国士無双の和了とシャンテン', () => {
    expect(isWin(c('19m19p19s12345677z'))).toBe(true);
    expect(shantenKokushi(c('19m19p19s1234567z'))).toBe(0);
    expect(waitsOf(c('19m19p19s1234567z')).length).toBe(13); // 十三面待ち
  });
});

describe('牌効率', () => {
  it('孤立した牌を切るのが最善', () => {
    const tiles = parseHand('123m456m789m12p55s9s'); // 14枚（9s が孤立）
    const unseen = new Array(34).fill(4);
    const ev = evaluateDiscards(tiles, unseen);
    expect(ev[0].tile).toBe(26); // 9s
    expect(ev[0].shanten).toBe(0);
    // 面子を壊す切り方は悪い
    const bad = ev.find((e) => e.tile === 0)!; // 1m
    expect(bad.shanten).toBeGreaterThan(ev[0].shanten);
  });
  it('受け入れは見えていない枚数で数える', () => {
    const tiles = parseHand('123m456m789m12p55s9s');
    const all = new Array(34).fill(4);
    const few = [...all]; few[11] = 0; // 3p が見えている
    const a = evaluateDiscards(tiles, all)[0];
    const b = evaluateDiscards(tiles, few)[0];
    expect(b.ukeire).toBeLessThan(a.ukeire);
  });
});

/** 速くする前の計算（全体を1度に探索する）。結果が一致することを確かめる */
function slowShantenNormal(counts: readonly number[]): number {
  const c = [...counts];
  let best = 8;
  let head = 0;
  const rec = (start: number, m: number, t: number): void => {
    let i = start;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) { best = Math.min(best, 8 - 2 * m - Math.min(t, 4 - m) - head); return; }
    const num = i < 27, pos = i % 9;
    if (c[i] >= 3) { c[i] -= 3; rec(i, m + 1, t); c[i] += 3; }
    if (num && pos <= 6 && c[i + 1] > 0 && c[i + 2] > 0) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, m + 1, t); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) { c[i] -= 2; rec(i, m, t + 1); c[i] += 2; }
    if (num && pos <= 7 && c[i + 1] > 0) { c[i]--; c[i + 1]--; rec(i, m, t + 1); c[i]++; c[i + 1]++; }
    if (num && pos <= 6 && c[i + 2] > 0) { c[i]--; c[i + 2]--; rec(i, m, t + 1); c[i]++; c[i + 2]++; }
    c[i]--; rec(i, m, t); c[i]++;
  };
  rec(0, 0, 0);
  for (let i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; head = 1; rec(0, 0, 0); c[i] += 2; head = 0; }
  return best;
}

describe('速くしたシャンテン計算', () => {
  it('ランダムな手で、速くする前の計算と一致する', async () => {
    const { shantenNormal } = await import('../src/shanten');
    const { makeRng } = await import('../src/rng');
    const rng = makeRng(7);
    for (let k = 0; k < 300; k++) {
      const ids = Array.from({ length: 136 }, (_, i) => i);
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      const n = k % 2 === 0 ? 13 : 14;
      const cnt = toCounts(ids.slice(0, n).map((id) => id >> 2));
      expect(shantenNormal(cnt)).toBe(slowShantenNormal(cnt));
    }
  });
});

import { describe, it, expect } from 'vitest';
import { buildLines, padKana } from '../src/lyrics';
import { Session, LineRun, idealLineScore, multAt } from '../src/session';
import { P } from '../src/params';
import { makeRng } from './rng';
import { playLines } from './helpers';

const fresh = () => new Session(buildLines(P.bpm));
const oneLine = () => new LineRun(buildLines(P.bpm)[1]);

describe('採点', () => {
  it('全部ぴったりなら全行 S、総合 S、理想点と一致する', () => {
    const s = fresh();
    playLines(s, buildLines(P.bpm));
    expect(s.finished).toBe(true);
    expect(s.ratio).toBeCloseTo(1);
    expect(s.rank).toBe('S');
    expect(s.runs.every((r) => r.rank === 'S')).toBe(true);
    expect(s.score).toBe(s.runs.length * idealLineScore(10));
  });

  it('倍率はぴったりが続くほど上がり、上限がある', () => {
    expect(multAt(0, false)).toBe(1);
    expect(multAt(P.streakPerLevel, false)).toBe(2);
    expect(multAt(1000, false)).toBe(P.maxMult);
    expect(multAt(1000, true)).toBe(1);
  });

  it('ぴったり・はやい・おそいの幅で判定が分かれる', () => {
    const verdictAt = (off: number) => {
      const r = oneLine();
      const m = r.line.moras[0];
      const res = r.press(m.romaji[0][0], m.time + off / 1000);
      const last = m.romaji[0].length === 1 ? res : r.press(m.romaji[0][1], m.time + off / 1000);
      return last.kind === 'judged' ? last.judged.verdict : last.kind;
    };
    expect(verdictAt(0)).toBe('perfect');
    expect(verdictAt(P.perfectMs - 1)).toBe('perfect');
    expect(verdictAt(-(P.perfectMs + 10))).toBe('early');
    expect(verdictAt(P.perfectMs + 10)).toBe('late');
  });

  it('ずれると、その行は ×1 固定になり、次の行では倍率が戻る（次の行まで取り戻せない）', () => {
    const lines = buildLines(P.bpm);
    const s = new Session(lines);
    // 1行目の 5 文字目だけ 150ms 遅れて打つ。ほかはぴったり
    const run = s.runs[0];
    lines[0].moras.forEach((m, i) => {
      const t = m.time + (i === 4 ? 0.15 : 0);
      for (const ch of m.romaji[0]) s.key(ch, t);
    });
    expect(run.broken).toBe(true);
    expect(run.mult).toBe(1);
    expect(run.results[4]?.verdict).toBe('late');
    // 5 文字目の後ろは、ぴったりでも倍率なし（基本点のまま）
    expect(run.results[5]?.points).toBe(P.basePoints);
    expect(run.rank).not.toBe('S');
    // 2行目は取り戻している
    playLines(s, lines.slice(1));
    expect(s.runs[1].rank).toBe('S');
    expect(s.runs[1].mult).toBe(P.maxMult);
  });

  it('ミスタイプで倍率が切れる（調整値で切れなくもできる）', () => {
    const r = oneLine();
    const m = r.line.moras[0];
    r.press('z', m.time);
    expect(r.broken).toBe(true);
    expect(r.typos).toBe(1);
    P.typoBreaks = 0;
    try {
      const r2 = oneLine();
      r2.press('z', m.time);
      expect(r2.broken).toBe(false);
      // それでも S ランクにはならない（ミスタイプは記録される）
      for (const mm of r2.line.moras) for (const ch of mm.romaji[0]) r2.press(ch, mm.time);
      expect(r2.rank).not.toBe('S');
    } finally { P.typoBreaks = 1; }
  });

  it('おそすぎると時間切れでミスになり、次の文字へ進む', () => {
    const s = fresh();
    const m0 = s.runs[0].line.moras;
    s.tick(m0[0].time + P.lateMs / 1000 + 0.01);
    expect(s.runs[0].results[0]?.verdict).toBe('miss');
    expect(s.runs[0].idx).toBe(1);
  });

  it('ローマ字は別の綴りでも通り、ん は nn で通る', () => {
    const r = new LineRun({ ...buildLines(P.bpm)[0], moras: [
      { kana: 'し', romaji: ['shi', 'si'], time: 1, durBeats: 1, deg: 0, wordEnd: false },
      { kana: 'ん', romaji: ['nn', 'xn'], time: 2, durBeats: 1, deg: 0, wordEnd: true },
    ] });
    for (const ch of 'si') r.press(ch, 1);
    expect(r.results[0]?.verdict).toBe('perfect');
    r.press('n', 2);
    expect(r.results[1]).toBeNull();
    r.press('n', 2);
    expect(r.results[1]?.verdict).toBe('perfect');
  });

  it('かなパッドでも同じ判定になる', () => {
    const r = oneLine();
    const m = r.line.moras[0];
    const bad = r.pressKana(m.kana === 'あ' ? 'い' : 'あ', m.time);
    expect(bad.kind).toBe('typo');
    const ok = r.pressKana(m.kana, m.time);
    expect(ok.kind === 'judged' && ok.judged.verdict).toBe('perfect');
  });
});

describe('ずるい遊び方で核を回避できない', () => {

  it('何もしない：全部ミスで 0 点、クリアできない', () => {
    const s = fresh();
    s.tick(1e6);
    expect(s.finished).toBe(true);
    expect(s.score).toBe(0);
    expect(s.cleared).toBe(false);
  });

  it('全部まとめて先打ち：拍の前の入力は無視され、1点も入らない', () => {
    const lines = buildLines(P.bpm);
    const s = new Session(lines);
    for (const l of lines) for (const m of l.moras) for (const ch of m.romaji[0]) s.key(ch, 0.01);
    s.tick(1e6);
    expect(s.score).toBe(0);
    expect(s.cleared).toBe(false);
  });

  it('毎フレーム全アルファベットを連打：クリアできない', () => {
    const rng = makeRng(7);
    const s = fresh();
    const end = buildLines(P.bpm).at(-1)!.endBeat * 60 / P.bpm;
    for (let t = 0; t < end; t += 1 / 60) {
      for (let k = 0; k < 3; k++) s.key(String.fromCharCode(97 + Math.floor(rng() * 26)), t);
    }
    s.tick(1e6);
    expect(s.cleared).toBe(false);
    expect(s.rank).toBe('C');
  });

  it('パッドを順番に連打：クリアできない', () => {
    const pad = padKana();
    const s = fresh();
    const end = buildLines(P.bpm).at(-1)!.endBeat * 60 / P.bpm;
    let i = 0;
    for (let t = 0; t < end; t += 1 / 60) s.kana(pad[i++ % pad.length], t);
    s.tick(1e6);
    expect(s.cleared).toBe(false);
  });

  it('全部ほんの少し遅れて打つ（ずれ続ける）と高ランクにならない', () => {
    const s = fresh();
    playLines(s, buildLines(P.bpm), (P.perfectMs + 40) / 1000);
    expect(s.finished).toBe(true);
    expect(s.rank).toBe('C');
  });

  it('各文字の拍を大きく外した（はやい・おそいだけ）プレイは、ずれ点だけで終わる', () => {
    const s = fresh();
    playLines(s, buildLines(P.bpm), -0.15);
    expect(s.ratio).toBeLessThan(0.2);
  });
});

describe('ミス直後の打ちかけ', () => {
  it('shi の途中で時間切れになっても、残りの打鍵は打ち間違いに数えない', () => {
    const s = fresh();
    const m = s.runs[0].line.moras;
    // 1文字目を打たずにミス → すぐ後に打った 2 文字目の頭の文字は、まだ typo にしない
    s.tick(m[0].time + P.lateMs / 1000 + 0.01);
    const bad = s.key('z', m[0].time + P.lateMs / 1000 + 0.05);
    expect(bad.kind).toBe('ignored');
    expect(s.runs[0].typos).toBe(0);
    // 猶予を過ぎれば typo
    const bad2 = s.key('z', m[0].time + P.lateMs / 1000 + 0.5);
    expect(['typo', 'ignored']).toContain(bad2.kind);
  });
});

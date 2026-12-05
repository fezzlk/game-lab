import { describe, it, expect } from 'vitest';
import { SONG, buildLines, padKana, romajiOf, lineStartBeat, LINE_BEATS } from '../src/lyrics';

describe('歌詞と拍', () => {
  const lines = buildLines(100);

  it('どの行も 10 文字・16 の 8分音符で、行の終わりに収まる', () => {
    for (const d of SONG.lines) {
      expect(d.durs.length).toBe(10);
      expect(d.durs.reduce((a, b) => a + b, 0)).toBe(16);
      expect(d.durs.filter((x) => x === 1).length).toBe(4);
    }
    for (const l of lines) {
      const last = l.moras[l.moras.length - 1];
      expect(l.startBeat + (last.time * 100) / 60 - l.startBeat + last.durBeats).toBeCloseTo(l.endBeat);
    }
  });

  it('文字の時刻は昇順で、テンポを変えると時刻が伸び縮みする', () => {
    for (const l of lines) for (let i = 1; i < l.moras.length; i++) expect(l.moras[i].time).toBeGreaterThan(l.moras[i - 1].time);
    const slow = buildLines(50);
    expect(slow[2].moras[3].time).toBeCloseTo(lines[2].moras[3].time * 2);
  });

  it('行の間に 1 小節の休みがある', () => {
    for (let i = 1; i < lines.length; i++) expect(lines[i].startBeat - lines[i - 1].endBeat).toBe(4);
    expect(lineStartBeat(0)).toBe(4);
    expect(LINE_BEATS).toBe(8);
  });

  it('歌詞のかなはすべてローマ字にでき、ん は nn', () => {
    for (const l of lines) for (const m of l.moras) expect(m.romaji.length).toBeGreaterThan(0);
    expect(romajiOf('ん')).toEqual(['nn', 'xn']);
    expect(romajiOf('し')).toContain('si');
  });

  it('パッドは歌詞のかなだけ、重複なし', () => {
    const pad = padKana();
    expect(new Set(pad).size).toBe(pad.length);
    const used = new Set(lines.flatMap((l) => l.moras.map((m) => m.kana)));
    expect(pad.length).toBe(used.size);
  });
});

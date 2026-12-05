import { type Line } from '../src/lyrics';
import { type Session } from '../src/session';

/** 全文字を歌の拍ぴったり（+offsetSec）に打つ。最後の 1 打を拍に合わせる */
export function playLines(s: Session, lines: Line[], offsetSec = 0, skip: (li: number, mi: number) => boolean = () => false): void {
  for (const line of lines) {
    line.moras.forEach((m, mi) => {
      if (skip(line.index, mi)) return;
      const spelling = m.romaji[0];
      const t = m.time + offsetSec;
      for (let k = 0; k < spelling.length; k++) {
        // 子音は少し前に打っておく（先打ち）。最後の 1 文字が拍の瞬間
        s.key(spelling[k], k === spelling.length - 1 ? t : t - 0.02 * (spelling.length - 1 - k));
      }
    });
  }
  s.tick(1e6);
}

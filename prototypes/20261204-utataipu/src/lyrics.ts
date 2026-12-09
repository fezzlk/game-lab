/** かな → ローマ字の綴り（複数可）。ゲームの決まりごとは DOM を使わない純粋なロジックにしてある */
const TABLE: Record<string, string[]> = {
  あ: ['a'], い: ['i'], う: ['u'], え: ['e'], お: ['o'],
  か: ['ka'], き: ['ki'], く: ['ku'], け: ['ke'], こ: ['ko'],
  さ: ['sa'], し: ['shi', 'si'], す: ['su'], せ: ['se'], そ: ['so'],
  た: ['ta'], ち: ['chi', 'ti'], つ: ['tsu', 'tu'], て: ['te'], と: ['to'],
  な: ['na'], に: ['ni'], ぬ: ['nu'], ね: ['ne'], の: ['no'],
  は: ['ha'], ひ: ['hi'], ふ: ['fu', 'hu'], へ: ['he'], ほ: ['ho'],
  ま: ['ma'], み: ['mi'], む: ['mu'], め: ['me'], も: ['mo'],
  や: ['ya'], ゆ: ['yu'], よ: ['yo'],
  ら: ['ra'], り: ['ri'], る: ['ru'], れ: ['re'], ろ: ['ro'],
  わ: ['wa'], を: ['wo'],
  // ん は「次の文字に食われない」ように nn（または xn）だけにする
  ん: ['nn', 'xn'],
  が: ['ga'], ぎ: ['gi'], ぐ: ['gu'], げ: ['ge'], ご: ['go'],
  ざ: ['za'], じ: ['ji', 'zi'], ず: ['zu'], ぜ: ['ze'], ぞ: ['zo'],
  だ: ['da'], で: ['de'], ど: ['do'],
  ば: ['ba'], び: ['bi'], ぶ: ['bu'], べ: ['be'], ぼ: ['bo'],
  ぱ: ['pa'], ぴ: ['pi'], ぷ: ['pu'], ぺ: ['pe'], ぽ: ['po'],
};

/** パッドに並べるときの順（五十音順） */
const ORDER = Object.keys(TABLE);

export function romajiOf(kana: string): string[] {
  const r = TABLE[kana];
  if (!r) throw new Error(`未対応のかな: ${kana}`);
  return r;
}

export interface Mora {
  kana: string;
  romaji: string[];
  /** 歌のタイミング（曲の頭からの秒）。打ち終わりをここに合わせる */
  time: number;
  /** 音の長さ（拍） */
  durBeats: number;
  /** 音の高さ（ペンタトニックの段。0=C4） */
  deg: number;
  /** 単語の終わり（表示のすき間用） */
  wordEnd: boolean;
}

export interface Line {
  index: number;
  text: string;
  moras: Mora[];
  /** 最初の文字の拍位置 */
  startBeat: number;
  /** この行を歌い終える拍位置 */
  endBeat: number;
}

interface LineDef {
  /** 単語（空白で区切る） */
  words: string;
  /** 各文字の長さ（8分音符の数）。合計 16 */
  durs: number[];
  /** 各文字の音の高さ（C4 から数えるペンタトニックの段） */
  degs: number[];
}

/** 拍の区切り */
export const LINE_BEATS = 8;
export const GAP_BEATS = 4;
export const INTRO_BEATS = 4;
/** 行の最初の文字から前に、歌詞を見せ始める秒数 */
export const PREVIEW_SEC = 1.6;

/**
 * オリジナルの曲と歌詞（既存曲は使わない）。どの行も 2 小節（16 の 8分音符）、10 文字、
 * 短い音（8分）4つ ＋ 長い音（4分）6つ。行の間に 1 小節の休みを入れ、結果を見せる。
 */
export const SONG = {
  title: 'ほしのはし',
  lines: [
    { words: 'ほしの はしを わたろう', durs: [1, 1, 2, 1, 1, 2, 2, 2, 2, 2], degs: [4, 5, 6, 5, 4, 3, 4, 2, 3, 2] },
    { words: 'こころが おどる よるに', durs: [2, 1, 1, 2, 2, 1, 1, 2, 2, 2], degs: [2, 3, 4, 5, 4, 3, 5, 6, 7, 5] },
    { words: 'ぼくと きみの うたごえ', durs: [1, 1, 2, 2, 2, 1, 1, 2, 2, 2], degs: [3, 3, 4, 5, 6, 5, 4, 3, 2, 3] },
    { words: 'かぜに のせて うたおう', durs: [2, 2, 1, 1, 2, 2, 1, 1, 2, 2], degs: [4, 6, 5, 4, 5, 7, 6, 5, 4, 3] },
    { words: 'ゆめの さきへ あるこう', durs: [1, 1, 2, 2, 1, 1, 2, 2, 2, 2], degs: [2, 3, 4, 5, 6, 7, 6, 5, 7, 5] },
    { words: 'ららら ひびけ ほしぞら', durs: [1, 1, 1, 1, 2, 2, 2, 2, 2, 2], degs: [5, 6, 7, 8, 9, 8, 7, 6, 7, 9] },
  ] as LineDef[],
};

/** 歌詞の1行の最初の拍（曲の頭から） */
export function lineStartBeat(i: number): number {
  return INTRO_BEATS + i * (LINE_BEATS + GAP_BEATS);
}

/** 曲全体の終わりの拍 */
export function songEndBeat(): number {
  return lineStartBeat(SONG.lines.length - 1) + LINE_BEATS + 2;
}

export function buildLines(bpm: number): Line[] {
  const spb = 60 / bpm;
  return SONG.lines.map((def, index) => {
    const kanas = [...def.words.replace(/ /g, '')];
    if (kanas.length !== def.durs.length || kanas.length !== def.degs.length) {
      throw new Error(`歌詞 ${index + 1} 行目の文字数と長さ・高さの数が合わない`);
    }
    const startBeat = lineStartBeat(index);
    const wordEnds = new Set<number>();
    let n = 0;
    for (const w of def.words.split(' ')) { n += [...w].length; wordEnds.add(n - 1); }
    let unit = 0;
    const moras: Mora[] = kanas.map((kana, k) => {
      const m: Mora = {
        kana,
        romaji: romajiOf(kana),
        time: (startBeat + unit / 2) * spb,
        durBeats: def.durs[k] / 2,
        deg: def.degs[k],
        wordEnd: wordEnds.has(k),
      };
      unit += def.durs[k];
      return m;
    });
    return { index, text: def.words, moras, startBeat, endBeat: startBeat + LINE_BEATS };
  });
}

/** 歌詞に出てくるかなを五十音順に（タッチ用のパッド） */
export function padKana(): string[] {
  const used = new Set<string>();
  for (const d of SONG.lines) for (const c of d.words.replace(/ /g, '')) used.add(c);
  return ORDER.filter((k) => used.has(k));
}

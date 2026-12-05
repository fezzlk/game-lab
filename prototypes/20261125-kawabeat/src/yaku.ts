/**
 * 役・符・点数。TsumoAI（app/scoring/calculator.py・hand_yaku.py・yakuman.py・fu.py・dora.py・payments.py）を、
 * 門前の手（鳴きなし）に絞って移したもの。期待値は tests/fixtures/tsumoai_scores.json（TsumoAI で生成）と突き合わせる。
 * 場は東場固定。自風は 南(SOUTH) か 西(WEST)。
 */
import {
  CHUN, EAST, HAKU, HATSU, NORTH, NUM_TYPES, SOUTH, WEST,
  doraOf, isHonor, isSimple, isTerminalOrHonor, numOf, suitOf, toCounts,
} from './tiles';
import { YAOCHU } from './shanten';

export interface WinContext {
  winType: 'tsumo' | 'ron';
  /** 自風（種類 27〜30） */
  seatWind: number;
  /** 場風（種類 27〜30） */
  roundWind: number;
  riichi: boolean;
  ippatsu: boolean;
  /** ドラ表示牌（種類） */
  doraIndicators: number[];
  /** 裏ドラ表示牌（種類）。立直のときだけ数える */
  uraIndicators: number[];
  /** 手の中の赤5の枚数 */
  akaCount: number;
}

export type YakuItem = [name: string, han: number];

export interface ScoreResult {
  han: number;
  fu: number;
  yaku: YakuItem[];
  yakuman: string[];
  dora: number;
  akaDora: number;
  uraDora: number;
  /** 通常 / 満貫 / 跳満 / 倍満 / 三倍満 / 数え役満 / 役満 / ダブル役満 … */
  label: string;
  /** ロンの点数（ロンのときだけ） */
  ron: number;
  /** ツモのとき、親が払う点数 */
  tsumoDealer: number;
  /** ツモのとき、子が1人あたり払う点数 */
  tsumoNonDealer: number;
  /** 和了した人が受け取る合計 */
  total: number;
}

type Meld = { kind: 'chi' | 'pon'; tile: number };
interface Decomp { pair: number; melds: Meld[] }

/** 4面子1雀頭の分け方をすべて挙げる */
export function decompositions(counts: readonly number[]): Decomp[] {
  const out: Decomp[] = [];
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== 14) return out;
  const collect = (c: number[], needed: number): Meld[][] => {
    if (needed === 0) return c.some((n) => n > 0) ? [] : [[]];
    const first = c.findIndex((n) => n > 0);
    if (first < 0) return [];
    const found: Meld[][] = [];
    if (c[first] >= 3) {
      c[first] -= 3;
      for (const rest of collect(c, needed - 1)) found.push([{ kind: 'pon', tile: first }, ...rest]);
      c[first] += 3;
    }
    if (first < 27 && first % 9 <= 6 && c[first + 1] > 0 && c[first + 2] > 0) {
      c[first]--; c[first + 1]--; c[first + 2]--;
      for (const rest of collect(c, needed - 1)) found.push([{ kind: 'chi', tile: first }, ...rest]);
      c[first]++; c[first + 1]++; c[first + 2]++;
    }
    return found;
  };
  for (let p = 0; p < NUM_TYPES; p++) {
    if (counts[p] < 2) continue;
    const c = [...counts];
    c[p] -= 2;
    for (const melds of collect(c, 4)) out.push({ pair: p, melds });
  }
  return out;
}

const isChiitoi = (c: readonly number[]): boolean => c.filter((n) => n === 2).length === 7 && c.every((n) => n === 0 || n === 2);

// ---------------------------------------------------------------- 役満

function isKokushi(c: readonly number[]): boolean {
  for (let t = 0; t < NUM_TYPES; t++) if (c[t] > 0 && !YAOCHU.includes(t)) return false;
  return YAOCHU.every((t) => c[t] >= 1) && YAOCHU.some((t) => c[t] >= 2);
}

function chuuren(c: readonly number[], win: number): { yes: boolean; pure: boolean } {
  const used = c.map((n, t) => (n > 0 ? t : -1)).filter((t) => t >= 0);
  if (used.some((t) => t >= 27)) return { yes: false, pure: false };
  const suit = suitOf(used[0]);
  if (used.some((t) => suitOf(t) !== suit)) return { yes: false, pure: false };
  const base = [3, 1, 1, 1, 1, 1, 1, 1, 3];
  const extras: number[] = [];
  for (let n = 0; n < 9; n++) {
    const k = c[suit * 9 + n] - base[n];
    if (k < 0) return { yes: false, pure: false };
    for (let i = 0; i < k; i++) extras.push(suit * 9 + n);
  }
  if (extras.length !== 1) return { yes: false, pure: false };
  return { yes: true, pure: win === extras[0] };
}

function yakumanHits(c: readonly number[], win: number, ctx: WinContext): { hits: string[]; mult: number } {
  const hits: string[] = [];
  let mult = 0;
  if (isKokushi(c)) {
    const thirteen = c[win] === 2 && YAOCHU.every((t) => c[t] === (t === win ? 2 : 1));
    if (thirteen) { hits.push('国士無双十三面待ち'); mult += 2; } else { hits.push('国士無双'); mult += 1; }
  }
  const ch = chuuren(c, win);
  if (ch.yes) {
    if (ch.pure) { hits.push('純正九蓮宝燈'); mult += 2; } else { hits.push('九蓮宝燈'); mult += 1; }
  }
  const winds = [EAST, SOUTH, WEST, NORTH];
  if (winds.every((w) => c[w] >= 3)) { hits.push('大四喜'); mult += 2; }
  else if (winds.filter((w) => c[w] >= 3).length === 3 && winds.filter((w) => c[w] === 2).length === 1) { hits.push('小四喜'); mult += 1; }
  if ([HAKU, HATSU, CHUN].every((d) => c[d] >= 3)) { hits.push('大三元'); mult += 1; }
  // 四暗刻：全部刻子の分け方があり、ロンなら雀頭で待っていたとき
  let suuankou = false, tanki = false;
  for (const d of decompositions(c)) {
    if (!d.melds.every((m) => m.kind === 'pon')) continue;
    if (d.pair === win) tanki = true;
    if (ctx.winType === 'ron' && d.pair !== win) continue;
    suuankou = true;
  }
  if (suuankou) {
    if (tanki) { hits.push('四暗刻単騎'); mult += 2; } else { hits.push('四暗刻'); mult += 1; }
  }
  const used = c.map((n, t) => (n > 0 ? t : -1)).filter((t) => t >= 0);
  if (used.every((t) => isHonor(t))) { hits.push('字一色'); mult += 1; }
  const green = [19, 20, 21, 23, 25, HATSU]; // 2s 3s 4s 6s 8s 發
  if (used.every((t) => green.includes(t))) { hits.push('緑一色'); mult += 1; }
  if (used.every((t) => t < 27 && (numOf(t) === 1 || numOf(t) === 9))) { hits.push('清老頭'); mult += 1; }
  return { hits, mult };
}

// ---------------------------------------------------------------- 役（分け方によらないもの）

const windName = (w: number): string => ['東', '南', '西', '北'][w - EAST];

function contextAndTileYaku(c: readonly number[], ctx: WinContext): YakuItem[] {
  const y: YakuItem[] = [];
  if (ctx.riichi) y.push(['立直', 1]);
  if (ctx.ippatsu) y.push(['一発', 1]);
  if (ctx.winType === 'tsumo') y.push(['門前清自摸和', 1]);
  if (c[ctx.roundWind] >= 3) y.push([`場風 ${windName(ctx.roundWind)}`, 1]);
  if (c[ctx.seatWind] >= 3) y.push([`自風 ${windName(ctx.seatWind)}`, 1]);
  if (c[HAKU] >= 3) y.push(['役牌 白', 1]);
  if (c[HATSU] >= 3) y.push(['役牌 發', 1]);
  if (c[CHUN] >= 3) y.push(['役牌 中', 1]);
  const used = c.map((n, t) => (n > 0 ? t : -1)).filter((t) => t >= 0);
  if (used.every(isSimple)) y.push(['断么九', 1]);
  const dragons = [HAKU, HATSU, CHUN];
  if (dragons.filter((d) => c[d] >= 3).length === 2 && dragons.filter((d) => c[d] === 2).length === 1) y.push(['小三元', 2]);
  if (used.every(isTerminalOrHonor)) y.push(['混老頭', 2]);
  const suits = new Set(used.filter((t) => t < 27).map(suitOf));
  const hasHonor = used.some(isHonor);
  if (suits.size === 1 && !hasHonor) y.push(['清一色', 6]);
  else if (suits.size === 1 && hasHonor) y.push(['混一色', 3]);
  return y;
}

// ---------------------------------------------------------------- 役（分け方によるもの）

const isValuePair = (t: number, ctx: WinContext): boolean => t === ctx.roundWind || t === ctx.seatWind || t >= HAKU;

/** 順子 start で、win が両面待ちになっていたか（嵌張・辺張は除く） */
function isRyanmen(start: number, win: number): boolean {
  if (start >= 27 || win >= 27 || suitOf(start) !== suitOf(win)) return false;
  const s = numOf(start), w = numOf(win);
  if (w !== s && w !== s + 1 && w !== s + 2) return false;
  if (w === s + 1) return false;
  if (w === s && s === 7) return false;
  if (w === s + 2 && s === 1) return false;
  return true;
}

const meldHasTerminalOrHonor = (m: Meld): boolean =>
  m.kind === 'chi' ? m.tile < 27 && (numOf(m.tile) === 1 || numOf(m.tile) === 7) : isTerminalOrHonor(m.tile);

function patternYaku(d: Decomp, win: number, ctx: WinContext, hasHonor: boolean): { yaku: YakuItem[]; pinfu: boolean } {
  const y: YakuItem[] = [];
  const { melds, pair } = d;
  let pinfu = false;
  if (win < 27 && melds.every((m) => m.kind === 'chi') && !isValuePair(pair, ctx)
    && melds.some((m) => m.kind === 'chi' && isRyanmen(m.tile, win))) {
    y.push(['平和', 1]);
    pinfu = true;
  }
  const seq = new Map<number, number>();
  for (const m of melds) if (m.kind === 'chi') seq.set(m.tile, (seq.get(m.tile) ?? 0) + 1);
  const peiko = [...seq.values()].reduce((a, n) => a + Math.floor(n / 2), 0);
  if (peiko >= 2) y.push(['二盃口', 3]);
  else if (peiko === 1) y.push(['一盃口', 1]);
  const starts = [new Set<number>(), new Set<number>(), new Set<number>()];
  for (const m of melds) if (m.kind === 'chi') starts[suitOf(m.tile)].add(numOf(m.tile));
  if ([...starts[0]].some((n) => starts[1].has(n) && starts[2].has(n))) y.push(['三色同順', 2]);
  if (starts.some((s) => s.has(1) && s.has(4) && s.has(7))) y.push(['一気通貫', 2]);
  if (melds.some((m) => m.kind === 'chi') && isTerminalOrHonor(pair) && melds.every(meldHasTerminalOrHonor)) {
    if (!hasHonor && pair < 27) y.push(['純全帯么九', 3]);
    else if (hasHonor) y.push(['混全帯么九', 2]);
  }
  if (melds.every((m) => m.kind === 'pon')) y.push(['対々和', 2]);
  const pons = [new Set<number>(), new Set<number>(), new Set<number>()];
  for (const m of melds) if (m.kind === 'pon' && m.tile < 27) pons[suitOf(m.tile)].add(numOf(m.tile));
  if ([...pons[0]].some((n) => pons[1].has(n) && pons[2].has(n))) y.push(['三色同刻', 2]);
  let ankou = melds.filter((m) => m.kind === 'pon').length;
  if (ctx.winType === 'ron' && pair !== win && melds.some((m) => m.kind === 'pon' && m.tile === win)) ankou--;
  if (ankou >= 3) y.push(['三暗刻', 2]);
  return { yaku: y, pinfu };
}

// ---------------------------------------------------------------- 符

const meldTiles = (m: Meld): number[] => (m.kind === 'chi' ? [m.tile, m.tile + 1, m.tile + 2] : [m.tile, m.tile, m.tile]);

function pairFu(pair: number, ctx: WinContext): number {
  if (pair >= HAKU) return 2;
  if (pair === ctx.roundWind && pair === ctx.seatWind) return 4;
  return pair === ctx.roundWind || pair === ctx.seatWind ? 2 : 0;
}

function calcFu(d: Decomp, win: number, ctx: WinContext, pinfu: boolean): number {
  if (pinfu) return ctx.winType === 'tsumo' ? 20 : 30;
  const base = 20 + (ctx.winType === 'tsumo' ? 2 : 10);
  const targets: Array<{ type: 'pair' | 'meld'; index: number }> = [];
  if (d.pair === win) targets.push({ type: 'pair', index: -1 });
  d.melds.forEach((m, i) => { if (meldTiles(m).includes(win)) targets.push({ type: 'meld', index: i }); });
  if (targets.length === 0) targets.push({ type: 'meld', index: -1 });
  let best = base;
  for (const tg of targets) {
    let total = base + pairFu(d.pair, ctx);
    // 待ちの符：単騎、嵌張、辺張
    if (tg.type === 'pair') total += 2;
    else if (tg.index >= 0 && d.melds[tg.index].kind === 'chi') {
      const s = numOf(d.melds[tg.index].tile), n = numOf(win);
      if (n === s + 1 || (s === 1 && n === 3) || (s === 7 && n === 7)) total += 2;
    }
    d.melds.forEach((m, i) => {
      if (m.kind !== 'pon') return;
      const open = ctx.winType === 'ron' && i === tg.index; // ロンで完成した刻子は明刻扱い
      const th = isTerminalOrHonor(m.tile);
      total += th ? (open ? 4 : 8) : (open ? 2 : 4);
    });
    const rounded = Math.ceil(total / 10) * 10;
    if (rounded >= best) best = rounded;
  }
  return best;
}

// ---------------------------------------------------------------- 点数

export function pointLabel(han: number, fu: number): string {
  if (han >= 13) return '数え役満';
  if (han >= 11) return '三倍満';
  if (han >= 8) return '倍満';
  if (han >= 6) return '跳満';
  if (han === 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) return '満貫';
  return '通常';
}

function basePoints(han: number, fu: number): number {
  const limits: Record<string, number> = { 満貫: 2000, 跳満: 3000, 倍満: 4000, 三倍満: 6000, 数え役満: 8000 };
  return limits[pointLabel(han, fu)] ?? fu * 2 ** (han + 2);
}

const round100 = (v: number): number => Math.ceil(v / 100) * 100;

/** 子の和了の点数（4人打ち）。親の和了はこのゲームでは起きない */
function payments(base: number, winType: 'tsumo' | 'ron'): Pick<ScoreResult, 'ron' | 'tsumoDealer' | 'tsumoNonDealer' | 'total'> {
  if (winType === 'ron') { const r = round100(base * 4); return { ron: r, tsumoDealer: 0, tsumoNonDealer: 0, total: r }; }
  const dealer = round100(base * 2), non = round100(base);
  return { ron: 0, tsumoDealer: dealer, tsumoNonDealer: non, total: dealer + non * 2 };
}

const yakumanLabel = (m: number): string => (m <= 1 ? '役満' : m === 2 ? 'ダブル役満' : `${m}倍役満`);

function countDora(c: readonly number[], indicators: readonly number[]): number {
  return indicators.reduce((a, ind) => a + c[doraOf(ind)], 0);
}

/**
 * 和了形の14枚（種類）と和了牌から点数を出す。和了形でない・役がない（ドラだけ）ときは null。
 * 分け方が複数あるときは、受け取る点数がいちばん高いものを採る（TsumoAI と同じ）
 */
export function scoreHand(types14: readonly number[], win: number, ctx: WinContext): ScoreResult | null {
  const c = toCounts(types14);
  const ym = yakumanHits(c, win, ctx);
  const decomps = decompositions(c);
  const chiitoi = isChiitoi(c);
  if (ym.hits.length && (decomps.length || chiitoi || isKokushi(c))) {
    const base = 8000 * ym.mult;
    return {
      han: 13 * ym.mult, fu: 0, yaku: [], yakuman: ym.hits, dora: 0, akaDora: 0, uraDora: 0,
      label: yakumanLabel(ym.mult), ...payments(base, ctx.winType),
    };
  }
  if (!decomps.length && !chiitoi) return null;
  const used = c.map((n, t) => (n > 0 ? t : -1)).filter((t) => t >= 0);
  const hasHonor = used.some(isHonor);
  const common = contextAndTileYaku(c, ctx);
  const dora = countDora(c, ctx.doraIndicators);
  const uraDora = ctx.riichi ? countDora(c, ctx.uraIndicators) : 0;
  const akaDora = ctx.akaCount;
  const doraItems: YakuItem[] = [];
  if (dora) doraItems.push(['ドラ', dora]);
  if (akaDora) doraItems.push(['赤ドラ', akaDora]);
  if (uraDora) doraItems.push(['裏ドラ', uraDora]);
  const doraHan = dora + akaDora + uraDora;

  let best: ScoreResult | null = null;
  const consider = (yaku: YakuItem[], fu: number): void => {
    const yakuHan = yaku.reduce((a, [, h]) => a + h, 0);
    if (yakuHan === 0) return;
    const han = yakuHan + doraHan;
    const pay = payments(basePoints(han, fu), ctx.winType);
    if (!best || pay.total > best.total) {
      best = { han, fu, yaku: [...yaku, ...doraItems], yakuman: [], dora, akaDora, uraDora, label: pointLabel(han, fu), ...pay };
    }
  };
  for (const d of decomps) {
    const p = patternYaku(d, win, ctx, hasHonor);
    consider([...common, ...p.yaku], calcFu(d, win, ctx, p.pinfu));
  }
  if (chiitoi) consider([...common, ['七対子', 2]], 25);
  return best;
}

/** 「30符3翻 1000-2000」「満貫 2000-4000」「ロン 3900」のような表記 */
export function scoreText(r: ScoreResult): string {
  const pts = r.ron ? `${r.ron}` : `${r.tsumoNonDealer}-${r.tsumoDealer}`;
  if (r.yakuman.length) return `${r.label} ${pts}`;
  const head = r.label === '通常' ? `${r.fu}符${r.han}翻` : `${r.han}翻 ${r.label}`;
  return `${head} ${pts}`;
}

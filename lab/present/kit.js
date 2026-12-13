/*
 * 画面案（モックアップ）を描くための部品。ブラウザで読み込まれる（render.mjs が埋め込む）。
 * 座標は 960×540 の論理座標。案ごとの描画ファイル（ideas/proposals/<日付>/A.js など）は
 *   function draw(k) { k.bg(); k.hud({ left: 'スコア 1200' }); ... }
 * の形で書く（export は書かない。プレーンな関数）。
 *
 * 部品の一覧（k.xxx）:
 *   bg(top?, bottom?)                         背景のグラデーション
 *   panel(x, y, w, h, {fill, stroke, r})      角丸の板
 *   text(s, x, y, {size, color, align, weight, stroke, font})
 *   wrap(s, x, y, w, {size, color, lineH, align, weight})  折り返して書く
 *   hud({left, center, right})                上の帯（スコアなど）
 *   tile(x, y, code, {w, h, hl, dim, red, back})  麻雀牌。code は '1m'〜'9s'、'E','S','W','N','P'(白),'F'(發),'C'(中)
 *   tiles(x, y, codes, {w, gap, hl: [i,...]})  牌を横に並べる。codes は '123m456p' 形式の文字列か配列
 *   card(x, y, w, h, s, {vertical, fill, color, hl, size})  札・カード（縦書きも可）
 *   button(x, y, w, h, label, {active, color})
 *   keyboard(x, y, w, h, {octaves, hl: ['C','E'...], label})  鍵盤
 *   staff(x, y, w, {notes: [{x, pitch}], clef})  五線譜（pitch は 0=下第一線のド… 段の数）
 *   grid(x, y, cols, rows, cell, {values, hl: [[c,r]], given})  盤・マス目
 *   arrow(x1, y1, x2, y2, {color, w})
 *   finger(x, y)                              タップの指（押す場所の目印）
 *   bubble(x, y, s, {dir, color})             吹き出しの注釈（遊び方の説明に使う）
 *   badge(s, x, y, {color, size})             「◎ 正解！」などの判定表示
 *   timer(x, y, w, ratio, {color})            残り時間のバー
 *   circle(x, y, r, {fill, stroke, w})
 *   rect(x, y, w, h, {fill, stroke, w, r})
 */
function makeKit(g) {
  const FONT = '"Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", system-ui, sans-serif';
  const k = {};

  k.rect = (x, y, w, h, o = {}) => {
    g.beginPath();
    const r = o.r ?? 0;
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    if (o.fill) { g.fillStyle = o.fill; g.fill(); }
    if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.w ?? 2; g.stroke(); }
  };

  k.circle = (x, y, r, o = {}) => {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (o.fill) { g.fillStyle = o.fill; g.fill(); }
    if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.w ?? 2; g.stroke(); }
  };

  k.bg = (top = '#14203a', bottom = '#0a1022') => {
    const gr = g.createLinearGradient(0, 0, 0, 540);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, 960, 540);
  };

  k.panel = (x, y, w, h, o = {}) => k.rect(x, y, w, h, { fill: o.fill ?? 'rgba(255,255,255,0.08)', stroke: o.stroke, w: o.w, r: o.r ?? 14 });

  k.text = (s, x, y, o = {}) => {
    g.font = `${o.weight ?? 800} ${o.size ?? 20}px ${o.font ?? FONT}`;
    g.textAlign = o.align ?? 'left';
    g.textBaseline = 'alphabetic';
    if (o.stroke) { g.lineWidth = o.strokeW ?? 5; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
    g.fillStyle = o.color ?? '#fff';
    g.fillText(s, x, y);
  };

  k.wrap = (s, x, y, w, o = {}) => {
    const size = o.size ?? 18, lineH = o.lineH ?? size * 1.45;
    g.font = `${o.weight ?? 600} ${size}px ${FONT}`;
    let line = '', yy = y;
    const lines = [];
    for (const ch of s) {
      if (ch === '\n' || g.measureText(line + ch).width > w) { lines.push(line); line = ch === '\n' ? '' : ch; }
      else line += ch;
    }
    if (line) lines.push(line);
    for (const l of lines) { k.text(l, x, yy, { size, color: o.color ?? '#dde4f5', align: o.align ?? 'left', weight: o.weight ?? 600 }); yy += lineH; }
    return yy;
  };

  k.hud = (o = {}) => {
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, 960, 44);
    if (o.left) k.text(o.left, 20, 30, { size: 20 });
    if (o.center) k.text(o.center, 480, 31, { size: 22, align: 'center', color: '#ffe27a' });
    if (o.right) k.text(o.right, 940, 30, { size: 20, align: 'right' });
  };

  // ---- 麻雀牌
  const SUIT = { m: ['萬', '#c0392b'], p: ['筒', '#1f6fb5'], s: ['索', '#1e8449'] };
  const HONOR = { E: ['東', '#222'], S: ['南', '#222'], W: ['西', '#222'], N: ['北', '#222'], P: ['', '#3a6fb0'], F: ['發', '#1e8449'], C: ['中', '#c0392b'] };
  k.tile = (x, y, code, o = {}) => {
    const w = o.w ?? 44, h = o.h ?? Math.round(w * 1.38), d = Math.max(2, h * 0.07);
    k.rect(x, y + d, w, h - d, { fill: '#b79b5a', r: 5 });
    k.rect(x, y, w, h - d, { fill: o.back ? '#2f7d5a' : o.hl ? '#fff3b8' : '#fbf6e6', r: 5 });
    if (o.hl) k.rect(x, y, w, h - d, { stroke: '#ffcf3e', w: 3, r: 5 });
    const fh = h - d, cx = x + w / 2;
    if (!o.back) {
      if (code.length === 1) {
        const [ch, col] = HONOR[code];
        if (code === 'P') k.rect(x + w * 0.22, y + fh * 0.2, w * 0.56, fh * 0.6, { stroke: col, w: Math.max(1.5, w * 0.06) });
        else k.text(ch, cx, y + fh * 0.68, { size: fh * 0.5, color: col, align: 'center', weight: 900 });
      } else {
        const [kan, col0] = SUIT[code[1]];
        const col = o.red ? '#e0301e' : col0;
        k.text(code[0], cx, y + fh * 0.58, { size: fh * 0.52, color: col, align: 'center', weight: 900 });
        k.text(kan, cx, y + fh * 0.9, { size: fh * 0.28, color: col, align: 'center', weight: 800 });
      }
    }
    if (o.dim) k.rect(x, y, w, h - d, { fill: 'rgba(0,0,0,0.45)', r: 5 });
  };
  const parseTiles = (s) => {
    if (Array.isArray(s)) return s;
    const out = []; let digits = [];
    for (const ch of s) {
      if (ch >= '0' && ch <= '9') digits.push(ch);
      else if ('mps'.includes(ch)) { for (const d of digits) out.push(d + ch); digits = []; }
      else out.push(ch);
    }
    return out;
  };
  k.tiles = (x, y, codes, o = {}) => {
    const list = parseTiles(codes), w = o.w ?? 44, gap = o.gap ?? 3;
    list.forEach((c, i) => k.tile(x + i * (w + gap), y - ((o.hl ?? []).includes(i) ? 10 : 0), c, { w, hl: (o.hl ?? []).includes(i), dim: (o.dim ?? []).includes(i) }));
    return x + list.length * (w + gap);
  };

  k.card = (x, y, w, h, s, o = {}) => {
    k.rect(x, y, w, h, { fill: o.fill ?? '#fdf8ea', stroke: o.hl ? '#ffcf3e' : '#c9b98a', w: o.hl ? 4 : 2, r: 8 });
    const size = o.size ?? Math.min(w * 0.3, 24), col = o.color ?? '#2a2a2a';
    if (o.vertical) {
      const chars = [...s];
      const cols = Math.ceil(chars.length / Math.floor((h - 16) / (size * 1.1)));
      const per = Math.ceil(chars.length / cols);
      for (let c = 0; c < cols; c++) {
        chars.slice(c * per, (c + 1) * per).forEach((ch, i) => {
          k.text(ch, x + w - (c + 0.5) * (w / cols), y + 12 + size + i * size * 1.1, { size, color: col, align: 'center', weight: 700 });
        });
      }
    } else {
      k.wrap(s, x + w / 2, y + h / 2 + size * 0.35, w - 12, { size, color: col, align: 'center', weight: 800 });
    }
  };

  k.button = (x, y, w, h, label, o = {}) => {
    k.rect(x, y, w, h, { fill: o.active ? (o.color ?? '#ffcf3e') : 'rgba(255,255,255,0.14)', stroke: o.color ?? '#ffcf3e', w: 2, r: 12 });
    k.text(label, x + w / 2, y + h / 2 + 8, { size: Math.min(24, h * 0.45), align: 'center', color: o.active ? '#2a2000' : '#fff' });
  };

  const NOTE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  k.keyboard = (x, y, w, h, o = {}) => {
    const oct = o.octaves ?? 1, n = 7 * oct, kw = w / n, hl = o.hl ?? [];
    for (let i = 0; i < n; i++) {
      const name = NOTE_NAMES[i % 7];
      k.rect(x + i * kw, y, kw - 2, h, { fill: hl.includes(name) || hl.includes(i) ? '#ffe27a' : '#fafafa', stroke: '#333', w: 1.5, r: 4 });
      if (o.label) k.text(['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'][i % 7], x + i * kw + kw / 2, y + h - 12, { size: Math.min(16, kw * 0.4), color: '#555', align: 'center', weight: 700 });
    }
    for (let i = 0; i < n; i++) {
      if ([2, 6].includes(i % 7) || i === n - 1) continue;
      g.fillStyle = '#1e1e24';
      g.fillRect(x + (i + 1) * kw - kw * 0.3, y, kw * 0.6, h * 0.6);
    }
  };

  k.staff = (x, y, w, o = {}) => {
    const gap = o.gap ?? 14;
    g.strokeStyle = o.color ?? '#e8ecf8'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, y + i * gap); g.lineTo(x + w, y + i * gap); g.stroke(); }
    if (o.clef !== false) k.text('𝄞', x + 6, y + gap * 4.2, { size: gap * 5.2, color: o.color ?? '#e8ecf8', weight: 400 });
    for (const nt of o.notes ?? []) {
      // pitch 0 = 下第一線（ド）、1 = レ（下第一線の下の間… ではなく第一線の下の間）…
      const ny = y + gap * 4 + gap - (nt.pitch * gap) / 2;
      if (nt.pitch <= 0) { g.beginPath(); g.moveTo(nt.x - 14, y + gap * 5); g.lineTo(nt.x + 14, y + gap * 5); g.stroke(); }
      g.save(); g.translate(nt.x, ny); g.rotate(-0.35);
      g.beginPath(); g.ellipse(0, 0, gap * 0.62, gap * 0.45, 0, 0, Math.PI * 2);
      g.fillStyle = nt.color ?? (o.color ?? '#e8ecf8'); g.fill(); g.restore();
      g.beginPath(); g.moveTo(nt.x + gap * 0.55, ny); g.lineTo(nt.x + gap * 0.55, ny - gap * 3.2); g.strokeStyle = nt.color ?? (o.color ?? '#e8ecf8'); g.stroke();
      if (nt.ring) k.circle(nt.x, ny, gap * 1.2, { stroke: '#ffcf3e', w: 3 });
    }
  };

  k.grid = (x, y, cols, rows, cell, o = {}) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const hl = (o.hl ?? []).some(([hc, hr]) => hc === c && hr === r);
      k.rect(x + c * cell, y + r * cell, cell, cell, { fill: hl ? 'rgba(255,207,62,0.35)' : (o.fill ?? 'rgba(255,255,255,0.06)'), stroke: 'rgba(255,255,255,0.35)', w: 1 });
      const v = o.values?.[r]?.[c];
      if (v !== undefined && v !== null && v !== '') {
        const given = (o.given ?? []).some(([gc, gr]) => gc === c && gr === r);
        k.text(String(v), x + c * cell + cell / 2, y + r * cell + cell * 0.68, { size: cell * 0.55, align: 'center', color: given ? '#fff' : '#8fd3ff', weight: given ? 800 : 700 });
      }
    }
  };

  k.arrow = (x1, y1, x2, y2, o = {}) => {
    const col = o.color ?? '#ffcf3e', w = o.w ?? 4;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1), s = 6 + w * 2;
    g.beginPath(); g.moveTo(x2, y2);
    g.lineTo(x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45));
    g.lineTo(x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45));
    g.closePath(); g.fill();
  };

  k.finger = (x, y) => {
    k.circle(x, y, 26, { stroke: 'rgba(255,207,62,0.9)', w: 3 });
    k.circle(x, y, 14, { fill: 'rgba(255,207,62,0.55)' });
    k.text('👆', x + 4, y + 44, { size: 34, align: 'center', weight: 400 });
  };

  k.bubble = (x, y, s, o = {}) => {
    g.font = `800 18px ${FONT}`;
    const w = Math.min(o.maxW ?? 320, g.measureText(s).width + 28), lines = Math.ceil((g.measureText(s).width + 28) / w);
    const h = 18 * 1.45 * lines + 18;
    const bx = o.dir === 'left' ? x - w - 18 : o.dir === 'right' ? x + 18 : x - w / 2;
    const by = o.dir === 'down' ? y + 18 : o.dir === 'left' || o.dir === 'right' ? y - h / 2 : y - h - 18;
    k.rect(bx, by, w, h, { fill: o.color ?? '#ffcf3e', r: 10 });
    k.wrap(s, bx + 14, by + 26, w - 24, { size: 18, color: '#2a2000', weight: 800 });
  };

  k.badge = (s, x, y, o = {}) => k.text(s, x, y, { size: o.size ?? 34, align: 'center', color: o.color ?? '#ffe27a', stroke: '#000', strokeW: 6, weight: 900 });

  k.timer = (x, y, w, ratio, o = {}) => {
    k.rect(x, y, w, 14, { fill: 'rgba(0,0,0,0.5)', r: 7 });
    k.rect(x, y, Math.max(14, w * ratio), 14, { fill: o.color ?? '#52c7a0', r: 7 });
  };

  return k;
}

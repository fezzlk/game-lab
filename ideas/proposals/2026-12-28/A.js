// マッチ棒：3 + 3 = 8 → 左の3の右上の棒を左上へ動かすと 5 + 3 = 8
function draw(k) {
  k.bg('#2a2216', '#140f08');
  k.hud({ left: 'マッチ棒うごかし', center: '棒を1本だけ動かして、式を正しくしよう', right: '4 / 10' });
  const W = 70, H = 70;
  const SEG = { a:['h',0,0], b:['v',1,0], c:['v',1,1], d:['h',0,2], e:['v',0,1], f:['v',0,0], g:['h',0,1] };
  function digit(ox, oy, segs, o = {}) {
    for (const s of segs) {
      const [t, i, j] = SEG[s];
      const ghost = o.ghost;
      const x = t === 'h' ? ox + i * W + 6 : ox + i * W - 6;
      const y = t === 'h' ? oy + j * H - 6 : oy + j * H + 6;
      const w = t === 'h' ? W - 12 : 12, h = t === 'h' ? 12 : H - 12;
      k.rect(x, y, w, h, { fill: ghost ? 'rgba(255,207,62,0.15)' : (o.dim ? '#7a6a4a' : '#e8c27a'), stroke: ghost ? '#ffcf3e' : '#7a4a14', w: ghost ? 3 : 2, r: 6 });
    }
  }
  // 左の3（b を ghost で表示）→ 動かす先 f に点線枠
  digit(120, 190, ['a','b','c','d','g']);
  digit(120, 190, ['f'], { ghost: true });
  k.text('＋', 300, 285, { size: 56, align: 'center', color: '#e8c27a', weight: 800 });
  digit(350, 190, ['a','b','c','d','g']);
  k.text('＝', 530, 285, { size: 56, align: 'center', color: '#e8c27a', weight: 800 });
  digit(580, 190, ['a','b','c','d','e','f','g']);
  k.text('いまは 3 ＋ 3 ＝ 8（まちがい）', 480, 130, { size: 26, align: 'center', color: '#ffe27a' });
  k.arrow(184, 175, 126, 175, { color: '#ffcf3e' });
  k.finger(190, 225);
  k.bubble(300, 470, '右上の棒を左上へ動かすと 5 ＋ 3 ＝ 8', { dir: 'up', maxW: 300 });
  k.badge('ぴったりで式が光る', 700, 400, { size: 24 });
  k.button(780, 470, 160, 52, '決定', { active: true });
}

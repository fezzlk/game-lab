// ジェンガの「抜けるブロック全部さがし」：下から L1[左,右] L2[3本] L3[中,右] L4[左,右] L5[3本] L6[左]
function draw(k) {
  k.bg('#2a1e14', '#150e08');
  k.hud({ left: '抜けるブロック探し', center: '抜いても倒れない所を全部タップ', right: '2 / 4' });
  const layers = [[1,0,1],[1,1,1],[0,1,1],[1,0,1],[1,1,1],[1,0,0]]; // 下から
  const bw = 100, bh = 34, gap = 6, x0 = 90, yBottom = 470;
  const safe = new Set(['1-0','1-1','1-2','2-2']); // 段index(下=0)-列
  const tapped = new Set(['1-0','1-2']);
  layers.forEach((row, li) => {
    const y = yBottom - li * (bh + gap);
    row.forEach((on, c) => {
      const x = x0 + c * (bw + gap);
      const key = li + '-' + c;
      if (!on) { k.rect(x, y, bw, bh, { stroke: 'rgba(255,255,255,0.18)', w: 1, r: 4 }); return; }
      const top = li >= 4;
      k.rect(x, y, bw, bh, { fill: top ? '#6d5640' : '#c8935a', stroke: '#3b2410', w: 2, r: 4 });
      if (tapped.has(key)) k.rect(x, y, bw, bh, { stroke: '#ffcf3e', w: 4, r: 4 });
    });
  });
  k.text('最上段（置き途中）と', 90, 110, { size: 16, color: '#b9a58f' });
  k.text('その下の段は抜けない', 90, 132, { size: 16, color: '#b9a58f' });
  k.panel(520, 100, 400, 200);
  k.text('ルール：段の真ん中が支えられるか', 540, 138, { size: 19, color: '#ffe27a' });
  k.wrap('3本そろった段は、どれを抜いても真ん中が支えられる。2本の段は、真ん中が残る方だけ抜ける。1本になる抜き方は倒れる。', 540, 172, 360, { size: 17 });
  k.finger(x0 + 2 * (bw + gap) + 50, yBottom - 2 * (bh + gap) + 17);
  k.bubble(700, 340, '2本の段は、真ん中を残す右だけ抜ける', { dir: 'up', maxW: 300 });
  k.button(740, 470, 160, 52, '決定', { active: true });
}

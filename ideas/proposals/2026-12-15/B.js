// 回文つなぎ：「たけやぶやけた」
function draw(k) {
  k.bg('#1f3a34', '#0e1d1a');
  k.hud({ left: '第5問', center: '上から読んでも下から読んでも同じに', right: '正解 4' });
  k.text('中央から、同じ文字を左右に置いていこう', 480, 92, { size: 26, align: 'center', color: '#ffe27a' });
  // 7マス：_ _ や ぶ や _ _
  const xs = [100, 220, 340, 460, 580, 700, 820].map((x) => x - 20 + 40);
  const cells = ['', '', 'や', 'ぶ', 'や', '', ''];
  cells.forEach((c, i) => {
    const x = 90 + i * 110;
    if (c) k.card(x, 150, 90, 100, c, { size: 44, hl: i === 3 });
    else k.rect(x, 150, 90, 100, { stroke: i === 1 || i === 5 ? '#ffcf3e' : '#6a8a82', w: i === 1 || i === 5 ? 4 : 2, r: 8 });
  });
  k.text('中心', 90 + 3 * 110 + 45, 280, { size: 16, align: 'center', color: '#cfe8dc' });
  k.arrow(90 + 3 * 110 + 45, 130, 90 + 5 * 110 + 45, 130, { w: 3 });
  k.arrow(90 + 3 * 110 + 45, 130, 90 + 1 * 110 + 45, 130, { w: 3 });
  // 手札
  k.panel(150, 320, 660, 130, { fill: 'rgba(0,0,0,0.25)' });
  k.text('手札', 172, 348, { size: 16, color: '#cfe8dc' });
  ['た', 'け', 'け', 'た'].forEach((c, i) => k.card(190 + i * 140, 360, 100, 74, c, { size: 40, hl: i === 1 }));
  k.finger(330 + 50, 397);
  k.bubble(380, 360, '「け」を左右に1枚ずつ', { dir: 'up' });
  k.text('たけやぶやけた', 480, 505, { size: 28, align: 'center', color: 'rgba(255,255,255,0.35)' });
}

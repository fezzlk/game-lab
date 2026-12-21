// 語釈タイピング：答えは「すいとう（水筒）」
function draw(k) {
  k.bg('#2a2230', '#14101a');
  k.hud({ left: '第6問', center: '意味から言葉を打とう', right: '連続 5' });
  k.panel(120, 90, 720, 150, { fill: 'rgba(255,255,255,0.1)' });
  k.text('【語釈】', 148, 130, { size: 18, color: '#c8b8e8' });
  k.wrap('飲み物を入れて持ち歩く、ふた付きの筒形の容器。', 148, 172, 664, { size: 28, color: '#fff', weight: 800 });
  const x0 = 300;
  ['す', 'い', '', ''].forEach((s, i) => {
    k.rect(x0 + i * 100, 290, 88, 100, { fill: s ? '#fdf8ea' : 'rgba(255,255,255,0.1)', stroke: i === 2 ? '#ffcf3e' : '#c9b98a', w: i === 2 ? 4 : 2, r: 10 });
    if (s) k.text(s, x0 + i * 100 + 44, 360, { size: 54, align: 'center', color: '#2a2a2a' });
  });
  k.text('4文字', 480, 430, { size: 20, align: 'center', color: '#c8b8e8' });
  k.bubble(x0 + 2 * 100 + 44, 290, '「と」を打つ', { dir: 'up', maxW: 260 });
  k.badge('◎ 正解！で次へ', 800, 470, { size: 22, color: '#9be28a' });
}

// ことわざつなぎ：前半の札につながる後半を選ぶ
function draw(k) {
  k.bg('#3a2a1c', '#1d130c');
  k.hud({ left: '第4問', center: 'ことわざつなぎ', right: '連続正解 3' });
  k.text('つながる後半はどれ？', 480, 100, { size: 28, align: 'center', color: '#ffe27a' });
  k.card(380, 130, 200, 90, '河童の', { size: 34, hl: true });
  k.text('＋', 480, 262, { size: 36, align: 'center' });
  const opts = ['落ちる', '棒に当たる', '筆の誤り', '川流れ'];
  opts.forEach((s, i) => k.card(60 + i * 220, 290, 200, 100, s, { size: 30, hl: i === 3 }));
  k.finger(60 + 3 * 220 + 100, 340);
  k.bubble(60 + 3 * 220 + 100, 290, '「河童の川流れ」！', { dir: 'up', maxW: 260 });
  k.text('どんな名人でも、ときには失敗する', 480, 450, { size: 22, align: 'center', color: '#ffe9b0' });
  k.badge('◎ 正解！', 480, 500, { size: 30, color: '#9be28a' });
}

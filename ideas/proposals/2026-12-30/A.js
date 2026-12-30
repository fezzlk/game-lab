// なかま外れ：4つのうち、仲間でないものを1つタップ
function draw(k) {
  k.bg('#1f2a44', '#0f1426');
  k.hud({ left: '第6問', center: 'なかま外れ', right: '連続正解 5' });
  k.text('1つだけ仲間でないのは？', 480, 110, { size: 30, align: 'center', color: '#ffe27a' });
  const w = ['ちくわ', 'かまぼこ', 'はんぺん', 'こんにゃく'];
  w.forEach((s, i) => k.card(60 + i * 220, 170, 200, 120, s, { size: 30, hl: i === 3 }));
  k.finger(60 + 3 * 220 + 100, 250);
  k.bubble(60 + 3 * 220 + 100, 170, '魚のすり身でない！', { dir: 'up', maxW: 240 });
  k.panel(180, 340, 600, 80, { fill: 'rgba(255,255,255,0.1)' });
  k.text('ほか3つは「練り物」（魚のすり身）', 480, 392, { size: 28, align: 'center', color: '#fff' });
  k.badge('◎ 正解！', 480, 490, { size: 32, color: '#9be28a' });
}

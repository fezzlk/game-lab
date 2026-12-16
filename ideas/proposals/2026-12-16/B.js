// 暗号ダイヤル：「はるのうみ」を3文字ずらして暗号にした文を、ダイヤルで戻す
function draw(k) {
  const s = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
  const shift = (t, n) => [...t].map((c) => s[(s.indexOf(c) + n + 46) % 46]).join('');
  const cipher = shift('はるのうみ', 3);
  k.bg('#3a2a14', '#190f05');
  k.hud({ left: '古い巻物', center: '暗号を読める言葉に戻そう', right: '第2問' });
  k.text('暗号（もとの文）', 480, 112, { size: 20, align: 'center', color: '#e8d8b0' });
  [...cipher].forEach((c, i) => k.card(250 + i * 100, 124, 80, 80, c, { size: 44 }));
  k.circle(480, 330, 80, { stroke: '#e8c97a', w: 6 });
  k.text('ずらす数', 480, 314, { size: 18, align: 'center', color: '#e8d8b0' });
  k.text('2', 480, 366, { size: 48, align: 'center', color: '#ffe27a' });
  k.arrow(580, 330, 640, 330, { w: 4 });
  k.text('回す', 665, 340, { size: 22, color: '#ffe27a' });
  k.text('いまの読み（2 ずらし）', 480, 450, { size: 18, align: 'center', color: '#e8d8b0' });
  [...shift(cipher, -2)].forEach((c, i) => k.card(250 + i * 100, 462, 80, 70, c, { size: 38, fill: '#ece2c4' }));
  k.finger(560, 330);
  k.bubble(860, 290, '意味が通らない。あと1つずらすと読めそう', { dir: 'left', maxW: 260 });
  k.button(740, 468, 150, 56, '解読', { active: true });
}

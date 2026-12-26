// 出目読み：駒は1マス目、★は5・8・12マス目（駒から4・7・11先）。2個の合計は 4=3/36、7=6/36、11=2/36 なので 8マス目が最も止まりやすい
function draw(k) {
  k.bg('#1f2a1a', '#0d140a');
  k.hud({ left: '出目読み', center: '2個のサイコロで、いちばん止まりやすい★は？', right: '3 問目' });
  const x0 = 60, y0 = 190, w = 58, n = 14;
  for (let i = 0; i < n; i++) {
    const star = i === 5 || i === 8 || i === 12;
    k.rect(x0 + i * w, y0, w - 4, 70, { fill: star ? '#f2d98a' : '#e8e2cf', stroke: '#7a6a3a', w: 2, r: 8 });
    k.text(String(i), x0 + i * w + (w - 4) / 2, y0 + 56, { size: 14, color: '#6b5a2a', align: 'center' });
    if (star) k.text('★', x0 + i * w + (w - 4) / 2, y0 + 38, { size: 28, color: '#d1881a', align: 'center' });
  }
  k.circle(x0 + 1 * w + (w - 4) / 2, y0 - 22, 20, { fill: '#2a6fd6', stroke: '#fff', w: 3 });
  k.text('駒', x0 + 1 * w + (w - 4) / 2, y0 - 16, { size: 16, color: '#fff', align: 'center' });
  // サイコロ2個（合計7の例）
  const die = (x, y, pips) => {
    k.rect(x, y, 64, 64, { fill: '#fff', stroke: '#333', w: 3, r: 10 });
    const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
    P[pips].forEach(([a, b]) => k.circle(x + 14 + a * 18, y + 14 + b * 18, 6, { fill: '#222' }));
  };
  die(70, 330, 3); die(150, 330, 4);
  k.text('合計の出やすさ：7 は 6/36、4 は 3/36、11 は 2/36', 250, 380, { size: 18, color: '#ffe27a', weight: 600 });
  k.finger(x0 + 8 * w + 27, y0 + 35);
  k.panel(420, 430, 480, 70); k.wrap('駒の7つ先＝8マス目が、合計7で止まる', 440, 455, 440, { size: 20, color: '#fff', lineH: 28 });
  k.button(70, 440, 200, 56, '決定', { active: true });
}

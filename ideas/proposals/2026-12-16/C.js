// にせもの探し：未ばかりの中に末が1つ
function draw(k) {
  k.bg('#1a2a4a', '#0a1224');
  k.hud({ left: '第5問', center: '1つだけ違う字をタップ', right: '正解 4' });
  const cell = 66, x0 = 250, y0 = 120;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const odd = r === 2 && c === 3;
    k.rect(x0 + c * cell, y0 + r * cell, cell, cell, { fill: odd ? 'rgba(255,207,62,0.25)' : 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.3)', w: 1 });
    k.text(odd ? '末' : '未', x0 + c * cell + cell / 2, y0 + r * cell + 46, { size: 44, align: 'center', color: '#fff', weight: 700 });
  }
  k.finger(x0 + 3 * cell + 33, y0 + 2 * cell + 33);
  k.bubble(x0 + 3 * cell + 33, y0 + 4 * cell - 20, '上の横線が長い「末」を見つけた', { dir: 'down', maxW: 360 });
  k.text('未 と 末（横線の長さが違う）', 480, 480, { size: 22, align: 'center', color: '#ffe27a' });
  k.timer(250, 510, 396, 0.6);
}

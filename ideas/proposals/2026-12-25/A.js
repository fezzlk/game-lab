// 活四つくり：黒が 3・4・6 列目（5列目は空き、0始まりの 2・3・5）。5列目に打つと 3〜6 の四になり、両はし（2列目と7列目）が空いて止められない
function draw(k) {
  k.bg('#2b2116', '#140e08');
  k.hud({ left: '活四つくり', center: '黒の番：両はしが空いた四を作る', right: '4 問目' });
  const x0 = 90, y0 = 120, cell = 44, n = 9;
  const px = (c) => x0 + c * cell, py = (r) => y0 + r * cell;
  k.rect(x0 - 30, y0 - 30, cell * 8 + 60, cell * 8 + 60, { fill: '#dcb36a', stroke: '#8a5f26', w: 3, r: 10 });
  for (let i = 0; i < n; i++) {
    k.rect(px(0), py(i) - 1, cell * 8, 2, { fill: '#6b4a1e' });
    k.rect(px(i) - 1, py(0), 2, cell * 8, { fill: '#6b4a1e' });
  }
  const stone = (c, r, black) => k.circle(px(c), py(r), 18, { fill: black ? '#141414' : '#f4f4f4', stroke: black ? '#000' : '#9a9a9a', w: 2 });
  [[2, 4], [3, 4], [5, 4]].forEach(([c, r]) => stone(c, r, true));
  [[3, 2], [6, 6], [2, 6], [4, 6], [7, 3]].forEach(([c, r]) => stone(c, r, false));
  // 答えの点（4,4）
  k.circle(px(4), py(4), 18, { fill: 'rgba(255,207,62,0.45)', stroke: '#ffcf3e', w: 3 });
  // 両はしの空き
  k.text('空き', px(1), py(4) + 40, { size: 16, color: '#ffe27a', align: 'center' });
  k.text('空き', px(6), py(4) + 40, { size: 16, color: '#ffe27a', align: 'center' });
  k.finger(px(4), py(4));
  k.panel(520, 120, 400, 150);
  k.wrap('黒が左から3・4・6列目にあります。5列目に打つと「3〜6の四」。両はしの2列目と7列目が空いているので、どちらを止められても反対で五になります', 540, 154, 360, { size: 19, color: '#fff', lineH: 28 });
  k.bubble(720, 420, '2列目や7列目に打つと、すき間が残って止められる', { dir: 'up', maxW: 330 });
  k.button(570, 450, 220, 56, '決定', { active: true });
}

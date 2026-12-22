// 小さなクロスワード（5×5）：交差する文字が手がかり
function draw(k) {
  k.bg('#1f2a36', '#0e131a');
  k.hud({ left: '第3問', center: 'カギを読んでマスを埋めよう', right: '残り 3マス' });
  const g = ['さ', 'く', 'ら', '', ''];
  const x0 = 80, y0 = 110, s = 66;
  // 横：さくら___ / 縦：らくだ
  const cells = {};
  ['さ', 'く', 'ら', 'ん', 'ぼ'].forEach((c, i) => { cells[`0,${i}`] = i < 3 ? c : ''; });
  cells['1,2'] = 'く'; cells['2,2'] = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
    const key = `${r},${c}`;
    const used = r === 0 || (c === 2);
    if (!used) continue;
    const cur = key === '0,3';
    k.rect(x0 + c * s, y0 + r * s, s - 4, s - 4, { fill: '#fdf8ea', stroke: cur ? '#ffcf3e' : '#c9b98a', w: cur ? 5 : 2, r: 6 });
    const v = cells[key];
    if (v) k.text(v, x0 + c * s + s / 2 - 2, y0 + r * s + 48, { size: 38, align: 'center', color: '#2a2a2a' });
  }
  k.text('①', x0 + 4, y0 + 18, { size: 14, color: '#c0392b' });
  k.text('②', x0 + 2 * s + 4, y0 + 18, { size: 14, color: '#c0392b' });
  k.panel(470, 100, 420, 230, { fill: 'rgba(255,255,255,0.08)' });
  k.text('ヨコ ①', 495, 140, { size: 18, color: '#9bc8ff', weight: 800 });
  k.text('春の花。そのあとに実がなる（5文字）', 495, 172, { size: 20, color: '#fff' });
  k.text('タテ ②', 495, 222, { size: 18, color: '#9bc8ff', weight: 800 });
  k.text('背中にこぶのある、砂漠の動物（3文字）', 495, 254, { size: 20, color: '#fff' });
  k.bubble(560, 418, '縦が「らくだ」→ 横の3文字目は「ら」と確定', { dir: 'up', maxW: 330 });
  ['ん', 'ぼ', 'ご', 'ね'].forEach((c, i) => k.button(150 + i * 90, 440, 76, 60, c, {}));
  k.finger(150 + 95, 490);
}

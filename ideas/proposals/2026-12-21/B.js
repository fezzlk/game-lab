// ビート積み：お題「4つ打ち」。キックは4拍ぜんぶ、スネアなし、ハイハットは裏拍
function draw(k) {
  k.bg('#1b1536', '#0c0920');
  k.hud({ left: 'お題 1/5', center: '「4つ打ち」を作ろう', right: 'BPM 120' });
  const x0 = 170, y0 = 130, cw = 46, rh = 62;
  const rows = ['ハイハット', 'スネア', 'キック', 'ベース'];
  const cols = ['#52c7a0', '#ff8a5c', '#ffcf3e', '#8fa8ff'];
  const pat = [
    [2, 6, 10, 14],   // ハイハット（裏拍）
    [],               // スネア
    [0, 4, 12],       // キック（3拍目が未入力）
    [0, 6, 8, 14],    // ベース
  ];
  const want = [[], [], [0, 4, 8, 12], []];
  rows.forEach((name, r) => {
    k.text(name, 150, y0 + r * rh + 38, { size: 18, align: 'right', color: cols[r] });
    for (let c = 0; c < 16; c++) {
      const on = pat[r].includes(c);
      k.rect(x0 + c * cw + (c >= 8 ? 10 : c >= 4 ? 5 : 0), y0 + r * rh, cw - 5, rh - 8,
        { fill: on ? cols[r] : 'rgba(255,255,255,0.08)', stroke: want[r].includes(c) && !on ? '#fff' : null, w: 2, r: 6 });
    }
  });
  // 再生位置
  k.rect(x0 + 5 * cw + 5 - 3, y0 - 10, 4, rh * 4 + 6, { fill: '#fff' });
  k.text('1・2・3・4 拍の頭（白い枠）にキックを置く', 480, 420, { size: 20, align: 'center', color: '#ffe27a' });
  k.text('見本', 90, 468, { size: 16, color: '#bdb6e0', weight: 700 });
  [0, 4, 8, 12].forEach((c) => k.circle(150 + c * 22, 464, 8, { fill: cols[2] }));
  k.finger(x0 + 8 * cw + 10 + 20, y0 + 2 * rh + 24);
  k.bubble(x0 + 8 * cw + 30, y0 + 2 * rh - 4, '3拍目にもキック', { dir: 'up', maxW: 200 });
  k.button(760, 440, 150, 56, '次のお題へ', {});
}

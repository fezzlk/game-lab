// はずれ音さがし：ハ長調のメロディから、キーの外れた音を1つ探す
function draw(k) {
  k.bg('#1b1f3a', '#0a0d22');
  k.hud({ left: 'キー：ハ長調（C）', center: 'はずれ音さがし', right: '第3問' });
  k.text('白鍵にない音が1つ混ざっている', 480, 88, { size: 26, align: 'center', color: '#ffe27a' });
  const rows = [['高ド', 0], ['シ', 0], ['ラ', 0], ['ソ', 0], ['ファ♯', 1], ['ファ', 0], ['ミ', 0], ['レ', 0], ['ド', 0]];
  const x0 = 150, y0 = 110, rh = 38, cw = 82;
  rows.forEach(([name, black], r) => {
    k.rect(x0, y0 + r * rh, cw * 8, rh, { fill: black ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.07)', stroke: 'rgba(255,255,255,0.25)', w: 1 });
    k.text(name, x0 - 12, y0 + r * rh + 26, { size: 18, align: 'right', color: black ? '#8a8fb5' : '#dde4f5', weight: 700 });
  });
  // 8音：ド ミ ソ ミ ファ♯(はずれ) ミ レ ド
  const rowOf = { 'ド': 8, 'レ': 7, 'ミ': 6, 'ファ': 5, 'ファ♯': 4, 'ソ': 3 };
  const mel = ['ド', 'ミ', 'ソ', 'ミ', 'ファ♯', 'ミ', 'レ', 'ド'];
  mel.forEach((n, i) => {
    const bad = i === 4;
    k.rect(x0 + i * cw + 6, y0 + rowOf[n] * rh + 5, cw - 12, rh - 10, { fill: bad ? '#ff8a5c' : '#52c7a0', r: 6 });
  });
  k.finger(x0 + 4 * cw + cw / 2, y0 + 4 * rh + rh / 2);
  k.bubble(x0 + 5 * cw, y0 + 4 * rh + 20, 'ファ♯は ハ長調にない', { dir: 'right', maxW: 260 });
  k.badge('◎ 見つけた！', 790, 500, { size: 28, color: '#9be28a' });
  k.text('ここをタップ → 鳴らして確かめる', 150, 500, { size: 20, color: '#cfd6f5' });
}

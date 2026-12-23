// ヒット＆ブロー：答えは 3715。3手目でヒット2・ブロー2、残り候補は3つ
function draw(k) {
  k.bg('#1e2236', '#0c0e1c');
  k.hud({ left: '最少手で当てる', center: '4桁の数字（重複なし）', right: '4 回目' });
  const rows = [['0','1','2','3', '0', '2', '1260'], ['1','4','5','6', '0', '2', '272'], ['3','5','1','7', '2', '2', '3']];
  k.text('入力', 90, 100, { size: 18, color: '#9fb0d8' });
  k.text('ヒット', 440, 100, { size: 18, color: '#ff9a8a', align: 'center' });
  k.text('ブロー', 540, 100, { size: 18, color: '#8fd3ff', align: 'center' });
  k.text('残り候補', 680, 100, { size: 18, color: '#9fb0d8', align: 'center' });
  rows.forEach((r, i) => {
    const y = 115 + i * 72;
    r.slice(0, 4).forEach((d, j) => {
      k.rect(90 + j * 62, y, 54, 58, { fill: 'rgba(255,255,255,0.1)', r: 8 });
      k.text(d, 90 + j * 62 + 27, y + 42, { size: 34, align: 'center' });
    });
    k.text(r[4], 440, y + 42, { size: 36, color: '#ff9a8a', align: 'center' });
    k.text(r[5], 540, y + 42, { size: 36, color: '#8fd3ff', align: 'center' });
    k.text(r[6] + ' 通り', 680, y + 40, { size: 24, color: '#ffe27a', align: 'center' });
  });
  k.text('ヒット＝数字も位置も合う　ブロー＝数字だけ合う', 90, 360, { size: 18, color: '#cfd8f0', weight: 600 });
  k.bubble(830, 230, 'あと3通りまで絞れた', { dir: 'down', maxW: 220 });
  for (let i = 0; i < 10; i++) k.button(90 + i * 72, 410, 62, 56, String(i), { active: [3, 7, 1, 5].includes(i) && i === 3 });
  k.finger(90 + 3 * 72 + 31, 430);
}

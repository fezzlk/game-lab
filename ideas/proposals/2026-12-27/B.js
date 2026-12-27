// 漢字の部品合成：日 + 月 = 明（あかるい）
function draw(k) {
  k.bg('#1a2a4a', '#0a1224');
  k.hud({ left: '部品あわせ', center: '2つの部品で、ヒントの漢字を作る', right: '3 / 10' });
  k.text('ヒント：「あかるい」', 480, 110, { size: 26, align: 'center', color: '#ffe27a' });
  k.rect(300, 140, 120, 150, { fill: 'rgba(255,255,255,0.08)', stroke: '#8fb4ff', w: 2, r: 12 });
  k.text('日', 360, 245, { size: 90, align: 'center', color: '#fff', weight: 700 });
  k.text('＋', 480, 235, { size: 50, align: 'center', color: '#cfd8f0' });
  k.rect(540, 140, 120, 150, { fill: 'rgba(255,255,255,0.08)', stroke: '#8fb4ff', w: 2, r: 12 });
  k.text('月', 600, 245, { size: 90, align: 'center', color: '#fff', weight: 700 });
  k.text('↓', 480, 335, { size: 36, align: 'center', color: '#ffcf3e' });
  k.badge('◎ 「明」ができた！', 480, 395, { color: '#5ee08a' });
  ['日', '月', '田', '力', '木', '亻'].forEach((p, i) => {
    const x = 150 + i * 118;
    k.card(x, 440, 96, 76, p, { hl: i < 2, size: 44 });
  });
  k.finger(150 + 118 + 48, 480);
  k.bubble(800, 330, '日と月が合わさって「明」', { dir: 'down', maxW: 220 });
}

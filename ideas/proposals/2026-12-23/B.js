// ドローポーカーの捨て札えらび：♥4枚＋♣K。Kを捨てればフラッシュ待ち（あと9枚）
function draw(k) {
  k.bg('#1b2a4a', '#0b1226');
  k.hud({ left: '捨て札えらび', center: '捨てる札をタップ', right: '3 問目' });
  const hand = [['♥', '2'], ['♥', '5'], ['♥', '9'], ['♥', 'J'], ['♣', 'K']];
  hand.forEach(([s, n], i) => {
    const x = 90 + i * 150, y = i === 4 ? 150 : 170;
    k.rect(x, y, 120, 170, { fill: '#fdfaf0', stroke: i === 4 ? '#ffcf3e' : '#c9b98a', w: i === 4 ? 5 : 2, r: 10 });
    const col = s === '♥' ? '#d03a3a' : '#222';
    k.text(n, x + 16, y + 44, { size: 38, color: col, weight: 900 });
    k.text(s, x + 60, y + 118, { size: 64, color: col, align: 'center', weight: 700 });
    if (i === 4) k.text('捨てる', x + 60, y + 200, { size: 20, color: '#ffcf3e', align: 'center' });
  });
  k.finger(690, 330);
  k.panel(90, 380, 780, 100);
  k.text('答え合わせ', 114, 415, { size: 20, color: '#ffe27a' });
  k.text('◎ 正解！ ♥ があと9枚（残り47枚）でフラッシュ', 114, 450, { size: 22 });
  k.text('Kを残すより、4枚フラッシュを狙うのが定石', 114, 474, { size: 17, color: '#cfd8f0', weight: 600 });
  k.button(740, 392, 110, 44, '交換', { active: true });
}

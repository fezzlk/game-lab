// 洋館の持ち物合成：ひも＋じしゃく → つりざお、で格子の下の鍵を引き上げる
function draw(k) {
  k.bg('#2b2118', '#120d09');
  k.hud({ left: '洋館 書斎', center: '持ち物を組み合わせよう', right: '手がかり 2/3' });
  // 部屋：床の格子と鍵
  k.panel(60, 80, 520, 290, { fill: 'rgba(255,240,200,0.07)' });
  k.rect(110, 270, 420, 70, { fill: '#3a2c20', r: 8 });
  for (let i = 0; i < 7; i++) k.rect(122 + i * 58, 276, 14, 58, { fill: '#7a7a82', r: 4 });
  k.text('床の格子', 320, 262, { size: 18, align: 'center', color: '#e0cfa8' });
  k.circle(395, 318, 11, { fill: '#ffcf3e', stroke: '#8a6a00', w: 2 });
  k.rect(402, 314, 36, 8, { fill: '#ffcf3e', r: 3 });
  k.text('鍵が格子の下に落ちている', 320, 118, { size: 22, align: 'center', color: '#fff', weight: 800 });
  k.text('手が届かない', 320, 150, { size: 18, align: 'center', color: '#e0cfa8' });
  // 持ち物
  k.text('持ち物', 620, 110, { size: 20, color: '#e0cfa8', weight: 700 });
  const items = [['ひも', '#d9c8a0', true], ['じしゃく', '#d9534f', true], ['ろうそく', '#f2e6c8', false]];
  items.forEach(([n, c, sel], i) => {
    const x = 620 + i * 105;
    k.rect(x, 130, 92, 92, { fill: 'rgba(255,255,255,0.1)', stroke: sel ? '#ffcf3e' : null, w: 4, r: 12 });
    k.circle(x + 46, 168, 22, { fill: c });
    k.text(n, x + 46, 212, { size: 17, align: 'center', color: '#fff' });
  });
  k.text('＋', 718, 100, { size: 26, align: 'center', color: '#ffcf3e', weight: 900 });
  k.button(640, 260, 280, 60, '組み合わせる', {});
  k.finger(860, 295);
  k.bubble(780, 440, 'ひも と じしゃく を選ぶ', { dir: 'up', maxW: 260 });
  k.text('→ 「じしゃく付きのつりざお」ができる', 480, 440, { size: 22, align: 'center', color: '#ffe27a', weight: 800 });
  k.text('できた道具を格子の下の鍵に使う', 480, 480, { size: 18, align: 'center', color: '#e0cfa8' });
}

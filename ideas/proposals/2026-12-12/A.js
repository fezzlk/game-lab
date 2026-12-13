// 待ち当て：13枚の聴牌形から待ち牌を全部選ぶ
function draw(k) {
  k.bg('#0f4a38', '#082a21');
  k.hud({ left: '第7問', center: '連続正解 6', right: '残り 0:42' });
  k.text('この手の待ちを全部選ぼう', 480, 96, { size: 28, align: 'center', color: '#ffe27a' });
  // 手牌 1123456m 345p 678s（待ち 1m 4m 7m）
  k.tiles(96, 130, '1123456m345p678s', { w: 50 });
  // 候補の牌（萬子）
  k.panel(70, 262, 820, 150, { fill: 'rgba(0,0,0,0.25)' });
  k.text('待ちだと思う牌をタップ', 92, 292, { size: 18, color: '#cfe8dc', weight: 700 });
  k.tiles(110, 312, '123456789m', { w: 64, gap: 12, hl: [0, 3] });
  k.finger(110 + 6 * 76 + 32, 372);
  k.bubble(110 + 6 * 76 + 32, 312, '7m も待ち！', { dir: 'up' });
  k.button(380, 440, 200, 56, '決定', { active: true });
  k.text('選んだ牌：1m 4m', 600, 476, { size: 20, color: '#cfe8dc' });
  k.badge('3面張！', 860, 120, { size: 30, color: '#9be28a' });
}

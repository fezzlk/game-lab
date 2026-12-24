// 麻雀の役えらび：234m 234p 234s 678p 55m。アガリ牌は8p
function draw(k) {
  k.bg('#10261c', '#08140e');
  k.hud({ left: '役えらび', center: '成立している役を全部選ぶ', right: '2 / 3' });
  k.text('アガリ形（アガリ牌は黄色の 8筒、ロン）', 70, 110, { size: 20, color: '#ffe27a' });
  k.tiles(70, 140, '234m234p234s678p55m', { w: 52, gap: 4, hl: [11] });
  k.text('6筒7筒の両面待ち、雀頭は5万', 70, 250, { size: 16, color: '#cfd8f0', weight: 600 });
  ['平和', '断幺九', '三色同順', '一盃口', '七対子'].forEach((n, i) => {
    const x = 70 + i * 170;
    k.button(x, 300, 156, 64, n, { active: i < 2 });
  });
  k.finger(70 + 2 * 170 + 78, 350);
  k.bubble(560, 450, '2・3・4 が3色そろっている', { dir: 'up', maxW: 300 });
  k.button(70, 430, 200, 56, '決定', { active: true });
}

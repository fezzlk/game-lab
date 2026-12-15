// 裏打ち手拍子：表拍はクリック、叩くのは「と」
function draw(k) {
  k.bg('#2a1636', '#120a1c');
  k.hud({ left: 'テンポ 100', center: '「と」の位置だけを叩く', right: '3小節目' });
  const labels = ['1', 'と', '2', 'と', '3', 'と', '4', 'と'];
  labels.forEach((s, i) => {
    const x = 110 + i * 100, back = i % 2 === 1;
    k.circle(x, 230, back ? 34 : 24, back ? { stroke: '#ffcf3e', w: 4, fill: i === 3 ? 'rgba(255,207,62,0.35)' : undefined } : { fill: '#7a6a9a' });
    k.text(s, x, 320, { size: back ? 30 : 24, align: 'center', color: back ? '#ffe27a' : '#b9a9d8' });
  });
  k.text('♪ クリック（表拍）が鳴る', 110, 130, { size: 20, color: '#b9a9d8' });
  k.text('叩くのは裏拍（と）', 560, 130, { size: 20, color: '#ffe27a' });
  k.arrow(110 + 2 * 100, 345, 110 + 3 * 100, 345, { w: 3 });
  k.bubble(110 + 3 * 100 - 10, 345, '2 の次の「と」で叩く', { dir: 'down', maxW: 300 });
  k.finger(110 + 3 * 100, 236);
  k.timer(110, 450, 700, 0.55);
  k.text('ノリ 96%', 780, 490, { size: 24, color: '#9be28a' });
  k.badge('◎ ジャスト', 480, 512, { size: 26, color: '#9be28a' });
}

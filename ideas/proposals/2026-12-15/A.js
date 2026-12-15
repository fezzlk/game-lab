// 五七五そろえ：「ふるいけや かわずとびこむ みずのおと」
function draw(k) {
  k.bg('#2b2a3d', '#14131f');
  k.hud({ left: '第3問', center: '音数をそろえて一句に', right: '正解 2' });
  k.text('五・七・五になるように、カードを枠に入れよう', 480, 90, { size: 26, align: 'center', color: '#ffe27a' });
  // 上五（置き済み）
  k.panel(60, 120, 250, 110, { fill: 'rgba(255,255,255,0.08)' });
  k.text('上五（5音）', 80, 148, { size: 16, color: '#cfd0e8' });
  k.card(80, 160, 210, 56, 'ふるいけや', { size: 28 });
  // 中七（かわず＋とびこむ）
  k.panel(330, 120, 330, 110, { fill: 'rgba(255,255,255,0.08)' });
  k.text('中七（7音）', 350, 148, { size: 16, color: '#cfd0e8' });
  k.card(350, 160, 130, 56, 'かわず', { size: 26, hl: true });
  k.rect(494, 160, 150, 56, { stroke: '#ffcf3e', w: 3, r: 8 });
  k.text('あと 4音', 569, 195, { size: 20, align: 'center', color: '#ffcf3e' });
  // 下五
  k.panel(680, 120, 220, 110, { fill: 'rgba(255,255,255,0.08)' });
  k.text('下五（5音）', 700, 148, { size: 16, color: '#cfd0e8' });
  k.rect(700, 160, 180, 56, { stroke: '#8a8aa8', w: 2, r: 8 });
  // 手札
  k.panel(60, 270, 840, 150, { fill: 'rgba(0,0,0,0.25)' });
  k.text('手札（カードの下の数字は音数）', 82, 298, { size: 16, color: '#cfd0e8' });
  const hand = [['とびこむ', 4], ['みずのおと', 5], ['やまざくら', 5], ['もみじ', 3]];
  hand.forEach(([s, n], i) => {
    const x = 90 + i * 200;
    k.card(x, 312, 170, 64, s, { size: 26, hl: i === 0 });
    k.text(n + '音', x + 85, 404, { size: 18, align: 'center', color: '#ffe27a' });
  });
  k.finger(175, 344);
  k.bubble(200, 420, 'かわず3＋とびこむ4＝7音、ぴったり', { dir: 'down', maxW: 340 });
  k.button(380, 450, 200, 56, '決定', { active: true });
}

// うそつき探し：うそをついているのは B
function draw(k) {
  k.bg('#1f2a36', '#0e131a');
  k.hud({ left: 'うそつき探し', center: 'うそをついているのは一人だけ', right: '4 人' });
  k.text('ケーキを食べたのは一人。さて、うそつきは？', 70, 105, { size: 20, color: '#ffe27a' });
  const lines = [['A', '食べたのは B です'], ['B', '食べたのは C です'], ['C', 'B はうそをついています'], ['D', '私は食べていません']];
  lines.forEach(([n, t], i) => {
    const y = 125 + i * 72, cur = n === 'B';
    k.rect(70, y, 520, 60, { fill: cur ? 'rgba(255,207,62,0.25)' : 'rgba(255,255,255,0.08)', stroke: cur ? '#ffcf3e' : undefined, w: 4, r: 12 });
    k.circle(110, y + 30, 22, { fill: '#9bc8ff' });
    k.text(n, 110, y + 40, { size: 26, align: 'center', color: '#10202e', weight: 900 });
    k.text('「' + t + '」', 150, y + 40, { size: 22, color: '#fff' });
  });
  k.finger(540, 232);
  k.panel(630, 125, 270, 170);
  k.text('答え合わせ', 650, 160, { size: 20, color: '#ffe27a' });
  k.wrap('A と B が両方正しいと、食べた人が2人になる。うそつきは B。', 650, 192, 235, { size: 18 });
  k.bubble(765, 400, '順に「この人がうそなら」と試す', { dir: 'up', maxW: 260 });
  k.button(640, 460, 250, 56, '決定', { active: true });
}

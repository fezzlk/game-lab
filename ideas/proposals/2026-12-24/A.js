// 真ん中の一字：天・力・人・配 に共通して熟語になる「気」を選ぶ
function draw(k) {
  k.bg('#2a1f14', '#140e08');
  k.hud({ left: '真ん中の一字', center: '4つとも熟語になる漢字は？', right: '3 問目' });
  const cx = 250, cy = 290, s = 86;
  const put = (ch, x, y, hl) => {
    k.rect(x - s / 2, y - s / 2, s, s, { fill: hl ? '#ffcf3e' : '#fdf8ea', stroke: '#c9b98a', w: 2, r: 10 });
    k.text(ch, x, y + 22, { size: 54, align: 'center', color: '#2a2a2a', weight: 900 });
  };
  put('天', cx, cy - 100); put('力', cx, cy + 100); put('人', cx - 100, cy); put('配', cx + 100, cy);
  put('気', cx, cy, true);
  k.text('天気', 420, 150, { size: 20, color: '#ffe27a' });
  k.text('気力', 420, 190, { size: 20, color: '#ffe27a' });
  k.text('人気', 420, 230, { size: 20, color: '#ffe27a' });
  k.text('気配', 420, 270, { size: 20, color: '#ffe27a' });
  k.panel(520, 100, 380, 190);
  k.text('候補の漢字', 545, 138, { size: 20, color: '#ffe27a' });
  ['元', '気', '日', '話'].forEach((c, i) => k.button(545 + i * 85, 160, 72, 72, c, { active: c === '気' }));
  k.finger(545 + 85 + 36, 232);
  k.bubble(715, 340, '4つ全部が熟語なら正解', { dir: 'up', maxW: 300 });
  k.button(590, 430, 260, 60, '決定', { active: true });
}

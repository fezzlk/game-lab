// つなぎ言葉：夕日・りんご・ポストに共通するのは「赤い」
function draw(k) {
  k.bg('#2a1f38', '#120c1e');
  k.hud({ left: 'つなぎ言葉', center: '3つに共通するのは？', right: '5 問目' });
  ['夕日', 'りんご', 'ポスト'].forEach((s, i) => {
    const x = 90 + i * 270;
    k.rect(x, 120, 230, 110, { fill: '#fff6e0', stroke: '#b89a52', w: 3, r: 14 });
    k.text(s, x + 115, 190, { size: 40, color: '#4a3410', align: 'center' });
  });
  k.text('どれにも当てはまる言葉は？', 90, 290, { size: 20, color: '#ffe27a' });
  ['赤い', '丸い', '甘い', '熱い'].forEach((s, i) => k.button(90 + i * 200, 320, 180, 70, s, { active: i === 0 }));
  k.finger(90 + 90, 360);
  k.panel(320, 425, 520, 70); k.wrap('「丸い」はポストに当てはまらない。3つ全部に合うのは「赤い」', 340, 450, 480, { size: 20, color: '#fff', lineH: 28 });
  k.button(90, 430, 200, 56, '決定', { active: true });
}

// 音名で綴る：ド=C レ=D ミ=E ファ=F ソ=G ラ=A シ=B。音符は C A F E（カフェ）。3つ目のファ=F を押す場面
function draw(k) {
  k.bg('#1b1838', '#0c0b1e');
  k.hud({ left: '音名で綴る', center: '音符を文字にして、単語を読む', right: '2 問目' });
  k.panel(40, 70, 880, 190, { fill: 'rgba(255,255,255,0.06)' });
  k.staff(70, 92, 830, {
    gap: 18,
    notes: [
      { x: 260, pitch: 0 },
      { x: 400, pitch: 5 },
      { x: 540, pitch: 3, ring: true, color: '#ffe27a' },
      { x: 680, pitch: 2 },
    ],
  });
  [['C', 260], ['A', 400], ['？', 540], ['？', 680]].forEach(([c, x], i) => {
    k.rect(x - 34, 212, 68, 48, { fill: i < 2 ? '#fdf8ea' : 'rgba(255,255,255,0.12)', stroke: i === 2 ? '#ffcf3e' : '#c9b98a', w: i === 2 ? 4 : 2, r: 8 });
    k.text(c, x, 247, { size: 32, align: 'center', color: i < 2 ? '#2a2a2a' : '#ffe27a', weight: 900 });
  });
  ['C', 'D', 'E', 'F', 'G', 'A', 'B'].forEach((c, i) => k.button(70 + i * 90, 300, 78, 78, c, { active: c === 'F' }));
  k.finger(70 + 3 * 90 + 39, 378);
  k.panel(70, 440, 560, 70);
  k.text('ド=C  レ=D  ミ=E  ファ=F  ソ=G  ラ=A  シ=B', 90, 484, { size: 22, color: '#fff' });
  k.bubble(790, 505, '3つ目の音符はファ → F', { dir: 'up', maxW: 240 });
  k.text('ヒント：喫茶店', 690, 530, { size: 20, color: '#9fb4d0' });
}

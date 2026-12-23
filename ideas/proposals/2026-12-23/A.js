// オセロの「置ける場所さがし」：黒の番。置ける13か所のうち5か所をタップ済み
function draw(k) {
  k.bg('#10261c', '#08140e');
  k.hud({ left: '置ける場所さがし', center: '黒の番：置ける場所を全部タップ', right: '5 / 13' });
  const x0 = 80, y0 = 70, cell = 52;
  k.rect(x0 - 8, y0 - 8, cell * 8 + 16, cell * 8 + 16, { fill: '#0d3b25', r: 10 });
  const rows = ['........', '........', '..WBW...', '..BWBB..', '..WWBW..', '...BWB..', '........', '........'];
  const legal = [[1,1],[2,1],[3,1],[4,1],[1,2],[5,2],[1,3],[1,4],[6,4],[2,5],[6,5],[4,6],[5,6]];
  const found = [[1,1],[3,1],[5,2],[1,3],[4,6]];
  k.grid(x0, y0, 8, 8, cell, { fill: '#1f7a4a' });
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    k.circle(x0 + c * cell + cell / 2, y0 + r * cell + cell / 2, cell * 0.38, { fill: ch === 'B' ? '#161616' : '#f4f4f4', stroke: '#777', w: 1.5 });
  }));
  found.forEach(([c, r]) => k.circle(x0 + c * cell + cell / 2, y0 + r * cell + cell / 2, cell * 0.2, { fill: '#ffcf3e' }));
  k.finger(x0 + 6 * cell + cell / 2, y0 + 4 * cell + cell / 2);
  k.panel(560, 90, 340, 190);
  k.text('黒の番', 590, 130, { size: 24, color: '#ffe27a' });
  k.wrap('白をはさめる空きマスを、見つけた分だけタップ。全部見つけて「決定」。', 590, 165, 290, { size: 19 });
  k.bubble(738, 330, '見落としは答え合わせで光る', { dir: 'down', maxW: 300 });
  k.button(600, 430, 260, 60, '決定', { active: true });
  k.text('● タップ済み', 590, 300, { size: 18, color: '#ffcf3e' });
}

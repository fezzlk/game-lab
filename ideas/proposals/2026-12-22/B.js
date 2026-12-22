// コード弾き：王道進行 C→G→Am→F、いまは2小節目の G（ソ・シ・レ）
function draw(k) {
  k.bg('#1b1838', '#0c0b1e');
  k.hud({ left: '王道進行', center: '和音の音を全部押そう', right: '2/4小節' });
  const chords = [['C', false], ['G', true], ['Am', false], ['F', false]];
  chords.forEach(([n, cur], i) => {
    const x = 90 + i * 200;
    k.rect(x, 80, 180, 130, { fill: cur ? '#ffcf3e' : 'rgba(255,255,255,0.1)', r: 14 });
    k.text(n, x + 90, 160, { size: 64, align: 'center', color: cur ? '#2a2200' : '#bdb6e0', weight: 900 });
  });
  k.text('Gは「ソ・シ・レ」を同時に押す', 480, 250, { size: 24, align: 'center', color: '#fff', weight: 800 });
  k.keyboard(130, 300, 700, 190, { octaves: 1, hl: ['G', 'B', 'D'], label: true });
  k.finger(130 + 4 * 100 + 50, 450);
  k.bubble(600, 275, 'ソ・シ・レ の3つを押す', { dir: 'right', maxW: 300 });
  k.badge('押した音が鳴って、進行がつながる', 480, 520, { size: 22 });
}

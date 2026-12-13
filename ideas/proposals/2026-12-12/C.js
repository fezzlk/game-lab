// 譜面ひき：流れてくる五線譜の音符を読んで鍵盤を押す
function draw(k) {
  k.bg('#1b1838', '#0c0b1e');
  k.hud({ left: 'ト音記号', center: '連続 14', right: '正確 92%' });
  // 五線譜と判定線
  k.panel(40, 70, 880, 200, { fill: 'rgba(255,255,255,0.06)' });
  k.staff(70, 120, 830, {
    gap: 18,
    notes: [
      { x: 250, pitch: 2, ring: true, color: '#ffe27a' }, // ミ
      { x: 400, pitch: 4 }, // ソ
      { x: 520, pitch: 3 }, // ファ
      { x: 650, pitch: 5 }, // ラ
      { x: 780, pitch: 1 }, // レ
    ],
  });
  k.rect(232, 82, 4, 180, { fill: '#ffcf3e' });
  k.arrow(860, 250, 760, 250, { color: 'rgba(255,255,255,0.5)', w: 3 });
  // 鍵盤
  k.keyboard(130, 320, 700, 190, { octaves: 1, hl: ['E'], label: true });
  k.finger(130 + 2 * 100 + 50, 450);
  k.bubble(560, 290, '判定線に来た音符はミ → ミを押す', { dir: 'right', maxW: 360 });
  k.badge('ぴったり！', 250, 310, { size: 28, color: '#9be28a' });
}

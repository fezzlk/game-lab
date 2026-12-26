// ポリリズム叩き：12マスの輪。4マスごと（0,4,8）と3マスごと（0,3,6,9）が重なるのは 0 だけ
function draw(k) {
  k.bg('#122a3a', '#08121c');
  k.hud({ left: 'ポリリズム叩き', center: '2つのループが重なる瞬間だけ叩く', right: '3 対 4' });
  const x0 = 90, w = 66;
  k.text('4つ刻み', 90, 130, { size: 18, color: '#9fd0ff' });
  k.text('3つ刻み', 90, 250, { size: 18, color: '#ffb36b' });
  for (let i = 0; i < 12; i++) {
    const a = i % 4 === 0, b = i % 3 === 0;
    k.rect(x0 + i * w, 150, w - 8, 50, { fill: a ? '#4aa3ff' : 'rgba(255,255,255,0.08)', r: 8 });
    k.rect(x0 + i * w, 270, w - 8, 50, { fill: b ? '#ff9a3c' : 'rgba(255,255,255,0.08)', r: 8 });
    k.text(String(i), x0 + i * w + (w - 8) / 2, 345, { size: 14, color: 'rgba(255,255,255,0.5)', align: 'center' });
  }
  // 次の重なり（0）を黄色で囲む
  k.rect(x0 - 6, 140, w + 4, 190, { stroke: '#ffcf3e', w: 4, r: 12 });
  k.arrow(x0 + w + 20, 225, x0 + 11 * w + 25, 225, { color: 'rgba(255,255,255,0.5)', w: 3 });
  k.text('左から右へ進む（11 のあと、輪が 0 に戻る）', 330, 392, { size: 16, color: '#cfd8f0', weight: 600 });
  k.button(110, 420, 200, 70, 'タップ', { active: true });
  k.finger(210, 470);
  k.panel(380, 410, 480, 80); k.wrap('4つ刻みと3つ刻みが同時に鳴るのは 0 だけ', 400, 440, 440, { size: 20, color: '#fff', lineH: 28 });
}

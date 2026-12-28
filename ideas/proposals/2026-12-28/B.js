// リズム譜：1小節（4拍）。タン ウン タタ タン（2拍目は休符）
function draw(k) {
  k.bg('#1b1838', '#0c0b1e');
  k.hud({ left: 'リズム譜たたき', center: '音符の位置だけ叩く（休符は叩かない）', right: '3 / 8小節' });
  const x0 = 120, step = 90, y = 200; // 8分音符=1スロット
  // 五線（1本線）
  k.rect(x0 - 20, y, step * 8 + 20, 4, { fill: '#8f8ab8' });
  const labels = ['1','と','2','と','3','と','4','と'];
  labels.forEach((s, i) => k.text(s, x0 + i * step, y + 50, { size: 24, align: 'center', color: i % 2 ? '#8f8ab8' : '#fff', weight: i % 2 ? 400 : 800 }));
  // 音符：1拍目(スロット0)、3拍目(4)と その裏(5)、4拍目(6)。2拍目(2)は休符
  const notes = [0, 4, 5, 6];
  notes.forEach((i) => {
    const cx = x0 + i * step;
    k.circle(cx, y, 14, { fill: '#ffcf3e' });
    k.rect(cx + 10, y - 70, 4, 70, { fill: '#ffcf3e' });
  });
  k.rect(x0 + 4 * step + 10, y - 70, step + 4, 6, { fill: '#ffcf3e' }); // 3拍目と裏拍の連桁
  k.text('休', x0 + 2 * step, y - 20, { size: 28, align: 'center', color: '#8f8ab8' });
  // 叩くパッド
  k.rect(x0, 330, 300, 140, { fill: 'rgba(255,255,255,0.12)', stroke: '#8fb4ff', w: 3, r: 18 });
  k.text('パッド', x0 + 150, 410, { size: 34, align: 'center', color: '#bdb6e0', weight: 800 });
  k.finger(x0 + 240, 430);
  k.bubble(700, 420, '3拍目の「と」（裏拍）も叩く', { dir: 'left', maxW: 330 });
  // 再生位置
  k.rect(x0 + 5 * step - 3, y - 90, 6, 160, { fill: '#ff6b6b' });
  k.badge('クリックに合わせて叩く', 480, 520, { size: 24 });
}

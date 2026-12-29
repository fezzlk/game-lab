// ヒットorスタンド：親の見せ札と手札から選ぶ（ハード12 対 親6 → スタンド）
function draw(k) {
  k.bg('#0f4a38', '#082a21');
  k.hud({ left: '第6局', center: 'ヒットorスタンド', right: '基本戦略どおり 5連続' });
  k.text('親の見せ札', 480, 84, { size: 20, align: 'center', color: '#cfe8dc' });
  k.card(400, 100, 80, 110, '♠6', { size: 30 });
  k.card(490, 100, 80, 110, '？', { size: 30, fill: '#2f7d5a', color: '#cfe8dc' });
  k.text('あなたの手札：合計 12', 480, 252, { size: 22, align: 'center', color: '#cfe8dc' });
  k.card(400, 270, 80, 110, '♥K', { size: 30, color: '#c0392b' });
  k.card(490, 270, 80, 110, '♣2', { size: 30 });
  k.button(180, 420, 240, 70, 'ヒット（引く）', {});
  k.button(540, 420, 240, 70, 'スタンド（止める）', { active: true });
  k.finger(745, 485);
  k.bubble(780, 380, '親の6はバーストしやすい。12 で止めて待つ', { dir: 'up', maxW: 300 });
  k.badge('◎ 基本戦略どおり', 200, 380, { size: 24, color: '#9be28a' });
}

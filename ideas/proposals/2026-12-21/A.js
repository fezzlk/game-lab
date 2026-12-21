// 鳴き判断：手牌 23m 55m 67p 33s 45s 78s 東。上家が6sを捨てた → チー（4-5 or 7-8 と並べる）
function draw(k) {
  k.bg('#0f4a38', '#082a21');
  k.hud({ left: '第5問', center: '鳴く？ 見送る？', right: '連続正解 4' });
  k.text('上家（左の人）の捨て牌', 480, 84, { size: 20, align: 'center', color: '#cfe8dc' });
  k.tile(450, 96, '6s', { w: 60, hl: true });
  k.text('あなたの手牌', 96, 232, { size: 18, color: '#cfe8dc', weight: 700 });
  k.tiles(96, 246, '23m55m67p33s45s78sE', { w: 52, hl: [8, 9, 10, 11] });
  k.text('6索 は 4-5索 か 7-8索 と並べてチーできる', 480, 385, { size: 20, align: 'center', color: '#ffe27a' });
  k.button(150, 420, 200, 64, 'ポン', {});
  k.button(380, 420, 200, 64, 'チー', { active: true });
  k.button(610, 420, 200, 64, '見送り', {});
  k.text('2枚持ちがない → ポンは×', 250, 510, { size: 16, align: 'center', color: '#cfe8dc' });
  k.finger(540, 430);
  k.bubble(790, 90, 'チーできるのは上家の牌だけ', { dir: 'down', maxW: 240 });
}

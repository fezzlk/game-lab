// 七並べ：場と手札。出せる札が光る
function draw(k) {
  k.bg('#134a2a', '#0a2616');
  k.hud({ left: '七並べ', center: '出せる札を1枚選ぶ（出せなければパス）', right: '手札 5枚' });
  const suits = [['♠', 5, 9], ['♥', 6, 8], ['♦', 7, 7], ['♣', 7, 7]];
  const nm = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  suits.forEach(([s, lo, hi], r) => {
    const y = 90 + r * 62;
    k.text(s, 50, y + 34, { size: 36, color: (s === '♥' || s === '♦') ? '#ff8a8a' : '#fff' });
    for (let n = 1; n <= 13; n++) {
      const x = 90 + (n - 1) * 62;
      if (n >= lo && n <= hi) k.card(x, y, 54, 54, nm[n - 1], { size: 22 });
      else k.rect(x, y, 54, 54, { stroke: 'rgba(255,255,255,0.18)', w: 1, r: 6 });
    }
  });
  // 手札：♠4 ♥9 ♦8 が出せる
  const hand = [['♠4', true], ['♦3', false], ['♥9', true], ['♦8', true], ['♣J', false]];
  hand.forEach(([s, ok], i) => k.card(110 + i * 110, 390, 92, 110, s, { hl: ok, size: 38 }));
  k.finger(110 + 2 * 110 + 46, 470);
  k.bubble(900, 300, '♥9を出すと、10を持つ相手が動ける。残せば止められる', { dir: 'left', maxW: 250 });
  k.button(780, 470, 140, 44, 'パス', {});
}

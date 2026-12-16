// スピード：場は7と10。手札から8（7の次）や9・11（10の前後）を出せる
function draw(k) {
  k.bg('#123a2a', '#07170f');
  k.hud({ left: 'スピード', center: '場の数に ±1 のカードを出す', right: '手札 4' });
  k.text('相手（CPU）の手札 3', 480, 100, { size: 18, align: 'center', color: '#a8d8b8' });
  [-1, 0, 1].forEach((i) => k.card(430 + i * 40, 112, 60, 80, '', { fill: '#3b6ea5', size: 20 }));
  k.text('場の山', 480, 228, { size: 18, align: 'center', color: '#a8d8b8' });
  k.card(250, 240, 130, 130, '7', { size: 72 });
  k.card(580, 240, 130, 130, '10', { size: 72 });
  k.text('8 か 6 が出せる', 315, 395, { size: 20, align: 'center', color: '#ffe27a' });
  k.text('9 か 11 が出せる', 645, 395, { size: 20, align: 'center', color: '#ffe27a' });
  k.panel(140, 420, 680, 110, { fill: 'rgba(0,0,0,0.28)' });
  [['3', false], ['8', true], ['11', true], ['K', false]].forEach(([s, ok], i) => {
    k.card(180 + i * 150, 438, 110, 76, s, { size: 44, hl: ok });
  });
  k.finger(345, 480);
  k.bubble(480, 300, '8 は 7 の次', { dir: 'down', maxW: 190 });
  k.button(840, 440, 90, 60, 'めくる', {});
}

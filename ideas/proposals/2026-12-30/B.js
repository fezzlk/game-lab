// コードをおさえる：指板の3点をタップして C コードを作る
function draw(k) {
  k.bg('#2b1d14', '#140d08');
  k.hud({ left: 'コード 1/5', center: 'コードをおさえる', right: '' });
  k.text('C（ド・ミ・ソ）をおさえよう', 480, 100, { size: 30, align: 'center', color: '#ffe27a' });
  const x0 = 170, fw = 150, y0 = 160, sh = 46;
  k.rect(x0 - 6, y0 - 20, 10, sh * 5 + 40, { fill: '#e8dcc0' }); // ナット
  k.rect(x0 - 6, y0 - 20, fw * 4 + 12, sh * 5 + 40, { fill: 'rgba(120,80,40,0.45)' });
  for (let f = 1; f <= 4; f++) k.rect(x0 + f * fw - 1, y0 - 20, 3, sh * 5 + 40, { fill: '#b9b9b9' });
  const names = ['1弦 ミ', '2弦 シ', '3弦 ソ', '4弦 レ', '5弦 ラ', '6弦 ミ'];
  names.forEach((n, i) => {
    k.rect(x0 - 6, y0 + i * sh - 1, fw * 4 + 12, 2 + i * 0.5, { fill: '#d8d8d8' });
    k.text(n, x0 - 20, y0 + i * sh + 8, { size: 18, align: 'right', color: '#ffe9b0' });
  });
  for (let f = 1; f <= 4; f++) k.text(String(f), x0 + (f - 0.5) * fw, y0 + sh * 5 + 44, { size: 20, align: 'center', color: '#aaa' });
  // 押さえる3点：5弦3フレット(ド)、4弦2フレット(ミ)、2弦1フレット(ド)
  const dots = [[5 - 1, 3, 'ド'], [4 - 1, 2, 'ミ'], [2 - 1, 1, 'ド']];
  // 弦の行: 1弦=0 ... 6弦=5 → 5弦=4, 4弦=3, 2弦=1
  [[4, 3, 'ド'], [3, 2, 'ミ'], [1, 1, 'ド']].forEach(([s, f, n]) => {
    k.circle(x0 + (f - 0.5) * fw, y0 + s * sh, 20, { fill: '#ffd24a', stroke: '#fff', w: 3 });
    k.text(n, x0 + (f - 0.5) * fw, y0 + s * sh + 8, { size: 20, align: 'center', color: '#222', weight: 'bold' });
  });
  k.text('×', x0 - 40, y0 + 5 * sh - 14, { size: 26, align: 'center', color: '#ff7a7a' });
  k.finger(x0 + 1.5 * fw, y0 + 3 * sh + 12);
  k.bubble(x0 + 1.5 * fw + 150, y0 + 3 * sh - 50, '4弦2フレット＝ミ', { dir: 'left', maxW: 230 });
  k.text('ほかの弦は、ひらいたまま（開放）でOK。6弦は鳴らさない', 480, 478, { size: 22, align: 'center', color: '#ffe9b0' });
  k.badge('◎ ジャーン！', 480, 522, { size: 28, color: '#9be28a' });
}

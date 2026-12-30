// れんそうリレー：お題から連想する言葉を打つ
function draw(k) {
  k.bg('#16323a', '#0a171c');
  k.hud({ left: 'つながった 3', center: 'れんそうリレー', right: 'あと 7' });
  k.card(70, 120, 150, 90, 'そら', { size: 34 });
  k.text('→', 245, 175, { size: 34, align: 'center', color: '#8fd3e8' });
  k.card(270, 120, 150, 90, 'くも', { size: 34 });
  k.text('→', 445, 175, { size: 34, align: 'center', color: '#8fd3e8' });
  k.card(470, 120, 150, 90, 'あめ', { size: 34, hl: true });
  k.text('→', 645, 175, { size: 34, align: 'center', color: '#8fd3e8' });
  k.card(670, 120, 220, 90, '？', { size: 40, color: '#999' });
  k.bubble(545, 120, 'いまのお題：あめ', { dir: 'up', maxW: 220 });
  k.text('「あめ」から思いつく言葉を打とう', 480, 280, { size: 28, align: 'center', color: '#ffe27a' });
  k.panel(250, 310, 460, 90, { fill: 'rgba(255,255,255,0.12)', stroke: '#8fd3e8' });
  k.text('か', 300, 372, { size: 52, color: '#fff' });
  k.text('さ', 360, 372, { size: 52, color: 'rgba(255,255,255,0.25)' });
  k.text('（kasa）', 560, 366, { size: 24, color: '#aac' });
  k.finger(640, 345);
  k.text('かさ・かえる・にじ・かみなり…ほかの答えでもOK', 480, 460, { size: 22, align: 'center', color: '#ffe9b0' });
}

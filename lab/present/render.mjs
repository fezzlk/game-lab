/**
 * 提案の画像を作る。
 *   node lab/present/render.mjs <YYYY-MM-DD>
 * 入力: ideas/proposals/<日付>/proposal.json と、案ごとの描画 A.js / B.js / C.js（lab/present/kit.js の部品を使う）
 * 出力: ideas/proposals/<日付>/out/
 *   A.png〜C.png  画面案（1280×720）
 *   slide.png     プレゼン（1600×900）：タイトルと A〜C の画面案の縮小・名前・やること
 *
 * Playwright の探し方: require('playwright') → グローバル（npm root -g）→ 環境変数 PW_MODULE（playwright-core のパス）。
 * ブラウザは既定のもの。手元で別のブラウザを使うときは PW_CHROME に実行ファイルのパスを渡す。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const tries = [
    () => require('playwright'),
    () => require(join(execSync('npm root -g').toString().trim(), 'playwright')),
    () => require(process.env.PW_MODULE),
  ];
  for (const t of tries) { try { const m = t(); if (m?.chromium) return m; } catch { /* 次を試す */ } }
  throw new Error('playwright が見つからない（PW_MODULE に playwright-core のパスを渡す）');
}

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const date = process.argv[2];
if (!date) { console.error('使い方: node lab/present/render.mjs <YYYY-MM-DD>'); process.exit(1); }
const dir = join(root, 'ideas', 'proposals', date);
const out = join(dir, 'out');
mkdirSync(out, { recursive: true });
const proposal = JSON.parse(readFileSync(join(dir, 'proposal.json'), 'utf8'));
const kit = readFileSync(join(here, 'kit.js'), 'utf8');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const { chromium } = loadPlaywright();
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const errors = [];

// ---- 画面案
const shots = {};
for (const idea of proposal.ideas) {
  const file = join(dir, `${idea.key}.js`);
  if (!existsSync(file)) { console.warn(`画面案がない: ${idea.key}.js`); continue; }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(`${idea.key}: ${e.message}`));
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">
<canvas id="c" width="1280" height="720"></canvas>
<script>${kit}
${readFileSync(file, 'utf8')}
const g = document.getElementById('c').getContext('2d');
g.scale(1280 / 960, 1280 / 960);
draw(makeKit(g));
</script>`;
  await page.setContent(html);
  await page.waitForTimeout(150);
  const png = join(out, `${idea.key}.png`);
  await page.screenshot({ path: png });
  shots[idea.key] = readFileSync(png).toString('base64');
  await page.close();
}

// ---- プレゼン
const cards = proposal.ideas.map((idea) => `
  <div class="card">
    ${shots[idea.key] ? `<img src="data:image/png;base64,${shots[idea.key]}">` : '<div class="noimg"></div>'}
    <div class="name"><span class="key">${esc(idea.key)}</span>${esc(idea.name)}</div>
    ${idea.elements ? `<div class="el">${esc(idea.elements)}</div>` : ''}
    <div class="row"><b>やること</b>${esc(idea.do)}</div>
    <div class="row"><b>楽しいところ</b>${esc(idea.fun)}</div>
  </div>`).join('');
const slide = `<!doctype html><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: 1600px; height: 900px; background: linear-gradient(#16213d, #0a0f20); color: #fff;
    font-family: "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", system-ui, sans-serif; }
  header { padding: 34px 48px 10px; display: flex; align-items: baseline; gap: 24px; }
  h1 { margin: 0; font-size: 46px; font-weight: 900; }
  .date { color: #9fb3ff; font-size: 24px; font-weight: 700; }
  .sub { padding: 0 48px; color: #ffe27a; font-size: 24px; font-weight: 800; min-height: 32px; }
  main { display: grid; grid-template-columns: repeat(${proposal.ideas.length}, 1fr); gap: 26px; padding: 18px 48px; }
  .card { background: rgba(255,255,255,0.07); border-radius: 18px; padding: 16px; }
  .card img, .noimg { width: 100%; aspect-ratio: 16/9; border-radius: 10px; display: block; background: #000; }
  .name { margin-top: 14px; font-size: 34px; font-weight: 900; display: flex; align-items: center; gap: 12px; }
  .key { background: #ffcf3e; color: #2a2000; border-radius: 10px; padding: 0 12px; font-size: 30px; }
  .el { color: #9fb3ff; font-size: 18px; font-weight: 700; margin-top: 4px; }
  .row { font-size: 21px; line-height: 1.45; margin-top: 10px; color: #e6ebf7; font-weight: 600; }
  .row b { display: block; color: #8fd3ff; font-size: 16px; }
  footer { position: absolute; bottom: 22px; left: 48px; right: 48px; color: #c8d0ff; font-size: 22px; font-weight: 700; }
  footer span { color: #ffe27a; }
</style><body>
<header><h1>${esc(proposal.title)}</h1><div class="date">${esc(proposal.date)}</div></header>
<div class="sub">${esc(proposal.start ?? '')}</div>
<main>${cards}</main>
<footer>返信で決めてください：<span>採用 A</span>／<span>どれもなし</span>／アイデアや感想</footer>`;
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await page.setContent(slide);
await page.waitForTimeout(200);
await page.screenshot({ path: join(out, 'slide.png') });
await browser.close();

if (errors.length) { console.error('描画のエラー:', errors.join('\n')); process.exit(2); }
console.log(`wrote ${out}/slide.png and ${Object.keys(shots).map((k) => k + '.png').join(', ')}`);

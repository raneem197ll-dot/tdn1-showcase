// Usage: node tools/shoot.mjs <outDir> [width height] [lang]
import { chromium } from '/Users/raneem/.claude/web-kit/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const out = process.argv[2] || 'shots'; const W = +process.argv[3] || 1440, H = +process.argv[4] || 900, lang = process.argv[5] || 'ar';
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 700, isMobile: W < 700 });
const p = await ctx.newPage(); const errs = [];
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await p.goto(`http://127.0.0.1:4173/?debug&lang=${lang}&q=high`);
await p.waitForFunction(() => !document.getElementById('enterBtn').disabled, null, { timeout: 60000 });
await p.screenshot({ path: `${out}/00-intro.png` });
await p.click('#enterBtn'); await p.waitForTimeout(600);
const plan = [[0, [2, 9, 18]], [1, [2, 9, 14]], [2, [2, 12, 22]], [3, [2, 12, 22]], [4, [2, 12, 20]], [5, [2, 14, 22]], [6, [2, 12, 22]], [7, [2, 14, 22]]];
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
for (const [ch, times] of plan) {
  if (only && !only.includes(ch)) continue;
  await p.evaluate((c) => window.__tdn.goChapter(c), ch); await p.waitForTimeout(1800);
  for (const t of times) { await p.evaluate((t) => window.__tdn.seek(t), t); await p.waitForTimeout(2300); await p.screenshot({ path: `${out}/ch${ch + 1}-t${String(t).padStart(2, '0')}.png` }); }
}
console.log('OOB frames:', await p.evaluate(() => window.__oob || 0));
console.log(errs.slice(0, 15).join('\n') || 'no console errors/warnings');
await b.close();

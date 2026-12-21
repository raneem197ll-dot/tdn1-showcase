// End-to-end checks against the built app (vite preview on :4173). Writes test-report.json.
import { chromium } from '/Users/raneem/.claude/web-kit/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const URL = 'http://127.0.0.1:4173/';
const R = { date: new Date().toISOString(), results: [], notes: {} };
const rec = (name, ok, detail = '') => { R.results.push({ name, ok, detail }); console.log(ok ? 'PASS' : 'FAIL', name, detail); };
const args = ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const b = await chromium.launch({ args });
async function open(vp, q = '', extra = {}) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, ...extra });
  const p = await ctx.newPage(); const errs = [], reqs = [], blocked = [];
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning')) errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) || u.startsWith('data:') || u.startsWith('blob:')) { reqs.push(u); r.continue(); } else { blocked.push(u); r.abort(); } });
  const t0 = Date.now(); await p.goto(URL + '?debug' + q);
  await p.waitForFunction(() => !document.getElementById('enterBtn').disabled, null, { timeout: 60000 }); const boot = Date.now() - t0;
  return { ctx, p, errs, reqs, blocked, boot };
}
const wait = (p, ms) => p.waitForTimeout(ms);
const enter = async (p) => { await p.click('#enterBtn'); await wait(p, 900); };

// ---- 1. desktop boot, network, errors
let s = await open({ width: 1440, height: 900 }, '&lang=ar&q=high');
rec('boot < 8s', s.boot < 8000, `${s.boot} ms`);
const gl = await s.p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
R.notes.gpu = gl;
await enter(s.p);
// ---- 2. every chapter renders, has a title, no horizontal overflow, camera stays inside the architecture
for (let i = 0; i < 8; i++) {
  await s.p.evaluate((c) => window.__tdn.goChapter(c), i); await wait(s.p, 1400);
  for (const t of [3, 10, 18]) { await s.p.evaluate((t) => window.__tdn.seek(t), t); await wait(s.p, 700); }
  const info = await s.p.evaluate(() => ({ h: document.getElementById('chH').textContent, ovf: document.documentElement.scrollWidth > innerWidth, ch: window.__tdn.state.chapter }));
  rec(`chapter ${i + 1} loads (${info.h})`, info.ch === i && info.h.length > 0 && !info.ovf);
}
rec('camera never left the architecture (rig mode)', (await s.p.evaluate(() => window.__oob || 0)) === 0, `out-of-bounds frames: ${await s.p.evaluate(() => window.__oob || 0)}`);
// ---- 3. explore hotspot click + Esc
await s.p.evaluate(() => window.__tdn.goChapter(2)); await wait(s.p, 1800); await s.p.evaluate(() => window.__tdn.seek(3)); await wait(s.p, 800);
const nHs = await s.p.evaluate(() => document.querySelectorAll('.hs.on').length);
await s.p.evaluate(() => document.querySelectorAll('.hs')[0].click()); await wait(s.p, 500);
rec('hotspot click opens panel', await s.p.evaluate(() => !document.getElementById('panel').hidden), `${nHs} hotspots visible`);
await s.p.keyboard.press('Escape'); rec('Escape closes panel', await s.p.evaluate(() => document.getElementById('panel').hidden));
// ---- 4. orbit drag + wheel
const th0 = await s.p.evaluate(() => window.__tdn.orbit.thT); await s.p.mouse.move(700, 450); await s.p.mouse.down(); await s.p.mouse.move(900, 450, { steps: 8 }); await s.p.mouse.up();
const r0 = await s.p.evaluate(() => window.__tdn.orbit.rT); await s.p.mouse.wheel(0, -400); await wait(s.p, 300);
const [th1, r1] = await s.p.evaluate(() => [window.__tdn.orbit.thT, window.__tdn.orbit.rT]);
rec('drag rotates and wheel zooms the exhibit', Math.abs(th1 - th0) > 0.5 && r1 < r0, `Δθ=${(th1 - th0).toFixed(2)} r ${r0.toFixed(1)}→${r1.toFixed(1)}`);
// ---- 5. flight: keys, camera cycle, speed
await s.p.evaluate(() => window.__tdn.goChapter(3)); await wait(s.p, 1800);
await s.p.keyboard.down('ArrowRight'); await wait(s.p, 1200); await s.p.keyboard.up('ArrowRight');
const lat = await s.p.evaluate(() => window.__tdn.flight.st.latT); rec('flight steering responds to keys', Math.abs(lat) > 3, `lateral target ${lat.toFixed(1)} m`);
await s.p.keyboard.press('c'); const cm = await s.p.evaluate(() => window.__tdn.state.cam); await s.p.keyboard.press('+'); const sp = await s.p.evaluate(() => window.__tdn.flight.st.speed);
rec('flight camera + speed controls', cm !== 'orbit' && sp > 1, `cam=${cm} speed=${sp.toFixed(2)}`);
await s.p.screenshot({ path: 'shots-test/flight-keys.png' });
// ---- 6. language, quality, sound, hide UI
await s.p.click('#bLang'); await wait(s.p, 600);
rec('language toggle -> English / LTR', await s.p.evaluate(() => document.documentElement.dir === 'ltr' && document.documentElement.lang === 'en' && /Flight|Chapter/.test(document.getElementById('chN').textContent + document.getElementById('chH').textContent)));
await s.p.screenshot({ path: 'shots-test/english-flight.png' });
await s.p.click('#bLang'); await wait(s.p, 300);
for (let i = 0; i < 4; i++) { await s.p.click('#bQual'); await wait(s.p, 700); }
rec('quality cycle (auto/high/medium/low) without errors', s.errs.length === 0, s.errs.slice(0, 3).join(' | '));
await s.p.click('#bSound'); await wait(s.p, 800);
const au = await s.p.evaluate(() => 'ctx' in window ? null : null); // placeholder
rec('sound toggle without errors', s.errs.length === 0, s.errs.slice(0, 3).join(' | '));
await s.p.keyboard.press('h'); await wait(s.p, 400); rec('H hides the interface', await s.p.evaluate(() => document.body.classList.contains('ui-hidden'))); await s.p.keyboard.press('h');
// ---- 7. performance sample in the heaviest hall scene (high)
await s.p.evaluate(() => { window.__tdn.setQuality('high'); window.__tdn.goChapter(2); }); await wait(s.p, 2500);
const perf = await s.p.evaluate(() => new Promise((res) => { let n = 0, t0 = performance.now(), worst = 0, last = t0; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 4000) requestAnimationFrame(f); else res({ fps: n / ((t - t0) / 1000), worst, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }); }; requestAnimationFrame(f); }));
R.notes.perfHigh1440x900 = perf; rec('high quality >= 30 fps on this machine', perf.fps >= 30, `${perf.fps.toFixed(1)} fps, worst frame ${perf.worst.toFixed(0)} ms, JS heap ${perf.heap} MB`);
const info = await s.p.evaluate(() => { const r = window.__tdn; return null; });
// ---- 8. network audit
const ext = s.blocked.length; rec('no external requests (offline-safe)', ext === 0, `${s.reqs.length} local requests, ${ext} external blocked`);
rec('no console errors on desktop run', s.errs.length === 0, s.errs.slice(0, 4).join(' | '));
await s.ctx.close();

// ---- 9. Executive mode: full automatic run, accelerated
s = await open({ width: 1280, height: 800 }, '&mode=executive&q=medium');
await enter(s.p);
await s.p.evaluate(() => { window.__seen = []; setInterval(() => { const c = window.__tdn.state.chapter; if (window.__seen[window.__seen.length - 1] !== c) window.__seen.push(c); }, 100); });
await s.p.evaluate(() => { import('/assets/' + 'x').catch(() => {}); });
await s.p.evaluate(() => window.gsap?.globalTimeline?.timeScale(1));
// speed up by seeking: jump each chapter's timeline to its end repeatedly
for (let k = 0; k < 40; k++) { await s.p.evaluate(() => window.__tdn.seek(9999)); await wait(s.p, 900); if ((await s.p.evaluate(() => window.__tdn.state.chapter)) === 7) { await s.p.evaluate(() => window.__tdn.seek(9999)); break; } }
const seen = await s.p.evaluate(() => window.__seen); rec('executive mode advances 1→8 by itself', JSON.stringify(seen) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7]), `sequence ${seen.join(',')}`);
await s.ctx.close();

// ---- 10. Presenter mode keys (RTL: left = next)
s = await open({ width: 1280, height: 800 }, '&mode=presenter&q=medium'); await enter(s.p);
await s.p.keyboard.press('ArrowLeft'); await wait(s.p, 1500); const c1 = await s.p.evaluate(() => window.__tdn.state.chapter);
await s.p.keyboard.press('ArrowRight'); await wait(s.p, 1500); const c0 = await s.p.evaluate(() => window.__tdn.state.chapter);
await s.p.keyboard.press(' '); const paused = await s.p.evaluate(() => !window.__tdn.state.playing); await s.p.keyboard.press(' ');
await s.p.keyboard.press('r'); await wait(s.p, 1200); const c0b = await s.p.evaluate(() => window.__tdn.state.chapter);
await s.p.keyboard.press('5'); await wait(s.p, 1500); const c5 = await s.p.evaluate(() => window.__tdn.state.chapter);
rec('presenter: next/back/pause/replay/jump', c1 === 1 && c0 === 0 && paused && c0b === 0 && c5 === 4, `next→${c1} back→${c0} paused=${paused} replay→${c0b} jump5→${c5}`);
rec('no console errors in executive/presenter runs', s.errs.length === 0, s.errs.join(' | ').slice(0, 300));
await s.ctx.close();

// ---- 11. Mobile (touch, portrait)
s = await open({ width: 390, height: 844 }, '&q=medium', { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await s.p.screenshot({ path: 'shots-test/mobile-intro.png' }); await enter(s.p);
for (const [c, t] of [[0, 9], [2, 12], [3, 12], [4, 12], [6, 12], [7, 14]]) { await s.p.evaluate((c) => window.__tdn.goChapter(c), c); await wait(s.p, 1500); await s.p.evaluate((t) => window.__tdn.seek(t), t); await wait(s.p, 1200); await s.p.screenshot({ path: `shots-test/mobile-ch${c + 1}.png` }); }
const ovf = await s.p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const small = await s.p.evaluate(() => [...document.querySelectorAll('#hud button, #hud input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 34 || r.height < 34); }).length);
rec('mobile: no horizontal overflow', !ovf); rec('mobile: touch targets >= 34px', small === 0, `${small} too small`);
rec('mobile run without console errors', s.errs.length === 0, s.errs.slice(0, 3).join(' | '));
await s.ctx.close();
await b.close();
const pass = R.results.filter((r) => r.ok).length; R.summary = `${pass}/${R.results.length} passed`;
fs.writeFileSync('test-report.json', JSON.stringify(R, null, 2)); console.log(R.summary);

// Frame cost under a 4x CPU throttle in the busiest scenes. Reports average and 95th percentile time per frame spent in the game's own code.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }); await routeFonts(p);
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.RATE || 4) });
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(800);
  await p.evaluate(() => { const raf = window.requestAnimationFrame; window.__ft = []; window.requestAnimationFrame = cb => raf(t => { const a = performance.now(); cb(t); window.__ft.push(performance.now() - a); }); });
  for (const [c, s, name] of [[0, 0, 'woods'], [2, 1, 'flood rain'], [4, 1, 'meteors'], [5, 2, 'volcano chase'], [1, 0, 'cave']]) {
    await p.evaluate(([c, s]) => { __hs.startStage(c, s, true); setInterval(() => { __hs.P.hearts = 3; }, 200); }, [c, s]); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__ft.length = 0; }); await p.waitForTimeout(4000);
    const r = await p.evaluate(() => { const f = window.__ft.slice().sort((a, b) => a - b); return { n: f.length, avg: f.reduce((a, b) => a + b, 0) / f.length, p95: f[Math.floor(f.length * 0.95)] }; });
    const cw = await p.evaluate(() => document.getElementById('game').width); console.log(name.padEnd(14), 'canvas', cw, 'frames', r.n, 'avg', r.avg.toFixed(1), 'ms  p95', r.p95.toFixed(1), 'ms');
  }
  await b.close();
})();

// Simulates a phone stuck at 30 frames a second (power saving): the resolution may dip once but must come back to full and stay there.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }); await routeFonts(p);
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let last = 0; window.requestAnimationFrame = cb => raf(function tick(t) { if (t - last < 32) return raf(tick); last = t; cb(t); }); });
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(600);
  await p.evaluate(() => { __hs.startStage(0, 0, true); setInterval(() => { __hs.P.hearts = 3; }, 200); });
  for (let k = 0; k < 6; k++) { await p.waitForTimeout(2500); console.log('after', (k + 1) * 2.5, 's: canvas width', await p.evaluate(() => document.getElementById('game').width)); }
  await b.close();
})();

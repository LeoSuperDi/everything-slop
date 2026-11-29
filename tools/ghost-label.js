// A recorded best run shows as a labelled ghost.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(0, 0, true); const L = __hs.L, rec = []; for (let k = 0; k < 600; k++) { const x = 300 + k * 42; rec.push(x, L.gy[Math.floor(x / 10)], 0.2); } localStorage.setItem('hourstone_ghost3_0-0', JSON.stringify(rec)); __hs.startStage(0, 0, true); });
  await p.waitForTimeout(1500); await p.screenshot({ path: OUT + '/ghost-label.png' });
  console.log('errors', errs); await b.close();
})();

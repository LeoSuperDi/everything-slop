// Free ride at night: dark slope with the headlamp beam.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  for (const ci of [0, 3]) {
    await p.evaluate(ci => { for (let k = 0; k < 2; k++) {} __hs.startFree(ci); }, ci);
    await p.evaluate(() => { /* force night */ }); 
    await p.evaluate(ci => { const h = __hs; h.L.night = true; }, ci);
    await p.waitForTimeout(1800); await p.screenshot({ path: `${OUT}/night-${ci}.png` });
  }
  console.log('errors', errs); await b.close();
})();

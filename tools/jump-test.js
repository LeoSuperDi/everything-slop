// Measures jump height for a quick tap versus holding jump, on the opening flat of a stage.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  for (const hold of [0, 90, 400]) {
    await p.evaluate(() => { __hs.startStage(0, 0, true); __hs.L.obs.length = 0; }); await p.waitForTimeout(700);
    const y0 = await p.evaluate(() => __hs.P.y);
    await p.keyboard.down('Space'); if (hold) await p.waitForTimeout(hold); await p.keyboard.up('Space');
    let top = 1e9, t0 = Date.now(); while (Date.now() - t0 < 1500) { const [y, gnd, x] = await p.evaluate(() => [__hs.P.y, __hs.P.ground, __hs.P.x]); const base = await p.evaluate(x => __hs.L.gy[Math.floor(x / 10)], x); top = Math.min(top, y - base); if (gnd && Date.now() - t0 > 150) break; await p.waitForTimeout(10); }
    console.log('hold', hold, 'ms -> peak height above the snow:', Math.round(-top), 'px');
  }
  await b.close();
})();

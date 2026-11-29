// The results screen shows the stage's shards as gems in the era's colour.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(4, 0, true); const L = __hs.L; L.shards[0].got = L.shards[2].got = true; L.got = 2; __hs.finishStage(); });
  await p.waitForTimeout(900); await p.screenshot({ path: OUT + '/results-gems.png', clip: { x: 640, y: 260, width: 640, height: 300 } });
  console.log('errors', errs); await b.close();
})();

// What a phone held upright shows during play.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage(); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => __hs.startStage(0, 1, true)); await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '/portrait-play.png' });
  await p.evaluate(() => __hs.startHub()); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/portrait-hub.png' });
  console.log('errors', errs); await b.close();
})();

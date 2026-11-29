// The pause screen's control list, on a desktop and a phone.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const ctx = await b.newContext(mobile ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); await routeFonts(p);
    await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
    await p.evaluate(() => { __hs.startStage(0, 0, true); }); await p.waitForTimeout(500); await p.evaluate(() => __hs.pause(true)); await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/pause-${mobile ? 'phone' : 'desk'}.png` }); await ctx.close();
  }
  await b.close();
})();

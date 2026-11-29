// Basecamp, a run and the settings panel on a small phone held sideways (iPhone SE size).
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone SE landscape'] }); const p = await ctx.newPage(); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => { const s = __hs.save; s.told = { welcome: 1, m_gold: 1, m_cones6: 1 }; s.cones = [0, 1, 2]; s.bank = 1240; __hs.startHub(); }); await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '/se-hub.png' });
  await p.evaluate(() => __hs.startStage(2, 1, true)); await p.waitForTimeout(1500); await p.screenshot({ path: OUT + '/se-play.png' });
  console.log('viewport', p.viewportSize(), 'errors', errs); await b.close();
})();

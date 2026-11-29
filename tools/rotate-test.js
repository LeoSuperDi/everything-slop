// Upright phone during a run: the run pauses and asks to rotate; turning the phone sideways removes the message and leaves the pause menu.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage(); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  console.log('title upright, message shown?', await p.evaluate(() => document.body.classList.contains('need-rot')));
  await p.evaluate(() => __hs.startStage(0, 0, true)); await p.waitForTimeout(400);
  console.log('run upright:', await p.evaluate(() => [document.body.classList.contains('need-rot'), __hs.state]));
  await p.screenshot({ path: OUT + '/rotate.png' });
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300);
  console.log('turned sideways:', await p.evaluate(() => [document.body.classList.contains('need-rot'), __hs.state]));
  console.log('errors', errs); await b.close();
})();

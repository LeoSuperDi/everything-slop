// Basecamp: number keys open an unlocked tape's door and refuse a locked one; holding Boost on a touch screen runs.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.save.told.welcome = 1; __hs.startHub(); }); await p.waitForTimeout(300);
  await p.keyboard.press('Digit3'); await p.waitForTimeout(150); console.log('3 (locked):', await p.evaluate(() => __hs.state));
  await p.keyboard.press('Digit1'); await p.waitForTimeout(150); console.log('1 (open):', await p.evaluate(() => [__hs.state, document.querySelector('#hpBox h2').textContent]));
  await b.close();
  const b2 = await chromium.launch(); const ctx = await b2.newContext({ ...devices['iPhone 13 landscape'] }); const q = await ctx.newPage(); await routeFonts(q);
  await q.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await q.waitForTimeout(400);
  await q.evaluate(() => { __hs.save.told.welcome = 1; __hs.startHub(); }); await q.waitForTimeout(300);
  for (const run of [false, true]) {
    await q.evaluate(run => { __hs.touch.r = true; __hs.touch.b = run; }, run); await q.waitForTimeout(600);
    console.log(run ? 'push + boost:' : 'push only:  ', Math.round(await q.evaluate(() => __hs.P.hv)), 'px/s');
    await q.evaluate(() => { __hs.touch.r = false; __hs.touch.b = false; }); await q.waitForTimeout(300);
  }
  console.log('errors', errs); await b2.close();
})();

// Opens the sketchbook with a few finds, then the closer look at one, on desktop and phone.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const ctx = await b.newContext(mobile ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); await routeFonts(p);
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
    await p.evaluate(() => { const s = __hs.save; s.told.welcome = 1; [0, 1, 3, 7, 19, 23, 30].forEach(i => s.album[i] = 1 + (i % 3)); __hs.startHub(); __hs.openAlbum(); });
    await p.waitForTimeout(300); const tag = mobile ? 'phone' : 'desk';
    await p.screenshot({ path: `${OUT}/peek-book-${tag}.png` });
    await p.click('#hpBox .note.can[data-n="23"]'); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/peek-${tag}.png` });
    await p.keyboard.press('Escape'); console.log(tag, 'after Escape: peek open?', await p.evaluate(() => !!document.querySelector('.peek')), 'state', await p.evaluate(() => __hs.state), 'errors', errs);
    await ctx.close();
  }
  await b.close();
})();

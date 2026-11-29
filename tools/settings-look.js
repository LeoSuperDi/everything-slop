// Screenshots the settings panel from the title, pause and basecamp, on desktop and phone, and checks the options take effect.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch();
  for (const mobile of [false, true]) {
    const ctx = await b.newContext(mobile ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage(); await routeFonts(p); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(600);
    const tag = mobile ? 'phone' : 'desk';
    await p.screenshot({ path: `${OUT}/set-title-${tag}.png` });
    await p.click('#bSet'); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/set-panel-${tag}.png` });
    if (!mobile) {
      await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); // sound effects down two steps
      const st = await p.evaluate(() => JSON.parse(localStorage.getItem('hourstone_settings')));
      console.log('after keyboard changes', JSON.stringify(st));
      await p.keyboard.press('Escape'); console.log('state after escape', await p.evaluate(() => __hs.state));
    } else { await p.click('#setDone'); }
    await p.evaluate(() => { localStorage.setItem('hourstone_settings', JSON.stringify({ battery: 5, nofail: true })); });
    await p.reload(); await p.waitForTimeout(500);
    await p.evaluate(() => __hs.startStage(4, 0, true)); await p.waitForTimeout(600);
    console.log(tag, 'hearts', await p.evaluate(() => [__hs.P.hearts, __hs.P.maxH, document.querySelectorAll('#hearts i').length]));
    await p.evaluate(() => { document.getElementById('bPause').click(); }); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/set-pause-${tag}.png` });
    await p.click('#pSet'); await p.waitForTimeout(150); await p.click('#setDone'); console.log('back to', await p.evaluate(() => __hs.state));
    await p.evaluate(() => __hs.startHub()); await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/set-hub-${tag}.png` });
    console.log(tag, 'errors', errs); await ctx.close();
  }
  await b.close();
})();

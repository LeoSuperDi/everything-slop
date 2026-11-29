// Lands a couple of real tricks, then shows the trick list at the end of the sketchbook.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(3, 1, true); __hs.L.obs.length = 0; setInterval(() => { __hs.P.hearts = 9; }, 100); });
  for (let n = 0; n < 2; n++) {
    await p.waitForFunction(() => __hs.state === 'play' && __hs.P.ground, null, { timeout: 15000 }).catch(() => {});
    await p.keyboard.press('Space'); await p.waitForTimeout(40); await p.keyboard.down('ArrowRight'); await p.keyboard.down('ArrowDown');
    for (let k = 0; k < 120; k++) { await p.waitForTimeout(10); const t = await p.evaluate(() => Math.abs(__hs.P.trick)); if (t > 5.3) break; }
    await p.keyboard.up('ArrowRight'); await p.keyboard.up('ArrowDown');
    await p.waitForFunction(() => __hs.P.ground || __hs.state !== 'play', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(200);
    await p.screenshot({ path: OUT + '/trick-new.png' });
    if (await p.evaluate(() => __hs.state === 'reel' || __hs.state === 'slow')) { await p.waitForTimeout(1800); await p.evaluate(() => __hs.endReel()); }
  }
  console.log('tricks recorded:', JSON.stringify(await p.evaluate(() => __hs.save.tricks)));
  await p.evaluate(() => { __hs.startHub(); __hs.openAlbum(); const bk = document.querySelector('#hpBox .book'); bk.scrollTop = bk.scrollHeight; });
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/trick-list.png' });
  console.log('errors', errs); await b.close();
})();

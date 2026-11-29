// Filling a sketchbook page: the reel says so, the book header shows it, and Dawa's matching parka can be claimed for free.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { const h = __hs, s = h.save; s.told.welcome = 1; s.told.dawa = 1; h.ITEMS.forEach((it, i) => { if (it.zone === 4 && it.r !== 2) s.album[i] = 1; }); h.startStage(4, 0, true); });
  await p.waitForTimeout(400);
  await p.evaluate(() => __hs.startReel(__hs.rollFind([0, 0, 1, 0, 0], 4))); // the only rare find left in that era
  await p.waitForTimeout(3000); await p.screenshot({ path: OUT + '/page-reel.png' });
  console.log('reel says:', await p.evaluate(() => document.getElementById('reelRes').textContent));
  await p.waitForTimeout(2000);
  await p.evaluate(() => { __hs.startHub(); }); await p.waitForTimeout(300); await p.evaluate(() => __hs.openShop()); await p.waitForTimeout(200);
  console.log('shop rows:', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#hpBox .prow')].map(r => r.querySelector('b').textContent + ': ' + r.querySelector('em').textContent + (r.disabled ? ' (locked)' : '')))));
  await p.screenshot({ path: OUT + '/page-shop.png' });
  await p.click('#hpBox .prow[data-p="fern"]'); await p.waitForTimeout(200);
  console.log('after claiming:', await p.evaluate(() => [__hs.save.parka, __hs.save.owned.join(','), __hs.save.bank]));
  console.log('errors', errs); await b.close();
})();

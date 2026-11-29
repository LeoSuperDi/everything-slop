// The camera leans in while the find reel spins.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(0, 0, true); __hs.L.obs.length = 0; }); await p.waitForTimeout(1200);
  await p.evaluate(() => { __hs.pause(true); document.getElementById('pause').style.display = 'none'; }); await p.waitForTimeout(100);
  await p.screenshot({ path: OUT + '/zoom-before.png' });
  await p.evaluate(() => { document.getElementById('pause').style.display = ''; __hs.pause(false); __hs.startReel(__hs.rollFind([1, 0, 0, 0, 0], 0)); }); await p.waitForTimeout(900);
  await p.screenshot({ path: OUT + '/zoom-reel.png' });
  console.log('errors', errs); await b.close();
})();

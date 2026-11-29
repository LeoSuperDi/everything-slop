// Lands a flip off a big kicker, finishes the stage, and screenshots the results print.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(3, 1, true); __hs.L.obs.length = 0; setInterval(() => { __hs.P.hearts = 9; }, 100); });
  const kick = await p.evaluate(() => { const L = __hs.L, P = __hs.P; const k = L.kickers.find(([a0, a1, big]) => big && a1 > P.x + 300); return k[1]; });
  await p.waitForFunction(k => __hs.P.x > k - 30, kick, { timeout: 30000 });
  await p.waitForFunction(k => __hs.P.x > k + 10 && !__hs.P.ground && __hs.P.vy < -300, kick, { timeout: 10000 });
  await p.evaluate(() => { __hs.P.trick = 5.2; }); /* as if a flip is well under way before the top of the jump */
  console.log('launched; apex captured yet?', await p.evaluate(() => !!__hs.L.apex));
  await p.waitForFunction(() => __hs.state === 'reel' || __hs.state === 'slow' || (__hs.P.ground && __hs.state === 'play'), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(2500); await p.evaluate(() => { if (__hs.state === 'reel') __hs.endReel(); }); await p.waitForTimeout(400);
  console.log('tricks:', await p.evaluate(() => [__hs.L.tricks, (__hs.L.recent.slice(-1)[0] || {}).n, __hs.L.crashes]));
  console.log('best shot:', await p.evaluate(() => __hs.L.shot ? __hs.L.shot.n : 'none'));
  await p.evaluate(() => __hs.finishStage()); await p.waitForTimeout(900); await p.screenshot({ path: OUT + '/framegrab.png' });
  console.log('caption:', await p.evaluate(() => document.getElementById('resCap').textContent));
  console.log('errors', errs); await b.close();
})();

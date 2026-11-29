// A double flip near the yeti in a chase makes him look back and wave.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(0, 2, true); __hs.L.obs.length = 0; }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const P = __hs.P, Y = __hs.L.yeti; Y.x = P.x + 420; P.trick = 2 * Math.PI * 2; P.ground = false; P.vy = 50; P.rot = 0; }); // as if a double flip is landing
  await p.waitForFunction(() => __hs.P.ground || __hs.state !== 'play', null, { timeout: 5000 });
  console.log('yeti reacting:', await p.evaluate(() => [Math.round((__hs.L.yeti.impT || 0) * 10) / 10, __hs.state]));
  await p.waitForTimeout(400); await p.screenshot({ path: OUT + '/yeti-wave.png' });
  console.log('errors', errs); await b.close();
})();

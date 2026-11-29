// A real night free ride (third era of a run): tinted sky, stars, dark slope and the headlamp.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startFree(0); }); await p.waitForTimeout(300);
  for (let k = 0; k < 2; k++) { await p.evaluate(() => { const L = __hs.L, P = __hs.P; P.x = L.finish + 10; }); await p.waitForTimeout(2200); }
  console.log('now night?', await p.evaluate(() => [__hs.L.night, __hs.state, document.getElementById('hudEra').textContent]));
  await p.waitForTimeout(1500); await p.screenshot({ path: OUT + '/night-real.png' });
  console.log('errors', errs); await b.close();
})();

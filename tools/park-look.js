// Teleports to a stage's kicker park and takes frames as Arlo rides through it.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  const park = await p.evaluate(() => { __hs.startStage(3, 1, true); const L = __hs.L, P = __hs.P; P.x = L.parkX - 200; P.y = L.gy[Math.floor(P.x / 10)]; P.s = 700; P.vx = 700; P.ground = true; return L.parkX; });
  for (let k = 0; k < 4; k++) { await p.waitForTimeout(k ? 1100 : 300); await p.evaluate(() => { if (__hs.state === 'reel') __hs.endReel(); }); await p.screenshot({ path: `${OUT}/park-${k}.png` }); }
  console.log('park at', park, 'errors', errs); await b.close();
})();

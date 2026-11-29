// One frame per era (stage 1) to judge the distance haze, plus the kicker park in a tech stage.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  for (let ci = 0; ci < 6; ci++) {
    await p.evaluate(ci => { __hs.startStage(ci, 0, true); }, ci); await p.waitForTimeout(900);
    const info = await p.evaluate(() => ({ feats: __hs.L.feats.map(Math.round), park: Math.round(__hs.L.parkX) }));
    console.log('tape', ci + 1, 'stage 1 features at', JSON.stringify(info.feats.slice(0, 4)), 'park', info.park);
    await p.screenshot({ path: `${OUT}/haze-${ci}.png` });
  }
  for (let ci = 0; ci < 6; ci++) { const info = await p.evaluate(ci => { __hs.startStage(ci, 1, true); return { park: Math.round(__hs.L.parkX), len: __hs.L.S.len, kick: __hs.L.kickers.length }; }, ci); console.log('tape', ci + 1, 'stage 2 park at', JSON.stringify(info)); }
  console.log('errors', errs); await b.close();
})();

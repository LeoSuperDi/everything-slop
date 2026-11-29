// A claimable parka puts a marker over Dawa.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = __hs.save; s.told = Object.assign(s.told, { welcome: 1, m_page: 1, m_cones6: 1, m_cones12: 1 }); __hs.ITEMS.forEach((it, i) => { if (it.zone === 0) s.album[i] = 1; }); __hs.startHub(); __hs.P.x = __hs.HUBX.dawa - 200; });
  await p.waitForTimeout(1200); await p.screenshot({ path: OUT + '/dawa-marker.png' });
  console.log('errors', errs); await b.close();
})();

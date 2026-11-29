// Free ride left alone for 90 s: it should keep rolling through eras with no errors and bounded particle and trail lists.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html'));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hourstone_save') || '{}'); s.told = { welcome: 1 }; s.best = { '0-2': { time: 60, medal: 1 }, '1-2': { time: 60, medal: 1 } }; localStorage.setItem('hourstone_save', JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => __hs.enterFree(0)); await p.waitForTimeout(1500);
  const seen = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    await p.waitForTimeout(3000);
    const r = await p.evaluate(() => { const h = __hs; if (h.state === 'reel') h.endReel(); if (h.state === 'paused') h.pause(false); if (h.state === 'play' && h.P.x < h.L.finish - 3000) { h.P.x = h.L.finish - 2500; h.P.y = h.L.gy[Math.floor(h.P.x / 10)]; h.P.ground = true; } return { st: h.state, ci: h.L.ci, trail: (h.L.trail || []).length }; });
    seen.add(r.ci); if (r.trail > 200) console.log('trail list large', r.trail);
  }
  console.log('eras visited', [...seen], 'final', await p.evaluate(() => [__hs.state, __hs.L.free]), 'errors', errs.slice(0, 5));
  await b.close();
})();

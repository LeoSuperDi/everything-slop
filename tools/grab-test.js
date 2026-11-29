// Off a big kicker: grabs held for different times, alone and during flips, and the names they get.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(3, 1, true); __hs.L.obs.length = 0; setInterval(() => { __hs.P.hearts = 9; }, 100); });
  for (const [hold, flip] of [[300, null], [800, null], [1400, null], [400, 'ArrowLeft']]) {
    await p.waitForFunction(() => __hs.state === 'play' && __hs.P.ground, null, { timeout: 15000 }).catch(() => {});
    const kick = await p.evaluate(() => { const L = __hs.L, P = __hs.P; const k = L.kickers.find(([a0, a1, big]) => big && a1 > P.x + 300); return k ? k[1] : null; });
    if (!kick) { console.log('no kicker left'); break; }
    await p.waitForFunction(k => __hs.P.x > k + 20 && !__hs.P.ground, kick, { timeout: 20000 }).catch(() => {});
    if (flip) await p.keyboard.down(flip);
    await p.keyboard.down('ArrowDown'); await p.waitForTimeout(hold); await p.keyboard.up('ArrowDown');
    if (flip) { for (let k = 0; k < 150; k++) { const t = await p.evaluate(() => Math.abs(__hs.P.trick)); if (t > 5.4) break; await p.waitForTimeout(10); } await p.keyboard.up(flip); }
    await p.waitForFunction(() => __hs.P.ground || __hs.state !== 'play', null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(100);
    console.log('grab', hold, 'ms', flip || 'no flip', '->', await p.evaluate(() => (__hs.L.recent.slice(-1)[0] || {}).n));
    await p.evaluate(() => { if (__hs.state === 'slow' || __hs.state === 'reel') {} });
    await p.waitForFunction(() => __hs.state === 'play' || __hs.state === 'reel', null, { timeout: 5000 }).catch(() => {});
    if (await p.evaluate(() => __hs.state === 'reel')) { await p.waitForTimeout(1500); await p.evaluate(() => __hs.endReel()); }
  }
  console.log('errors', errs); await b.close();
})();

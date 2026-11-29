// With the "chases wait for you" assist on, braking hard in a yeti chase and a lava chase must not fail the stage.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html'));
  for (const nofail of [false, true]) {
    await p.evaluate(nf => localStorage.setItem('hourstone_settings', JSON.stringify({ nofail: nf })), nofail); await p.reload(); await p.waitForTimeout(400);
    for (const [c, s] of [[0, 2], [5, 2]]) {
      await p.evaluate(([c, s]) => { __hs.startStage(c, s, true); __hs.L.obs.length = 0; setInterval(() => { __hs.P.hearts = 3; }, 50); }, [c, s]);
      await p.waitForTimeout(300); const iv = await p.evaluate(() => setInterval(() => { const L = __hs.L, P = __hs.P; if (L.yeti && __hs.state === 'play') L.yeti.x = Math.max(L.yeti.x, P.x + 1500); if (L.lava) L.lava.x = Math.max(L.lava.x, P.x + 50); }, 30)); await p.waitForTimeout(4000); await p.evaluate(iv => clearInterval(iv), iv);
      const r = await p.evaluate(() => ({ st: __hs.state, kind: __hs.L.S.kind, yeti: __hs.L.yeti ? Math.round(__hs.L.yeti.x - __hs.P.x) : null, lava: __hs.L.lava ? Math.round(__hs.P.x - __hs.L.lava.x) : null, crashes: __hs.L.crashes }));
      console.log('nofail', nofail, 'stage', c, s, JSON.stringify(r));
      await p.evaluate(() => { if (__hs.state !== 'play') __hs.startHub(); });
    }
  }
  console.log('errors', errs); await b.close();
})();

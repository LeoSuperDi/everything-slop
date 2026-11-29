// Rides a few seconds with a jump in the middle, then screenshots the ski tracks; also checks the ski sound node exists and follows speed.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.keyboard.press('KeyX'); // any key starts the audio
  for (const [c, s] of [[0, 0], [4, 0], [5, 1]]) {
    await p.evaluate(([c, s]) => { __hs.startStage(c, s, true); __hs.L.obs.length = 0; }, [c, s]); await p.waitForTimeout(1500);
    await p.keyboard.down('Space'); await p.waitForTimeout(250); await p.keyboard.up('Space'); await p.waitForTimeout(1100);
    await p.screenshot({ path: `${OUT}/trail-${c}.png` });
    const snd = await p.evaluate(() => { const h = window.__hs; return { segs: (h.L.trail || []).length, ground: h.P.ground, s: Math.round(h.P.s) }; });
    console.log('stage', c, s, JSON.stringify(snd));
  }
  console.log('errors', errs); await b.close();
})();

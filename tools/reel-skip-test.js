// Space during the spin jumps straight to the result; a second press closes the reel. Also checks the filler cards follow the odds.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(0, 0, true); }); await p.waitForTimeout(600);
  await p.evaluate(() => __hs.startReel(__hs.rollFind([1, 0, 0, 0, 0], 0))); await p.waitForTimeout(250);
  const t0 = Date.now(); await p.keyboard.press('Space'); await p.waitForTimeout(80);
  console.log('after one press:', await p.evaluate(() => [__hs.state, !!document.querySelector('#reelTrack .hit'), document.getElementById('reelRes').textContent.slice(0, 40)]), 'in', Date.now() - t0, 'ms');
  await p.keyboard.press('Space'); await p.waitForTimeout(400); console.log('after second press:', await p.evaluate(() => __hs.state));
  // filler distribution over many reels
  const counts = await p.evaluate(async () => { const c = [0, 0, 0, 0, 0]; for (let k = 0; k < 40; k++) { __hs.startReel(__hs.rollFind([1, 0, 0, 0, 0], 0)); document.querySelectorAll('#reelTrack .tile').forEach(t => { if (t.dataset.r !== '') c[+t.dataset.r]++; }); __hs.endReel(); await new Promise(r => setTimeout(r, 260)); } return c; });
  const tot = counts.reduce((a, b) => a + b, 0); console.log('filler rarity share %:', counts.map(x => (100 * x / tot).toFixed(1)).join(' / '), '(one-flip odds 55 / 30 / 12 / 2.5 / 0.5)');
  console.log('errors', errs); await b.close();
})();

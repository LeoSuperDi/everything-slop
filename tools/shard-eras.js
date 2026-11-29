// One shard colour per era: a close-up of the first shard of every tape's first stage, and the HUD gems.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  for (let ci = 0; ci < 6; ci++) {
    const cols = await p.evaluate(ci => { __hs.startStage(ci, 0, true); const L = __hs.L, P = __hs.P, sd = L.shards[0]; L.obs.length = 0; L.shards[1].got = true; L.got = 1; P.x = sd.x - 230; P.y = L.gy[Math.floor(P.x / 10)]; P.ground = true; P.s = 250; P.vx = 250; return L.shards.map(s => s.c); }, ci);
    await p.waitForTimeout(450); await p.evaluate(() => { __hs.pause(true); document.getElementById('pause').style.display = 'none'; }); await p.waitForTimeout(120);
    await p.screenshot({ path: `${OUT}/era-shard-${ci}.png` });
    await p.evaluate(() => { document.getElementById('pause').style.display = ''; __hs.pause(false); });
    console.log('tape', ci + 1, 'shards', [...new Set(cols)].join(','));
  }
  console.log('errors', errs); await b.close();
})();

// Each of a stage's three shards has its own colour, in the world and as lit gems in the HUD.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  const cols = await p.evaluate(() => { __hs.startStage(0, 0, true); return __hs.L.shards.map(s => s.c); });
  console.log('shard colours:', cols.join(', '));
  for (let k = 0; k < 3; k++) {
    await p.evaluate(k => { const L = __hs.L, P = __hs.P, sd = L.shards[k]; L.obs.length = 0; P.x = sd.x - 260; P.y = L.gy[Math.floor(P.x / 10)]; P.ground = true; P.s = 300; P.vx = 300; }, k);
    await p.waitForTimeout(350); await p.evaluate(() => { __hs.pause(true); document.getElementById('pause').style.display = 'none'; }); await p.waitForTimeout(100);
    await p.screenshot({ path: `${OUT}/shard-${k}.png` });
    await p.evaluate(k => { document.getElementById('pause').style.display = ''; __hs.pause(false); __hs.L.shards[k].got = k < 2; if (k < 2) __hs.L.got = k + 1; }, k);
  }
  await p.waitForTimeout(300);
  console.log('hud gems lit:', await p.evaluate(() => [...document.querySelectorAll('#shardN i')].map(i => i.classList.contains('on')).join(',')), '| label:', await p.evaluate(() => document.getElementById('shardN').getAttribute('aria-label')));
  await p.screenshot({ path: `${OUT}/shard-hud.png`, clip: { x: 800, y: 20, width: 480, height: 60 } });
  console.log('errors', errs); await b.close();
})();

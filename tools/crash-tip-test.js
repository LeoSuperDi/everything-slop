// Crashes into a rock, an ice spike and a bad landing: each explains itself twice, then stays quiet.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone SE landscape'] }); const p = await ctx.newPage(); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { __hs.startStage(3, 0, true); setInterval(() => { __hs.P.hearts = 3; }, 100); });
  for (const why of ['hit:rock', 'hit:icespike', 'land', 'hit:rock', 'hit:rock']) {
    await p.waitForTimeout(1600); await p.evaluate(why => { const h = __hs; h.P.crash = 0; h.P.inv = 0; window.__crash ? 0 : 0; h.L.whys = h.L.whys || []; }, why);
    const txt = await p.evaluate(why => { __hs.P.inv = 0; const ev = why; window.__hs.P.crash = 0; /* call the game's crash through an obstacle-free path */ return ev; }, why);
    await p.evaluate(why => { const h = __hs; const f = h.crashFn; if (f) f(why); }, why);
    await p.waitForTimeout(200);
    console.log(why.padEnd(13), '->', await p.evaluate(() => document.getElementById('hint').classList.contains('hidden') ? '(no note)' : document.getElementById('hint').textContent));
    if (why === 'hit:icespike') await p.screenshot({ path: OUT + '/crash-tip.png' });
  }
  console.log('counts', await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(__hs.save.told).filter(([k]) => k.startsWith('c_'))))));
  console.log('errors', errs); await b.close();
})();

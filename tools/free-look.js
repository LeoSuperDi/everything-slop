// Free ride: opens it from a tape door, rides to the end of one era and checks it rolls into the next with a new time of day.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html'));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hourstone_save') || '{}'); s.told = { welcome: 1, i0: 1 }; s.best = { '0-0': { time: 60, medal: 1 }, '0-1': { time: 60, medal: 1 }, '0-2': { time: 60, medal: 1 }, '1-0': { time: 60, medal: 1 }, '1-1': { time: 60, medal: 1 }, '1-2': { time: 60, medal: 1 } }; localStorage.setItem('hourstone_save', JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/free-title.png' });
  await p.evaluate(() => { __hs.startHub(0); __hs.openTape(1); }); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/free-tape.png' });
  await p.click('#freeRow'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/free-cut.png' });
  await p.waitForTimeout(1200);
  const a = await p.evaluate(() => ({ st: __hs.state, free: __hs.L.free, ci: __hs.L.ci, shards: __hs.L.shards.length, yeti: !!__hs.L.yeti, hud: document.getElementById('hud').className, hearts: __hs.P.hearts }));
  console.log('started', JSON.stringify(a));
  await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '/free-ride.png' });
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => { const L = __hs.L, P = __hs.P; P.x = L.finish - 60; P.y = L.gy[Math.floor(P.x / 10)]; P.ground = true; P.s = 700; });
    await p.waitForTimeout(700); const mid = await p.evaluate(() => [__hs.state, document.getElementById('cutA').textContent, document.getElementById('cutB').textContent]);
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ st: __hs.state, ci: __hs.L.ci, si: __hs.L.si, s: Math.round(__hs.P.s), era: document.getElementById('hudEra').textContent }));
    console.log('cut showed', JSON.stringify(mid), '-> now', JSON.stringify(r));
    if (k === 1) { await p.waitForTimeout(1500); await p.screenshot({ path: OUT + '/free-night.png' }); }
  }
  await p.keyboard.press('KeyR'); await p.waitForTimeout(1600); console.log('after R', await p.evaluate(() => [__hs.state, __hs.L.free, __hs.L.ci]));
  await p.evaluate(() => __hs.startStage(0, 0, true)); await p.waitForTimeout(300); console.log('normal stage hud', await p.evaluate(() => [document.getElementById('hud').className, __hs.L.free, __hs.L.shards.length]));
  console.log('errors', errs); await b.close();
})();

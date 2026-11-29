// Juni's milestone lines: one per return to Basecamp, each only once; and the fade into the next stage.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = __hs.save; s.told.welcome = 1; s.best['0-0'] = { time: 50, medal: 3 }; s.cones = [0, 1, 2, 3, 4, 5]; });
  for (let k = 0; k < 4; k++) {
    await p.evaluate(() => __hs.startHub()); await p.waitForTimeout(200);
    const r = await p.evaluate(() => [__hs.state, document.getElementById('dlgText').textContent]);
    console.log('visit', k + 1, r[0], r[0] === 'dialog' ? '"' + r[1].slice(0, 50) + '..."' : '');
    await p.evaluate(() => { for (let i = 0; i < 12 && __hs.state === 'dialog'; i++) document.getElementById('dlg').click(), document.getElementById('dlg').click(); });
  }
  await p.evaluate(() => { __hs.startStage(0, 0, true); __hs.finishStage(); }); await p.waitForTimeout(300);
  await p.click('#resNext'); await p.waitForTimeout(250); const mid = await p.evaluate(() => [__hs.state, document.getElementById('cutA').textContent, document.getElementById('cutB').textContent]);
  await p.waitForTimeout(1600); console.log('next stage fade:', JSON.stringify(mid), '-> then', await p.evaluate(() => [__hs.state, __hs.L.si]));
  console.log('errors', errs); await b.close();
})();

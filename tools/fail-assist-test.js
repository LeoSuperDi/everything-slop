// The third fail on the same stage suggests the assists and offers Settings; changing the battery there applies to the retry.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  for (let k = 1; k <= 3; k++) { await p.evaluate(() => { __hs.startStage(0, 1, true); }); await p.waitForTimeout(200); await p.evaluate(() => __hs.failStage('Battery dead', 'Arlo needs a breather.')); await p.waitForTimeout(150);
    console.log('fail', k, 'settings button shown:', await p.evaluate(() => !document.getElementById('failSet').classList.contains('hidden'))); }
  await p.screenshot({ path: OUT + '/fail-assist.png' });
  await p.click('#failSet'); await p.waitForTimeout(150);
  await p.evaluate(() => { const rows = [...document.querySelectorAll('#setBox .set')]; const bat = rows.find(r => r.textContent.startsWith('Battery')); bat.querySelector('.sa.r').click(); bat.querySelector('.sa.r').click(); });
  await p.click('#setDone'); await p.waitForTimeout(100); console.log('back on', await p.evaluate(() => [__hs.state, document.activeElement.id]));
  await p.click('#failRetry'); await p.waitForTimeout(300); console.log('retry battery', await p.evaluate(() => [__hs.P.hearts, __hs.P.maxH]));
  console.log('errors', errs); await b.close();
})();

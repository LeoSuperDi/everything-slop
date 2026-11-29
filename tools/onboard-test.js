// New player flow: New game goes straight to the snow; with a save, New game asks first; Basecamp welcomes you on your first visit.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  console.log('fresh title:', JSON.stringify(await p.evaluate(() => ({ focus: document.activeElement.id, cont: document.getElementById('bCont').disabled, primary: document.querySelector('.menu .go').id }))));
  const t0 = Date.now(); await p.click('#bPlay'); let lines = 0;
  while (Date.now() - t0 < 30000) { const st = await p.evaluate(() => __hs.state); if (st === 'play') break; if (st === 'dialog') { await p.keyboard.press('Enter'); await p.waitForTimeout(60); await p.keyboard.press('Enter'); lines++; } await p.waitForTimeout(120); }
  console.log('skiing after', ((Date.now() - t0) / 1000).toFixed(1), 's of clicking through, about', lines, 'dialog lines; state', await p.evaluate(() => __hs.state));
  await p.evaluate(() => __hs.startTitle()); await p.waitForTimeout(300);
  console.log('title with a save:', JSON.stringify(await p.evaluate(() => ({ focus: document.activeElement.id, cont: document.getElementById('bCont').disabled, primary: document.querySelector('.menu .go').id }))));
  await p.click('#bPlay'); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/ask.png' });
  await p.keyboard.press('Escape'); console.log('after escape:', await p.evaluate(() => [__hs.state, __hs.save.told.i0]));
  await p.click('#bCont'); await p.waitForTimeout(300); console.log('first visit to basecamp:', await p.evaluate(() => [__hs.state, document.getElementById('dlgText').textContent.slice(0, 30)]));
  console.log('errors', errs); await b.close();
})();

// "Show the tips again" clears the record of shown tips, so the jump tip appears again.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(400);
  await p.evaluate(() => { Object.assign(__hs.save.told, { h_jump: 1, h_kicker: 1, h_tuck: 1, welcome: 1 }); });
  await p.click('#bSet'); await p.waitForTimeout(150); await p.click('#setTips'); await p.waitForTimeout(100);
  console.log('button now:', await p.evaluate(() => document.getElementById('setTips').textContent), '| tips remembered:', await p.evaluate(() => Object.keys(__hs.save.told).filter(k => k.startsWith('h_')).length));
  console.log('errors', errs); await b.close();
})();

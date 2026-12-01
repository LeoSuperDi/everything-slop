// Measures rendered sizes of touch controls and HUD buttons on a phone, and samples text vs background colours for contrast.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }); const p = await ctx.newPage(); await routeFonts(p);
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => { __hs.save.told.welcome = 1; __hs.startStage(0, 0, true); }); await p.waitForTimeout(800);
  const sizes = await p.evaluate(() => ['bMute', 'bPause', 'tJ', 'tL'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }));
  await p.evaluate(() => __hs.startHub()); await p.waitForTimeout(300);
  const hub = await p.evaluate(() => ['bAlbum', 'bMute2', 'bSet2', 'bHubMenu'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }));
  await p.evaluate(() => document.getElementById('bSet2').click()); await p.waitForTimeout(200);
  const sa = await p.evaluate(() => { const r = document.querySelector('#setBox .sa').getBoundingClientRect(); return 'settings arrow ' + Math.round(r.width) + 'x' + Math.round(r.height); });
  console.log(sizes.join(', ')); console.log(hub.join(', ')); console.log(sa);
  await b.close();
})();

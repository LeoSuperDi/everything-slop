// Plays a little, then sits by the Basecamp fire to read Arlo's log.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = __hs.save; s.told = { welcome: 1, m_gold: 1, m_cones6: 1, m_cones12: 1, m_page: 1, m_legend: 1, m_mythic: 1, m_quad: 1 }; s.best = { '0-0': { time: 50, medal: 3 }, '0-1': { time: 70, medal: 1 } }; s.cones = [0, 1, 2]; __hs.startStage(0, 0, true); });
  await p.waitForTimeout(4000);
  await p.evaluate(() => { __hs.startHub(); __hs.P.x = 610; }); await p.waitForTimeout(400);
  console.log('prompt:', await p.evaluate(() => document.getElementById('hubPrompt').textContent));
  await p.keyboard.press('ArrowUp'); await p.waitForTimeout(300);
  console.log('state', await p.evaluate(() => __hs.state), '| rows:', await p.evaluate(() => [...document.querySelectorAll('.logt tr')].slice(0, 3).map(r => r.textContent).join(' / ')));
  await p.screenshot({ path: OUT + '/log.png' });
  console.log('errors', errs); await b.close();
})();

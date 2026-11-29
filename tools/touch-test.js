// Phone controls: press Push, slide the same finger onto Brake, then onto Jump, and lift. Also screenshots the landscape layout.
const { chromium, devices } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }); const p = await ctx.newPage(); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => __hs.startStage(0, 0, true)); await p.waitForTimeout(600);
  const c = id => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const ev = (type, xy, target) => p.evaluate(([type, xy, target]) => { const el = target ? document.elementFromPoint(xy[0], xy[1]) : window; el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: xy[0], clientY: xy[1], bubbles: true, cancelable: true })); }, [type, xy, target]);
  const st = () => p.evaluate(() => { const t = __hs.touch; return { l: t.l, r: t.r, j: t.j, on: [...document.querySelectorAll('#touch .tb.on')].map(b => b.id).join(','), jumpBuf: +__hs.P.jumpBuf.toFixed(2) }; });
  await ev('pointerdown', await c('tR'), true); console.log('finger on Push      ', JSON.stringify(await st()));
  await p.screenshot({ path: OUT + '/touch-pressed.png' });
  await ev('pointermove', await c('tL'), false); console.log('slid onto Brake     ', JSON.stringify(await st()));
  await ev('pointermove', [10, 10], false); console.log('slid off the buttons', JSON.stringify(await st()));
  await ev('pointermove', await c('tJ'), false); console.log('slid onto Jump      ', JSON.stringify(await st()));
  await ev('pointerup', await c('tJ'), false); console.log('lifted              ', JSON.stringify(await st()));
  await p.evaluate(() => __hs.startHub()); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/touch-hub.png' });
  await p.evaluate(() => document.getElementById('bSet2').click()); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/touch-settings.png' });
  console.log('vibration row shown:', await p.evaluate(() => [...document.querySelectorAll('#setBox .set .sl')].some(e => e.textContent.startsWith('Vibration'))));
  console.log('errors', errs); await b.close();
})();

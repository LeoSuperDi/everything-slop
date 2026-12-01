// A fake standard controller: A starts a new game from the title, A advances dialogs, holding A jumps higher than a tap,
// d-pad right flips in the air, Start pauses, d-pad moves through the pause menu and A picks Resume.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { const btn = () => ({ pressed: false, value: 0 }); window.__pad = { connected: true, buttons: Array.from({ length: 17 }, btn), axes: [0, 0, 0, 0] }; navigator.getGamepads = () => [window.__pad]; });
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  await p.evaluate(() => dispatchEvent(new Event('gamepadconnected')));
  const press = async (b, ms = 120) => { await p.evaluate(b => { __pad.buttons[b].pressed = true; }, b); await p.waitForTimeout(ms); await p.evaluate(b => { __pad.buttons[b].pressed = false; }, b); await p.waitForTimeout(120); };
  await p.waitForTimeout(500); await press(0); await p.waitForTimeout(300);
  console.log('A on the title ->', await p.evaluate(() => __hs.state));
  for (let k = 0; k < 40 && (await p.evaluate(() => __hs.state)) !== 'play'; k++) { await press(0, 60); await p.waitForTimeout(150); }
  console.log('A through the intro ->', await p.evaluate(() => __hs.state));
  await p.evaluate(() => { __hs.L.obs.length = 0; }); await p.waitForTimeout(800);
  await p.evaluate(() => { __hs.P.peak = 1e9; }); await press(0, 450); const t0 = Date.now(); let top = 0;
  while (Date.now() - t0 < 1200) { top = Math.max(top, await p.evaluate(() => { const L = __hs.L, P = __hs.P; return L.gy[Math.floor(P.x / 10)] - P.y; })); await p.waitForTimeout(15); }
  console.log('held A jump height ~', Math.round(top), 'px');
  await p.waitForFunction(() => __hs.P.ground, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
  await press(9); console.log('Start ->', await p.evaluate(() => __hs.state));
  await p.evaluate(() => { __pad.buttons[13].pressed = true; }); await p.waitForTimeout(100); await p.evaluate(() => { __pad.buttons[13].pressed = false; }); await p.waitForTimeout(100);
  console.log('d-pad down focus ->', await p.evaluate(() => document.activeElement.id));
  await p.evaluate(() => { __pad.buttons[12].pressed = true; }); await p.waitForTimeout(100); await p.evaluate(() => { __pad.buttons[12].pressed = false; }); await p.waitForTimeout(500);
  await press(0); console.log('A on', 'Resume ->', await p.evaluate(() => __hs.state));
  // unplugging while holding a direction must release it
  await p.evaluate(() => { __pad.buttons[15].pressed = true; }); await p.waitForTimeout(150);
  const held = await p.evaluate(() => __hs.keys.ArrowRight === true);
  await p.evaluate(() => { __pad.connected = false; }); await p.waitForTimeout(150);
  console.log('unplugged while holding right: held before', held, '| released after', await p.evaluate(() => !__hs.keys.ArrowRight));
  await p.evaluate(() => { __pad.connected = true; __pad.buttons[15].pressed = false; }); await p.waitForTimeout(150);
  // a Space press in the same moment the stage ends must not skip the results
  const st = await p.evaluate(() => { __hs.finishStage(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' })); return __hs.state; });
  console.log('Space on the finish frame -> still on', st);
  if (!held || st !== 'results') { console.log('FAIL'); process.exitCode = 1; }
  console.log('errors', errs); await b.close();
})();

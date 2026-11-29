// Drops Arlo just short of a gap's far rim and checks that he catches the edge instead of falling in.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  for (const [short, below] of [[10, 8], [20, 20], [40, 10], [10, 45]]) {
    const r = await p.evaluate(([short, below]) => {
      const h = window.__hs; h.startStage(0, 1, true); const L = h.L, P = h.P;
      let i = 200; while (i < L.n - 2 && !(L.gap[i] && !L.gap[i + 1])) i++;  // last gap cell of the first gap
      const rimX = (i + 2) * 10; const rimY = L.gy[i + 2];
      L.obs.length = 0; P.x = rimX - short; P.y = rimY + below; P.vy = 120; P.vx = 300; P.s = 300; P.ground = false; P.caught = false;
      return { rimX, rimY };
    }, [short, below]);
    await p.waitForTimeout(350);
    const s = await p.evaluate(() => ({ x: Math.round(__hs.P.x), y: Math.round(__hs.P.y), ground: __hs.P.ground, fellIn: __hs.L.crashes, st: __hs.state }));
    console.log(`short ${short}px, ${below}px below the rim ->`, s.fellIn ? 'fell in' : s.ground && s.x > r.rimX ? 'caught the edge' : 'still airborne', JSON.stringify(s), 'rim', Math.round(r.rimX), Math.round(r.rimY));
  }
  console.log('errors', errs); await b.close();
})();

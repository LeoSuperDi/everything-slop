// Rides into the first few gaps of a stage without pressing anything and reports how deep Arlo drops and how it ends.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  for (const [c, s] of [[0, 1], [1, 1], [2, 0], [4, 1]]) {
    const gaps = await p.evaluate(([c, s]) => { __hs.startStage(c, s, true); const L = __hs.L; const out = []; for (let i = 1; i < L.n; i++) if (L.gap[i] && !L.gap[i - 1]) { let j = i; while (L.gap[j]) j++; out.push([i * 10, j * 10]); } return out.slice(0, 4); }, [c, s]);
    for (const [g0, g1] of gaps) {
      await p.evaluate(([g0]) => { const P = __hs.P, L = __hs.L; L.obs.length = 0; P.x = g0 - 160; P.y = L.gy[Math.floor(P.x / 10)]; P.ground = true; P.s = 600; P.vx = 600; P.vy = 0; P.hearts = 9; L.crashes = 0; }, [g0]);
      let deep = 0; const t0 = Date.now();
      while (Date.now() - t0 < 1500) { const d = await p.evaluate(([g1]) => { const P = __hs.P, L = __hs.L; return [P.y - L.gy[Math.floor(g1 / 10) + 1], P.x, L.crashes]; }, [g1]); deep = Math.max(deep, d[0]); if (d[1] > g1 + 60 || d[2]) break; await p.waitForTimeout(16); }
      const end = await p.evaluate(() => [Math.round(__hs.P.x), __hs.L.crashes, __hs.P.ground]);
      console.log(`stage ${c},${s} gap ${g0}-${g1} (${g1 - g0}px): deepest ${Math.round(deep)}px below the far rim, ${end[1] ? 'fell in' : 'made it'}`);
    }
  }
  await b.close();
})();

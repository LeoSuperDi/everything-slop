// Every zone's obstacles in a row on its own terrain, frozen, plus a deuteranopia (red-green colour-blind) version of each frame.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await routeFonts(p);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => {
    window.__mk = (kinds, x) => { kinds.forEach((k, j) => { const o = __hs.makeObs(k, x + j * 190, Math.random); o.vx = 0; o.x0 = o.x; __hs.L.obs.push(o); }); };
    const d = document.createElement('div'); d.innerHTML = '<svg width="0" height="0" style="position:absolute"><filter id="deut"><feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0"/></filter></svg>'; document.body.appendChild(d.firstChild);
  });
  for (let ci = 0; ci < 6; ci++) {
    const kinds = await p.evaluate(ci => {
      const h = __hs; h.startStage(ci, 0, true); const L = h.L, P = h.P; L.obs.length = 0;
      let x = 3000; while (true) { let ok = true; for (let k = x - 100; k < x + 1100; k += 10) { const i = Math.floor(k / 10); if (L.gap[i] || Math.abs(L.gy[i + 3] - L.gy[i - 3]) / 60 > 0.5) ok = false; } if (ok) break; x += 200; }
      P.x = x - 330; P.y = L.gy[Math.floor(P.x / 10)]; P.ground = true;
      const kinds = L.Z.obs.slice(); window.__mk(kinds, x); h.pause(true); document.getElementById('pause').style.display = 'none'; return kinds;
    }, ci).catch(e => 'ERR ' + e.message);
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${OUT}/haz-${ci}.png` });
    await p.evaluate(() => { document.documentElement.style.filter = 'url(#deut)'; }); await p.waitForTimeout(100);
    await p.screenshot({ path: `${OUT}/haz-${ci}-cb.png` });
    await p.evaluate(() => { document.documentElement.style.filter = ''; document.getElementById('pause').style.display = ''; __hs.pause(false); });
    console.log('tape', ci + 1, kinds);
  }
  console.log('errors', errs); await b.close();
})();

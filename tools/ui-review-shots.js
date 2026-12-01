// Every overlay screen at desktop, tablet and two phone sizes, for a UI review. Saves <size>-<screen>.png to $OUT.
const { chromium } = require('playwright'), path = require('path'), routeFonts = require('./hs-fonts');
const OUT = process.env.OUT || '/tmp';
const SIZES = [['desk', { width: 1440, height: 900 }, false], ['tab', { width: 1024, height: 768 }, true], ['phone', { width: 844, height: 390 }, true], ['small', { width: 568, height: 320 }, true]];
(async () => {
  const b = await chromium.launch();
  for (const [tag, vp, touch] of SIZES) {
    const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }); const p = await ctx.newPage(); await routeFonts(p);
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(__dirname, '../hourstone/index.html')); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
    const shot = n => p.screenshot({ path: `${OUT}/${tag}-${n}.png` });
    const hideAll = () => p.evaluate(() => { ['hubPanel', 'settings', 'ask', 'results', 'fail', 'pause'].forEach(id => document.getElementById(id).classList.add('hidden')); });
    await shot('title-new');
    await p.evaluate(() => { const s = __hs.save; s.told = { welcome: 1, i0: 1, m_gold: 1, m_cones6: 1, m_cones12: 1, m_page: 1, m_legend: 1, m_mythic: 1, m_quad: 1, dawa: 1 }; s.best = { '0-0': { score: 1, rank: 'A', time: 48, medal: 3 }, '0-1': { score: 1, rank: 'B', time: 70, medal: 1 }, '0-2': { time: 60, medal: 2 } }; s.cones = [0, 1, 2, 3]; s.bank = 1240; [0, 1, 3, 7, 19, 23, 30].forEach(i => s.album[i] = 1 + (i % 3)); s.tricks = { 'Front flip': 12, 'Nose grab': 3, 'Clean landing': 2 }; s.stats = { flips: 140, grabs: 33, dist: 182000, combo: 4, time: 2400, crashes: 21 }; __hs.startTitle(); });
    await p.waitForTimeout(300); await shot('title-return');
    await p.evaluate(() => __hs.startHub(0)); await p.waitForTimeout(500); await shot('hub');
    await p.evaluate(() => __hs.openTape(0)); await p.waitForTimeout(250); await shot('tape');
    await p.evaluate(() => __hs.openShop()); await p.waitForTimeout(250); await shot('shop');
    await p.evaluate(() => __hs.openAlbum()); await p.waitForTimeout(300); await shot('book');
    await p.evaluate(() => { document.querySelector('#hpBox .note.can').click(); }); await p.waitForTimeout(250); await shot('peek');
    await p.evaluate(() => { const b = document.querySelector('#hpBox .book'); document.getElementById('peekBack').click(); b.scrollTop = b.scrollHeight; }); await p.waitForTimeout(200); await shot('tricks');
    await p.evaluate(() => { document.getElementById('hpClose').click(); }); await p.waitForTimeout(150);
    await p.evaluate(() => { __hs.P.x = 610; }); await p.waitForTimeout(200); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(250); await shot('log');
    await p.evaluate(() => { document.getElementById('hpClose').click(); document.getElementById('bSet2').click(); }); await p.waitForTimeout(250); await shot('settings');
    await p.evaluate(() => { document.getElementById('setDone').click(); }); await p.waitForTimeout(150);
    await p.evaluate(() => { __hs.startStage(1, 0, true); }); await p.waitForTimeout(1500); await shot('play');
    await p.evaluate(() => __hs.pause(true)); await p.waitForTimeout(200); await shot('pause'); await p.evaluate(() => __hs.pause(false));
    await p.evaluate(() => { __hs.L.shards[0].got = true; __hs.L.got = 1; __hs.finishStage(); }); await p.waitForTimeout(900); await shot('results');
    await p.evaluate(() => { document.getElementById('results').classList.add('hidden'); __hs.startStage(0, 2, true); }); await p.waitForTimeout(700);
    await p.evaluate(() => __hs.failStage('The yeti got away', 'He was too fast this time. Keep your speed up: tuck, push, and don\'t crash.')); await p.waitForTimeout(250); await shot('fail');
    await p.evaluate(() => { document.getElementById('fail').classList.add('hidden'); __hs.startTitle(); }); await p.waitForTimeout(250);
    await p.evaluate(() => document.getElementById('bPlay').click()); await p.waitForTimeout(250); await shot('ask');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    await p.evaluate(() => { __hs.startStage(0, 0, true); }); await p.waitForTimeout(500); await p.evaluate(() => __hs.startReel(__hs.rollFind([0, 0, 1, 0, 0], 0))); await p.waitForTimeout(2600); await shot('reel');
    await p.evaluate(() => __hs.endReel()); await p.waitForTimeout(300);
    await p.evaluate(() => { __hs.startChapter(2); }); await p.waitForTimeout(800); await shot('card'); await p.waitForTimeout(2200); await shot('dialog');
    console.log(tag, 'errors', errs); await ctx.close();
  }
  await b.close();
})();

// Ember: unit checks for the calorie/heart-rate math, then a full phone walkthrough with Claude and Open Food Facts mocked.
// The Anthropic SDK is bundled from npm and served in place of the CDN copy, so the real SDK builds each request.
// Usage: node tools/ember-test.js [--light]   Screenshots go to $OUT (default /tmp).
const { chromium } = require('playwright');
const assert = require('assert/strict');
const path = require('path');
const http = require('http');
const fs = require('fs');
const esbuild = require('esbuild');

const OUT = process.env.OUT || '/tmp';
const ROOT = path.join(__dirname, '..', 'ember');
const NM = path.join(__dirname, 'node_modules');
const scheme = process.argv.includes('--light') ? 'light' : 'dark';

const FOOD = { meal_name: 'Chicken rice bowl', confidence: 'medium', notes: 'Assumed 1 tbsp oil.', items: [
  { name: 'Grilled chicken <b>breast</b>', portion: '1 piece', grams: 150, calories: 248, protein_g: 46, carbs_g: 0, fat_g: 5.4 },
  { name: 'White rice', portion: '1 cup', grams: 180, calories: 234, protein_g: 4.3, carbs_g: 51, fat_g: 0.5 }] };
const WORKOUT = { title: 'Ignite Full Body', summary: 'A fast bodyweight circuit.', estimated_calories: 300, target_zone: 'Zone 3', warmup: [
  { name: 'Jumping jacks', sets: 1, reps: '', work_seconds: 2, rest_seconds: 0, cue: 'Land softly.' }],
  main: [{ name: 'Push-ups', sets: 2, reps: '10', work_seconds: 0, rest_seconds: 1, cue: 'Straight line.' }], cooldown: [] };

async function unit() {
  const { activeKcalPerMin, hrZone, parseHeartRate, bmr } = await import(path.join(ROOT, 'lib/watch.js'));
  const n = await import(path.join(ROOT, 'lib/nutrition.js'));
  const p = { weight: 75, height: 175, age: 30, sex: 'm' };
  assert.equal(Math.round(bmr(p)), 1699);
  assert.equal(activeKcalPerMin(70, p), 0, 'resting HR burns no active kcal');
  const k = activeKcalPerMin(140, p);
  assert.ok(k > 8 && k < 14, `140 bpm should be ~10 kcal/min, got ${k}`);
  assert.ok(activeKcalPerMin(140, { ...p, sex: 'f' }) < k);
  assert.equal(hrZone(95, 30).n, 1);
  assert.equal(hrZone(160, 30).n, 4);
  assert.equal(hrZone(180, 30).n, 5);
  const u8 = new DataView(Uint8Array.from([0x00, 72]).buffer);
  const u16 = new DataView(Uint8Array.from([0x01, 0x2c, 0x01]).buffer);
  assert.equal(parseHeartRate(u8), 72);
  assert.equal(parseHeartRate(u16), 300);
  assert.deepEqual(n.scaleFood({ kcal: 50, protein: 10, carbs: 4, fat: 2 }, 150), { kcal: 75, protein: 15, carbs: 6, fat: 3 });
  assert.equal(n.sumItems(FOOD.items, 0.5).kcal, (248 + 234) / 2);
  const steps = n.buildSteps(WORKOUT);
  assert.deepEqual(steps.map((s) => s.kind), ['work', 'work', 'rest', 'work'], 'no rest after the last set of a phase');
  assert.equal(n.estimateWorkoutKcal(300, 30, 15), 150);
  assert.equal(n.estimateWorkoutKcal(300, 30, 120), 450, 'estimate capped at 1.5x plan');
  assert.deepEqual(n.suggestGoals(p), { kcalGoal: 2380, proteinGoal: 120 });
  console.log('unit: ok');
}

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, () => r(srv)));
}

async function browser() {
  const sdk = (await esbuild.build({ stdin: { contents: 'export { default } from "@anthropic-ai/sdk";', resolveDir: __dirname },
    bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent' })).outputFiles[0].text;
  const srv = await serve();
  const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));

  const fontCSS = [['Inter', 'inter', [400, 500, 600, 700]], ['Space Grotesk', 'space-grotesk', [500, 700]]].flatMap(([fam, dir, ws]) =>
    ws.map((w) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(https://fonts.local/${dir}/files/${dir}-latin-${w}-normal.woff2)}`)).join('\n');
  await page.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ body: fontCSS, contentType: 'text/css' }));
  await page.route(/fonts\.local/, (r) => r.fulfill({ path: path.join(NM, '@fontsource', r.request().url().split('fonts.local/')[1]) }));
  await page.route(/cdn\.jsdelivr\.net\/npm\/@anthropic-ai/, (r) => r.fulfill({ body: sdk, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  const requests = [];
  await page.route('https://api.anthropic.com/**', async (r) => {
    const body = JSON.parse(r.request().postData());
    requests.push({ body, headers: r.request().headers() });
    const isWorkout = JSON.stringify(body.output_config.format.schema).includes('warmup');
    await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({
      id: 'msg_1', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', stop_details: null,
      content: [{ type: 'text', text: JSON.stringify(isWorkout ? WORKOUT : FOOD) }], usage: { input_tokens: 1, output_tokens: 1 } }) });
  });
  await page.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ status: 1, product: { product_name: 'Greek Yogurt <img src=x onerror=alert(1)>', brands: 'Acme', serving_size: '170 g',
      serving_quantity: '170', nutriments: { 'energy-kcal_100g': 54, proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 0 } } }) }));
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/ember-${name}.png` }); };
  const num = async (sel) => +(await page.textContent(sel)).replace(/[^\d]/g, '');

  await page.goto(url);
  await page.waitForSelector('#welcome[open]');
  await shot('0-welcome');
  await page.click('#welcome button[value=setup]');
  await page.waitForSelector('#settings[open]');
  await shot('0-settings');
  await page.fill('input[name=apiKey]', 'sk-ant-test');
  await page.click('#saveSettings');
  await shot('1-today-empty');

  // Barcode: typed code, 170 g serving
  await page.click('[data-tab=food]');
  await page.fill('#manualBarcode', '5201054017333');
  await page.click('#manualBarcodeForm button');
  await page.waitForSelector('#prodAdd');
  assert.equal(await page.$('#foodResult img[src=x]'), null, 'product name must be escaped');
  await shot('2-barcode');
  await page.click('#prodAdd');

  // Describe -> Claude
  await page.click('[data-food-mode=describe]');
  await page.fill('#describeInput', 'chicken rice bowl');
  await page.click('#describeBtn');
  await page.waitForSelector('#aiAdd');
  assert.equal(await page.$('#aiItems b > b'), null, 'model output must be escaped');
  await shot('3-ai-food');
  await page.click('#aiAdd');
  const req = requests[0];
  assert.equal(req.body.model, 'claude-opus-5-5');
  assert.equal(req.body.fallbacks, 'default');
  assert.match(req.headers['anthropic-beta'] || '', /server-side-fallback-2026-07-01/);
  assert.equal(req.body.output_config.format.type, 'json_schema');

  await page.click('[data-tab=today]');
  assert.equal(await num('#eatenNum'), Math.round(54 * 1.7) + 248 + 234, 'eaten = yogurt + bowl');

  // Watch demo
  await page.click('[data-tab=watch]');
  const burnedBefore = await page.evaluate(() => document.querySelector('#burnedNum').textContent);
  await page.click('#demoBtn');
  await page.waitForTimeout(3000);
  assert.ok(await num('#hrBig') > 80, 'demo heart rate shows');
  assert.match(await page.textContent('#watchStatus'), /DEMO/);
  assert.equal(await page.isVisible('#connectBtn.primary'), true, 'connect stays the main action in demo');
  await shot('4-watch');

  // Coach -> guided workout (short timers)
  await page.click('[data-tab=coach]');
  await shot('5-coach');
  await page.click('#generateBtn');
  await page.waitForSelector('#startWorkout');
  await shot('6-workout');
  await page.click('#startWorkout');
  await page.waitForTimeout(2600); // timed warm-up advances by itself
  assert.match(await page.textContent('.player h2'), /Push-ups/);
  await shot('7-player');
  assert.equal(await page.textContent('#pNext.primary'), 'Done ✓', 'Done is the main button for reps');
  await page.click('#pNext'); await page.waitForSelector('#pRing'); // rest step has a ring timer
  await page.click('#pNext'); await page.click('#pNext');
  await page.waitForSelector('#backToday');
  await page.click('#backToday');
  await shot('8-today');
  // Demo heart rate must never add real calories: burned = what it was + logged (estimated) workouts only.
  const workoutKcal = await page.$$eval('#logList .kcal.neg', (l) => l.reduce((a, el) => a + +el.textContent.replace(/[^\d]/g, ''), 0));
  assert.equal(await num('#burnedNum'), +burnedBefore + workoutKcal, 'demo calories stay out of the day');
  assert.ok(await page.$$eval('#logList li', (l) => l.every((li) => !/from watch/.test(li.textContent))), 'demo workout is never logged as watch calories');

  // Delete + undo
  const before = await page.$$eval('#logList li', (l) => l.length);
  await page.click('#logList li:last-child .del');
  assert.equal(await page.$$eval('#logList li', (l) => l.length), before - 1);
  await page.click('#toast button');
  assert.equal(await page.$$eval('#logList li', (l) => l.length), before);

  // Persists across reload
  await page.reload();
  assert.equal(await page.$$eval('#logList li', (l) => l.length), before, 'log survives reload');

  await b.close(); srv.close();
  console.log('browser: ok', `errors: ${JSON.stringify(errors)}`);
  if (errors.length) process.exit(1);
}

(async () => { await unit(); await browser(); })().catch((e) => { console.error('error:', e.stack); process.exit(1); });

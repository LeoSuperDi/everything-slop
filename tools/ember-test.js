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
  // under 18: Dietary Guidelines table, no deficit, 1.2 g/kg protein
  assert.deepEqual(n.suggestGoals({ weight: 50, height: 160, age: 13, sex: 'f' }), { kcalGoal: 2000, proteinGoal: 60 });
  assert.deepEqual(n.suggestGoals({ weight: 65, height: 178, age: 17, sex: 'm' }), { kcalGoal: 2800, proteinGoal: 78 });
  assert.equal(n.suggestGoals({ weight: 30, height: 135, age: 9, sex: 'm' }).kcalGoal, 1800);
  assert.equal(Math.round(n.bmi(70, 175) * 10) / 10, 22.9);
  assert.equal(n.bmi(0, 175), null);
  assert.equal(Math.round(n.toUnit(100, 'lb') * 10) / 10, 220.5);
  assert.equal(Math.round(n.fromUnit(220.46, 'lb')), 100);
  assert.deepEqual(n.cmToFtIn(175), { ft: 5, inch: 9 });
  assert.deepEqual(n.cmToFtIn(182.88), { ft: 6, inch: 0 }, '71.99 in rounds up to 6 ft 0, never 5 ft 12');
  assert.equal(n.ftInToCm(5, 9), 175.3);
  assert.equal(n.fmtHeight(175, 'lb'), '5 ft 9 in');
  assert.equal(n.fmtHeight(175, 'kg'), '175 cm');
  const ws = [{ date: '2026-09-01', kg: 80 }, { date: '2026-11-20', kg: 78 }, { date: '2026-11-30', kg: 77.5 }];
  assert.equal(n.weightsInRange(ws, 30, '2026-12-01').length, 2);
  assert.equal(n.weightChange(n.weightsInRange(ws, 0, '2026-12-01')), -2.5);
  const food = { entries: [{ type: 'food' }] };
  assert.equal(n.logStreak({ '2026-11-29': food, '2026-11-30': food, '2026-12-01': food }, '2026-12-01'), 3);
  assert.equal(n.logStreak({ '2026-11-29': food, '2026-11-30': food }, '2026-12-01'), 2, 'streak survives until today is logged');
  // Every file address carries the same ?v= as sw.js, so browsers can never mix old and new files.
  const V = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/const V = "(\d+)"/)[1];
  for (const f of ['index.html', 'app.js', 'lib/nutrition.js']) {
    const refs = [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/(?:href|src|from)\s*=?\s*"(\.?\/?[\w/.-]+\.(?:js|css))(\?v=(\d+))?"/g)]
      .filter((m) => !/^https?:/.test(m[1]));
    for (const m of refs) assert.equal(m[3], V, `${f}: ${m[1]} must use ?v=${V}`);
  }
  // equipment: None is exclusive, an empty pick falls back to None
  assert.deepEqual(n.toggleEquipment(['None'], 'Dumbbells'), ['Dumbbells']);
  assert.deepEqual(n.toggleEquipment(['Dumbbells', 'Bands'], 'None'), ['None']);
  assert.deepEqual(n.toggleEquipment(['Dumbbells'], 'Dumbbells'), ['None']);
  assert.equal(n.describeEquipment(['None']), 'None (bodyweight only)');
  assert.equal(n.describeEquipment(['Dumbbells', 'Machines'], ['Leg press', 'Cable machine']), 'Dumbbells, Machines (leg press, cable machine)');
  assert.equal(n.describeEquipment(['Machines']), 'Machines (any common gym machines)');
  // favorites workout: built locally from starred exercises
  const fw = n.favoritesWorkout([{ name: 'Push-ups', sets: 3, reps: '10', work_seconds: 0, rest_seconds: 30, cue: '' }, { name: 'Plank', sets: 2, reps: '', work_seconds: 45, rest_seconds: 15, cue: '' }]);
  assert.equal(fw.main.length, 2);
  assert.equal(fw.minutes, n.exerciseMinutes(fw.main));
  assert.equal(n.exerciseMinutes(fw.main), 5, '3x40s + 2x30s rest + 2x45s + 15s rest = 285 s, about 5 min');
  assert.ok(n.buildSteps(fw).length > 0);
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
  await page.waitForTimeout(100);
  await shot('0-welcome');
  await page.click('#welcome button[value=setup]');
  await page.waitForSelector('#settings[open]');
  // US locale starts in lb and ft/in; switching units converts what's typed
  assert.equal(await page.inputValue('select[name=units]'), 'lb');
  assert.equal(await page.isVisible('input[name=heightFt]'), true);
  assert.equal(await page.isVisible('input[name=height]'), false);
  assert.equal(await page.inputValue('input[name=heightFt]'), '5');
  assert.equal(await page.inputValue('input[name=heightIn]'), '9');
  await page.selectOption('select[name=units]', 'kg');
  assert.equal(await page.inputValue('input[name=height]'), '175');
  assert.equal(await page.inputValue('input[name=weight]'), '75.0');
  await page.selectOption('select[name=units]', 'lb');
  assert.equal(await page.inputValue('input[name=weight]'), '165.3');
  await page.fill('input[name=heightFt]', '5'); await page.fill('input[name=heightIn]', '11');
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
  // Equipment: pick several, choose machines, add your own
  await page.click('#equipChips [data-eq=Dumbbells]');
  await page.click('#equipChips [data-eq=Machines]');
  await page.waitForSelector('#machineBox:not([hidden])');
  await page.click('#machineChips [data-machine="Leg press"]');
  await page.fill('#addEquip', 'TRX');
  await page.click('#addEquipForm button');
  assert.equal(await page.isVisible('#equipChips [data-eq=None].active'), false, 'None clears when you pick gear');
  await shot('5-coach');
  await page.click('#generateBtn');
  await page.waitForSelector('#startWorkout');
  assert.match(requests.at(-1).body.messages[0].content[0].text, /Equipment: Dumbbells, Machines \(leg press\), TRX/);
  // Star Push-ups from the workout list
  await page.click('#workoutOut [data-fav="1"]');
  assert.equal(await page.textContent('#workoutOut [data-fav="1"]'), '★');
  await shot('6-workout');
  await page.click('#startWorkout');
  await page.waitForTimeout(2600); // timed warm-up advances by itself
  assert.match(await page.textContent('.player h2'), /Push-ups/);
  assert.equal(await page.textContent('#pStar'), '★', 'player shows the exercise is a favorite');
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

  // Body: log weights in lb, see the chart and change
  await page.click('[data-tab=body]');
  await page.click('.unit-toggle [data-unit=lb]');
  await page.evaluate(() => { // seed two earlier weigh-ins so the trend line draws
    const d = JSON.parse(localStorage.getItem('ember:v1'));
    const day = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    d.weights = [{ date: day(20), kg: 80 }, { date: day(10), kg: 79.2 }];
    localStorage.setItem('ember:v1', JSON.stringify(d));
  });
  await page.reload();
  await page.click('[data-tab=body]');
  await page.fill('#weightInput', '172');
  await page.click('#weightForm button');
  await page.waitForSelector('#wChart path.line');
  assert.equal(await page.textContent('#curWeight'), '172.0');
  assert.equal(await page.textContent('#heightVal'), '5 ft 11 in', 'height saved from ft/in and shown in ft/in');
  assert.match(await page.textContent('#weightDelta'), /▼ 4\.4 lb in 90 days/);
  assert.equal(await page.$$eval('#weightList li', (l) => l.length), 3);
  await page.fill('#goalWeight', '165'); await page.press('#goalWeight', 'Tab');
  await page.waitForSelector('#wChart line.goal', { state: 'attached' });
  await page.evaluate(() => scrollTo(0, 0));
  await shot('9-body');

  // Under 18: age stepper down to 15, teen goals, BMI with a growth-chart note, no goal weight, gentle Today
  for (let a = await num('#ageVal'); a > 15; a--) await page.click('#ageMinus');
  assert.equal(await num('#ageVal'), 15);
  assert.equal(await page.isVisible('#bmiRow'), true, 'BMI shows for teens too');
  assert.match(await page.textContent('#bmiVal'), /^\d+\.\d$/);
  assert.match(await page.textContent('#aboutHint'), /growth charts/);
  assert.equal(await page.isVisible('#goalRow'), false);
  assert.equal(await page.$('#wChart line.goal'), null, 'no goal line for teens');
  await page.click('#aboutGoals');
  await shot('10-body-teen');
  await page.click('[data-tab=today]');
  assert.equal(await num('#goalNum'), 2600, '15-year-old boy: 2,600 kcal');
  assert.equal(await page.isVisible('#teenNote'), true);
  await shot('11-today-teen');
  await page.click('[data-tab=coach]');
  await page.click('#generateBtn');
  await page.waitForSelector('#startWorkout');
  assert.match(requests.at(-1).body.messages[0].content[0].text, /still growing/, 'coach is told the user is a teen');
  assert.match(requests.at(-1).body.messages[0].content[0].text, /Favorite exercises .*Push-ups/, 'favorites are sent to the coach');
  // Favorites card: run a workout of starred exercises with no Claude call, then unstar with undo
  const calls = requests.length;
  await page.evaluate(() => document.querySelector('#favCard').scrollIntoView());
  assert.equal(await page.textContent('#favCount'), '1');
  await shot('12-favorites');
  await page.click('#favStart');
  assert.match(await page.textContent('.player h2'), /Push-ups/);
  await page.click('#pEnd');
  assert.equal(requests.length, calls, 'favorites workout needs no API call');
  await page.click('#favList [data-unfav="0"]');
  assert.equal(await page.isVisible('#favEmpty'), true);
  await page.click('#toast button');
  assert.equal(await page.textContent('#favCount'), '1', 'undo brings the favorite back');
  await page.click('[data-tab=today]');

  // Persists across reload
  await page.reload();
  assert.equal(await page.$$eval('#logList li', (l) => l.length), before, 'log survives reload');
  await page.click('[data-tab=coach]');
  assert.equal(await page.textContent('#favCount'), '1', 'favorites survive reload');
  assert.equal(await page.isVisible('#equipChips [data-eq=TRX].active'), true, 'equipment picks survive reload');

  await b.close(); srv.close();
  console.log('browser: ok', `errors: ${JSON.stringify(errors)}`);
  if (errors.length) process.exit(1);
}

(async () => { await unit(); await browser(); })().catch((e) => { console.error('error:', e.stack); process.exit(1); });

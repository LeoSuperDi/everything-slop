# Ember

A phone-first fitness tracker in plain HTML/JS (no build step).

- **Today**: calorie ring (goal − eaten + burned), a card with a progress ring for each of protein, carbs and fat,
  a logging streak, and a log with delete and undo.
- **Body**: weigh-ins in kg or lb with a trend chart (30 days, 90 days, 1 year, all), change over the range, an
  optional goal-weight line, age stepper, height and BMI. The latest weigh-in drives the calorie maths.
- **Units**: US (lb, ft and in) or metric (kg, cm), set in Settings or with the kg/lb switch; US-locale browsers
  start in US units. Weight and height are always stored in kg and cm.
- **Under 18**: ages 9 and up are allowed. Suggested calorie goals come from the US Dietary Guidelines table for age
  and sex (moderately active, never a deficit) and protein is 1.2 g/kg. Teens see BMI with a note that it's read on
  age-and-sex growth charts (no adult categories), and get no goal weight or red "over" ring, weight change isn't coloured good or bad, Today shows a fuel-well note, and the coach is told to keep
  workouts age-appropriate.
- **Watch**: connects over Web Bluetooth to any watch or strap that broadcasts the standard Heart Rate profile
  (Garmin with *Broadcast Heart Rate* on, Polar, Coros, Suunto, Wahoo, Amazfit, chest straps). Calories burned come
  from heart rate, weight, age and sex (Keytel formula, minus resting burn). Apple Watch and Fitbit don't broadcast
  heart rate. Demo mode simulates a heart rate and never adds calories to the day.
- **Food**: barcode scan (native `BarcodeDetector`, ZXing fallback) looked up on Open Food Facts; meal photos or
  typed descriptions estimated by Claude (`claude-opus-5-5`, structured JSON output) with per-item checkboxes and a
  portion slider.
- **Coach**: Claude designs a workout for your goal, time, equipment and level, then a guided player counts sets,
  reps, rests and calories (from the watch when connected, otherwise Claude's estimate by time).
  - **Equipment**: pick any mix (None, dumbbells, bands, kettlebell, pull-up bar, bench, machines, full gym).
    Machines opens a list of specific machines; type in your own items too. Picks are saved.
  - **Favorites**: star (☆) any exercise in a workout or during it. The Favorites card lists them, runs a workout of
    just your favorites with no Claude call, and can ask Claude to include them in new workouts.

Claude features need the user's own API key (Settings → AI features). It's kept in localStorage and sent only to
api.anthropic.com. Everything else is stored only in the browser.

## Running it

Bluetooth and the camera need HTTPS (or localhost). Locally: `python3 -m http.server 8000`, then open
http://localhost:8000/ember/. On a phone, use Chrome on Android, or the Bluefy browser on iPhone (Safari has no
Web Bluetooth).

## Code

`app.js` is the UI. `lib/` holds the logic: `store.js` (localStorage, daily totals), `watch.js` (BLE heart rate,
calorie and zone math), `nutrition.js` (food scaling, teen and adult goals, units, weight trends, streaks, workout steps), `claude.js` (Claude calls),
`barcode.js` (scanning and Open Food Facts).

## Tests

`cd tools && npm install`, then `node ember-test.js` (add `--light` for light mode): unit checks for the math, then
a phone walkthrough with Claude and Open Food Facts mocked. Screenshots go to `$OUT`.

## Shipping a change

Bump `V` in `sw.js` and every `?v=` (in `index.html`, the imports in `app.js` and `lib/nutrition.js`) to the same
new number. Browsers then fetch every file fresh instead of mixing a new page with an old cached stylesheet or
script. `tools/ember-test.js` fails if any of them disagree.

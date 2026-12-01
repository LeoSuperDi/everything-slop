# Ember

A phone-first fitness tracker in plain HTML/JS (no build step).

- **Today**: calorie ring (goal − eaten + burned), protein/carbs/fat bars, and a log with delete and undo.
- **Watch**: connects over Web Bluetooth to any watch or strap that broadcasts the standard Heart Rate profile
  (Garmin with *Broadcast Heart Rate* on, Polar, Coros, Suunto, Wahoo, Amazfit, chest straps). Calories burned come
  from heart rate, weight, age and sex (Keytel formula, minus resting burn). Apple Watch and Fitbit don't broadcast
  heart rate. Demo mode simulates a heart rate and never adds calories to the day.
- **Food**: barcode scan (native `BarcodeDetector`, ZXing fallback) looked up on Open Food Facts; meal photos or
  typed descriptions estimated by Claude (`claude-opus-5-5`, structured JSON output) with per-item checkboxes and a
  portion slider.
- **Coach**: Claude designs a workout for your goal, time, equipment and level, then a guided player counts sets,
  reps, rests and calories (from the watch when connected, otherwise Claude's estimate by time).

Claude features need the user's own API key (Settings → AI features). It's kept in localStorage and sent only to
api.anthropic.com. Everything else is stored only in the browser.

## Running it

Bluetooth and the camera need HTTPS (or localhost). Locally: `python3 -m http.server 8000`, then open
http://localhost:8000/ember/. On a phone, use Chrome on Android, or the Bluefy browser on iPhone (Safari has no
Web Bluetooth).

## Code

`app.js` is the UI. `lib/` holds the logic: `store.js` (localStorage, daily totals), `watch.js` (BLE heart rate,
calorie and zone math), `nutrition.js` (food scaling, workout steps and estimates), `claude.js` (Claude calls),
`barcode.js` (scanning and Open Food Facts).

## Tests

`cd tools && npm install`, then `node ember-test.js` (add `--light` for light mode): unit checks for the math, then
a phone walkthrough with Claude and Open Food Facts mocked. Screenshots go to `$OUT`.

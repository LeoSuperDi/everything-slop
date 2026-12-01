# everything-slop

- [`hourstone/`](hourstone/): an arcade ski adventure (below).
- [`ember/`](ember/README.md): a fitness tracker with Bluetooth heart rate, food scanning and a Claude workout coach.

# Hourstone

Basecamp: stages are launched from a walkable side-scrolling hub (tape doors, Juni's radio tent, Dawa's parka shop, twelve hidden pinecones). Every stage has gold, silver and bronze par times (`PACE`/`TIERS` in index.html), three shards, and saves its best time and medal. Tricks chain into combos and fill a boost meter (hold Shift), repeating a trick halves its points. Progress saves in the browser and, when published as a claude.ai artifact, also to the player's Claude account (`db` capability, private `data/users/<id>/hourstone` doc, newest `savedAt` wins), so it survives new versions and other devices; new save fields must have defaults in `freshSave()`. Every landed flip stops time and spins a reel of field finds for Arlo's sketchbook (36 finds, common to mythic); filling an era's page unlocks a matching parka at Dawa's (`PARK` entries with `set`). The reel's filler cards follow the real odds of the flip and nothing is planted next to the stop (keep it that way: no near-miss teasing); jump or tap skips the spin. Crashes explain themselves twice per kind (`crashTip`), Juni comments on milestones (`MILESTONES`), the results photo is the top of the run's best flip (`snapFrame`), phones held upright pause and ask to rotate (`rotCheck`), and slow devices drop canvas resolution (`perfWatch`), and four endings depend on the finale choice, pinecones and the sketchbook. Settings (title, pause, Basecamp) hold music and sound volume, shake, flash and motion toggles, and assists (game speed, battery size, chases that wait); they save to `hourstone_settings` in the `settings` object, and assist speed scales the stage clock so medals stay fair. Holding jump jumps higher than a tap. Tricks: flips, five named grabs (safety, mute, nose, tail, Japan) and clean landings; the sketchbook ends with a trick list (`TRICKS`, `save.tricks`) and each find opens to a note from Arlo (`NOTES`). Controllers work (`padTick` turns a standard gamepad into key presses; arrows and the d-pad move through menus, `navFocus`). Free ride (title, or the last row of any tape door) is endless: no clock, battery, shards or yeti, calmer music, and at the end of each run it fades into the next opened era at a new time of day (`startFree`, `nextFree`, `L.free`).

`hourstone/index.html` is the current game: a side-scrolling arcade ski adventure in one file. Arlo Finch chases a
yeti through six eras (forest, caves, a 1924 expedition, the Ice Age glacier, the Snowglobe at the end of time, and a
volcano before the first winter). Six chapters of three stages each, with a story told between stages; about an hour
to finish. Space jumps, arrows brake, push and flip, down tucks and grabs. `node tools/hourstone-bot.js` plays stages
with a bot that tucks, pushes and jumps; `node tools/hourstone-shots.js [--mobile]` screenshots every screen.

Interface: a camcorder overlay, because Arlo is filming everything. Viewfinder corners, REC timecode and a battery in
play; film letterbox bars with subtitles for story; a printed frame grab for stage results; chapters are tapes.
Fonts: Big Shoulders Display (titles), Hanken Grotesk (reading), VT323 (camcorder readouts).

## Running it locally

`hourstone/index.html` is the whole game in one file, with no build step. Open it through any static web server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/hourstone/.

## Checks and screenshots

```bash
cd tools && npm install
bash hourstone-regress.sh      # every feature test, with exit codes and page errors
node hourstone-bot.js          # a bot plays the stages
node hourstone-shots.js        # screenshots of every screen (add --mobile for phone size)
```

`tools/hs-fonts.js` serves the game's fonts from npm, because Google Fonts is blocked in the cloud sandbox.

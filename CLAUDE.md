# everything-slop

Diego's browser games, one folder per game, no build step. The current game is **Hourstone**
(`hourstone/index.html`): a side-scrolling arcade ski adventure in one large file. Arlo Finch chases a yeti through six
eras. README.md has the full feature list.

## Working in the code
- Use the code map (below) or search for a name such as `freshSave`, `PACE`, `crashTip` or `TRICKS`. Don't read
  `hourstone/index.html` top to bottom: it's over 250 KB.
- Saves also sync to the player's Claude account. New save fields must have defaults in `freshSave()`. Never rename or
  drop an existing field, or old saves break.
- Keep the flip reel honest: filler cards follow the real odds, nothing is planted next to the stop, and there's no
  near-miss teasing.
- Assists that change game speed also scale the stage clock, so medals stay fair.
- Original characters only, with no existing game or film IP.

**Ember** (`ember/`) is a fitness tracker web app; see `ember/README.md`. Test it with `node tools/ember-test.js`.

## Look
Camcorder overlay, because Arlo films everything: viewfinder corners, REC timecode and battery in play, letterbox
subtitles for story, a printed frame grab for results, and chapters as tapes. Fonts: Big Shoulders Display (titles),
Hanken Grotesk (reading), VT323 (camcorder readouts).

## Testing (must pass before publishing)
`cd tools && npm install`, then `bash hourstone-regress.sh` (every feature test) and `node hourstone-bot.js`.
`node hourstone-shots.js [--mobile]` screenshots every screen; check the phone shots too. `tools/hs-fonts.js` serves
the fonts from npm, because Google Fonts is blocked in the cloud sandbox.

## Code map (graphify)
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep or file read, and
  put this rule in every subagent prompt that explores code. Use `graphify path "<A>" "<B>"` for how two things
  connect, `graphify explain "<concept>"` for one concept, and `graphify section "<heading>"` for a Markdown section.
  Read raw files only for lines the graph has already located.
- After changing code, run `graphify update .` (no API cost).
- graphify-out/ isn't committed. `.claude/graphify-start.sh` rebuilds it at the start of every session; if
  `graphify` is missing, run that script.

## Shipping
- Diego wants every change merged without asking: once the tests pass, open the pull request and merge it yourself
  (`gh api -X PUT repos/LeoSuperDi/everything-slop/pulls/<n>/merge`), then check the change is on `main`. If a
  pull request was already merged, put any later commits in a new one.
- Ember changes: bump `V` in `ember/sw.js` and every `?v=` to the same new number (see `ember/README.md`).

## Keep this file short
Add a line when Diego has to repeat an instruction. Put feature details in README.md, not here.

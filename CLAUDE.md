# Hourstone

Side-scrolling arcade ski adventure in one file: `hourstone/index.html` (no build step). See README.md for the
full feature list (Basecamp hub, eras, medals, sketchbook, tricks, settings, saves, free ride).
New save fields must have defaults in `freshSave()`. Keep the flip reel honest: filler cards follow the real odds
and nothing is planted next to the stop (no near-miss teasing).

## Testing
`cd tools && npm install`, then `bash hourstone-regress.sh` (every feature test) and `node hourstone-bot.js`.
`node hourstone-shots.js [--mobile]` screenshots every screen. `tools/hs-fonts.js` serves the fonts from npm
(Google Fonts is blocked in the cloud sandbox).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- graphify-out/ is not committed: `.claude/graphify-start.sh` installs graphify and rebuilds the map at the start of every session. If `graphify` is missing, run that script.

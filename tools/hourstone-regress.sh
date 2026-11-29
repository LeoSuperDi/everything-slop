#!/usr/bin/env bash
# Runs every Hourstone feature test and reports exit codes and page errors. Screenshots go to $OUT (default /tmp).
# Usage: bash tools/hourstone-regress.sh   (add the bot for a full pass: node tools/hourstone-bot.js)
cd "$(dirname "$0")"; export OUT="${OUT:-/tmp}"; fail=0
for t in settings-look free-look onboard-test page-test peek-look pad-test reel-skip-test rotate-test milestone-test fail-assist-test hub-keys-test tricklist-look framegrab-look crash-tip-test nofail-test jump-test lip-test tips-reset-test; do
  r=$(timeout 200 node "$t.js" 2>&1); code=$?
  e=$(echo "$r" | grep -i "error" | grep -v "errors \[\]\|errors: \[\]" | head -1)
  [ $code -ne 0 ] || [ -n "$e" ] && fail=1
  echo "$t: exit $code ${e:+| $e}"
done
exit $fail

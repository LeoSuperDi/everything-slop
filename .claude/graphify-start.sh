#!/usr/bin/env bash
# Runs at the start of every Claude Code session: makes sure graphify is
# installed, then builds/refreshes the code map in graphify-out/ (AST only, no API cost).
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/..}" || exit 0
if ! command -v graphify >/dev/null 2>&1; then
  pip install -q --break-system-packages graphifyy >/dev/null 2>&1 \
    || pip install -q --user graphifyy >/dev/null 2>&1 \
    || pipx install graphifyy >/dev/null 2>&1
fi
command -v graphify >/dev/null 2>&1 || exit 0
graphify update . >/dev/null 2>&1
echo "graphify: code map ready in graphify-out/. Use graphify query/explain/path before reading files."
exit 0

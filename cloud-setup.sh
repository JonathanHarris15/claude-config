#!/bin/bash
# Setup script for Claude Code cloud environments (claude.ai/code).
# Load JonathanHarris15/claude-config (public) into ~/.claude for every session.
# Fails loudly: if the config can't be loaded, the session does not start.
#
# Copies on purpose instead of linking. settings.json and hooks/ stay out: their
# hooks assume ~/.claude is a git checkout, which it isn't here. board/ comes
# along when there is one: it holds each project's working notes, which the
# ticket skills obey.
set -euo pipefail
src=/tmp/claude-config
rm -rf "$src"
git clone -q --depth 1 https://github.com/JonathanHarris15/claude-config "$src" \
  || { echo "SETUP FAILED: could not clone JonathanHarris15/claude-config" >&2; exit 1; }
mkdir -p "$HOME/.claude/skills"
cp -r "$src/CLAUDE.md" "$src/agents" "$src/workflows" "$HOME/.claude/"
if [ -d "$src/board" ]; then cp -r "$src/board" "$HOME/.claude/"; fi
cp -r "$src/skills/." "$HOME/.claude/skills/"
for f in CLAUDE.md skills/tracker/SKILL.md skills/plan-ticket/SKILL.md; do
  [ -s "$HOME/.claude/$f" ] || { echo "SETUP FAILED: claude-config missing ~/.claude/$f" >&2; exit 1; }
done
echo "claude-config loaded ($(git -C "$src" rev-parse --short HEAD))"

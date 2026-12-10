#!/bin/bash
# Setup script for Claude Code cloud environments (claude.ai/code).
# Load JonathanHarris15/claude-config (public) into ~/.claude for every session.
# Fails loudly: if the config can't be loaded, the session does not start.
#
# Copies on purpose instead of linking. settings.json and hooks/ stay out: their
# hooks assume ~/.claude is a git checkout, which it isn't here.
set -euo pipefail
rm -rf /tmp/claude-config
git clone -q --depth 1 https://github.com/JonathanHarris15/claude-config /tmp/claude-config \
  || { echo "SETUP FAILED: could not clone JonathanHarris15/claude-config" >&2; exit 1; }
mkdir -p "$HOME/.claude/skills"
cp -r /tmp/claude-config/CLAUDE.md /tmp/claude-config/agents /tmp/claude-config/workflows "$HOME/.claude/"
cp -r /tmp/claude-config/skills/. "$HOME/.claude/skills/"
for f in CLAUDE.md skills/tracker/SKILL.md skills/plan-ticket/SKILL.md; do
  [ -s "$HOME/.claude/$f" ] || { echo "SETUP FAILED: claude-config missing ~/.claude/$f" >&2; exit 1; }
done
echo "claude-config loaded ($(git -C /tmp/claude-config rev-parse --short HEAD))"

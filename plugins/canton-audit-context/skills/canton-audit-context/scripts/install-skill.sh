#!/usr/bin/env sh
# Copy or link this skill into a directory an agent discovers skills from.
#   scripts/install-skill.sh <target-skills-dir> [--link]
# Known locations (check your agent's documentation for others):
#   Codex:       $REPO_ROOT/.agents/skills   or   $HOME/.agents/skills
#   Claude Code: $REPO_ROOT/.claude/skills   or   $HOME/.claude/skills   (or install the plugin instead)
# The directory name must stay 'canton-audit-context' to match the skill's name.
set -eu
[ $# -ge 1 ] || { echo "usage: $0 <target-skills-dir> [--link]" >&2; exit 2; }
SRC=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
DEST="$1/canton-audit-context"
mkdir -p "$1"
# Never replace the source with itself, or copy it into itself.
REAL_SRC=$(CDPATH= cd -- "$SRC" && pwd -P)
REAL_TARGET=$(CDPATH= cd -- "$1" && pwd -P)
case "$REAL_TARGET/" in "$REAL_SRC"/*) INSIDE=1 ;; *) INSIDE=0 ;; esac
if [ "$INSIDE" = 1 ] || { [ ! -L "$DEST" ] && [ "$DEST" -ef "$SRC" ]; }; then
  echo "error: $1 is where this skill already lives; choose another directory" >&2; exit 2
fi
if [ "${2:-}" = "--link" ]; then
  ln -sfn "$SRC" "$DEST"; echo "linked $DEST -> $SRC"
else
  rm -rf "$DEST"; cp -R "$SRC" "$DEST"; echo "copied to $DEST"
fi

#!/usr/bin/env bash
# Scaffold the mise and allagents setup into the git repo at $1 (default: cwd).
# Always refreshes the managed files; never overwrites the other files.
set -euo pipefail

templates="$(cd "$(dirname "${BASH_SOURCE[0]}")/../templates" && pwd)"
cd "${1:-.}"
cd "$(git rev-parse --show-toplevel)"
echo "Repo: $PWD"

mkdir -p .mise/tasks .allagents .claude

# The tasks need lib/plugins.js, so all three go together.
manage() {
  local src="$templates/$1" dest=".mise/$1"
  if cmp -s "$src" "$dest"; then
    echo "unchanged  $dest"
  elif [[ -e "$dest" ]] && ! grep -q 'Managed by /kit:init-repo' "$dest"; then
    echo "CONFLICT   $dest exists and is not managed; compare with $src"
  else
    mkdir -p "$(dirname "$dest")"
    install -m "$2" "$src" "$dest"
    echo "written    $dest"
  fi
}
manage lib/plugins.js 644
manage tasks/repo/setup 755
manage tasks/plugins/update 755

# Earlier versions wrote these tasks as .mise/tasks/setup and .mise/tasks/update.
for old in setup update; do
  dest=".mise/tasks/$old"
  if [[ -f "$dest" ]] && grep -q 'Managed by /kit:init-repo' "$dest"; then
    rm "$dest"
    echo "REMOVED    $dest is now a grouped task; update what still mentions it"
  fi
done

create() {
  if [[ -s "$2" ]]; then
    echo "MERGE      $2 exists; compare with $templates/$1"
  else
    cp "$templates/$1" "$2"
    echo "written    $2"
  fi
}
create mise.toml mise.toml
create workspace.yaml .allagents/workspace.yaml
create settings.json .claude/settings.json

touch .allagents/.gitignore
for line in sync-state.json mcp.json marketplaces.json; do
  grep -qxF "$line" .allagents/.gitignore || echo "$line" >>.allagents/.gitignore
done

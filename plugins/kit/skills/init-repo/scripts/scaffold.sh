#!/usr/bin/env bash
# Scaffold the mise and allagents setup into the git repo at $1 (default: cwd).
# Always refreshes the managed tasks; never overwrites the other files.
set -euo pipefail

templates="$(cd "$(dirname "${BASH_SOURCE[0]}")/../templates" && pwd)"
cd "${1:-.}"
cd "$(git rev-parse --show-toplevel)"
echo "Repo: $PWD"

mkdir -p .mise/tasks .allagents .claude

for task in repo/setup plugins/update; do
  dest=".mise/tasks/$task"
  if cmp -s "$templates/tasks/$task" "$dest"; then
    echo "unchanged  $dest"
  elif [[ -e "$dest" ]] && ! grep -q 'Managed by /kit:init-repo' "$dest"; then
    echo "CONFLICT   $dest exists and is not managed; compare with $templates/tasks/$task"
  else
    mkdir -p "$(dirname "$dest")"
    install -m 755 "$templates/tasks/$task" "$dest"
    echo "written    $dest"
  fi
done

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

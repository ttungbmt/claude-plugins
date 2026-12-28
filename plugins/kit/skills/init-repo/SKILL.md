---
name: init-repo
description: "Set up a repo with mise, allagents and agent skills, or refresh an earlier setup."
disable-model-invocation: true
argument-hint: "[what the project is, tools or plugins it needs]"
---

# Init repo

Give the current repo a reproducible setup: tools pinned by mise, plugins declared for allagents, and the `repo:setup` and `plugins:update` tasks. The script writes the fixed parts; you fit the rest to the project.

## 1. Explore

Read what exists: `mise.toml`, `.allagents/workspace.yaml`, `.claude/settings.json`, `.mise/tasks/`, language manifests, `git remote -v`, `AGENTS.md`, `README.md`, and `git status`. If this isn't a git repo, ask before running `git init`.

Done when you can name the project's languages, its issue tracker (or that it has none), and which setup files already exist.

## 2. Choose tools and plugins

Start from the defaults in [`templates/mise.toml`](templates/mise.toml) and [`templates/workspace.yaml`](templates/workspace.yaml). Add only what the user's request or the repo gives a reason for:

- **Python**: `python` and `uv`, `UV_PYTHON_PREFERENCE = "only-system"` under `[env]`, and `python.uv_venv_auto = true` under `[settings]`.
- **GitHub Issues**: `gh`.
- **Any other language or tool**: its mise entry, at the version the repo already asks for.
- **Plugins**: the ones the user names.

State the choice in a few lines and carry on. Ask only when the answer changes the files and neither the request nor the repo settles it.

## 3. Scaffold

```bash
bash "${CLAUDE_SKILL_DIR}/scripts/scaffold.sh"
```

Then act on its report:

- `MERGE`: the file was there first, so its plugins and tools are deliberate choices. Add only what the tasks need (`node`, `npm:allagents`, `lockfile = true`, a marketplace declaration for every plugin) and what step 2 chose, keeping every existing entry and comment.
- `REMOVED`: an earlier version of this skill wrote that task under a short name. Change every mention of `mise run setup` and `mise run update` in the repo to `mise run repo:setup` and `mise run plugins:update`.
- `CONFLICT`: show the user how their file differs from the template and ask whether to replace it. Move project-specific steps into a task of their own, named `<domain>:<verb>` (`.mise/tasks/<domain>/<verb>`), with a `#MISE description` and a `#USAGE long_about` like the templates have.

Edit `mise.toml` and `.allagents/workspace.yaml` to match step 2. Declare each new marketplace with `claude plugin marketplace add <owner/repo> --scope project`.

Done when no `MERGE`, `REMOVED` or `CONFLICT` line is left unhandled.

The two tasks read the plugin list through `.mise/lib/plugins.js`. If the repo has a task that checks its setup, have it print `node .mise/lib/plugins.js problems`.

## 4. Install and verify

```bash
mise trust && mise install && mise lock && mise run repo:setup
```

Done when all of these hold:

- `mise run repo:setup` exits 0.
- `claude plugin list --json` shows every plugin in `workspace.yaml` as enabled for this repo.
- `git status` shows only files you meant to add; `.allagents/marketplaces.json` is absent from it.

## 5. Hand over

Leave the changes uncommitted unless the user asked for a commit. Report the tools, plugins and files added, then the two steps only the user can take:

1. Run `/reload-plugins`.
2. Run `/mattpocock-skills:setup-matt-pocock-skills` to configure the issue tracker, triage labels and domain docs. Skip this if `docs/agents/` already exists.

# claude-plugins

A [Claude Code](https://code.claude.com) workspace with its tools managed by [mise](https://mise.jdx.dev) and its agent plugins managed by [allagents](https://github.com/allagentsdev/allagents). It is also the `ttungbmt` plugin marketplace.

## Marketplace

| Plugin | Source | What it adds |
| --- | --- | --- |
| `kit@ttungbmt` | [`plugins/kit`](plugins/kit) | `/kit:init-repo`: set up a repo with mise, allagents and agent skills |
| `matt-wip@ttungbmt` | [mattpocock/skills, `in-progress`](https://github.com/mattpocock/skills/tree/main/skills/in-progress) | Matt Pocock's in-progress (beta) skills, such as `/matt-wip:ea` |
| `playwright-cli@ttungbmt` | [microsoft/playwright-cli, `skills`](https://github.com/microsoft/playwright-cli/tree/main/skills) | Microsoft's skill for browser automation with `playwright-cli` |
| `mastery-of-mermaid@ttungbmt` | [flatrick/agent-skills, `mastery-of-mermaid`](https://github.com/flatrick/agent-skills/tree/main/mastery-of-mermaid) | Skill for writing and validating Mermaid diagrams |

`matt-wip` holds no copies: it points at the upstream directory, so skills Matt adds, renames or removes arrive with the next plugin update.

### Starting a project

Install `kit` once per machine, at user scope so it works in repos that have no setup yet:

```bash
claude plugin marketplace add ttungbmt/claude-plugins
claude plugin install kit@ttungbmt
```

Then, in any repo, tell Claude Code what the project is:

```
/kit:init-repo Python project, uses GitHub Issues
```

Run it again to refresh the `setup` and `update` tasks. To update the plugin itself, run `claude plugin update kit@ttungbmt`.

### Using matt-wip

```bash
claude plugin marketplace add ttungbmt/claude-plugins --scope project
claude plugin install matt-wip@ttungbmt --scope project
```

To update:

```bash
claude plugin marketplace update ttungbmt
claude plugin update matt-wip@ttungbmt --scope project
```

### Using playwright-cli

Like `matt-wip`, it points at the upstream directory. It holds only the skill, so also add the command to the repo's `mise.toml`:

```toml
"npm:@playwright/cli" = "latest"
```

Then install the plugin:

```bash
claude plugin marketplace add ttungbmt/claude-plugins --scope project
claude plugin install playwright-cli@ttungbmt --scope project
```

The skill follows upstream's main branch while `mise.lock` pins the command, so run `mise upgrade` when you update the plugin.

### Using mastery-of-mermaid

Like `matt-wip`, it points at the upstream directory, so each plugin update brings whatever is on upstream's main branch. It isn't pinned: allagents 1.30.1 rejects `sha` in a plugin source, and upstream has no tags. Upstream has no license, so don't copy its files here. To validate diagrams, the skill needs `mmdc`, so add it to the repo's `mise.toml`:

```toml
"npm:@mermaid-js/mermaid-cli" = "latest"
```

Then install the plugin:

```bash
claude plugin marketplace add ttungbmt/claude-plugins --scope project
claude plugin install mastery-of-mermaid@ttungbmt --scope project
```

## Setting up a new machine

Prerequisites: [mise](https://mise.jdx.dev/getting-started.html), git, and [Claude Code](https://code.claude.com) (`claude` on your `PATH`).

```bash
git clone https://github.com/ttungbmt/claude-plugins.git
cd claude-plugins
mise trust          # mise won't load the repo's config until it's trusted
mise install        # python, node, uv, gh, allagents at the versions in mise.lock
mise run repo:setup # register marketplaces at project scope, allagents update
```

`mise run repo:setup` is safe to run again.

## Plugins used in this repo

| Plugin | Source | What it adds |
| --- | --- | --- |
| `mattpocock-skills@mattpocock` | [mattpocock/skills](https://github.com/mattpocock/skills) | Engineering skills: TDD, specs and tickets, code review, debugging, and more |

To add a plugin:

1. Add it to `plugins` in `.allagents/workspace.yaml`.
2. If it comes from a new marketplace, run `claude plugin marketplace add <owner/repo> --scope project`.
3. Run `mise run repo:setup`, then start a new Claude Code session.
4. Commit the changes, including `.claude/settings.json`.

## Updating plugins

`mise run plugins:update` updates every plugin enabled in `.claude/settings.json` to its latest version. `mise run repo:setup` only installs missing plugins. Afterwards, run `/reload-plugins` in open Claude Code sessions.

## Updating tool versions

`mise.toml` holds version requests (`latest`, `lts`, `3.13`); `mise.lock` together with `.mise/locks/` pins the actual versions. To upgrade, run `mise upgrade`, then commit `mise.lock` and `.mise/locks/`.

## Layout

| Path | Purpose |
| --- | --- |
| `mise.toml`, `mise.lock`, `.mise/locks/` | Tool versions |
| `plugins/kit/` | The `kit` plugin, with its tests in `tests/`: `mise run repo:test` |
| `.mise/` | `repo:setup`, `plugins:update` and `lib/plugins.js` are symlinks to the templates in `plugins/kit/`; `repo:test` belongs to this repo |
| `.claude-plugin/marketplace.json` | The `ttungbmt` marketplace |
| `.allagents/workspace.yaml` | Declared plugins and clients |
| `.claude/settings.json` | Enabled plugins and marketplaces, written by `mise run repo:setup` |

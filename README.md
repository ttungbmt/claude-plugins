# claude-plugins

A [Claude Code](https://code.claude.com) workspace with its tools managed by [mise](https://mise.jdx.dev) and its agent plugins managed by [allagents](https://github.com/allagentsdev/allagents). It is also the `ttungbmt` plugin marketplace.

## Marketplace

| Plugin | Source | What it adds |
| --- | --- | --- |
| `matt-wip@ttungbmt` | [mattpocock/skills, `in-progress`](https://github.com/mattpocock/skills/tree/main/skills/in-progress) | Matt Pocock's in-progress (beta) skills, such as `/matt-wip:ea` |

`matt-wip` holds no copies: it points at the upstream directory, so skills Matt adds, renames or removes arrive with the next plugin update.

```bash
claude plugin marketplace add ttungbmt/claude-plugins --scope project
claude plugin install matt-wip@ttungbmt --scope project
```

To update:

```bash
claude plugin marketplace update ttungbmt
claude plugin update matt-wip@ttungbmt --scope project
```

## Setting up a new machine

Prerequisites: [mise](https://mise.jdx.dev/getting-started.html), git, and [Claude Code](https://code.claude.com) (`claude` on your `PATH`).

```bash
git clone https://github.com/ttungbmt/claude-plugins.git
cd claude-plugins
mise trust          # mise won't load the repo's config until it's trusted
mise install        # python, node, uv, gh, allagents at the versions in mise.lock
mise run setup      # register marketplaces at project scope, allagents update
```

`mise run setup` is safe to run again.

## Plugins used in this repo

| Plugin | Source | What it adds |
| --- | --- | --- |
| `mattpocock-skills@mattpocock` | [mattpocock/skills](https://github.com/mattpocock/skills) | Engineering skills: TDD, specs and tickets, code review, debugging, and more |

To add a plugin:

1. Add it to `plugins` in `.allagents/workspace.yaml`.
2. If it comes from a new marketplace, add that marketplace to `.mise/tasks/setup`.
3. Run `mise run setup`, then start a new Claude Code session.
4. Commit the changes, including `.claude/settings.json`.

## Updating plugins

`mise run update` updates every plugin enabled in `.claude/settings.json` to its latest version. `mise run setup` only installs missing plugins. Afterwards, run `/reload-plugins` in open Claude Code sessions.

## Updating tool versions

`mise.toml` holds version requests (`latest`, `lts`, `3.13`); `mise.lock` together with `.mise/locks/` pins the actual versions. To upgrade, run `mise upgrade`, then commit `mise.lock` and `.mise/locks/`.

## Layout

| Path | Purpose |
| --- | --- |
| `mise.toml`, `mise.lock`, `.mise/locks/` | Tool versions |
| `.mise/tasks/setup` | Bootstrap task |
| `.mise/tasks/update` | Plugin update task |
| `.claude-plugin/marketplace.json` | The `ttungbmt` marketplace |
| `.allagents/workspace.yaml` | Declared plugins and clients |
| `.claude/settings.json` | Enabled plugins and marketplaces, written by `mise run setup` |

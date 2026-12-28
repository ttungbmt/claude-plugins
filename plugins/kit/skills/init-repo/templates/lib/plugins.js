// Managed by /kit:init-repo (ttungbmt/claude-plugins); edit it there.
// The one place that reads which plugins this repo uses. Run it from the repo root:
//   node .mise/lib/plugins.js enabled        plugin ids Claude Code enables here, one per line
//   node .mise/lib/plugins.js marketplaces   "name source" per line; fails if a plugin needs an undeclared one
//   node .mise/lib/plugins.js problems       one line per problem, with its fix; nothing if all is well
// .allagents/workspace.yaml is the list people edit. `allagents update` copies it to .claude/settings.json.
const fs = require('fs');
const { execFileSync } = require('child_process');

const settings = JSON.parse(fs.readFileSync('.claude/settings.json', 'utf8'));
const inSettings = settings.enabledPlugins ?? {};
const enabled = Object.keys(inSettings).filter(id => inSettings[id]);
const marketplaces = Object.entries(settings.extraKnownMarketplaces ?? {})
  .map(([name, { source }]) => [name, source.repo ?? source.url ?? source.path]);

// Only list items shaped like plugin@marketplace, so this needs no YAML parser.
const declared = fs.readFileSync('.allagents/workspace.yaml', 'utf8').split(/\r?\n/)
  .map(line => line.match(/^\s*-\s*(?:source:\s*)?["']?([\w.-]+@[\w.-]+)["']?\s*(?:#.*)?$/)?.[1])
  .filter(Boolean);

const undeclaredMarketplaces = [...new Set(declared.map(id => id.split('@')[1]))]
  .filter(name => !marketplaces.some(([known]) => known === name))
  .map(name => `${name} is used in .allagents/workspace.yaml but not declared; run: claude plugin marketplace add <owner/repo> --scope project`);

function notInstalled() {
  const list = JSON.parse(execFileSync('claude', ['plugin', 'list', '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  const installed = list
    .filter(p => (!p.projectPath || p.projectPath === process.cwd()) && p.installPath && fs.existsSync(p.installPath))
    .map(p => p.id);
  return enabled.filter(id => !installed.includes(id));
}

const commands = {
  enabled: () => enabled,
  marketplaces() {
    if (undeclaredMarketplaces.length) {
      console.error(undeclaredMarketplaces.join('\n'));
      process.exit(1);
    }
    return marketplaces.map(pair => pair.join(' '));
  },
  problems: () => [
    ...undeclaredMarketplaces,
    // A plugin set to false in settings.json was turned off on purpose.
    ...declared.filter(id => !(id in inSettings))
      .map(id => `${id} is in .allagents/workspace.yaml but not in .claude/settings.json; run: mise run repo:setup`),
    ...enabled.filter(id => !declared.includes(id))
      .map(id => `${id} is enabled in .claude/settings.json but missing from .allagents/workspace.yaml; add it there`),
    ...notInstalled().map(id => `${id} is not installed; run: mise run repo:setup`),
  ],
};

const command = commands[process.argv[2]];
if (!command) {
  console.error(`Usage: node .mise/lib/plugins.js <${Object.keys(commands).join('|')}>`);
  process.exit(2);
}
const lines = command();
if (lines.length) console.log(lines.join('\n'));

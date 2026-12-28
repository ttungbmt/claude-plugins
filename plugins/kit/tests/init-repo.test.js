// Runs scaffold.sh, then the tasks it wrote, in throwaway repos. claude, allagents and uv are faked.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const skill = path.resolve(__dirname, '../skills/init-repo');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-')));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const bin = path.join(tmp, 'bin');
fs.mkdirSync(bin);
const fake = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
fake('allagents', 'echo "allagents $*" >> calls.log');
fake('uv', 'echo "uv $*" >> calls.log');
fake('claude', `if [[ "$*" == "plugin list --json" ]]; then cat installed.json; exit; fi
echo "claude $*" >> calls.log
if [[ "$*" == *broken* ]]; then exit 1; fi`);

let count = 0;
const repo = (files = {}) => {
  const dir = path.join(tmp, `repo-${++count}`);
  fs.mkdirSync(dir);
  spawnSync('git', ['init', '-q', dir]);
  for (const [file, body] of Object.entries(files)) write(dir, file, body);
  return dir;
};
const write = (dir, file, body) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), typeof body === 'string' ? body : JSON.stringify(body));
};
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');
const run = (dir, command, ...args) => {
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, MISE_PROJECT_ROOT: dir };
  return spawnSync(command, args, { cwd: dir, env, encoding: 'utf8' });
};
const scaffold = dir => {
  const { status, stdout, stderr } = run(dir, 'bash', path.join(skill, 'scripts/scaffold.sh'));
  assert.equal(status, 0, stderr);
  return stdout;
};
const calls = dir => (fs.existsSync(path.join(dir, 'calls.log')) ? read(dir, 'calls.log').trim().split('\n') : []);

const managed = ['.mise/tasks/repo/setup', '.mise/tasks/plugins/update', '.mise/lib/plugins.js'];
const source = name => ({ source: { source: 'github', repo: `owner/${name}` } });
// A scaffolded repo that declares `plugins` in workspace.yaml and enables `enabled` in settings.json.
const project = ({ plugins = ['one@alpha', 'two@beta'], enabled = plugins, marketplaces = ['alpha', 'beta'] } = {}) => {
  const dir = repo({
    '.allagents/workspace.yaml': `version: 2\nclients:\n  - claude:native\nplugins:\n  # - off@gone\n${plugins.map(p => `  - ${p} # why\n`).join('')}`,
    '.claude/settings.json': {
      enabledPlugins: Object.fromEntries(enabled.map(p => [p, true])),
      extraKnownMarketplaces: Object.fromEntries(marketplaces.map(m => [m, source(m)])),
    },
  });
  scaffold(dir);
  const installed = enabled.map(id => ({ id, projectPath: dir, installPath: dir }));
  write(dir, 'installed.json', installed);
  return dir;
};
const problems = dir => {
  const { status, stdout, stderr } = run(dir, 'node', '.mise/lib/plugins.js', 'problems');
  assert.equal(status, 0, stderr);
  return stdout.trim().split('\n').filter(Boolean);
};

test('scaffold: a new repo gets every file, and a second run changes nothing', () => {
  const dir = repo();
  scaffold(dir);
  for (const file of [...managed, 'mise.toml', '.allagents/workspace.yaml', '.claude/settings.json']) {
    assert.ok(fs.existsSync(path.join(dir, file)), file);
  }
  for (const file of managed.slice(0, 2)) fs.accessSync(path.join(dir, file), fs.constants.X_OK);
  const again = scaffold(dir);
  assert.equal(again.match(/^unchanged /gm).length, managed.length);
  assert.equal(again.match(/^MERGE /gm).length, 3);
  assert.doesNotMatch(again, /written|CONFLICT|REMOVED/);
});

test('scaffold: replaces its own tasks from before they were grouped', () => {
  const old = '#!/usr/bin/env bash\n# Managed by /kit:init-repo\n';
  const dir = repo({ '.mise/tasks/setup': old, '.mise/tasks/update': old });
  assert.equal(scaffold(dir).match(/^REMOVED /gm).length, 2);
  assert.deepEqual(fs.readdirSync(path.join(dir, '.mise/tasks')).sort(), ['plugins', 'repo']);
});

test("scaffold: never touches the repo's own files", () => {
  const own = { '.mise/tasks/setup': '# mine', '.mise/tasks/repo/setup': '# mine', 'mise.toml': '# mine' };
  const dir = repo(own);
  assert.match(scaffold(dir), /^CONFLICT +\.mise\/tasks\/repo\/setup/m);
  for (const [file, body] of Object.entries(own)) assert.equal(read(dir, file), body);
});

test('scaffold: refreshes an outdated managed file', () => {
  const dir = repo({ '.mise/tasks/repo/setup': '# Managed by /kit:init-repo\nold' });
  assert.match(scaffold(dir), /^written +\.mise\/tasks\/repo\/setup/m);
  assert.equal(read(dir, '.mise/tasks/repo/setup'), read(skill, 'templates/tasks/repo/setup'));
});

test('tasks say when to use them, their steps and what they change', () => {
  for (const task of ['repo/setup', 'plugins/update']) {
    const text = read(skill, `templates/tasks/${task}`);
    for (const part of ['#MISE description=', '#USAGE When:', '#USAGE Steps:', '#USAGE Changes:', '#USAGE Safe to run again:']) {
      assert.ok(text.includes(part), `${task}: ${part}`);
    }
  }
});

test('repo:setup registers every marketplace, then installs plugins', () => {
  const dir = project();
  const { status, stderr } = run(dir, '.mise/tasks/repo/setup');
  assert.equal(status, 0, stderr);
  assert.deepEqual(calls(dir), [
    'claude plugin marketplace add owner/alpha --scope project',
    'allagents plugin marketplace add owner/alpha --name alpha --scope project',
    'claude plugin marketplace add owner/beta --scope project',
    'allagents plugin marketplace add owner/beta --name beta --scope project',
    'allagents update',
  ]);
});

test('repo:setup creates the Python environment only for a Python project', () => {
  const dir = project();
  write(dir, 'pyproject.toml', '');
  run(dir, '.mise/tasks/repo/setup');
  assert.equal(calls(dir)[0], 'uv sync');
});

test('repo:setup stops before changing anything if a marketplace is undeclared', () => {
  const dir = project({ marketplaces: ['alpha'] });
  const { status, stderr } = run(dir, '.mise/tasks/repo/setup');
  assert.equal(status, 1);
  assert.match(stderr, /beta/);
  assert.deepEqual(calls(dir), []);
});

test('plugins:update refreshes each marketplace once and keeps going past a failure', () => {
  const dir = project({ plugins: ['one@alpha', 'broken@alpha', 'two@beta'] });
  const { status, stderr } = run(dir, '.mise/tasks/plugins/update');
  assert.equal(status, 1);
  assert.match(stderr, /Failed to update: broken@alpha/);
  assert.deepEqual(calls(dir), [
    'claude plugin marketplace update alpha',
    'claude plugin marketplace update beta',
    'claude plugin update one@alpha --scope project',
    'claude plugin update broken@alpha --scope project',
    'claude plugin update two@beta --scope project',
  ]);
});

test('plugins:update fails when no plugin is enabled', () => {
  assert.equal(run(project({ plugins: [] }), '.mise/tasks/plugins/update').status, 1);
});

test('plugin problems: none when both files agree and everything is installed', () => {
  assert.deepEqual(problems(project()), []);
});

test('plugin problems: the two files disagree', () => {
  const declared = problems(project({ enabled: ['one@alpha'] }));
  assert.equal(declared.length, 1);
  assert.match(declared[0], /^two@beta .*repo:setup/);
  const enabled = problems(project({ plugins: ['one@alpha'], enabled: ['one@alpha', 'two@beta'] }));
  assert.equal(enabled.length, 1);
  assert.match(enabled[0], /^two@beta .*workspace\.yaml/);
});

test('plugin problems: undeclared marketplaces and plugins not installed here', () => {
  assert.match(problems(project({ marketplaces: ['alpha'] })).join('\n'), /^beta .*marketplace add/m);
  const dir = project();
  write(dir, 'installed.json', [
    { id: 'one@alpha', projectPath: '/another/repo', installPath: dir },
    { id: 'two@beta', projectPath: dir, installPath: '/gone' },
  ]);
  assert.deepEqual(problems(dir).map(line => line.split(' ')[0]), ['one@alpha', 'two@beta']);
});

test('plugin problems: fails rather than reporting none when Claude Code gives no list', () => {
  const dir = project();
  write(dir, 'installed.json', 'not json');
  assert.notEqual(run(dir, 'node', '.mise/lib/plugins.js', 'problems').status, 0);
});

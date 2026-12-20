import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathExamples } from './path-examples.mjs';

const terminal = process.argv[2];
assert.ok(process.platform === 'win32' && ['cmd', 'powershell'].includes(terminal));
// Only change the user environment of an ephemeral GitHub-hosted Windows runner.
assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
const [cmd, ps, verify] = pathExamples('Windows');
const [locate, help] = verify.split(/\r?\n/);
const dir = join(process.env.USERPROFILE, '.local');
const cwd = mkdtempSync(join(tmpdir(), 'mmd-path-'));
const shell = (code, env = process.env) => execFileSync('powershell.exe',
  ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + code],
  { cwd, env, encoding: 'utf8' }).trim();
const readPath = scope => shell(`[Environment]::GetEnvironmentVariable('Path','${scope}')`);
// Check the raw registry value as well as the path a fresh shell will see.
const key = "$key = Get-Item 'HKCU:\\Environment'; ";
const stored = () => JSON.parse(shell(key + `
  if ($key.GetValueNames() -contains 'Path') {
    @{value=$key.GetValue('Path','','DoNotExpandEnvironmentNames');kind=$key.GetValueKind('Path').ToString()} | ConvertTo-Json -Compress
  } else { 'null' }`));
const old = stored();
const batch = join(cwd, 'set-mmd-path.cmd');
writeFileSync(batch, '@echo off\r\n' + cmd + '\r\n');
const runCmd = (line, env) => execFileSync('cmd.exe', ['/d','/c',line], { cwd, env, encoding: 'utf8' });
const entries = value => value.split(';').filter(Boolean).map(p => p.toLowerCase());
function seed(path) {
  if (path === null) {
    shell("Remove-ItemProperty 'HKCU:\\Environment' -Name Path -ErrorAction SilentlyContinue");
  } else {
    shell("Set-ItemProperty 'HKCU:\\Environment' -Name Path -Value $env:MMD_TEST_PATH -Type " + path.kind,
      { ...process.env, MMD_TEST_PATH: path.value });
  }
}

function applyExample() {
  if (terminal === 'cmd') runCmd('set-mmd-path.cmd', process.env);
  else shell(ps);
}

try {
  for (const baseline of [
    null,
    { value: join(cwd, 'existing directory'), kind: 'String' },
    { value: '%USERPROFILE%\\Tools With Spaces;%LOCALAPPDATA%\\Bin', kind: 'ExpandString' },
  ]) {
    seed(baseline);
    assert.deepEqual(stored(), baseline);
    const expected = [dir.toLowerCase(), ...entries(readPath('User'))];
    for (let n = 1; n <= 2; n++) {
      applyExample();
      assert.deepEqual(entries(readPath('User')), expected);
      if (baseline) assert.deepEqual(stored(), { kind: baseline.kind, value: dir + ';' + baseline.value });
    }
    console.log(baseline?.kind ?? 'No prior PATH', 'preserved after two runs');
  }
  const installed = readPath('User');
  const existing = { value: '%USERPROFILE%\\.local\\;%LOCALAPPDATA%\\Bin', kind: 'ExpandString' };
  seed(existing);
  applyExample();
  assert.deepEqual(stored(), existing, 'Already on PATH via a variable and a trailing slash');
  console.log('Existing equivalent entry left unchanged');

  // New processes inherit the runner's stale PATH unless we reload both stored scopes.
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  env.Path = [readPath('Machine'), installed, dirname(process.execPath)].join(';');
  for (const [name, run] of [['cmd', runCmd], ['powershell', shell]]) {
    const found = run(locate, env).trim().toLowerCase().split(/\r?\n/);
    assert.ok(found.includes(join(dir, 'mmd.cmd').toLowerCase()), found.join(', '));
    for (const command of [help, 'mmd.cmd --help']) {
      assert.match(run(command, env), /HyperStage MMD/);
      console.log(name, command, 'OK');
    }
    run(`mmd create ${name}.json --model 10 --motion dance`, env);
    assert.match(run(`mmd check ${name}.json`, env), /OK .* dance/);
    console.log(name, 'project round trip OK');
  }
} finally {
  seed(old);
  assert.deepEqual(stored(), old);
  rmSync(cwd, { recursive: true, force: true });
}

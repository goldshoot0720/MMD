import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const terminal = process.argv[2];
assert.ok(process.platform === 'win32' && ['cmd', 'powershell'].includes(terminal));
// Only change the user environment of an ephemeral GitHub-hosted Windows runner.
assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
const section = readFileSync('README.md', 'utf8').split('### Windows 永久設定 PATH')[1].split('\n### ')[0];
const blocks = [...section.matchAll(/```(?:bat|powershell)\r?\n([\s\S]*?)```/g)].map(m => m[1].trim());
assert.equal(blocks.length, 3);
const [cmd, ps, verify] = blocks;
const [locate, help] = verify.split(/\r?\n/);
const dir = join(process.env.USERPROFILE, '.local');
const cwd = mkdtempSync(join(tmpdir(), 'mmd-path-'));
const shell = (code, env = process.env) => execFileSync('powershell.exe',
  ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + code],
  { cwd, env, encoding: 'utf8' }).trim();
const readPath = scope => shell(`[Environment]::GetEnvironmentVariable('Path','${scope}')`);
const old = readPath('User');
const batch = join(cwd, 'set-mmd-path.cmd');
writeFileSync(batch, '@echo off\r\n' + cmd + '\r\n');
const runCmd = (line, env) => execFileSync('cmd.exe', ['/d','/c',line], { cwd, env, encoding: 'utf8' });
const entries = value => value.split(';').filter(Boolean).map(p => p.toLowerCase());
const setPath = value => shell("[Environment]::SetEnvironmentVariable('Path', $env:MMD_TEST_PATH, 'User')",
  { ...process.env, MMD_TEST_PATH: value });
assert.ok(!entries(old).includes(dir.toLowerCase()), 'Runner already has the MMD prefix');
try {
  // Exercise preservation even on machines without a pre-existing user PATH.
  const baseline = [old, join(cwd, 'existing directory')].filter(Boolean).join(';');
  setPath(baseline);
  const expected = [dir.toLowerCase(), ...entries(baseline)];
  for (let n = 1; n <= 2; n++) {
    if (terminal === 'cmd') runCmd('set-mmd-path.cmd', process.env);
    else shell(ps);
    assert.deepEqual(entries(readPath('User')), expected);
    console.log('Pass', n, 'preserved prior entries with exactly one MMD prefix');
  }
  // New processes inherit the runner's stale PATH unless we reload both stored scopes.
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  env.Path = [readPath('Machine'), readPath('User'), dirname(process.execPath)].join(';');
  for (const [name, run] of [['cmd', runCmd], ['powershell', shell]]) {
    const found = run(locate, env).trim().toLowerCase().split(/\r?\n/);
    assert.ok(found.includes(join(dir, 'mmd.cmd').toLowerCase()), found.join(', '));
    for (const command of [help, 'mmd.cmd --help']) {
      assert.match(run(command, env), /HyperStage MMD/);
      console.log(name, command, 'OK');
    }
  }
} finally {
  setPath(old);
  rmSync(cwd, { recursive: true, force: true });
}

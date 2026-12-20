import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathExamples } from './path-examples.mjs';

assert.equal(process.platform, 'darwin');
const [zsh, bash, verify] = pathExamples('macOS');
const pkg = JSON.parse(readFileSync('cli/package.json', 'utf8'));
const tarball = resolve('cli', pkg.name + '-' + pkg.version + '.tgz');
const home = mkdtempSync(join(tmpdir(), 'MMD 測試 '));
const prefix = join(home, '.local');
// Start every shell independently, without the developer's HOME, PATH or ZDOTDIR.
const env = { HOME: home, PATH: dirname(process.execPath) + ':/usr/bin:/bin:/usr/sbin:/sbin', TERM: 'dumb' };
const options = { cwd: home, env, encoding: 'utf8' };

try {
  execFileSync('npm', ['install', '-g', '--prefix', prefix, '--ignore-scripts', '--offline', '--no-audit', '--no-fund', tarball], options);
  for (const [shell, setup, profile, existing] of [
    ['/bin/zsh', zsh, '.zshrc', false],
    ['/bin/zsh', zsh, '.zshrc', true],
    ['/bin/bash', bash, '.bash_profile', false],
    ['/bin/bash', bash, '.bash_profile', true],
    ['/bin/bash', bash, '.bash_login', true],
    ['/bin/bash', bash, '.profile', true],
  ]) {
    const file = join(home, profile);
    const original = 'export MMD_TEST_MARKER=retained'; // No final newline.
    if (existing) writeFileSync(file, original);
    execFileSync(shell, ['-ec', setup], options);
    const first = readFileSync(file, 'utf8');
    if (existing) assert.ok(first.startsWith(original));
    execFileSync(shell, ['-ec', setup], options);
    assert.equal(readFileSync(file, 'utf8'), first, 'Duplicate setup changed ' + profile);

    const check = existing ? 'test "$MMD_TEST_MARKER" = retained || exit 1\n' : '';
    const output = execFileSync(shell, ['-lic', check + verify], options);
    assert.ok(output.split('\n').includes(join(prefix, 'bin', 'mmd')), output);
    assert.match(output, /HyperStage MMD/);
    console.log(profile, existing ? 'existing' : 'new', 'OK');
    rmSync(file);
  }
} finally {
  rmSync(home, { recursive: true, force: true });
}

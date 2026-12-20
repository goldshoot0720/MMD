import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../mmd.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
function tempFile(t) {
  const dir = mkdtempSync(join(tmpdir(), 'mmd-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, '舞台 demo.json');
}

test('CLI lists models and songs and rejects unknown commands', () => {
  assert.match(run('models').stdout, /10 FBX 鋒兄/);
  assert.match(run('list').stdout, /s024-en/);
  assert.equal(run('play', 'invalid').status, 1);
  assert.equal(run('unknown').status, 1);
});

test('CLI creates sorted keyframes, checks BOM JSON and protects existing files', t => {
  const file = tempFile(t);
  const result = run('create', file, '--model', '10', '--motion', 'dance', '--theme', 'blue',
    '--key', '12,180,2,1.8', '--key', '0,-180,0,0.4');
  assert.equal(result.status, 0, result.stderr);
  const data = readFileSync(file, 'utf8');
  assert.deepEqual(JSON.parse(data).keys.map(k => k.time), [0,12]);
  assert.equal(run('create', file).status, 1);
  assert.equal(readFileSync(file, 'utf8'), data);
  writeFileSync(file, '\uFEFF' + data);
  assert.match(run('check', file).stdout, /OK 鋒兄 dance blue 關鍵影格 2/);
  writeFileSync(file, '{}');
  assert.equal(run('check', file).status, 1);
});

test('invalid options leave no output', t => {
  const file = tempFile(t);
  for (const args of [['--model','99'], ['--key','1,,0,1'], ['--key','13,0,0,1'],
    ['--key','1,0,0,1','--key','1.01,0,0,1'], ['--theme','bad'], ['--unknown']]) {
    assert.equal(run('create', file, ...args).status, 1);
    assert.equal(existsSync(file), false);
  }
});

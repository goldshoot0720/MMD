import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

const exe = resolve(process.argv[2]);
const cwd = mkdtempSync(resolve(tmpdir(), 'mmd-test-'));
const options = { cwd, encoding: 'utf8', env: { ...process.env, PATH: '', BROWSER: 'none' } };
const run = (...args) => execFileSync(exe, args, options);
let child;
try {
  assert.match(run('models'), /10 FBX 鋒兄/);
  const name = '舞台 demo.json';
  run('create', name, '--model', '10', '--motion', 'dance', '--key', '1,-90,0,1');
  assert.match(run('check', name), /OK 鋒兄 dance/);
  child = spawn(exe, ['studio'], { ...options, stdio: ['ignore','pipe','inherit'], timeout: 30000 });
  const lines = createInterface({ input: child.stdout });
  const { value } = await lines[Symbol.asyncIterator]().next();
  const url = value.split(' ')[0];
  const page = await (await fetch(url)).text();
  assert.match(page, /HyperStage/);
  for (const [,path] of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const res = await fetch(new URL(path, url));
    assert.equal(res.status, 200, path);
    if (path.endsWith('.js')) assert.match(res.headers.get('content-type'), /javascript/);
    await res.arrayBuffer();
  }
  for (const path of ['/audio/wedding.mp3','/models/fbx/fengbro-pose.fbx']) {
    const res = await fetch(new URL(path, url), { headers: { Range: 'bytes=2-15' } });
    assert.equal(res.status, 206, path);
    assert.equal((await res.arrayBuffer()).byteLength, 14);
  }
  console.log('Standalone CLI and embedded studio passed');
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise(resolve => child.once('close', resolve));
    child.kill();
    await exited;
  }
  rmSync(cwd, { recursive: true, force: true, maxRetries: 4 });
}

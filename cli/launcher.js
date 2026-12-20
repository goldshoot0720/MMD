#!/usr/bin/env node
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

async function studio() {
  const { version } = JSON.parse(await readFile(new URL('package.json', import.meta.url)));
  const win = process.platform === 'win32';
  const platform = win ? 'Windows-x64' : 'macOS-' + process.arch;
  if (!win && process.platform !== 'darwin') throw new Error('studio 支援 macOS 與 Windows。');
  const name = 'MMD-CLI-' + platform + '.zip';
  const sums = await readFile(new URL('SHA256SUMS.txt', import.meta.url), 'utf8');
  const expected = sums.split(/\r?\n/).find(line => line.endsWith('  ' + name))?.slice(0,64);
  if (!expected) throw new Error('找不到符合此架構的發行檔。');
  const root = join(homedir(), '.cache', 'hyperstage-mmd', version, platform);
  const exe = win ? 'mmd.exe' : 'mmd';
  const path = join(root, exe);
  if (!existsSync(path)) {
    await mkdir(root, { recursive: true });
    const dir = await mkdtemp(join(root, 'download-'));
    try {
      console.error('下載並驗證 ' + name + ' …');
      const url = 'https://github.com/goldshoot0720/MMD/releases/download/cli-v' + version + '/' + name;
      const response = await fetch(url);
      if (!response.ok) throw new Error('GitHub HTTP ' + response.status);
      const zip = join(dir, name);
      const hash = createHash('sha256');
      await pipeline(response.body, async function* (stream) {
        for await (const chunk of stream) { hash.update(chunk); yield chunk; }
      }, createWriteStream(zip));
      if (hash.digest('hex') !== expected) throw new Error('SHA-256 驗證失敗');
      if (win) execFileSync(join(process.env.SystemRoot,'System32','tar.exe'), ['-xf',name,exe], { cwd: dir });
      else execFileSync('/usr/bin/unzip', ['-q',name,exe], { cwd: dir });
      await chmod(join(dir, exe), 0o755);
      await rename(join(dir, exe), path);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  const result = spawnSync(path, ['studio'], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

if (process.argv[2] === 'studio' && process.argv.length === 3) {
  studio().catch(error => { console.error(error.message); process.exitCode = 1; });
} else {
  await import('./mmd.js');
}

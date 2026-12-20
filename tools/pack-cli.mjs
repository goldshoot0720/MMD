import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const stage = 'dist-bin/npm';
mkdirSync(stage + '/src', { recursive: true });
for (const file of ['package.json','launcher.js','SHA256SUMS.txt']) {
  copyFileSync('cli/' + file, stage + '/' + file);
}
for (const file of ['src/project.js','src/catalog.js']) copyFileSync(file, stage + '/' + file);
const source = readFileSync('mmd.js', 'utf8')
  .replace("'node mmd.js'", "'mmd'")
  .replace('（需要 npm ci）', '（首次使用會下載獨立版）');
writeFileSync(stage + '/mmd.js', source);
execFileSync('npm', ['pack', './' + stage, '--pack-destination', 'cli', '--ignore-scripts'], { stdio: 'inherit' });

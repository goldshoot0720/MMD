import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Run the published commands themselves so a documentation edit is tested too.
export function pathExamples(platform) {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const heading = platform === 'macOS' ? 'macOS 終端機永久設定 PATH' : 'Windows 永久設定 PATH';
  const section = readme.split('### ' + heading)[1]?.split('\n### ')[0];
  assert.ok(section, 'Missing README section: ' + heading);
  const blocks = [...section.matchAll(/```(?:sh|bat|powershell)\r?\n([\s\S]*?)```/g)].map(m => m[1].trim());
  assert.equal(blocks.length, 3, 'Expected two setup examples and a verification block');
  return blocks;
}

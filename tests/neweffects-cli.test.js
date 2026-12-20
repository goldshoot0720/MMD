import { playbackTime, currentCue } from "../src/cli-lyrics.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { newEffectsVersions } from '../src/new-effects-data.js';

const cli = fileURLToPath(new URL('../neweffects.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', env: { ...process.env, PATH: '' }
});

test('CLI lists all local versions', () => {
  const result = run('list');
  assert.equal(result.status, 0);
  for (const song of newEffectsVersions) {
    assert.ok(result.stdout.split(/\s+/).includes(song.id));
    assert.ok(existsSync(new URL('../public' + song.audio, import.meta.url)));
  }
});

test('CLI rejects unknown IDs before starting a player', () => {
  const result = run('play', 'unknown');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ID 無效/);
});

test('ffplay clock follows cue boundaries and gaps', () => {
  const { cues } = newEffectsVersions.find(song => song.id === 's024');
  assert.equal(playbackTime('  nan M-A: 0.000'), null);
  assert.equal(currentCue(cues, playbackTime(' -0.01 M-A: 0.000')), cues[0]);
  assert.equal(currentCue(cues, playbackTime('  5.98 M-A: 0.000')), undefined);
  assert.equal(currentCue(cues, playbackTime(' 16.74 M-A: 0.000')), cues[1]);
  assert.equal(currentCue(cues, playbackTime(' 21.54 M-A: 0.000')), cues[2]);
});

import { playbackTime, currentCue } from './src/cli-lyrics.js';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { newEffectsVersions as songs } from './src/new-effects-data.js';
import { effectsSongs } from './src/effects-songs.js';

const titles = new Map(effectsSongs.map(song => [song.id, song.title]));
titles.set('wedding', '最瞎結婚理由');

function describe(song) {
  return `PV ${String(song.pvNumber).padStart(2, '0')}  ${titles.get(song.baseId)}（${song.languageLabel}）`;
}

function list() {
  for (const song of songs.filter(s => s.language === 'zh')) {
    const ids = songs.filter(s => s.baseId === song.baseId).map(s => s.id);
    console.log(describe(song).replace('（中文）', ''), ' · ', ids.join('  '));
  }
}

function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(n => String(n).padStart(2, '0')).join(':');
}

async function play(song) {
  const path = fileURLToPath(new URL('./public' + song.audio, import.meta.url));
  const player = spawn('ffplay', [
    '-nodisp', '-autoexit', '-vn', '-sync', 'audio', '-stats', '-loglevel', 'error', path
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const stop = () => player.kill();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  const closed = new Promise(resolve => {
    player.on('error', error => resolve({ error }));
    player.on('close', code => resolve({ code }));
  });
  console.log('NewEffects ·', describe(song), clock(song.duration), ' · Ctrl+C 停止');
  let previous = null, diagnostic = '', received = false;
  try {
    // ffplay refreshes its audio clock on stderr using carriage returns.
    for await (const line of createInterface({ input: player.stderr })) {
      const time = playbackTime(line);
      if (time === null) {
        if (line.trim() && !line.includes('aq=')) diagnostic = line.trim();
        continue;
      }
      received = true;
      const cue = currentCue(song.cues, time);
      if (cue === previous) continue;
      previous = cue;
      const label = cue?.text ?? (time < song.cues[0].time ? '前奏' :
        time >= song.cues.at(-1).end ? '尾奏' : '♪');
      console.log(`[${clock(time)}] ${label}`);
    }
    const { error, code } = await closed;
    if (player.killed) return;
    if (error?.code === 'ENOENT') throw new Error('找不到 ffplay，請安裝含 ffplay 的 FFmpeg 並加入 PATH。');
    if (error) throw error;
    if (code !== 0 || !received) throw new Error(diagnostic || '無法讀取播放進度，請檢查 ffplay 與音訊裝置。');
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}

const [command, id, ...extra] = process.argv.slice(2);
if (!id && (!command || ['--help', '-h', 'list'].includes(command))) {
  console.log('NewEffects · node neweffects.js play <ID>  |  node neweffects.js list');
  console.log('中文 / 英文 / 日文 / 粵文');
  list();
} else {
  const song = songs.find(s => s.id === id);
  if (command !== 'play' || !song || extra.length) {
    console.error('指令或歌曲 ID 無效。請執行 node neweffects.js list');
    process.exitCode = 1;
  } else {
    try {
      await play(song);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}

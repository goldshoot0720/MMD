#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { models, modelById } from './src/catalog.js';
import { DEFAULT_POSE, MOTIONS, PALETTES, SPEEDS, KEY_SNAP, validProject } from './src/project.js';

const standalone = typeof Bun !== 'undefined' && Bun.embeddedFiles.length > 0;
const cli = standalone ? (process.platform === 'win32' ? 'mmd.exe' : './mmd') : 'node mmd.js';
const help = `HyperStage MMD · ${cli}
  models                         列出角色 ID
  create FILE.json [選項]        建立 12 秒舞台，不覆寫檔案
  check FILE.json                驗證並顯示舞台摘要
  studio                         開啟本機 3D 編輯器${standalone ? '' : '（需要 npm ci）'}

  --model ID                     預設 1
  --motion ${MOTIONS.join('|')}
  --theme ${Object.keys(PALETTES).join('|')}
  --speed ${SPEEDS.join('|')}
  --light 30..200
  --key "秒,朝向,高度,大小"      可重複，範圍 0..12,-180..180,0..2,0.4..1.8`;

function keyframe(value) {
  const fields = value.split(',');
  if (fields.length !== 4 || fields.some(x => !x.trim())) {
    throw new Error('--key 格式應為 "秒,朝向,高度,大小"');
  }
  const [time, rotation, height, scale] = fields.map(Number);
  return { time, rotation, height, scale };
}

function create(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: {
      model: { type: 'string' }, motion: { type: 'string' }, theme: { type: 'string' },
      speed: { type: 'string' }, light: { type: 'string' },
      key: { type: 'string', multiple: true, default: [] }
    }
  });
  if (positionals.length !== 1 || !/\.json$/i.test(positionals[0])) {
    throw new Error('請指定一個 .json 輸出檔名');
  }
  const keys = values.key.map(keyframe).sort((a,b) => a.time - b.time);
  if (keys.some((k,i) => i && k.time - keys[i-1].time < KEY_SNAP)) {
    throw new Error('關鍵影格間隔須至少 0.02 秒');
  }
  const project = {
    version: 1, model: Number(values.model ?? 1), base: DEFAULT_POSE,
    motion: values.motion ?? 'still', theme: values.theme ?? 'violet',
    keys, time: 0, light: Number(values.light ?? 100), speed: Number(values.speed ?? 1),
    loop: true, grid: true, orbit: false, camera: [0, 2.4, 7.8], target: [0, 1.35, 0]
  };
  if (!validProject(project)) throw new Error(`模型或舞台參數無效，請查看 ${cli} --help`);
  return writeFile(positionals[0], JSON.stringify(project, null, 2) + '\n', { flag: 'wx' });
}

async function main(command = 'help', ...args) {
  if (command === 'create') {
    await create(args);
    console.log('已建立舞台專案');
    return;
  }
  if (command === 'check' && args.length === 1) {
    const p = JSON.parse((await readFile(args[0], 'utf8')).replace(/^\uFEFF/, ''));
    if (!validProject(p)) throw new Error('無效的 HyperStage 專案');
    console.log('OK', modelById(p.model).name, p.motion, p.theme, '關鍵影格', p.keys.length);
    return;
  }
  if (!args.length) {
    if (['help','--help','-h'].includes(command)) return console.log(help);
    if (command === 'models') {
      for (const m of models) console.log(m.id, m.format, m.name);
      return;
    }
    if (command === 'studio') {
      if (standalone) {
        const { studio } = await import('./src/embedded-studio.js');
        return studio();
      }
      const { createServer } = await import('vite');
      const server = await createServer({
        root: import.meta.dirname, server: { host: '127.0.0.1', open: '/v2.html' }
      });
      await server.listen();
      server.printUrls();
      return;
    }
  }
  throw new Error(`指令或參數錯誤，請查看 ${cli} --help`);
}

try {
  await main(...process.argv.slice(2));
} catch (error) {
  console.error(error.code === 'EEXIST' ? '檔案已存在，請改用其他檔名' : error.message);
  process.exitCode = 1;
}

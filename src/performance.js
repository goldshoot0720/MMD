import * as THREE from 'three';
import { coupleCue, applyCouples } from './couples.js';
import { createDancer } from './dance.js';
import { timedCue } from './lrc.js';
import { models, modelById, loadAsset, instantiateAsset } from './models.js';
import { cueAt, chapterTime, actorPose } from './song-data.js';
import { songs, songGroups, songById } from './songs.js';
import { overlayFraming, placeCastLabels, showDistance, subtitleTilt, fogRange, orbitCeiling, targetHeight } from './framing.js';
import {
  $, formatClock, loadPrefs, savePrefs,
  fullscreenSupported, isFullscreen, toggleFullscreen, keepAwake,
} from './ui.js';
import { icon } from './studio-icons.js';

const coverHue = number => (number - 1) * 47;

// ===========================================================================
// Constants
// ===========================================================================
const SEEK_STEP = 5;              // seconds for ← / →
const RESTART_LINE_AFTER = 1.5;   // "previous line" restarts the current one after this long
const CONFETTI_COUNT = 150;
const HEART_COUNT = 8;
const MAX_PERFORMER_COUNT = Math.max(...songs.map(s => s.cast.length));
const LYRIC_SCROLL_PAUSE = 4000;  // ms to leave the lyric list alone after the user scrolls it

const COUPLE_MODES = [
  { value: 'auto', label: '隨劇情牽手／抱抱' },
  { value: 'hold', label: '兩對牽手' },
  { value: 'hug', label: '兩對抱抱' },
  { value: 'dance', label: '各自跳舞' },
];

const STORY_PROPS = {
  jackpot: '✦ 今彩 539 · 中頭獎啦！ ✦',
  wedding: '♡ DOUBLE HAPPINESS ♡',
  dance: '♡ 愛情 × 運氣 ＝ 甜蜜 ♡',
};

// ===========================================================================
// createPerformance
// ===========================================================================
export function createPerformance({ scene, camera, controls, actor, stage, ring, setTheme, onEnter, onExit, toast }) {
  const prefs = loadPrefs();

  // The current song. Everything song-specific is read through these bindings,
  // which selectSong() swaps together.
  let song = songById(new URLSearchParams(location.search).get('song')) || songById(prefs.song) || songs[0];
  let { chapters, lyrics, cues: originalCues } = song;
  const introLabel = () => (originalCues[0].time > 0.05 ? `${originalCues[0].time.toFixed(2)} 秒前奏` : '無前奏');

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const performers = [];
  const dancers = [];
  const mixers = [];
  const resources = new Map();      // model id -> Promise<asset>
  const loadProgress = new Map();   // model id -> 0..1

  const show = {
    active: false,
    ready: false,          // all performers are on stage
    failed: false,         // the last cast load failed
    playing: false,
    pending: false,        // waiting for audio.play() to resolve
    time: 0,
    duration: song.defaultDuration,
    synced: true,          // lyrics follow the bundled LRC timestamps
    audioURL: null,
    audioReady: false,
    audioName: song.title,
    castRequest: 0,
    lastCue: -2,
    lastChapter: -2,
    autoplay: false,       // Initial preview is silent until the listener starts it.
    autoBlocked: false,    // the browser refused to start audio without a click
    ended: false,          // reached the end with loop off
    lastUserScroll: 0,
    prior: null,           // editor camera / stage state to restore on exit
    lastClock: '',
    lastDanceStatus: '',
    lastCoupleStatus: '',
    lastProp: null,
  };

  // A hidden <video> plays the MP3: Chrome allows muted autoplay for video but not for <audio>,
  // which the autoplay fallback in play() relies on.
  const audio = document.createElement('video');
  audio.playsInline = true;
  audio.preload = 'auto';
  audio.id = 'performance-audio';
  audio.hidden = true;
  audio.volume = clampNumber(prefs.volume, 0, 1, 1);
  audio.muted = Boolean(prefs.muted);
  document.body.append(audio);

  // -------------------------------------------------------------------------
  // Markup
  // -------------------------------------------------------------------------
  // Cast choices are remembered per song; the wedding song also accepts the older single-song pref.
  function savedCast(target) {
    let saved = prefs.casts?.[target.id] ?? (target.id === 'wedding' ? prefs.cast : null);
    // Upgrade the former jackpot cast saved by earlier visits, including its four-person version.
    if (target.id.startsWith('s102') && prefs.castRevisions?.[target.id] !== 1 && Array.isArray(saved) && saved[3] === 5) {
      saved = saved.map((id, i) => i === 3 ? target.defaultCast[3] : id);
    }
    return Array.isArray(saved) && saved.length >= 4 && saved.length <= target.cast.length && saved.every(id => modelById(id))
      ? [...saved, ...target.defaultCast.slice(saved.length)]
      : target.defaultCast;
  }

  function savedBpm(target) {
    const saved = prefs.bpms?.[target.id] ?? (target.id === 'wedding' ? prefs.bpm : undefined);
    return clampNumber(saved ?? target.bpm, 60, 200, target.bpm);
  }

  const entry = document.createElement('button');
  entry.id = 'performance-entry';
  entry.className = 'primary';
  entry.textContent = '♫ 歌詞演出';
  entry.title = '開啟歌詞劇場';
  $('header').insertBefore(entry, $('#save'));

  const headerExit = document.createElement('button');
  headerExit.id = 'show-exit-header';
  headerExit.className = 'theatre-only';
  headerExit.innerHTML = `${icon('edit')}編輯器`;
  headerExit.title = '返回編輯器';
  $('header').insertBefore(headerExit, $('#shot'));

  const panelToggle = document.createElement('button');
  panelToggle.className = 'theatre-only';
  panelToggle.id = 'panel-toggle';
  panelToggle.setAttribute('aria-controls', 'theatre-sidebar');
  panelToggle.innerHTML = `${icon('panel')}<span>選歌</span>`;
  $('.brand').after(panelToggle);
  panelToggle.insertAdjacentHTML('afterend', '<span class="theatre-only theatre-title">歌詞劇場</span>');

  const ui = document.createElement('dialog');
  ui.className = 'performance-panel';
  ui.id = 'theatre-sidebar';
  ui.setAttribute('aria-label', '歌詞劇場控制');
  ui.innerHTML = `
    <div class="show-heading">
      <div class="sleeve"></div>
      <div class="sleeve-tools">
        <button id="show-songs" title="選擇歌曲 (S)">${icon('song')}選歌</button>
        <button id="close-sidebar" aria-label="收合側欄">${icon('close')}</button>
      </div>
      <h2 id="show-song-title"></h2>
      <p id="show-song-subtitle"></p>
    </div>
    <div class="versions" aria-label="歌曲語言" role="group"></div>
    <div class="panel-views" aria-label="演出面板" role="group">
      <button data-view-panel="show-chapters" aria-pressed="true">${icon('chapters')}章節</button>
      <button data-view-panel="lyric-list" aria-pressed="false">${icon('lyrics')}歌詞</button>
      <button data-view-panel="show-settings" aria-pressed="false">${icon('sliders')}設定</button>
    </div>
    <nav class="show-chapters" id="show-chapters" aria-label="演出章節"></nav>
    <div id="lyric-list" hidden></div>
    <div id="show-settings" hidden>
      <details class="panel-group" open>
        <summary>雙人互動</summary>
        <p class="pair-names" id="pair-names"></p>
        <label class="toggle-row">互動模式
          <select id="couple-mode">
            ${COUPLE_MODES.map(m => `<option value="${m.value}">${m.label}</option>`).join('')}
          </select>
        </label>
        <p id="couple-status" class="status-line" role="status"></p>
      </details>

      <details class="panel-group" open>
        <summary>舞蹈編排</summary>
        <label class="toggle-row">骨架舞蹈<input id="dance-enabled" type="checkbox" checked></label>
        <label class="toggle-row">節奏 BPM
          <span class="stepper">
            <button type="button" data-bpm-step="-5" aria-label="BPM 減 5">−</button>
            <input id="dance-bpm" type="number" min="60" max="200" value="120" inputmode="numeric">
            <button type="button" data-bpm-step="5" aria-label="BPM 加 5">＋</button>
          </span>
        </label>
        <label class="toggle-row" for="dance-intensity">動作幅度 <output id="dance-intensity-value">85%</output></label>
        <input aria-label="動作幅度" id="dance-intensity" type="range" min="0.3" max="1" step="0.05" value="0.85">
        <p id="dance-status" class="status-line" role="status">準備骨架…</p>
        <p class="hint">原創循環編舞 · 預設為各曲分析的 BPM，可自行調整。無骨架模型僅呈現走位。</p>
      </details>

      <details class="panel-group">
        <summary>角色分配</summary>
        <div class="cast-map">
          ${Array.from({ length: MAX_PERFORMER_COUNT }, (_, i) => `
            <label><span data-cast-name="${i}"></span>
              <select data-cast="${i}">
                ${models.map(m => `<option value="${m.id}">${m.name} · ${m.format}</option>`).join('')}
              </select>
            </label>`).join('')}
        </div>
        <button id="reset-cast" class="subtle">↺ 恢復預設角色</button>
      </details>

      <details class="panel-group">
        <summary>音樂與鏡頭</summary>
        <div class="show-note"></div>
        <p id="audio-status" class="status-line">正在載入原曲…</p>
        <button id="song-audio" class="wide dashed">＋ 匯入歌曲音檔</button>
        <input id="audio-file" type="file" accept="audio/*" hidden>
        <div class="button-row">
          <button id="restore-song">↺ 載入原曲與 LRC</button>
          <button id="remove-audio" hidden>移除音檔</button>
        </div>
        <label class="toggle-row">分鏡鏡頭<input id="cinematic" type="checkbox" checked></label>
        <p class="hint">取消分鏡鏡頭即可自行拖曳、縮放視角。</p>
      </details>

      <details class="panel-group">
        <summary>鍵盤快捷鍵</summary>
        <dl class="shortcuts">
          <dt>Space</dt><dd>播放／暫停</dd>
          <dt>← →</dt><dd>倒退／快轉 ${SEEK_STEP} 秒</dd>
          <dt>↑ ↓</dt><dd>上一句／下一句</dd>
          <dt>[ ]</dt><dd>上一幕／下一幕</dd>
          <dt>Home</dt><dd>回到開頭</dd>
          <dt>M</dt><dd>靜音</dd>
          <dt>F</dt><dd>全螢幕</dd>
          <dt>L</dt><dd>單曲循環</dd>
          <dt>C</dt><dd>分鏡鏡頭</dd>
          <dt>S</dt><dd>選擇歌曲</dd>
          <dt>N P</dt><dd>下一首／上一首</dd>
          <dt>Esc</dt><dd>關閉選歌／返回編輯器</dd>
        </dl>
      </details>
    </div>
    <a id="show-pv" class="show-pv" href="./" target="_blank" rel="noopener">${icon('video')}觀看本曲 PV ${icon('arrow')}</a>`;
  $('.workspace').before(ui);

  $('#grid').insertAdjacentHTML('beforebegin', `
    <button class="theatre-only tool" id="full-songs" aria-label="選擇歌曲" title="選擇歌曲 (S)">${icon('song')}<span>選歌</span></button>
    <button class="theatre-only tool" id="show-names" aria-pressed="true" title="顯示角色名稱" aria-label="顯示角色名稱">${icon('names')}<span>角色名稱</span></button>`);
  const overlay = document.createElement('div');
  overlay.className = 'show-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="chapter-badge">${icon('wave')}<span id="chapter-title"></span></div>
    <div id="cast-labels"></div>
    <div id="story-prop"></div>
    <div class="subtitle">
      <small id="line-count"></small>
      <div id="current-lyric"><span></span></div>
      <p id="next-lyric"></p>
    </div>
    <div id="start-card" role="dialog" aria-label="開始演出">
      <div class="start-inner">
        <strong class="start-title" id="start-title"></strong>
        <button id="start-play" class="start-button" disabled>
          <span class="start-icon" aria-hidden="true">${icon('play')}</span>
          <span id="start-label">準備角色中…</span>
        </button>
        <div class="start-progress" aria-hidden="true"><i id="start-bar"></i></div>
        <p id="start-detail">載入 4 位角色與原曲</p>
        <button id="start-songs" class="start-songs">選擇歌曲</button>
        <p class="start-keys">Space 播放 · ← → 快轉 · S 選歌 · F 全螢幕</p>
      </div>
    </div>
    <div id="seek-flash" aria-hidden="true"></div>`;
  $('#viewport').append(overlay);

  const songMenu = document.createElement('dialog');
  songMenu.id = 'song-menu';
  songMenu.setAttribute('aria-labelledby', 'song-menu-title');
  songMenu.innerHTML = `
    <div class="song-menu-head">
      <h2 id="song-menu-title">選擇歌曲</h2>
      <button id="song-menu-close" aria-label="關閉選歌" title="關閉 (Esc)">${icon('close')}</button>
    </div>
    <div class="song-grid">
      ${songGroups.map(group => `
        <article class="song-card">
          <div class="sleeve" style="--hue:${coverHue(group.number)}deg"></div>
          <small>PV ${String(group.number).padStart(2, '0')}</small>
          <strong>${group.title}</strong>
          <div class="song-languages">${group.variants.map(s => `<button class="language-option" data-song="${s.id}" aria-label="${s.title} · ${s.languageLabel}">${s.languageLabel}</button>`).join('')}</div>
        </article>`).join('')}
    </div>`;
  $('.workspace').append(songMenu);

  const transport = document.createElement('div');
  transport.className = 'show-transport';
  transport.hidden = true;
  transport.innerHTML = `
    <div class="show-timeline">
      <span id="show-clock">00:00</span>
      <div class="seek-track">
        <input id="show-scrub" type="range" min="0" max="${show.duration}" step="0.01" value="0" aria-label="歌詞演出時間軸">
        <div class="show-markers" id="show-markers"></div>
      </div>
      <span id="show-duration"></span>
    </div>
    <div class="show-controls">
      <div class="volume">
        <button id="show-mute" aria-label="靜音" title="靜音 (M)"></button>
        <input id="show-volume" type="range" min="0" max="1" step="0.05" value="1" aria-label="音量">
      </div>
      <div class="playback">
        <button id="show-prev-song" aria-label="上一首" title="上一首 (P)">${icon('next')}</button>
        <button id="show-prev" aria-label="上一句" title="上一句 (↑)">${icon('skip')}</button>
        <button id="show-play" aria-label="播放演出" disabled title="播放／暫停 (Space)">${icon('play')}</button>
        <button id="show-next" aria-label="下一句" title="下一句 (↓)">${icon('skip')}</button>
        <button id="show-next-song" aria-label="下一首" title="下一首 (N)">${icon('next')}</button>
      </div>
      <div class="display-tools">
        <label class="show-loop" title="單曲循環 (L)"><input id="show-loop" type="checkbox" aria-label="單曲循環">${icon('repeat')}</label>
        <button id="show-captions" aria-pressed="true" aria-label="顯示字幕" title="顯示字幕">${icon('captions')}</button>
        <button id="show-fullscreen" aria-label="全螢幕" title="全螢幕 (F)">${icon('full')}</button>
      </div>
    </div>`;
  $('.workspace').append(transport);

  // Cached elements.
  const el = {
    play: $('#show-play'),
    prev: $('#show-prev'),
    next: $('#show-next'),
    clock: $('#show-clock'),
    scrub: $('#show-scrub'),
    loop: $('#show-loop'),
    mute: $('#show-mute'),
    volume: $('#show-volume'),
    fullscreen: $('#show-fullscreen'),
    markers: $('#show-markers'),
    chapterTitle: $('#chapter-title'),
    chapterBadge: overlay.querySelector('.chapter-badge'),
    viewportBar: $('.viewport-bar'),
    castLabels: $('#cast-labels'),
    storyProp: $('#story-prop'),
    subtitle: overlay.querySelector('.subtitle'),
    currentLyric: $('#current-lyric'),
    nextLyric: $('#next-lyric'),
    lineCount: $('#line-count'),
    lyricList: $('#lyric-list'),
    coupleMode: $('#couple-mode'),
    coupleStatus: $('#couple-status'),
    danceEnabled: $('#dance-enabled'),
    danceBpm: $('#dance-bpm'),
    danceIntensity: $('#dance-intensity'),
    danceIntensityValue: $('#dance-intensity-value'),
    danceStatus: $('#dance-status'),
    cinematic: $('#cinematic'),
    audioStatus: $('#audio-status'),
    removeAudio: $('#remove-audio'),
    note: ui.querySelector('.show-note'),
    startCard: $('#start-card'),
    startPlay: $('#start-play'),
    startLabel: $('#start-label'),
    startBar: $('#start-bar'),
    startDetail: $('#start-detail'),
    seekFlash: $('#seek-flash'),
    viewport: $('#viewport'),
    projectTitle: $('#project-title'),
    versions: $('.versions'),
    duration: $('#show-duration'),
    songTitle: $('#show-song-title'),
    pv: $('#show-pv'),
    songSubtitle: $('#show-song-subtitle'),
    startTitle: $('#start-title'),
    chapters: $('#show-chapters'),
    songMenu,
    pairNames: $('#pair-names'),
  };
  const castSelects = Array.from(ui.querySelectorAll('[data-cast]'));
  const castNameNodes = Array.from(ui.querySelectorAll('[data-cast-name]'));
  let chapterButtons = [];
  let lineButtons = [];
  let markerButtons = [];
  let labels = [];

  // Restore saved preferences into the controls.
  if (COUPLE_MODES.some(m => m.value === prefs.coupleMode)) el.coupleMode.value = prefs.coupleMode;
  if (typeof prefs.danceEnabled === 'boolean') el.danceEnabled.checked = prefs.danceEnabled;
  el.danceIntensity.value = clampNumber(prefs.intensity, 0.3, 1, 0.85);
  if (typeof prefs.cinematic === 'boolean') el.cinematic.checked = prefs.cinematic;
  if (typeof prefs.loop === 'boolean') el.loop.checked = prefs.loop;
  el.volume.value = audio.volume;
  updateIntensityLabel();
  updateMuteButton();
  if (!fullscreenSupported()) el.fullscreen.hidden = true;

  // Fill every song-specific part of the panel, overlay and timeline.
  function renderSong() {
    const names = song.cast.map(({ name }) => name);
    const group = songGroups.find(g => g.id === song.baseId);
    el.versions.innerHTML = group.variants.map(s =>
      `<button data-song="${s.id}" aria-pressed="${s.id === song.id}">${s.languageLabel}</button>`).join('');
    el.songMenu.querySelectorAll('[data-song]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.song === song.id));
    });
    ui.style.setProperty('--hue', `${coverHue(song.pvNumber)}deg`);
    el.songTitle.textContent = song.baseTitle;
    el.songSubtitle.textContent = song.subtitle.replace(` · ${song.languageLabel}版`, '');
    el.pv.href = `./?song=${song.id}`;
    el.startTitle.textContent = song.title;
    if (show.active && el.projectTitle) el.projectTitle.textContent = `${song.title} · 歌詞劇場`;

    el.chapters.innerHTML = ['前奏', ...chapters.map(c => c.title)].map((name, i) => `
      <button data-chapter="${i - 1}" title="跳到 ${name}">
        <small>${String(i).padStart(2, '0')}</small>${icon('wave')}<span>${name}</span><time></time>
      </button>`).join('');
    el.lyricList.innerHTML = lyrics
      .map((l, i) => `<button data-line="${i}"><small>${String(i + 1).padStart(2, '0')}</small>${l.text}</button>`)
      .join('');
    el.markers.innerHTML = `<button data-jump="-1" class="intro-segment">前奏</button>`
      + chapters.map((c, i) => `<button data-jump="${i}" title="${c.title}">${c.title.split(' · ')[0]}</button>`).join('');
    chapterButtons = Array.from(el.chapters.querySelectorAll('[data-chapter]'));
    lineButtons = Array.from(el.lyricList.querySelectorAll('[data-line]'));
    markerButtons = Array.from(el.markers.querySelectorAll('[data-jump]'));

    el.pairNames.innerHTML = song.couples
      ? `${names[0]} ♡ ${names[1]}<br>${names[2]} ♡ ${names[3]}`
      : `本曲無固定配對<br>可選「兩對牽手／抱抱」：${names[0]} × ${names[1]}、${names[2]} × ${names[3]}`;
    castNameNodes.forEach((node, i) => { node.textContent = names[i] ?? ''; });
    const ids = savedCast(song);
    castSelects.forEach((select, i) => {
      select.closest('label').hidden = i >= ids.length;
      select.disabled = i >= ids.length;
      select.value = ids[i] ?? '';
    });

    el.castLabels.replaceChildren();
    labels = names.map(name => {
      const label = document.createElement('span');
      label.textContent = name;
      el.castLabels.append(label);
      return label;
    });
    el.danceBpm.value = savedBpm(song);
  }
  renderSong();

  // -------------------------------------------------------------------------
  // Stage props: confetti, wedding arch, floating hearts
  // -------------------------------------------------------------------------
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const confettiPositions = new Float32Array(CONFETTI_COUNT * 3);
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confettiPositions[i * 3] = Math.sin(i * 23.17) * 5;
    confettiPositions[i * 3 + 2] = Math.cos(i * 11.3) * 3;
  }
  const confettiGeometry = new THREE.BufferGeometry();
  confettiGeometry.setAttribute('position', new THREE.BufferAttribute(confettiPositions, 3));
  const confetti = new THREE.Points(confettiGeometry, new THREE.PointsMaterial({ color: 0xffd278, size: 0.045 }));
  group.add(confetti);

  const arch = new THREE.Group();
  const archMaterial = new THREE.MeshStandardMaterial({ color: 0xf5b7d9, metalness: 0.5, roughness: 0.3 });
  for (const x of [-1.6, 1.6]) {
    const curve = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.045, 12, 80, Math.PI), archMaterial);
    curve.position.set(x, 1.5, -0.8);
    arch.add(curve);
  }
  for (const x of [-2.9, -0.3, 0.3, 2.9]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 12), archMaterial);
    pillar.position.set(x, 0.75, -0.8);
    arch.add(pillar);
  }
  group.add(arch);

  const hearts = new THREE.Group();
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, 0);
  heartShape.bezierCurveTo(-0.7, 0.45, -0.5, 0.95, 0, 0.6);
  heartShape.bezierCurveTo(0.5, 0.95, 0.7, 0.45, 0, 0);
  const heartGeometry = new THREE.ShapeGeometry(heartShape);
  const heartMaterial = new THREE.MeshBasicMaterial({ color: 0xff86b6, side: THREE.DoubleSide });
  for (let i = 0; i < HEART_COUNT; i++) {
    const heart = new THREE.Mesh(heartGeometry, heartMaterial);
    heart.scale.setScalar(0.35);
    hearts.add(heart);
  }
  group.add(hearts);

  // -------------------------------------------------------------------------
  // Small helpers
  // -------------------------------------------------------------------------
  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function lineStart(index) {
    if (index < 0) return 0;
    return show.synced ? originalCues[index].time : (index / lyrics.length) * show.duration;
  }

  function chapterStart(chapter) {
    if (chapter < 0) return 0;
    return show.synced
      ? originalCues[lyrics.findIndex(l => l.chapter === chapter)].time
      : chapterTime(chapter, show.duration, song);
  }

  function chapterEnd(chapter) {
    return chapter + 1 < chapters.length ? chapterStart(chapter + 1) : show.duration;
  }

  function currentCue(time = show.time) {
    return show.synced
      ? timedCue(time, show.duration, originalCues, lyrics, chapters, song.title)
      : cueAt(time, show.duration, song);
  }

  function flash(text) {
    el.seekFlash.textContent = text;
    el.seekFlash.classList.remove('show');
    void el.seekFlash.offsetWidth; // restart the CSS animation
    el.seekFlash.classList.add('show');
  }

  // -------------------------------------------------------------------------
  // Start card and play buttons
  // -------------------------------------------------------------------------
  function castProgress() {
    const ids = castSelects.slice(0, song.cast.length).map(s => Number(s.value));
    const unique = [...new Set(ids)];
    const done = unique.filter(id => (loadProgress.get(id) ?? 0) >= 1).length;
    const fraction = unique.reduce((sum, id) => sum + (loadProgress.get(id) ?? 0), 0) / unique.length;
    return { done, total: unique.length, fraction };
  }

  function refreshStartCard() {
    const audioLoading = Boolean(show.audioURL) && !show.audioReady;
    const visible = show.active && (!show.ready || show.failed || (!show.playing && (show.autoBlocked || show.ended)));
    el.startCard.hidden = !visible;
    el.startCard.classList.toggle('loading', !show.ready && !show.failed);
    el.startCard.classList.toggle('failed', show.failed);

    if (show.failed) {
      el.startPlay.disabled = false;
      setText(el.startLabel, '重新載入角色');
      setText(el.startDetail, '角色載入失敗，請檢查網路或更換角色分配');
      el.startBar.style.width = '0%';
      return;
    }
    if (!show.ready) {
      const { done, total, fraction } = castProgress();
      el.startPlay.disabled = true;
      setText(el.startLabel, `準備角色中… ${Math.round(fraction * 100)}%`);
      setText(el.startDetail, `已就緒 ${done}/${total} 位角色${audioLoading ? ' · 音樂載入中' : ''}`);
      el.startBar.style.width = `${Math.round(fraction * 100)}%`;
      return;
    }
    el.startPlay.disabled = false;
    el.startBar.style.width = '100%';
    if (show.ended) {
      setText(el.startLabel, '再看一次');
      setText(el.startDetail, song.ending ?? `演出結束 · ${song.tagline}`);
    } else if (show.autoBlocked) {
      setText(el.startLabel, '播放演出');
      setText(el.startDetail, '瀏覽器需要點一下才能播放音樂');
    } else {
      setText(el.startLabel, '播放演出');
      setText(el.startDetail, audioLoading ? '音樂載入中，載入完成後自動播放' : `${formatClock(show.duration)} · ${lyrics.length} 句歌詞 · ${chapters.length} 幕`);
    }
  }

  function refreshPlayButton() {
    el.play.disabled = !show.ready;
    el.play.classList.toggle('is-playing', show.playing);
    el.play.innerHTML = icon(show.playing ? 'pause' : 'play');
    el.play.setAttribute('aria-label', show.playing ? '暫停演出' : '播放演出');
    document.body.classList.toggle('show-playing', show.active && show.playing);
    refreshStartCard();
    updateMediaSession();
  }

  // -------------------------------------------------------------------------
  // Transport
  // -------------------------------------------------------------------------
  function pause() {
    show.playing = false;
    audio.pause();
    keepAwake(false);
    refreshPlayButton();
  }

  // Called whenever the cast or the music finishes loading; plays once both are ready.
  function maybeAutoplay() {
    const audioOk = !show.audioURL || show.audioReady;
    if (!show.autoplay || !show.active || !show.ready || show.failed || show.playing || show.pending || !audioOk) return;
    show.autoplay = false;
    play({ auto: true });
  }

  async function playMuted() {
    audio.muted = true;
    try {
      await audio.play();
    } catch {
      audio.muted = false;
      return false;
    }
    updateMuteButton();
    toast('🔇 已靜音自動播放 · 點一下任意處開啟聲音', { duration: 6000 });
    const unmute = event => {
      document.removeEventListener('pointerdown', unmute, true);
      document.removeEventListener('keydown', unmute, true);
      // The mute button toggles by itself; anywhere else restores the sound here.
      if (event.target.closest?.('#show-mute') || event.key === 'm' || event.key === 'M' || !audio.muted) return;
      audio.muted = false;
      updateMuteButton();
      flash('🔊 已開啟聲音');
    };
    document.addEventListener('pointerdown', unmute, true);
    document.addEventListener('keydown', unmute, true);
    return true;
  }

  async function play({ auto = false } = {}) {
    show.autoplay = false;
    if (show.failed) {
      assignCast({ autoplay: true });
      return;
    }
    if (!show.ready || show.pending) return;
    if (show.audioURL && !show.audioReady) {
      show.autoplay = true;
      toast('音檔載入完成後將開始播放');
      return;
    }
    if (show.time >= show.duration - 0.05) seek(0);

    if (show.audioURL) {
      show.pending = true;
      try {
        audio.currentTime = show.time;
        await audio.play();
      } catch {
        // Browsers refuse sound before the first click but allow muted playback:
        // start muted and turn the sound on at the first interaction.
        if (!(auto && !audio.muted && await playMuted())) {
          show.pending = false;
          if (auto) {
            show.autoBlocked = true;
            refreshStartCard();
          } else {
            toast('音檔無法播放，請再按一次播放或換一個音檔');
          }
          return;
        }
      }
      show.pending = false;
      if (!show.active) {
        audio.pause();
        return;
      }
    }
    show.playing = true;
    show.autoBlocked = false;
    show.ended = false;
    keepAwake(true);
    refreshPlayButton();
  }

  function togglePlay() {
    if (show.playing) pause();
    else play();
  }

  function seek(value) {
    show.time = Math.max(0, Math.min(show.duration, value));
    if (show.audioURL && Number.isFinite(audio.duration)) audio.currentTime = Math.min(show.time, audio.duration);
    show.lastCue = -2;
    if (show.ended && show.time < show.duration - 0.05) show.ended = false;
    update(0);
    refreshStartCard();
    updateMediaPosition();
  }

  function seekBy(seconds) {
    seek(show.time + seconds);
    flash(`${seconds > 0 ? '⏩ +' : '⏪ '}${seconds} 秒`);
  }

  function previousLine() {
    const cue = currentCue();
    const start = lineStart(cue.index);
    if (cue.index >= 0 && show.time - start > RESTART_LINE_AFTER) seek(start);
    else seek(lineStart(Math.max(-1, cue.index - 1)));
    flash('⏪ 上一句');
  }

  function nextLine() {
    const cue = currentCue();
    if (cue.index + 1 < lyrics.length) {
      seek(lineStart(cue.index + 1));
      flash('⏩ 下一句');
    }
  }

  function previousChapter() {
    const cue = currentCue();
    const start = chapterStart(cue.chapter);
    const target = cue.chapter >= 0 && show.time - start > RESTART_LINE_AFTER ? cue.chapter : cue.chapter - 1;
    seek(chapterStart(Math.max(-1, target)));
    flash(target >= 0 ? chapters[Math.max(0, target)].title : '前奏');
  }

  function nextChapter() {
    const cue = currentCue();
    if (cue.chapter + 1 < chapters.length) {
      seek(chapterStart(cue.chapter + 1));
      flash(chapters[cue.chapter + 1].title);
    }
  }

  function setLoop(value) {
    el.loop.checked = value;
    savePrefs({ loop: value });
  }

  function setVolume(value) {
    audio.volume = clampNumber(value, 0, 1, 1);
    if (audio.volume > 0 && audio.muted) audio.muted = false;
    el.volume.value = audio.volume;
    updateMuteButton();
    savePrefs({ volume: audio.volume, muted: audio.muted });
  }

  function toggleMute() {
    audio.muted = !audio.muted;
    updateMuteButton();
    savePrefs({ muted: audio.muted });
    flash(audio.muted ? '🔇 靜音' : '🔊 取消靜音');
  }

  function updateMuteButton() {
    const silent = audio.muted || audio.volume === 0;
    el.mute.innerHTML = icon(silent ? 'mute' : 'volume');
    el.mute.title = silent ? '取消靜音 (M)' : '靜音 (M)';
    el.mute.setAttribute('aria-label', silent ? '取消靜音' : '靜音');
    el.volume.style.setProperty('--progress', `${(audio.muted ? 0 : audio.volume) * 100}%`);
  }

  function updateIntensityLabel() {
    el.danceIntensityValue.textContent = `${Math.round(Number(el.danceIntensity.value) * 100)}%`;
  }

  // Chapter segments under the scrubber are sized by real chapter length.
  function layoutMarkers() {
    const introEnd = chapterStart(0);
    el.duration.textContent = formatClock(show.duration);
    chapterButtons.forEach(button => {
      const i = Number(button.dataset.chapter);
      button.hidden = i === -1 && introEnd <= 0.01;
      button.querySelector('time').textContent = formatClock(chapterStart(i));
    });
    markerButtons.forEach(button => {
      const chapter = Number(button.dataset.jump);
      const length = chapter < 0 ? introEnd : chapterEnd(chapter) - chapterStart(chapter);
      button.style.flexGrow = String(Math.max(0, length));
      button.hidden = length <= 0.01;
    });
  }

  // -------------------------------------------------------------------------
  // Media Session: lock screen, headset and keyboard media keys
  // -------------------------------------------------------------------------
  function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const handlers = {
      play: () => play(),
      pause: () => pause(),
      seekbackward: () => seekBy(-SEEK_STEP),
      seekforward: () => seekBy(SEEK_STEP),
      previoustrack: () => stepSong(-1),
      nexttrack: () => stepSong(1),
      seekto: details => seek(details.seekTime ?? show.time),
    };
    for (const [action, handler] of Object.entries(handlers)) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this browser.
      }
    }
  }

  function updateMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      if (show.active && typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: song.title,
          artist: 'HyperStage 歌詞劇場',
          album: song.subtitle,
        });
      }
      navigator.mediaSession.playbackState = show.playing ? 'playing' : 'paused';
    } catch {
      // Ignore.
    }
    updateMediaPosition();
  }

  function updateMediaPosition() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: show.duration,
        playbackRate: 1,
        position: Math.min(show.time, show.duration),
      });
    } catch {
      // Ignore.
    }
  }

  // -------------------------------------------------------------------------
  // Cast loading
  // -------------------------------------------------------------------------
  function requestAsset(id) {
    if (!resources.has(id)) {
      const model = modelById(id);
      loadProgress.set(id, 0);
      const promise = loadAsset(model.url, model.format, fraction => {
        loadProgress.set(id, Math.min(0.99, fraction));
        refreshStartCard();
      })
        .then(asset => {
          loadProgress.set(id, 1);
          refreshStartCard();
          return asset;
        })
        .catch(error => {
          resources.delete(id);
          loadProgress.delete(id);
          throw error;
        });
      resources.set(id, promise);
    }
    return resources.get(id);
  }

  async function assignCast({ autoplay = show.playing } = {}) {
    const ticket = ++show.castRequest;
    pause();
    show.autoplay = autoplay;
    show.ready = false;
    show.failed = false;
    refreshPlayButton();

    const ids = castSelects.slice(0, song.cast.length).map(select => Number(select.value));
    prefs.casts = { ...prefs.casts, [song.id]: ids };
    prefs.castRevisions = { ...prefs.castRevisions, [song.id]: 1 };
    savePrefs({ casts: prefs.casts, castRevisions: prefs.castRevisions });

    try {
      const assets = await Promise.all(ids.map(requestAsset));
      if (ticket !== show.castRequest) return;

      mixers.forEach(mixer => mixer?.stopAllAction());
      mixers.length = 0;
      dancers.length = 0;

      while (performers.length > assets.length) group.remove(performers.pop());
      while (performers.length < assets.length) {
        const performer = new THREE.Group();
        group.add(performer);
        performers.push(performer);
      }

      performers.forEach((performer, i) => {
        performer.clear();
        const model = instantiateAsset(assets[i]);
        performer.add(model);
        dancers.push(createDancer(model, { style: ids[i] === 12 ? song.cast[i].danceStyle : undefined }));
        const mixer = assets[i].animations.length ? new THREE.AnimationMixer(model) : null;
        for (const clip of assets[i].animations) mixer.clipAction(clip).play();
        mixers.push(mixer);
      });

      show.ready = true;
      refreshPlayButton();
      update(0);
      maybeAutoplay();
    } catch (error) {
      if (ticket !== show.castRequest) return;
      show.failed = true;
      refreshPlayButton();
      toast('角色載入失敗，請重新選擇角色', { tone: 'error' });
      console.error(error);
    }
  }

  function init() {
    for (let i = 0; i < song.cast.length; i++) {
      const performer = new THREE.Group();
      group.add(performer);
      performers.push(performer);
    }
    setupMediaSession();
    loadAudio(song.audio, song.title, true);
    layoutMarkers();
    assignCast({ autoplay: false });
  }

  // -------------------------------------------------------------------------
  // Audio
  // -------------------------------------------------------------------------
  function releaseAudioURL() {
    if (show.audioURL?.startsWith('blob:')) URL.revokeObjectURL(show.audioURL);
  }

  function loadAudio(url, name, useLrc) {
    pause();
    releaseAudioURL();
    show.audioReady = false;
    show.synced = useLrc;
    show.audioURL = url;
    show.audioName = name;
    el.audioStatus.textContent = '讀取音檔中…';
    refreshStartCard();

    audio.onloadedmetadata = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
        removeAudio();
        toast('無法讀取音檔長度', { tone: 'error' });
        return;
      }
      show.audioReady = true;
      show.duration = audio.duration;
      el.scrub.max = show.duration;
      el.audioStatus.textContent = `${name} · ${formatClock(show.duration)}${show.synced ? ' · LRC 逐句同步' : ' · 等分字幕時間'}`;
      el.note.textContent = show.synced
        ? `原曲 MP3 × LRC 同步演出 · ${introLabel()} · ${lyrics.length} 句字幕`
        : '自訂音檔 · 字幕依曲長平均分配，未套用原曲 LRC';
      el.removeAudio.hidden = false;
      layoutMarkers();
      seek(0);
      if (!useLrc) toast(`已載入 ${name}`);
      maybeAutoplay();
    };
    audio.onerror = () => {
      removeAudio();
      toast('音檔載入失敗，可按「載入原曲與 LRC」重試', { tone: 'error' });
    };
    audio.src = url;
    audio.load();
  }

  function removeAudio() {
    pause();
    audio.onloadedmetadata = null;
    audio.onerror = null;
    audio.removeAttribute('src');
    audio.load();
    releaseAudioURL();
    show.audioURL = null;
    show.audioReady = false;
    show.synced = false;
    show.duration = song.defaultDuration;
    el.scrub.max = show.duration;
    el.audioStatus.textContent = '無音檔 · 靜音預演';
    el.note.textContent = '靜音預演 · 每句 4 秒';
    el.removeAudio.hidden = true;
    layoutMarkers();
    seek(0);
    maybeAutoplay();
  }

  // -------------------------------------------------------------------------
  // Song switching
  // -------------------------------------------------------------------------
  function selectSong(id) {
    const next = songById(id);
    if (!next) return;
    if (next === song) {
      if (!show.ready && !show.failed) show.autoplay = true;
      else if (!show.playing) play();
      return;
    }
    pause();
    show.ready = false;
    song = next;
    ({ chapters, lyrics, cues: originalCues } = song);
    savePrefs({ song: song.id });
    show.time = 0;
    show.duration = song.defaultDuration;
    el.scrub.max = show.duration;
    show.synced = true;
    updateClock();
    show.autoBlocked = false;
    show.ended = false;
    show.lastChapter = -2;
    show.lastCue = -2;
    show.lastProp = null;
    renderSong();
    layoutMarkers();
    dancers.forEach(dancer => dancer.reset());
    loadAudio(song.audio, song.title, true);
    assignCast({ autoplay: true });
  }

  // A docked panel uses the grid. Narrow screens use the same controls in a modal drawer.
  const narrow = matchMedia('(max-width: 800px), (max-height: 510px)');
  let docked = true;
  function setPanel(open) {
    if (ui.open) ui.close();
    if (open) {
      if (narrow.matches) ui.showModal();
      else ui.setAttribute('open', '');
    }
    panelToggle.setAttribute('aria-expanded', String(open));
    panelToggle.title = open ? '收合側欄' : '開啟側欄';
    panelToggle.setAttribute('aria-label', panelToggle.title);
    if (open) followLyric();
  }
  panelToggle.addEventListener('click', () => {
    if (!narrow.matches) docked = !ui.open;
    setPanel(!ui.open);
  });
  narrow.addEventListener('change', () => {
    if (show.active) setPanel(!narrow.matches && docked);
  });
  function closeDrawer() {
    if (narrow.matches && ui.open) setPanel(false);
  }
  $('#close-sidebar').addEventListener('click', closeDrawer);
  ui.addEventListener('cancel', event => {
    event.preventDefault();
    closeDrawer();
  });
  ui.addEventListener('click', event => {
    if (event.target === ui && event.clientX > ui.getBoundingClientRect().right) closeDrawer();
  });

  const viewButtons = ui.querySelectorAll('[data-view-panel]');
  viewButtons.forEach(button => button.addEventListener('click', () => {
    for (const view of viewButtons) {
      const panel = document.getElementById(view.dataset.viewPanel);
      view.setAttribute('aria-pressed', String(button === view));
      panel.hidden = button !== view;
    }
    followLyric();
  }));
  for (const [control, target] of [['#show-captions', el.subtitle], ['#show-names', el.castLabels]]) {
    const button = $(control);
    button.addEventListener('click', () => {
      target.hidden = !target.hidden;
      button.setAttribute('aria-pressed', String(!target.hidden));
    });
  }

  function openSongMenu() {
    if (el.songMenu.open) return;
    el.songMenu.showModal();
    el.songMenu.querySelector('[aria-pressed="true"]').focus();
  }

  function closeSongMenu() {
    el.songMenu.close();
  }

  function stepSong(delta) {
    const index = (songs.indexOf(song) + delta + songs.length) % songs.length;
    selectSong(songs[index].id);
  }

  // -------------------------------------------------------------------------
  // Enter / exit
  // -------------------------------------------------------------------------
  function enter() {
    if (show.active) return;
    show.prior = {
      camera: camera.position.clone(),
      target: controls.target.clone(),
      stage: stage.scale.clone(),
      ring: ring.scale.clone(),
      autoRotate: controls.autoRotate,
      fog: { near: scene.fog.near, far: scene.fog.far },
      maxDistance: controls.maxDistance,
      title: el.projectTitle?.textContent,
    };
    onEnter();
    show.active = true;
    group.visible = true;
    actor.visible = false;
    stage.scale.set(2.6, 1, 1.5);
    ring.scale.set(2.6, 1.5, 1);
    document.body.classList.add('show-mode');
    setPanel(!narrow.matches && docked);
    overlay.hidden = false;
    transport.hidden = false;
    controls.autoRotate = false;
    if (el.projectTitle) el.projectTitle.textContent = `${song.title} · 歌詞劇場`;
    show.lastChapter = -2;
    show.lastCue = -2;
    update(0);
    refreshPlayButton();
    maybeAutoplay();
  }

  function exit() {
    if (!show.active) return;
    pause();
    if (isFullscreen()) toggleFullscreen(document.querySelector('.workspace'));
    show.active = false;
    show.autoplay = false;
    group.visible = false;
    actor.visible = true;
    const prior = show.prior;
    stage.scale.copy(prior.stage);
    ring.scale.copy(prior.ring);
    Object.assign(scene.fog, prior.fog);
    controls.maxDistance = prior.maxDistance;
    clearFraming();
    camera.position.copy(prior.camera);
    controls.target.copy(prior.target);
    controls.autoRotate = prior.autoRotate;
    if (el.projectTitle && prior.title) el.projectTitle.textContent = prior.title;
    document.body.classList.remove('show-mode', 'show-playing');
    closeSongMenu();
    setPanel(false);
    overlay.hidden = true;
    transport.hidden = true;
    onExit();
  }

  // -------------------------------------------------------------------------
  // Per-frame update
  // -------------------------------------------------------------------------
  function advanceClock(dt) {
    if (!show.playing) return;
    show.time = show.audioURL ? audio.currentTime : show.time + dt;
    const finished = show.time >= show.duration - 0.015 || (show.audioURL && audio.ended);
    if (!finished) return;

    if (el.loop.checked) {
      show.time = 0;
      if (show.audioURL) {
        audio.currentTime = 0;
        audio.play().catch(() => pause());
      }
    } else if (songs.indexOf(song) + 1 < songs.length) {
      // Without single-song loop the show carries on with the next song.
      stepSong(1);
    } else {
      show.time = show.duration;
      show.ended = true;
      pause();
    }
  }

  function onChapterChange(cue) {
    setTheme(cue.chapterData.theme);
    show.lastChapter = cue.chapter;
    setText(el.chapterTitle, cue.chapterData.title);
    chapterButtons.forEach(b => {
      const current = Number(b.dataset.chapter) === cue.chapter;
      b.classList.toggle('selected', current);
      if (current) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    markerButtons.forEach(b => b.classList.toggle('selected', Number(b.dataset.jump) === cue.chapter));
    const active = el.chapters.querySelector('.selected');
    if (active && el.chapters.clientHeight) active.scrollIntoView({ block: 'nearest' });
    // Re-trigger the chapter title animation.
    el.chapterTitle.classList.remove('enter');
    void el.chapterTitle.offsetWidth;
    el.chapterTitle.classList.add('enter');
  }

  function onCueChange(cue) {
    show.lastCue = cue.index;
    setText(el.currentLyric.firstElementChild, cue.index < 0 ? song.baseTitle : cue.text);
    setText(el.nextLyric, lyrics[cue.index + 1]?.text || song.outro);
    el.currentLyric.classList.toggle('long', cue.text.length > 28);
    setText(el.lineCount, cue.index < 0 ? '前奏' : `${String(cue.index + 1).padStart(2, '0')} / ${lyrics.length}`);
    el.currentLyric.classList.remove('enter');
    void el.currentLyric.offsetWidth;
    el.currentLyric.classList.add('enter');

    lineButtons.forEach(b => b.classList.toggle('selected', Number(b.dataset.line) === cue.index));

    followLyric();
  }

  // Also realign when a hidden lyrics view becomes visible.
  function followLyric() {
    const list = el.lyricList;
    if (Date.now() - show.lastUserScroll < LYRIC_SCROLL_PAUSE || !list.clientHeight) return;
    const current = lineButtons[show.lastCue];
    const top = current ? current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2 : 0;
    list.scrollTo({ top: Math.max(0, top), behavior: show.playing && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  }

  function updateDance(cue, action) {
    const danceEnabled = el.danceEnabled.checked;
    const bpm = THREE.MathUtils.clamp(Number(el.danceBpm.value) || 120, 60, 200);
    const intensity = Number(el.danceIntensity.value);

    mixers.forEach((mixer, i) => {
      if (!danceEnabled || !dancers[i]?.supported) mixer?.setTime(show.time);
    });

    let danceName = '';
    const inIntro = cue.index < 0;
    const start = inIntro ? 0 : chapterStart(cue.chapter);
    dancers.forEach((dancer, i) => {
      if (!danceEnabled || !dancer.supported) return;
      danceName = dancer.apply(show.time, {
        action: inIntro ? 'intro' : action,
        moves: inIntro ? undefined : cue.chapterData.moves,
        previousMoves: cue.chapter > 0 ? chapters[cue.chapter - 1].moves : undefined,
        bpm,
        intensity,
        index: i,
        offset: show.synced ? originalCues[0].time : 0,
        previousAction: cue.chapter > 0 ? chapters[cue.chapter - 1].action : 'intro',
        transition: Math.min(1, Math.max(0, show.time - start)),
      });
    });

    const skeletons = dancers.filter(d => d.supported).length;
    const status = danceEnabled ? `${danceName || '整體走位'} · ${skeletons}/${song.cast.length} 位骨架舞者` : '原始姿勢與走位';
    if (status !== show.lastDanceStatus) {
      show.lastDanceStatus = status;
      el.danceStatus.textContent = status;
    }
    return danceEnabled;
  }

  function updatePerformers(cue, action, danceEnabled) {
    performers.forEach((performer, i) => {
      const pose = actorPose(i, show.time, cue, song.cast.length);
      performer.position.set(pose.x, pose.y, pose.z);
      performer.rotation.set(0, pose.ry, pose.rz);
      performer.scale.setScalar(pose.scale);
    });

    const inIntro = cue.index < 0;
    const elapsed = show.time - (inIntro ? 0 : chapterStart(cue.chapter));
    const remaining = (cue.chapter + 1 < chapters.length ? chapterStart(cue.chapter + 1) : show.duration) - show.time;
    const interaction = coupleCue(inIntro ? 'intro' : action, elapsed, remaining, el.coupleMode.value, song.couples);
    if (danceEnabled) applyCouples(performers, dancers, interaction);

    const eligible = interaction.pairs.filter(pair => pair.every(i => dancers[i]?.supported)).length;
    const status = !danceEnabled
      ? '開啟骨架舞蹈以使用互動'
      : interaction.pairs.length
        ? `${interaction.hug > 0.5 ? '抱抱' : '牽手'} · ${eligible} 對（需雙方有骨架）`
        : song.couples ? '雙人互動將隨劇情開始' : '本曲各自跳舞 · 可切換兩對牽手／抱抱';
    if (status !== show.lastCoupleStatus) {
      show.lastCoupleStatus = status;
      el.coupleStatus.textContent = status;
    }
  }

  function updateProps(cue, action) {
    arch.visible = action === 'wedding';
    hearts.visible = action === 'wedding' || action === 'proposal' || action === 'dance';
    if (hearts.visible) {
      hearts.children.forEach((heart, i) => {
        heart.position.set(Math.sin(i * 7) * 3, 1 + ((show.time * 0.28 + i * 0.7) % 2.8), -0.6);
        heart.rotation.y = Math.sin(show.time + i) * 0.3;
      });
    }
    confetti.visible = action === 'jackpot' || action === 'dance' || action === 'wedding' || action === 'rally';
    if (confetti.visible) {
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        confettiPositions[i * 3 + 1] = 4.6 - ((show.time * (0.5 + (i % 5) * 0.08) + i * 0.33) % 4.5);
      }
      confettiGeometry.attributes.position.needsUpdate = true;
    }

    let prop = cue.chapterData.prop ?? (song.couples ? STORY_PROPS[action] : '') ?? '';
    if (action === 'proposal' && cue.line >= 2 && cue.line <= 4) prop = '🎟 牙妹的幸運號碼';
    if (prop !== show.lastProp) {
      show.lastProp = prop;
      el.storyProp.textContent = prop;
      el.storyProp.classList.remove('enter');
      void el.storyProp.offsetWidth;
      if (prop) el.storyProp.classList.add('enter');
    }
  }

  function clearFraming() {
    if (!camera.view?.enabled) return;
    camera.zoom = 1;
    camera.clearViewOffset();
  }

  function updateCamera(action) {
    if (!el.cinematic.checked) return clearFraming();
    const viewport = el.viewport;
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    const share = el.subtitle.offsetHeight / height;
    const shot = {
      action,
      castCount: song.cast.length,
      fov: camera.fov,
      aspect: camera.aspect,
      stageHeight: height,
      subtitleShare: share,
    };
    const distance = showDistance(shot);
    const bottom = node => node.offsetTop + node.offsetHeight;
    const title = Math.max(bottom(el.chapterBadge), bottom(el.viewportBar), show.lastProp ? bottom(el.storyProp) : 0);
    const topInset = title + 6 + (el.castLabels.hidden ? 0 : labels[0].offsetHeight + 12);
    const { zoom, shift } = overlayFraming({ ...shot, distance, topInset });
    if (zoom === 1 && shift === 0) clearFraming();
    else if (!camera.view?.enabled || camera.zoom !== zoom || camera.view.offsetY !== -shift ||
             camera.view.width !== width || camera.view.height !== height) {
      camera.zoom = zoom;
      camera.setViewOffset(width, height, 0, -shift, width, height);
    }
    Object.assign(scene.fog, fogRange(distance));
    controls.maxDistance = orbitCeiling(distance);
    camera.position.set(Math.sin(show.time * 0.12) * 0.55, 3.05, distance);
    controls.target.set(0, targetHeight - subtitleTilt({ distance, fov: camera.fov, subtitleShare: share }), 0);
    controls.update();
  }

  const crown = new THREE.Vector3();
  function updateLabels() {
    if (el.castLabels.hidden) return;
    const { clientWidth: width, clientHeight: height } = el.viewport;
    camera.updateMatrixWorld();
    const marks = performers.map((actor, i) => {
      crown.copy(actor.position);
      crown.y += 2.8 * actor.scale.y;
      crown.project(camera);
      const x = (crown.x * .5 + .5) * width;
      const y = (.5 - crown.y * .5) * height;
      return {
        x, y: y - 12, width: labels[i].offsetWidth, height: labels[i].offsetHeight,
        off: Math.abs(crown.z) > 1 || x < 0 || x > width || y < 0 || y > height,
      };
    });
    placeCastLabels(marks, width, el.cinematic.checked);
    marks.forEach(({ x, y, off }, i) => {
      // Preserve measurements when an orbit takes a performer off screen.
      labels[i].style.visibility = off ? 'hidden' : '';
      labels[i].style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    });
  }

  function updateClock() {
    const clock = formatClock(show.time);
    if (clock !== show.lastClock) {
      show.lastClock = clock;
      el.clock.textContent = clock;
    }
    el.scrub.value = show.time;
    el.scrub.style.setProperty('--progress', `${(show.time / show.duration) * 100}%`);
  }

  function update(dt) {
    if (!show.active || !show.ready) return;
    advanceClock(dt);
    if (!show.ready) return; // Auto-advance may have started loading a different cast.

    const cue = currentCue();
    const action = cue.chapterData.action;

    if (cue.chapter !== show.lastChapter) onChapterChange(cue);
    if (cue.index !== show.lastCue) onCueChange(cue);

    updateClock();
    el.currentLyric.style.setProperty('--lyric-progress', `${cue.progress * 100}%`);

    const danceEnabled = updateDance(cue, action);
    updatePerformers(cue, action, danceEnabled);
    updateProps(cue, action);
    updateCamera(action);
    updateLabels();
  }

  // -------------------------------------------------------------------------
  // Keyboard (called by main.js while the show is on screen)
  // -------------------------------------------------------------------------
  function handleKey(event) {
    if (el.songMenu.open) {
      const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[event.key];
      if (move) {
        const choices = [...el.songMenu.querySelectorAll('[data-song]')];
        const index = choices.indexOf(document.activeElement);
        choices[(Math.max(index, 0) + move + choices.length) % choices.length].focus();
        return true;
      }
      if (event.key.toLowerCase() === 's') {
        closeSongMenu();
        return true;
      }
      // Let the native dialog handle Esc, focus and activation.
      return false;
    }
    if (ui.open && narrow.matches && event.key === 'Escape') return false;
    if (event.key === ' ' && event.target.closest?.('button, summary')?.matches(':focus-visible')) return false;
    switch (event.key) {
      case 's':
      case 'S':
        openSongMenu();
        return true;
      case 'n':
      case 'N':
        stepSong(1);
        return true;
      case 'p':
      case 'P':
        stepSong(-1);
        return true;
      case ' ':
        togglePlay();
        return true;
      case 'ArrowLeft':
        seekBy(-SEEK_STEP);
        return true;
      case 'ArrowRight':
        seekBy(SEEK_STEP);
        return true;
      case 'ArrowUp':
        previousLine();
        return true;
      case 'ArrowDown':
        nextLine();
        return true;
      case '[':
      case 'PageUp':
        previousChapter();
        return true;
      case ']':
      case 'PageDown':
        nextChapter();
        return true;
      case 'Home':
        seek(0);
        return true;
      case 'End':
        seek(show.duration);
        return true;
      case 'm':
      case 'M':
        toggleMute();
        return true;
      case 'f':
      case 'F':
        toggleFullscreen(document.querySelector('.workspace'));
        return true;
      case 'l':
      case 'L':
        setLoop(!el.loop.checked);
        flash(el.loop.checked ? '↻ 單曲循環：開' : '↻ 單曲循環：關');
        return true;
      case 'c':
      case 'C':
        el.cinematic.checked = !el.cinematic.checked;
        el.cinematic.dispatchEvent(new Event('change'));
        flash(el.cinematic.checked ? '🎬 分鏡鏡頭：開' : '🎬 自由視角');
        return true;
      case 'Escape':
        // Leave fullscreen first (the browser handles that); only then exit the show.
        if (isFullscreen()) return false;
        exit();
        return true;
      default:
        return false;
    }
  }

  // -------------------------------------------------------------------------
  // Event wiring
  // -------------------------------------------------------------------------
  entry.addEventListener('click', enter);
  headerExit.addEventListener('click', exit);

  el.play.addEventListener('click', togglePlay);
  el.startPlay.addEventListener('click', togglePlay);
  $('#show-prev-song').addEventListener('click', () => stepSong(-1));
  $('#show-next-song').addEventListener('click', () => stepSong(1));
  el.prev.addEventListener('click', previousLine);
  el.next.addEventListener('click', nextLine);
  el.scrub.addEventListener('input', event => seek(Number(event.target.value)));
  el.loop.addEventListener('change', () => savePrefs({ loop: el.loop.checked }));
  el.mute.addEventListener('click', toggleMute);
  el.volume.addEventListener('input', event => setVolume(event.target.value));
  el.fullscreen.addEventListener('click', () => toggleFullscreen(document.querySelector('.workspace')));
  const onFullscreenChange = () => {
    const on = isFullscreen();
    el.fullscreen.innerHTML = icon(on ? 'shrink' : 'full');
    el.fullscreen.setAttribute('aria-label', on ? '離開全螢幕' : '全螢幕');
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  // These lists are rebuilt per song, so listen on their containers.
  el.chapters.addEventListener('click', event => {
    const button = event.target.closest('[data-chapter]');
    if (button) {
      seek(chapterStart(Number(button.dataset.chapter)));
      closeDrawer();
    }
  });
  el.markers.addEventListener('click', event => {
    const button = event.target.closest('[data-jump]');
    if (button) seek(chapterStart(Number(button.dataset.jump)));
  });
  el.lyricList.addEventListener('click', event => {
    const button = event.target.closest('[data-line]');
    if (!button) return;
    show.lastUserScroll = 0; // a click is a deliberate jump: let the list follow again
    seek(lineStart(Number(button.dataset.line)));
    closeDrawer();
  });
  for (const type of ['wheel', 'touchmove']) {
    el.lyricList.addEventListener(type, () => { show.lastUserScroll = Date.now(); }, { passive: true });
  }

  castSelects.forEach(select => select.addEventListener('change', () => assignCast()));
  $('#reset-cast').addEventListener('click', () => {
    castSelects.forEach((select, i) => { select.value = song.defaultCast[i]; });
    assignCast();
  });

  el.coupleMode.addEventListener('change', () => {
    savePrefs({ coupleMode: el.coupleMode.value });
    update(0);
  });
  el.danceEnabled.addEventListener('change', () => {
    dancers.forEach(dancer => dancer.reset());
    savePrefs({ danceEnabled: el.danceEnabled.checked });
    update(0);
  });
  function setBpm(value) {
    el.danceBpm.value = clampNumber(value, 60, 200, song.bpm);
    prefs.bpms = { ...prefs.bpms, [song.id]: Number(el.danceBpm.value) };
    savePrefs({ bpms: prefs.bpms });
    update(0);
  }
  el.danceBpm.addEventListener('change', () => setBpm(el.danceBpm.value));
  ui.querySelectorAll('[data-bpm-step]').forEach(button => button.addEventListener('click', () => {
    setBpm(Number(el.danceBpm.value) + Number(button.dataset.bpmStep));
  }));
  el.danceIntensity.addEventListener('input', () => {
    updateIntensityLabel();
    savePrefs({ intensity: Number(el.danceIntensity.value) });
    if (!show.playing) update(0);
  });
  el.cinematic.addEventListener('change', () => {
    savePrefs({ cinematic: el.cinematic.checked });
    if (!el.cinematic.checked) toast('自由視角：拖曳旋轉，滾輪或雙指縮放');
  });

  $('#song-audio').addEventListener('click', () => $('#audio-file').click());
  $('#audio-file').addEventListener('change', event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) loadAudio(URL.createObjectURL(file), file.name, false);
  });
  el.removeAudio.addEventListener('click', removeAudio);
  $('#restore-song').addEventListener('click', () => loadAudio(song.audio, song.title, true));
  el.versions.addEventListener('click', event => {
    const button = event.target.closest('[data-song]');
    if (!button || button.dataset.song === song.id) return;
    selectSong(button.dataset.song);
    if (!narrow.matches) el.versions.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    closeDrawer();
  });
  $('#show-songs').addEventListener('click', openSongMenu);
  $('#full-songs').addEventListener('click', openSongMenu);
  $('#start-songs').addEventListener('click', openSongMenu);
  $('#song-menu-close').addEventListener('click', closeSongMenu);
  el.songMenu.addEventListener('click', event => {
    const card = event.target.closest('[data-song]');
    if (card) {
      closeSongMenu();
      selectSong(card.dataset.song);
      closeDrawer();
    } else if (event.target === el.songMenu) {
      const box = el.songMenu.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) closeSongMenu();
    }
  });

  // Audio can also stop on its own (headphones unplugged, OS interruption).
  audio.addEventListener('pause', () => {
    if (show.playing && !audio.ended && !show.pending) {
      show.playing = false;
      keepAwake(false);
      refreshPlayButton();
    }
  });

  init();

  return {
    update,
    enter,
    exit,
    handleKey,
    get active() {
      return show.active;
    },
  };
}

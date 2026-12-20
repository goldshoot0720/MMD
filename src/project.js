import { modelById } from './catalog.js';

export const SCENE_LENGTH = 12;        // seconds on the editor timeline
export const FRAME = 1 / 30;           // one timeline frame, used by the arrow keys
export const KEY_SNAP = 0.02;          // two keyframes closer than this are the same keyframe
export const TRANSFORM_KEYS = ['rotation', 'height', 'scale'];
export const DEFAULT_POSE = { rotation: 0, height: 0, scale: 1 };
export const MOTIONS = ['still', 'sway', 'turn', 'dance', 'float'];
export const SPEEDS = [0.5, 1, 1.5, 2];

export const PALETTES = {
  violet: { background: '#1d1b29', floor: 0x25222f, ring: 0xb8a4ff, swatch: '#7970ad', name: '紫夜舞台' },
  blue:   { background: '#142331', floor: 0x1d2c3b, ring: 0x7bd3ff, swatch: '#4e88ad', name: '深海舞台' },
  rose:   { background: '#2d1c29', floor: 0x382333, ring: 0xffa1c5, swatch: '#ac657d', name: '玫瑰舞台' },
  light:  { background: '#bbbbc6', floor: 0x9696a2, ring: 0xffffff, swatch: '#c5c6cd', name: '白色攝影棚' },
};

export const CAMERA_VIEWS = {
  front: [0, 1.5, 8],
  side: [8, 1.5, 0],
  top: [0, 8, 0.01],
};

export function validProject(p) {
  const finite = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const validPose = x => x && finite(x.rotation, -180, 180) && finite(x.height, 0, 2) && finite(x.scale, 0.4, 1.8);
  const vector = x => Array.isArray(x) && x.length === 3 && x.every(n => finite(n, -100, 100));
  return p
    && p.version === 1
    && modelById(p.model)
    && MOTIONS.includes(p.motion)
    && Object.hasOwn(PALETTES, p.theme)
    && validPose(p.base)
    && Array.isArray(p.keys)
    && p.keys.length <= 1000
    && p.keys.every(k => validPose(k) && finite(k.time, 0, SCENE_LENGTH))
    && finite(p.time, 0, SCENE_LENGTH)
    && finite(p.light, 30, 200)
    && SPEEDS.includes(p.speed)
    && vector(p.camera)
    && vector(p.target);
}

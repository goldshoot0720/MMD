// The controls keep their text or accessible name independently of the artwork.
const shapes = {
  panel: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
  edit: '<path d="m15 5 4 4M4 20l4.5-1L21 6.5 17.5 3 5 15.5 4 20Z"/>',
  camera: '<path d="M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3l2-3Z"/><circle cx="12" cy="13" r="3.6"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  reset: '<path d="M3 4v6h6m-6-1a9 9 0 1 1 1 9"/>',
  song: '<path d="M3 5h13M3 10h8M3 15h5m10 1V8l4 1.5"/><ellipse cx="15" cy="17.5" rx="3" ry="2.5"/>',
  chapters: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2" stroke-width="2.3"/>',
  lyrics: '<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 8v4M9 22h6"/>',
  sliders: '<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  video: '<rect x="2" y="5" width="20" height="14" rx="3"/><path fill="currentColor" stroke="none" d="M10 8v8l6-4z"/>',
  play: '<path d="M6.5 4.5a1 1 0 0 1 1.5-.8l12 7.5a1 1 0 0 1 0 1.6l-12 7.5a1 1 0 0 1-1.5-.8Z" stroke="none" fill="currentColor"/>',
  pause: '<path stroke-width="4.5" d="M8 5.5v13m8-13v13"/>',
  next: '<path d="m5 5 10 7-10 7Z" fill="currentColor" stroke-width="2"/><path stroke-width="2.6" d="M19 5v14"/>',
  skip: '<path d="m3 6 8 6-8 6Zm10 0 8 6-8 6Z" fill="currentColor"/>',
  volume: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
  repeat: '<path d="m16 2 3 3-3 3M4 11V9a4 4 0 0 1 4-4h11M8 22l-3-3 3-3m12-3v2a4 4 0 0 1-4 4H5"/>',
  full: '<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
  shrink: '<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  captions: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 12h2m4 0h6M6 15h6m4 0h2"/>',
  names: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 7 0 0 1 16 0"/>',
  wave: '<path d="M3 10v4m4.5-8v12M12 3v18m4.5-14v10M21 9v6" stroke-width="2.4"/>',
  arrow: '<path d="m9 6 6 6-6 6"/>',
};

export function icon(name) {
  return `<svg class="studio-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]}</svg>`;
}

export function playbackTime(line) {
  const match = line.match(/^\s*(-?\d+(?:\.\d+)?)\s+(?:M-A|A-V|M-V):/);
  return match ? Math.max(0, Number(match[1])) : null;
}

export function currentCue(cues, time) {
  return cues.findLast(c => c.time <= time && time < c.end);
}

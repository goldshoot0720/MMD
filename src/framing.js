// Camera framing for the lyric show.
//
// The reach numbers are measured from the bundled cast while it performs, not from
// the bind pose: Box3.setFromObject reports a skinned mesh at its T-pose width, which
// is nearly twice the real silhouette.  Walking the posed bones instead, a hand never
// sits further than 1.27x the performer's scale from their centre, and the hand mesh
// carries a little past the wrist bone.
export const armSpan = 1.27;
export const handMesh = .13;
export const cameraSway = .55;      // the shot drifts +-.55 in x while filming
export const frontRow = 1.4;        // nearest z any performer stands on
export const referenceStage = 660;  // stage height the authored wide shot was framed for

// Widest |x| + reach + sway over the whole song, from the x=+-3 pair that watches
// from the front row in 第一幕 / 第二幕.  tests/framing.test.js re-derives this from
// the choreography, so it fails if a new pose reaches further.
export const clearance = 4.51;

export function performerReach(scale) {
 return armSpan * scale + handMesh;
}

// Distance for the cinematic shot.  Two constraints, whichever is further:
//   fit    — everyone stays inside the frame, measured at the front row's depth
//            rather than at the stage centre, since those performers are closest.
//   framed — the authored wide shot, held down to a 660px stage and then scaled with
//            the height, so a short frame moves the camera in instead of shrinking
//            the cast into a band of empty sky.
// Vertical framing.  The shot looks at targetHeight from cameraHeight, so it is tilted
// down, and a performer on the front row is closer than the point it is aimed at: their
// feet project lower and their head higher than the stage centre would suggest.  That is
// solved by projecting rather than by treating the stage as flat.
export const cameraHeight = 3.05;
export const targetHeight = 1.2;
export const castTop = 2.75;    // crown of a performer mid-jump
export const castFloor = -.05;  // a sliver of stage under their shoes
export const plateCover = .6;   // the plate fades in from transparent, so only its lower part hides anything

// How far the shot tilts down, as a fraction of the half-frame: whatever the subtitle
// takes beyond the quarter a tall window gives it.  A phone on its side gives it far more.
const tiltFactor = share => Math.max(0, Math.min(.45, share) - .24);

export function subtitleTilt({ distance, fov, subtitleShare }) {
 return tiltFactor(subtitleShare) * distance * Math.tan(fov * Math.PI / 360);
}

// Where a point on the stage lands vertically in clip space, for a camera at `distance`.
export function projectY({ y, z, distance, fov, subtitleShare = 0 }) {
 const tan = Math.tan(fov * Math.PI / 360);
 const target = targetHeight - tiltFactor(subtitleShare) * distance * tan;
 const a = target - cameraHeight;
 const vy = y - cameraHeight, vz = z - distance;
 return ((vy * distance + vz * a) / (vy * a - vz * distance)) / tan;
}

function verticalFits(distance, fov, subtitleShare) {
 const shot = { z: frontRow, distance, fov, subtitleShare };
 const plateTop = -1 + 2 * plateCover * Math.min(.45, subtitleShare);
 return projectY({ ...shot, y: castFloor }) >= plateTop && projectY({ ...shot, y: castTop }) <= 1;
}

// Smallest distance that keeps the front row head to heel in the clear part of the frame.
// Pulling back always helps — the frame grows against a fixed cast — so bisect for it.
function fitTall(fov, subtitleShare) {
 let lo = 2, hi = 30;
 if (verticalFits(lo, fov, subtitleShare)) return lo;
 for (let i = 0; i < 24; i++) {
  const mid = (lo + hi) / 2;
  if (verticalFits(mid, fov, subtitleShare)) hi = mid; else lo = mid;
 }
 return hi;
}

export function showDistance({ action, fov, aspect, stageHeight, subtitleShare = 0, castCount = 4 }) {
 const base = action === 'proposal' || action === 'jackpot' ? 10.5 : 12.5;
 // On a tall display let the opening lineup fill the frame. A short window
 // already brings the camera in, so don't multiply the two adjustments.
 const framed = Math.min(action === 'intro' ? 10.35 : base,
   base * (stageHeight || referenceStage) / referenceStage);
 // The opening formation and the five-person lineup stay on or behind
 // centre stage. Frame their actual wings, especially on a portrait phone.
 const flat = castCount === 5 || action === 'intro';
 const wings = castCount === 5 ? 2.78 : 2.4;
 const halfWidth = flat ? wings + performerReach(.78) + .12 : clearance;
 const fitWide = (flat ? 0 : frontRow) + halfWidth / (Math.tan(fov * Math.PI / 360) * aspect);
 return Math.min(30, Math.max(framed, fitWide, fitTall(fov, subtitleShare)));
}

// Keep the shot steady through jumps. Fit the full motion envelope between
// the top overlays and the subtitle without zooming past the horizontal
// framing. Values are in CSS pixels except for zoom.
export function overlayFraming({ distance, fov, subtitleShare, stageHeight, topInset, action, castCount }) {
 const shot = { distance, fov, subtitleShare };
 const half = stageHeight / 2;
 const flat = castCount === 5 || ['intro', 'rally', 'dance'].includes(action);
 const jump = action === 'jackpot' ? .45 : action === 'intro' || action === 'tease' ? 0 : .25;
 // The camera pans around the centre. At x = ±3 the near wing can come
 // closer by up to 3 sin(pan), bounded by 3 tan(pan).
 const depthMargin = 3 * cameraSway / distance;
 const top = projectY({ ...shot, y: 2.8 * .78 + jump, z: -.35 - depthMargin }) * half;
 const bottom = projectY({ ...shot, y: castFloor, z: (flat ? 0 : frontRow) + depthMargin }) * half;
 // In landscape the caption can have only a few pixels of top padding,
 // so a percentage of the gradient isn't a safe boundary for the shoes.
 const bottomInset = Math.max(.06, subtitleShare) * stageHeight;
 const available = Math.max(1, stageHeight - topInset - bottomInset);
 const zoom = Math.min(1, available / (top - bottom));
 const minShift = topInset - half + top * zoom;
 const maxShift = half - bottomInset + bottom * zoom;
 const shift = Math.min(maxShift, Math.max(0, minShift));
 return { zoom, shift };
}

// OrbitControls re-clamps the camera to this radius on every update, so the show has
// to lift the editor's ceiling: a narrow stage needs far more reach than the editor
// ever allows, and without this the outer performers are quietly cropped.
export const editorMaxDistance = 15;

export function orbitCeiling(distance) {
 return Math.max(editorMaxDistance, distance + 2);
}

// A narrow stage pushes the camera well past the authored 12.5, so hold the fog at the
// same distance-relative band it has on a desktop instead of letting it drain the cast.
export function fogRange(distance) {
 return { near: distance * .96, far: distance * 2.4 };
}

// Bottom-centre coordinates in CSS pixels. Resolve neighbouring collisions
// as a group so a couple or a packed five-person lineup stays centred.
export function placeCastLabels(marks, width, cinematic = false) {
 const gap = 6;
 const lane = marks.filter(m => !m.off).sort((a, b) => a.x - b.x);
 // Pack once from each side, then average to share any displacement.
 const fromLeft = [], fromRight = [];
 let left = gap, right = width - gap;
 for (let i = 0; i < lane.length; i++) {
  const j = lane.length - 1 - i;
  const a = lane[i], b = lane[j];
  fromLeft[i] = Math.max(a.x, left + a.width / 2);
  left = fromLeft[i] + a.width / 2 + gap;
  fromRight[j] = Math.min(b.x, right - b.width / 2);
  right = fromRight[j] - b.width / 2 - gap;
 }
 // The cinematic frame reserves one row for names. Bound each centre by
 // the space needed for the rest of the row on both sides of it.
 const spare = width - gap - lane.reduce((sum, m) => sum + m.width + gap, 0);
 const oneRow = cinematic && spare >= 0;
 let start = gap;
 lane.forEach((mark, i) => {
  const centre = (fromLeft[i] + fromRight[i]) / 2;
  const half = mark.width / 2;
  if (oneRow) {
   const min = start + half;
   mark.x = Math.max(min, Math.min(min + spare, centre));
   start += mark.width + gap;
  } else {
   // Keep the label near its actor even in an edge-on view.
   const shift = Math.max(-half, Math.min(half, centre - mark.x));
   mark.x = Math.max(gap + half, Math.min(width - gap - half, mark.x + shift));
  }
  mark.y = Math.max(gap + mark.height, mark.y);
 });
 if (oneRow) return;
 // A very tight orbit may still need several rows. Check all earlier
 // neighbours, including wider labels more than one slot away.
 for (let i = 1; i < lane.length; i++) {
  const mark = lane[i];
  const neighbours = lane.slice(0, i).filter(m => !m.off && mark.x - m.x < (mark.width + m.width) / 2 + gap - .01);
  for (const other of neighbours.sort((a, b) => b.y - a.y)) {
   if (mark.y + gap > other.y - other.height && other.y + gap > mark.y - mark.height) {
    mark.y = other.y - other.height - gap;
   }
  }
  if (mark.y < mark.height + gap) mark.off = true;
 }
}

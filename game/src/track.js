// Storm Surge GP — track geometry: the racing line, lap progress, the shortcut.
// The track is a closed Catmull-Rom spline through TRACK_POINTS, sampled into a
// dense polyline. Progress is distance along that polyline, 0 at the start line.

import { TRACK_POINTS, SHORTCUT, clamp, distance } from './config.js';

const SAMPLES_PER_SEGMENT = 40;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return samples;
}

export const CENTERLINE = buildSamples();
export const CENTERLINE_COUNT = CENTERLINE.length;

// Cumulative length at each sample, and the lap length.
export const CUMULATIVE = (() => {
  const cum = [0];
  for (let i = 1; i <= CENTERLINE_COUNT; i += 1) {
    const a = CENTERLINE[i - 1];
    const b = CENTERLINE[i % CENTERLINE_COUNT];
    cum.push(cum[i - 1] + distance(a[0], a[1], b[0], b[1]));
  }
  return cum;
})();
export const LAP_LENGTH = CUMULATIVE[CENTERLINE_COUNT];

// Where the start/finish line sits: the sample nearest the bottom straight.
export const START_INDEX = (() => {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < CENTERLINE_COUNT; i += 1) {
    const d = distance(CENTERLINE[i][0], CENTERLINE[i][1], 700, 1295);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
})();

// Index of a lap fraction measured from the start line: the sample whose
// distance along the spline from sample 0 equals the start line's distance
// plus the fraction of a lap.
export function indexAtProgress(progress) {
  const frac = ((progress % 1) + 1) % 1;
  const target = (CUMULATIVE[START_INDEX] + frac * LAP_LENGTH) % LAP_LENGTH;
  let lo = 0;
  let hi = CENTERLINE_COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CUMULATIVE[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo % CENTERLINE_COUNT;
}

export function pointAtProgress(progress) {
  const i = indexAtProgress(progress);
  return CENTERLINE[i];
}

export function angleAtProgress(progress) {
  const i = indexAtProgress(progress);
  const a = CENTERLINE[i];
  const b = CENTERLINE[(i + 4) % CENTERLINE_COUNT];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

// Nearest centreline sample to (x, y), searching a window around a hint index.
// Returns { index, dist, progress } with progress measured from the start line.
export function nearestOnTrack(x, y, hintIndex) {
  const window = 60;
  let best = hintIndex;
  let bestDist = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hintIndex + k) % CENTERLINE_COUNT) + CENTERLINE_COUNT) % CENTERLINE_COUNT;
    const d = distance(x, y, CENTERLINE[i][0], CENTERLINE[i][1]);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  // If the kart is far off the line (shortcut, spin-out), fall back to a full scan.
  if (bestDist > 200) {
    for (let i = 0; i < CENTERLINE_COUNT; i += 1) {
      const d = distance(x, y, CENTERLINE[i][0], CENTERLINE[i][1]);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }
  // Distance from the start line to this sample, going forward along the line.
  const along = (CUMULATIVE[best] - CUMULATIVE[START_INDEX] + LAP_LENGTH) % LAP_LENGTH;
  return { index: best, dist: bestDist, progress: along / LAP_LENGTH };
}

// The flood shortcut as a straight causeway from entry point to exit point.
export const SHORTCUT_ENTRY = pointAtProgress(SHORTCUT.entryProgress);
export const SHORTCUT_EXIT = pointAtProgress(SHORTCUT.exitProgress);
export const SHORTCUT_ANGLE = Math.atan2(
  SHORTCUT_EXIT[1] - SHORTCUT_ENTRY[1],
  SHORTCUT_EXIT[0] - SHORTCUT_ENTRY[0],
);
export const SHORTCUT_LENGTH = distance(
  SHORTCUT_ENTRY[0], SHORTCUT_ENTRY[1],
  SHORTCUT_EXIT[0], SHORTCUT_EXIT[1],
);

// Progress of a kart on the shortcut at fraction t along the causeway.
export function shortcutProgress(t) {
  return SHORTCUT.entryProgress + (SHORTCUT.exitProgress - SHORTCUT.entryProgress) * clamp(t, 0, 1);
}

// Curvature ahead: how sharply the line turns over the next `ahead` metres.
// 0 is straight, 1 is a hairpin. The autopilot drifts when this is high.
export function curvatureAhead(progress, ahead) {
  const a1 = angleAtProgress(progress + 0.01);
  const a2 = angleAtProgress(progress + ahead / LAP_LENGTH);
  let turn = Math.abs(a2 - a1);
  if (turn > Math.PI) turn = Math.PI * 2 - turn;
  return clamp(turn / 1.2, 0, 1);
}

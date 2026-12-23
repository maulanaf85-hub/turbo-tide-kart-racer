// The island circuit: a closed spline centerline, the dirt shortcut that
// skips the hairpin, item-box rows, boost pads and surface lookup.

import { WORLD } from "./config.js";

// Control points of the circuit, driven in order. The start straight runs
// along the bottom of the island; the hairpin sits at the top-left.
const CONTROL_POINTS = [
  [420, 1260], [920, 1300], [1420, 1250], [1880, 1290],
  [2220, 1070], [2310, 720], [2080, 460], [1720, 430],
  [1440, 260], [1080, 310], [820, 160], [520, 230],
  [430, 510], [660, 730], [460, 960], [320, 1120],
];

export const TRACK_HALF_WIDTH = 118;
export const SAMPLE_COUNT = 720;

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const axis = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3);
  return {
    x: axis(p0[0], p1[0], p2[0], p3[0]),
    y: axis(p0[1], p1[1], p2[1], p3[1]),
  };
}

function buildCenterlineSamples() {
  const samples = [];
  const n = CONTROL_POINTS.length;
  const perSegment = SAMPLE_COUNT / n;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      samples.push(catmullRomPoint(p0, p1, p2, p3, j / perSegment));
    }
  }
  for (let i = 0; i < samples.length; i++) {
    const next = samples[(i + 1) % samples.length];
    const prev = samples[(i + samples.length - 1) % samples.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].dirX = dx / len;
    samples[i].dirY = dy / len;
    samples[i].angle = Math.atan2(dy, dx);
  }
  return samples;
}

export const CENTERLINE = buildCenterlineSamples();
export const START_SAMPLE_INDEX = 12; // on the bottom straight, heading east

// The shortcut: a dirt chord cutting across the inside of the hairpin.
// Slower surface, much shorter line — a real choice every lap.
export const SHORTCUT = (() => {
  const from = CENTERLINE[430]; // approach to the hairpin, top straight
  const to = CENTERLINE[548];   // exit, dropping down the left side
  return { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, halfWidth: 62 };
})();

export function sampleAt(index) {
  const n = CENTERLINE.length;
  return CENTERLINE[((Math.round(index) % n) + n) % n];
}

export function nearestSampleIndex(x, y, hintIndex) {
  // Search a window around the hint so a kart can never teleport its
  // progress to a far-away part of the circuit it happens to pass near.
  const n = CENTERLINE.length;
  let best = hintIndex, bestDist = Infinity;
  for (let offset = -70; offset <= 90; offset++) {
    const i = (((hintIndex + offset) % n) + n) % n;
    const s = CENTERLINE[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

export function distanceToSegment(px, py, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y;
  const t = Math.max(0, Math.min(1,
    ((px - a.x) * abx + (py - a.y) * aby) / (abx * abx + aby * aby)));
  const cx = a.x + abx * t, cy = a.y + aby * t;
  return { distance: Math.hypot(px - cx, py - cy), t };
}

// "asphalt" | "dirt" (shortcut) | "offroad" (grass, sand, shallows)
export function surfaceAt(x, y, hintIndex) {
  const s = CENTERLINE[nearestSampleIndex(x, y, hintIndex)];
  if (Math.hypot(x - s.x, y - s.y) <= TRACK_HALF_WIDTH) return "asphalt";
  const cut = distanceToSegment(x, y, SHORTCUT.from, SHORTCUT.to);
  if (cut.distance <= SHORTCUT.halfWidth) return "dirt";
  return "offroad";
}

// Glowing item boxes in rows across the track at three corners.
export const ITEM_BOX_ROWS = [72, 300, 610].map((sampleIndex) => {
  const s = sampleAt(sampleIndex);
  const sideX = -s.dirY, sideY = s.dirX;
  return [-0.62, -0.31, 0, 0.31, 0.62].map((lane) => ({
    x: s.x + sideX * lane * TRACK_HALF_WIDTH,
    y: s.y + sideY * lane * TRACK_HALF_WIDTH,
    sampleIndex,
    respawnTimer: 0,
    spinPhase: Math.random() * Math.PI * 2,
  }));
});
export const ITEM_BOXES = ITEM_BOX_ROWS.flat();

// Chevron boost pads on the racing line out of three corners.
export const BOOST_PADS = [205, 395, 675].map((sampleIndex) => {
  const s = sampleAt(sampleIndex);
  return { x: s.x, y: s.y, angle: s.angle, sampleIndex, radius: 52 };
});

export function gridSlotPosition(slot) {
  // Two columns, four rows, staggered behind the start line.
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = sampleAt(START_SAMPLE_INDEX - 14 - row * 13);
  const sideX = -s.dirY, sideY = s.dirX;
  const lane = col === 0 ? -0.42 : 0.42;
  return {
    x: s.x + sideX * lane * TRACK_HALF_WIDTH,
    y: s.y + sideY * lane * TRACK_HALF_WIDTH,
    angle: s.angle,
    sampleIndex: START_SAMPLE_INDEX - 14 - row * 13,
  };
}

export { WORLD };

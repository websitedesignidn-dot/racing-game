// Sunset Ridge Grand Prix — track geometry.
// One clear job: turn the control points into a sampled closed loop and
// answer every geometric question the cars, the AI and the renderer ask:
// where the road is, which way it points, how sharply it bends, and how
// far along it a car has travelled.

import { TRACK_CONTROL_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 18;

// Catmull-Rom spline through the control points, closed back on itself.
function sampleClosedSpline(points, subdivisions) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}

export function buildTrack() {
  const points = sampleClosedSpline(TRACK_CONTROL_POINTS, SAMPLES_PER_SEGMENT);
  const cumulative = [0];
  for (let i = 1; i <= points.length; i++) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cumulative[points.length];
  return { points, cumulative, length, halfWidth: TRACK_WIDTH / 2 };
}

// Distance along the loop, wrapped into [0, length).
export function wrapDistance(track, d) {
  const wrapped = d % track.length;
  return wrapped < 0 ? wrapped + track.length : wrapped;
}

// The centreline point `distance` px along the loop, with its heading.
export function trackPointAt(track, distance) {
  const d = wrapDistance(track, distance);
  const { points, cumulative } = track;
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, points.length - 1);
  const a = points[i];
  const b = points[(i + 1) % points.length];
  const segLen = cumulative[i + 1] - cumulative[i] || 1;
  const t = Math.min(1, Math.max(0, (d - cumulative[i]) / segLen));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

// How sharply the road bends at `distance`, in radians per pixel.
// Positive means the road turns left, negative means right.
export function trackCurvatureAt(track, distance) {
  const ahead = trackPointAt(track, distance + 45);
  const behind = trackPointAt(track, distance - 45);
  let diff = ahead.angle - behind.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff / 90;
}

// The fastest speed the road's bend at `distance` allows, given a lateral
// grip limit. Corners reward braking early: arrive too fast and the car
// either slides wide or has to scrub speed mid-corner.
export function cornerSpeedLimit(track, distance, lateralAccelLimit) {
  const curve = Math.abs(trackCurvatureAt(track, distance));
  if (curve < 0.0004) return Infinity;
  return Math.sqrt(lateralAccelLimit / curve);
}

// Nearest centreline sample to (x, y), searching a window around the
// hint index so a car can never teleport across the loop. Returns the
// sample index and the distance from the centreline.
export function nearestTrackSample(track, x, y, hintIndex) {
  const n = track.points.length;
  const window = 42;
  let best = hintIndex;
  let bestDistSq = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hintIndex + k) % n) + n) % n;
    const p = track.points[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDistSq) };
}

// The sample index nearest a distance along the loop, for placing a car
// at that distance with a correct nearest-sample hint.
export function sampleIndexAtDistance(track, distance) {
  const d = wrapDistance(track, distance);
  const { cumulative } = track;
  let lo = 0;
  let hi = track.points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Distance along the loop of a sample index.
export function sampleDistance(track, index) {
  return track.cumulative[((index % track.points.length) + track.points.length) % track.points.length];
}

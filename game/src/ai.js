// Sunset Ridge Grand Prix — the AI drivers.
// One clear job: turn a track and a race situation into throttle, brake
// and steer for one AI car. Each driver reads the bend ahead, brakes for
// it early, and holds its own lane, with a gentle rubber band so the
// field stays close for a whole race instead of spreading out.

import { cornerSpeedLimit, trackPointAt, wrapDistance } from './track.js';
import { PHYSICS } from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// Drive one AI car for one step. Returns { throttle, brake, steer }.
export function driveAiCar(car, track, dt, playerProgress) {
  const skill = car.def.skill ?? 0.95;
  const lane = car.def.lane ?? 0;

  // Look ahead further the faster we go, and aim at a point offset into
  // our own lane so the cars do not all queue on the racing line.
  const lookahead = 70 + Math.abs(car.speed) * 0.38;
  const ahead = trackPointAt(track, car.progress + lookahead);
  const px = Math.cos(ahead.angle + Math.PI / 2);
  const py = Math.sin(ahead.angle + Math.PI / 2);
  const targetX = ahead.x + px * lane;
  const targetY = ahead.y + py * lane;
  const desiredAngle = Math.atan2(targetY - car.y, targetX - car.x);
  const steer = clamp(angleDifference(car.angle, desiredAngle) * 2.4, -1, 1);

  // Brake for the bend ahead, not the bend we are in: scan the road
  // ahead and take the slowest corner in the next stretch, so the car
  // sheds speed before a hairpin instead of arriving in it too fast to
  // turn. A single lookahead point is not enough — a corner that starts
  // just past it would be missed until the car is already committed.
  let bendLimit = Infinity;
  for (const ahead of [lookahead * 1.2, lookahead + 250, lookahead + 500, lookahead + 750]) {
    bendLimit = Math.min(bendLimit, cornerSpeedLimit(track, car.progress + ahead, PHYSICS.lateralAccelLimit));
  }
  let targetSpeed = Math.min(car.topSpeed * skill, bendLimit);

  // Rubber band: a car a long way behind the player finds a little extra
  // pace, a car a long way ahead eases off, so the race stays a race.
  const gap = playerProgress - car.progress;
  if (gap > 500) targetSpeed *= 1.07;
  else if (gap < -500) targetSpeed *= 0.94;

  let throttle = 0;
  let brake = 0;
  if (car.speed < targetSpeed) throttle = 1;
  else if (car.speed > targetSpeed + 25) brake = 1;
  return { throttle, brake, steer };
}

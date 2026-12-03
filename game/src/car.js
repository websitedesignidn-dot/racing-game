// Sunset Ridge Grand Prix — one racing car.
// One clear job: hold a car's state, step its arcade physics, and draw
// its silhouette. The same class drives the player and the AI; the only
// difference is who fills in the throttle, brake and steer inputs.

import { PHYSICS, TOTAL_LAPS } from './config.js';
import {
  nearestTrackSample,
  sampleDistance,
  sampleIndexAtDistance,
  trackPointAt,
  wrapDistance,
} from './track.js';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= TAU;
  while (diff < -Math.PI) diff += TAU;
  return diff;
}

export class RaceCar {
  constructor(def, isPlayer) {
    this.def = def;
    this.isPlayer = isPlayer;
    this.name = def.name;
    this.color = def.color;
    this.trim = def.trim;
    this.topSpeed = def.topSpeed;
    this.accel = def.accel;
    this.grip = def.grip;
    this.shape = def.shape;
    this.reset();
  }

  reset() {
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0;
    this.slip = 0;
    this.progress = 0;
    this.sampleIndex = 0;
    this.lap = 1;
    this.finished = false;
    this.finishTimeMs = null;
    this.lapTimesMs = [];
    this.lapStartMs = 0;
    this.bestLapMs = null;
    this.offTrack = false;
    this.drifting = false;
    this.scraping = false;
    this.distanceFromCentre = 0;
  }

  // Line the car up on the starting grid, `slot` rows back from the line.
  placeOnGrid(track, slot) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const back = 34 + row * 52;
    const point = trackPointAt(track, track.length - back);
    const px = Math.cos(point.angle + Math.PI / 2);
    const py = Math.sin(point.angle + Math.PI / 2);
    this.x = point.x + px * side * 30;
    this.y = point.y + py * side * 30;
    this.angle = point.angle;
    this.progress = -back;
    this.sampleIndex = 0;
    this.lapStartMs = 0;
  }

  // Put the car at a distance along the loop (used by screenshot setups).
  placeAtDistance(track, distance, speed) {
    const point = trackPointAt(track, distance);
    this.x = point.x;
    this.y = point.y;
    this.angle = point.angle;
    this.speed = speed;
    this.progress = distance;
    this.sampleIndex = sampleIndexAtDistance(track, distance);
    this.lap = Math.floor(distance / track.length) + 1;
  }

  // One physics step. `input` is { throttle, brake, steer } with steer in
  // [-1, 1]; `raceTimeMs` is the race clock for lap timing. Returns events
  // the race loop turns into particles and sound.
  update(dt, input, track, raceTimeMs) {
    if (this.finished) {
      this.speed = Math.max(0, this.speed - 300 * dt);
    } else if (input.throttle > 0) {
      this.speed += this.accel * input.throttle * dt;
    }
    if (input.brake > 0) {
      if (this.speed > 5) this.speed -= PHYSICS.brakeForce * input.brake * dt;
      else this.speed -= this.accel * 0.55 * input.brake * dt; // reverse
    }
    if (input.throttle <= 0 && input.brake <= 0) {
      this.speed -= this.speed * 0.18 * dt; // gentle coast-down
    }
    this.speed -= this.speed * PHYSICS.dragPerSecond * dt;

    // Stay honest about the surface: grass caps speed and drags hard.
    const top = this.offTrack ? Math.min(this.topSpeed, PHYSICS.offTrackTopSpeed) : this.topSpeed;
    if (this.offTrack) this.speed -= this.speed * PHYSICS.offTrackDragPerSecond * dt;
    this.speed = clamp(this.speed, -PHYSICS.reverseTop, top);

    // Steering bites harder at low speed and washes out as speed climbs.
    const steerAuthority = clamp(Math.abs(this.speed) / 220, 0, 1);
    const turnRate = PHYSICS.baseTurnRate * this.grip / (1 + Math.abs(this.speed) / PHYSICS.turnSpeedFalloff);
    this.angle += input.steer * turnRate * steerAuthority * dt * (this.speed < 0 ? -1 : 1);

    // Drift: hard steering at speed builds lateral slip, which bleeds off
    // when the wheel straightens. Slip is what the smoke is made of.
    const wantDrift = Math.abs(input.steer) > 0.72 && Math.abs(this.speed) > PHYSICS.driftSpeedThreshold;
    const slipTarget = wantDrift ? input.steer * PHYSICS.driftSlip * this.grip : 0;
    this.slip += (slipTarget - this.slip) * Math.min(1, (wantDrift ? 5 : 9) * dt);
    this.drifting = Math.abs(this.slip) > 45;

    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const px = -fy;
    const py = fx;
    this.x += (fx * this.speed + px * this.slip) * dt;
    this.y += (fy * this.speed + py * this.slip) * dt;

    // Where am I on the loop? Keep the sample index continuous so a car
    // can never jump across the track, then measure progress from it.
    const near = nearestTrackSample(track, this.x, this.y, this.sampleIndex);
    const prevDistance = sampleDistance(track, this.sampleIndex);
    const newDistance = sampleDistance(track, near.index);
    let delta = newDistance - prevDistance;
    if (delta > track.length / 2) delta -= track.length;
    if (delta < -track.length / 2) delta += track.length;
    // Only count forward motion along the road; driving backwards or
    // spinning does not bank progress.
    if (delta > 0 && delta < 400) this.progress += delta;
    this.sampleIndex = near.index;
    this.distanceFromCentre = near.distance;
    this.offTrack = near.distance > track.halfWidth - 6;

    // The edge of the road is a wall, not a suggestion: push the car back
    // inside and scrub speed, with sparks when it arrives in a hurry.
    this.scraping = false;
    if (near.distance > track.halfWidth - 9) {
      const centre = track.points[near.index];
      const dx = this.x - centre.x;
      const dy = this.y - centre.y;
      const len = Math.hypot(dx, dy) || 1;
      const maxR = track.halfWidth - 9;
      this.x = centre.x + (dx / len) * maxR;
      this.y = centre.y + (dy / len) * maxR;
      if (Math.abs(this.speed) > 200) {
        this.scraping = true;
        this.speed -= Math.sign(this.speed) * 260 * dt;
      }
    }

    // Lap bookkeeping: every full loop is a lap, timed from the line.
    // Cars start a little behind the line, so lap 1 is the floor here.
    const lapNow = Math.max(1, Math.floor(this.progress / track.length) + 1);
    if (lapNow !== this.lap && !this.finished) {
      const lapTime = raceTimeMs - this.lapStartMs;
      if (this.lap >= 1 && lapTime > 5000) {
        this.lapTimesMs.push(lapTime);
        if (this.bestLapMs === null || lapTime < this.bestLapMs) this.bestLapMs = lapTime;
      }
      this.lap = lapNow;
      this.lapStartMs = raceTimeMs;
      if (this.progress >= TOTAL_LAPS * track.length) {
        this.finished = true;
        this.finishTimeMs = raceTimeMs;
      }
    }
    return { drifting: this.drifting, scraping: this.scraping, offTrack: this.offTrack };
  }

  // Speed the HUD shows, in km/h. 1 px/s reads as 0.42 km/h here.
  speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.42);
  }

  // Draw the car top-down, rotated to its heading. Each shape is a
  // different silhouette so the field reads at a glance.
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // Soft shadow so the car sits on the road.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 24, 13, 0, 0, TAU);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#101014';
    const wheelY = this.shape === 'speedster' ? 12 : 11;
    for (const [wx, wy] of [[-13, -wheelY], [13, -wheelY], [-13, wheelY], [13, wheelY]]) {
      ctx.fillRect(wx - 5, wy - 3, 10, 6);
    }
    // Body, by silhouette.
    ctx.fillStyle = this.color;
    ctx.strokeStyle = this.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (this.shape === 'speedster') {
      // Long nose, rear wing.
      ctx.moveTo(28, -6);
      ctx.lineTo(20, -11);
      ctx.lineTo(-16, -11);
      ctx.lineTo(-24, -8);
      ctx.lineTo(-24, 8);
      ctx.lineTo(-16, 11);
      ctx.lineTo(20, 11);
      ctx.lineTo(28, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.trim;
      ctx.fillRect(-27, -14, 5, 28); // rear wing
    } else if (this.shape === 'hatch') {
      // Short, boxy, upright.
      ctx.moveTo(22, -9);
      ctx.lineTo(16, -12);
      ctx.lineTo(-18, -12);
      ctx.lineTo(-22, -8);
      ctx.lineTo(-22, 8);
      ctx.lineTo(-18, 12);
      ctx.lineTo(16, 12);
      ctx.lineTo(22, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Coupe: tapered nose, sloping tail.
      ctx.moveTo(26, -5);
      ctx.lineTo(18, -11);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-22, -7);
      ctx.lineTo(-22, 7);
      ctx.lineTo(-14, 12);
      ctx.lineTo(18, 11);
      ctx.lineTo(26, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Windshield and roof, so the front reads at speed.
    ctx.fillStyle = 'rgba(20,30,48,0.85)';
    ctx.fillRect(-2, -8, 10, 16);
    ctx.fillStyle = this.trim;
    ctx.fillRect(-12, -7, 8, 14);
    // Nose stripe and number, for the minimap and the screenshots.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(20, -2, 4, 4);
    ctx.restore();
  }
}

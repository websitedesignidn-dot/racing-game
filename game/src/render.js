// Sunset Ridge Grand Prix — rendering.
// One clear job: everything the player sees — the camera, the grass and
// trees, the Sunset Ridge loop with its curbs and chequered line, the
// cars, the speed lines and particles, the HUD that stays off the road,
// and the title, countdown, pause and results screens.

import { PLAYER_CARS, TOTAL_LAPS, TRACK_NAME, TRACK_WIDTH } from './config.js';
import { RACE_STATES, formatRaceTime } from './race.js';
import { nearestTrackSample, trackCurvatureAt, trackPointAt } from './track.js';

const VIEW_W = 1280;
const VIEW_H = 800;

// Small deterministic RNG so the scenery is the same every load.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 1300;
    this.camY = 900;
    this.camScale = 0.5;
    this.scenery = null;
    this.curbs = null;
  }

  buildScenery(track) {
    const rng = mulberry32(20261203);
    const trees = [];
    let guard = 0;
    while (trees.length < 120 && guard < 3000) {
      guard++;
      const x = 60 + rng() * 2480;
      const y = 60 + rng() * 1680;
      const near = nearestTrackSample(track, x, y, 0);
      if (near.distance > TRACK_WIDTH / 2 + 55) {
        trees.push({ x, y, r: 13 + rng() * 12, shade: rng() });
      }
    }
    const patches = [];
    for (let i = 0; i < 46; i++) {
      patches.push({
        x: rng() * 2600, y: rng() * 1800,
        r: 90 + rng() * 200,
        light: rng() > 0.5,
      });
    }
    this.scenery = { trees, patches };

    // Red-and-white curb ticks wherever the road bends hard.
    const curbs = [];
    for (let d = 0; d < track.length; d += 26) {
      const curve = trackCurvatureAt(track, d);
      if (Math.abs(curve) > 0.0016) {
        const point = trackPointAt(track, d);
        const nx = Math.cos(point.angle + Math.PI / 2);
        const ny = Math.sin(point.angle + Math.PI / 2);
        const red = Math.floor(d / 26) % 2 === 0;
        curbs.push({ x: point.x, y: point.y, nx, ny, red });
      }
    }
    this.curbs = curbs;
  }

  updateCamera(dt, race) {
    let targetX = 1300;
    let targetY = 900;
    let targetScale = 0.5;
    if (race.state !== RACE_STATES.TITLE) {
      targetX = race.player.x;
      targetY = race.player.y;
      targetScale = 1;
    }
    const k = 1 - Math.exp(-5 * dt);
    this.camX += (targetX - this.camX) * k;
    this.camY += (targetY - this.camY) * k;
    this.camScale += (targetScale - this.camScale) * k;
    // Keep the view inside the world, with a little grass to spare.
    const halfW = VIEW_W / 2 / this.camScale;
    const halfH = VIEW_H / 2 / this.camScale;
    this.camX = Math.max(halfW - 120, Math.min(2600 - halfW + 120, this.camX));
    this.camY = Math.max(halfH - 120, Math.min(1800 - halfH + 120, this.camY));
  }

  draw(race, particles, dt) {
    const ctx = this.ctx;
    const track = race.track;
    if (!this.scenery) this.buildScenery(track);
    this.updateCamera(dt, race);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2c5c2a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const s = this.camScale;
    ctx.setTransform(s, 0, 0, s, VIEW_W / 2 - this.camX * s, VIEW_H / 2 - this.camY * s);

    this.drawGrass();
    this.drawTrack(track);
    this.drawStartLine(track);
    this.drawTrees();
    particles.draw(ctx);
    for (const car of race.cars) car.draw(ctx);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawSpeedLines(race);
    if (race.state !== RACE_STATES.TITLE) this.drawHud(race);
    this.drawMinimap(race);
    if (race.state === RACE_STATES.TITLE) this.drawTitle(race);
    if (race.state === RACE_STATES.COUNTDOWN) this.drawCountdown(race);
    if (race.state === RACE_STATES.PAUSED) this.drawPaused();
    if (race.state === RACE_STATES.FINISHED) this.drawResults(race);
  }

  drawGrass() {
    const ctx = this.ctx;
    ctx.fillStyle = '#3f7a37';
    ctx.fillRect(-200, -200, 3000, 2200);
    for (const patch of this.scenery.patches) {
      ctx.fillStyle = patch.light ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.62, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTrack(track) {
    const ctx = this.ctx;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(track.points[0].x, track.points[0].y);
      for (let i = 1; i < track.points.length; i++) ctx.lineTo(track.points[i].x, track.points[i].y);
      ctx.closePath();
    };
    // White edge, then asphalt, then a dashed centre line.
    path();
    ctx.strokeStyle = '#e8e6df';
    ctx.lineWidth = TRACK_WIDTH + 12;
    ctx.lineJoin = 'round';
    ctx.stroke();
    path();
    ctx.strokeStyle = '#3a3d44';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke();
    path();
    ctx.strokeStyle = 'rgba(232,230,223,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Curbs on the hard corners.
    for (const curb of this.curbs) {
      const half = TRACK_WIDTH / 2 + 2;
      ctx.fillStyle = curb.red ? '#d23b2e' : '#f2f0e8';
      for (const side of [-1, 1]) {
        ctx.fillRect(
          curb.x + curb.nx * side * half - 5,
          curb.y + curb.ny * side * half - 5,
          10, 10,
        );
      }
    }
  }

  drawStartLine(track) {
    const ctx = this.ctx;
    const point = trackPointAt(track, 0);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle);
    const half = TRACK_WIDTH / 2;
    const cols = 8;
    const rows = 2;
    const cellW = 14;
    const cellH = (half * 2) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111114' : '#f5f5f0';
        ctx.fillRect(r * cellW - cellW, -half + c * cellH, cellW, cellH);
      }
    }
    ctx.restore();
    // The gantry banner over the line.
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle);
    ctx.fillStyle = '#ffb400';
    ctx.fillRect(-8, -half - 16, 16, 10);
    ctx.fillRect(-8, half + 6, 16, 10);
    ctx.restore();
  }

  drawTrees() {
    const ctx = this.ctx;
    for (const tree of this.scenery.trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(tree.x + 4, tree.y + 5, tree.r, tree.r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tree.shade > 0.5 ? '#2b5c26' : '#35702e';
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSpeedLines(race) {
    const player = race.player;
    if (!player || Math.abs(player.speed) < 360 || race.state !== RACE_STATES.RACING) return;
    const ctx = this.ctx;
    const strength = Math.min(1, (Math.abs(player.speed) - 360) / 240);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = Math.random() * VIEW_H;
      const x = Math.random() * VIEW_W;
      const len = 40 + Math.random() * 90 * strength;
      const dir = player.speed > 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * dir, y);
      ctx.stroke();
    }
  }

  drawHud(race) {
    const ctx = this.ctx;
    const player = race.player;
    ctx.fillStyle = 'rgba(10,13,18,0.82)';
    ctx.fillRect(0, 0, VIEW_W, 62);
    ctx.fillStyle = '#ffb400';
    ctx.fillRect(0, 62, VIEW_W, 3);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 24, 40);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#b9bec8';
    ctx.fillText(TRACK_NAME, 150, 40);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${player.speedKmh()} km/h`, VIEW_W / 2, 42);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#b9bec8';
    const best = player.bestLapMs === null ? 'BEST --:--.--' : `BEST ${formatRaceTime(player.bestLapMs)}`;
    ctx.fillText(best, VIEW_W / 2, 58);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`P${race.playerPosition()}/${race.cars.length}`, VIEW_W - 220, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(formatRaceTime(race.raceTimeMs), VIEW_W - 24, 38);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#b9bec8';
    ctx.fillText('TIME', VIEW_W - 24, 56);

    if (player.offTrack && race.state === RACE_STATES.RACING) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW_W / 2, 96);
    }
    if (player.drifting && race.state === RACE_STATES.RACING) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('DRIFT!', VIEW_W / 2, 122);
    }
  }

  drawMinimap(race) {
    const ctx = this.ctx;
    const w = 216;
    const h = 150;
    const x0 = VIEW_W - w - 16;
    const y0 = VIEW_H - h - 16;
    ctx.fillStyle = 'rgba(10,13,18,0.72)';
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x0, y0, w, h);
    const sx = w / 2600;
    const sy = h / 1800;
    ctx.beginPath();
    for (const p of race.track.points) {
      const px = x0 + p.x * sx;
      const py = y0 + p.y * sy;
      if (p === race.track.points[0]) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#8a8f99';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#b9bec8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MAP', x0 + 8, y0 + 16);
  }

  drawButton(button) {
    const ctx = this.ctx;
    ctx.fillStyle = button.primary ? '#ffb400' : button.selected ? '#2b3442' : '#1a1e26';
    ctx.strokeStyle = button.selected ? '#ffb400' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = button.selected ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.w, button.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = button.primary ? '#16181d' : '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + (button.sub ? 36 : 40));
    if (button.sub) {
      ctx.fillStyle = button.primary ? '#3a3320' : '#b9bec8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(button.sub, button.x + button.w / 2, button.y + 62);
    }
    if (button.color) {
      ctx.fillStyle = button.color;
      ctx.beginPath();
      ctx.roundRect(button.x + button.w / 2 - 34, button.y + 72, 68, 14, 7);
      ctx.fill();
    }
  }

  drawTitle(race) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('M A K E . F U N   •   R A C I N G', VIEW_W / 2, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('SUNSET RIDGE', VIEW_W / 2, 180);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('GRAND PRIX', VIEW_W / 2, 232);
    ctx.fillStyle = '#dfe3ea';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('3 laps around the Sunset Ridge Circuit — 5 cars, one winner. Brake early,', VIEW_W / 2, 282);
    ctx.fillText('drift the hairpin, and hold the racing line to the chequered flag.', VIEW_W / 2, 308);
    ctx.fillStyle = '#b9bec8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('CHOOSE YOUR CAR', VIEW_W / 2, 352);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate   •   ↓ / S brake & reverse   •   ← → / A D steer   •   P pause   •   R restart', VIEW_W / 2, 440);
    for (const button of race.buttons()) this.drawButton(button);
  }

  drawCountdown(race) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    if (race.countdownMs > 0) {
      const seconds = Math.ceil(race.countdownMs / 1000);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 150px system-ui, sans-serif';
      ctx.fillText(String(seconds), VIEW_W / 2, VIEW_H / 2 + 40);
    } else {
      ctx.fillStyle = '#39d97e';
      ctx.font = 'bold 150px system-ui, sans-serif';
      ctx.fillText('GO!', VIEW_W / 2, VIEW_H / 2 + 40);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('GET READY — LIGHTS OUT SOON', VIEW_W / 2, VIEW_H / 2 + 100);
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,10,14,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.fillStyle = '#b9bec8';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to resume — R restarts the race', VIEW_W / 2, VIEW_H / 2 + 44);
  }

  drawResults(race) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,10,14,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const panelX = 330;
    const panelY = 84;
    const panelW = 620;
    const panelH = 560;
    ctx.fillStyle = '#12151c';
    ctx.strokeStyle = '#ffb400';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();

    const order = race.finishOrder.length ? race.finishOrder : race.positions();
    const playerPos = order.indexOf(race.player) + 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('RACE COMPLETE', VIEW_W / 2, panelY + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(playerPos === 1 ? 'YOU WIN!' : `YOU FINISHED P${playerPos}`, VIEW_W / 2, panelY + 96);
    ctx.fillStyle = '#dfe3ea';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      `Total time ${formatRaceTime(race.player.finishTimeMs)}  •  Best lap ${formatRaceTime(race.player.bestLapMs)}`,
      VIEW_W / 2, panelY + 130,
    );

    const rowsY = panelY + 168;
    ctx.font = 'bold 18px system-ui, sans-serif';
    order.forEach((car, i) => {
      const y = rowsY + i * 46;
      if (car.isPlayer) {
        ctx.fillStyle = 'rgba(255,180,0,0.16)';
        ctx.fillRect(panelX + 24, y - 24, panelW - 48, 38);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(panelX + 52, y - 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`P${i + 1}`, panelX + 74, y);
      ctx.fillText(car.name, panelX + 130, y);
      ctx.textAlign = 'right';
      const timeText = car.finished
        ? formatRaceTime(car.finishTimeMs)
        : `LAP ${Math.min(car.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
      ctx.fillStyle = car.isPlayer ? '#ffd23f' : '#b9bec8';
      ctx.fillText(timeText, panelX + panelW - 40, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9bec8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R or click RACE AGAIN for another go', VIEW_W / 2, panelY + panelH - 24);
    for (const button of race.buttons()) this.drawButton(button);
  }
}

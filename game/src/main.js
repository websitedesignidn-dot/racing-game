// Sunset Ridge Grand Prix — entry point.
// One clear job: wire the modules together, run the game loop, turn car
// events into smoke and sparks, and offer the three screenshot setups
// (?shot=start, ?shot=play, ?shot=end) that pose the real game state for
// the camera. No gameplay logic lives here.

import { RACE_STATES } from './race.js';
import { Race } from './race.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { Particles } from './particles.js';
import { SoundEngine } from './audio.js';
import { driveAiCar } from './ai.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;

const race = new Race();
const input = new Input(canvas, race);
const renderer = new Renderer(canvas);
const particles = new Particles();
const sound = new SoundEngine();

const statusLine = document.getElementById('status');

// Screenshot setups: pose the real game state, then let the normal loop
// draw it. ?shot=start shows the countdown on the grid, ?shot=play a
// mid-race fight on lap 2, ?shot=end the results screen.
let shotAutoDrive = false;

function applyShotMode() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  if (shot === 'start') {
    race.selectCar(0);
    race.startRace();
    race.countdownMs = 1900; // the "2" light, cars on the grid
  } else if (shot === 'play') {
    // The autopilot holds the racing line until a human grabs the wheel,
    // so the posed race stays on the road while the camera is running.
    shotAutoDrive = true;
    race.selectCar(1);
    race.startRace();
    race.state = RACE_STATES.RACING;
    race.raceTimeMs = 72400;
    const track = race.track;
    const lapLen = track.length;
    race.player.placeAtDistance(track, lapLen * 1.55, 380);
    race.player.lap = 2;
    race.player.lapStartMs = 24000;
    race.player.lapTimesMs = [48200];
    race.player.bestLapMs = 48200;
    const aiProgress = [lapLen * 1.62, lapLen * 1.58, lapLen * 1.5, lapLen * 1.44];
    race.cars.slice(1).forEach((car, i) => {
      car.placeAtDistance(track, aiProgress[i], 340 + i * 12);
      car.lap = 2;
      car.lapStartMs = 24000;
    });
    race.player.slip = 55; // caught mid-drift through the S-section
    for (let i = 0; i < 8; i++) {
      particles.spawnSmoke(race.player.x - 20 - i * 6, race.player.y + 14, -30, 10);
    }
  } else if (shot === 'end') {
    race.selectCar(2);
    race.startRace();
    race.state = RACE_STATES.FINISHED;
    race.raceTimeMs = 151840;
    const track = race.track;
    // Vortex takes the win; the player comes home second.
    const aiFinishes = [148200, 154300, 156900, 159400];
    race.cars.slice(1).forEach((car, i) => {
      car.finished = true;
      car.finishTimeMs = aiFinishes[i];
      car.lap = 3;
      car.lapTimesMs = [48200, 47120, 52140];
      car.bestLapMs = 47120;
      car.placeAtDistance(track, track.length * 3 - 40 - i * 60, 0);
    });
    race.player.finished = true;
    race.player.finishTimeMs = 151840;
    race.player.lap = 3;
    race.player.lapTimesMs = [48200, 47120, 52140];
    race.player.bestLapMs = 47120;
    race.player.placeAtDistance(track, track.length * 3 - 40, 0);
    race.finishOrder = race.positions();
  }
}

applyShotMode();

// Test hook: the play-test drives the game through this handle.
window.__sunsetRidge = { race, input, particles, sound };

let lastTime = performance.now();
let lastCountdownSecond = 4;
let finishJinglePlayed = false;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  // Countdown beeps: one per light, a higher one for GO.
  if (race.state === RACE_STATES.COUNTDOWN) {
    const second = Math.ceil(race.countdownMs / 1000);
    if (second !== lastCountdownSecond && second > 0) {
      sound.countdownBeep(false);
      lastCountdownSecond = second;
    }
    if (race.countdownMs <= 0 && lastCountdownSecond !== 0) {
      sound.countdownBeep(true);
      lastCountdownSecond = 0;
    }
  } else {
    lastCountdownSecond = 4;
  }

  let driving = { throttle: 0, brake: 0, steer: 0 };
  if (race.state === RACE_STATES.RACING) {
    driving = input.drivingInput();
    if (shotAutoDrive && !input.anyDriveKey()) {
      driving = driveAiCar(race.player, race.track, dt, race.player.progress);
    }
  }
  race.update(dt, driving);

  // Turn car events into particles: smoke from drifting rear tyres,
  // sparks from the barrier, dust from the grass.
  for (const car of race.cars) {
    const rearX = car.x - Math.cos(car.angle) * 18;
    const rearY = car.y - Math.sin(car.angle) * 18;
    if (car.drifting) particles.spawnSmoke(rearX, rearY, -car.speed * 0.1, 0);
    if (car.scraping) {
      const nx = Math.cos(car.angle + Math.PI / 2);
      const ny = Math.sin(car.angle + Math.PI / 2);
      particles.spawnSparks(car.x + nx * 12, car.y + ny * 12, nx, ny);
    }
    if (car.offTrack && Math.abs(car.speed) > 150) particles.spawnDust(rearX, rearY);
  }
  particles.update(dt);
  sound.setEngine(race.state === RACE_STATES.RACING ? race.player.speedKmh() : 0);

  if (race.state === RACE_STATES.FINISHED && !finishJinglePlayed) {
    sound.finishFanfare();
    finishJinglePlayed = true;
  }
  if (race.state !== RACE_STATES.FINISHED) finishJinglePlayed = false;

  renderer.draw(race, particles, dt);

  const status = race.state === RACE_STATES.RACING
    ? `Lap ${race.player.lap} of 3, position ${race.playerPosition()} of ${race.cars.length}, ${race.player.speedKmh()} kilometres per hour.`
    : race.state === RACE_STATES.FINISHED
      ? `Race finished, position ${race.playerPosition()} of ${race.cars.length}.`
      : 'Sunset Ridge Grand Prix. Choose a car and start the race.';
  if (statusLine.textContent !== status) statusLine.textContent = status;

  requestAnimationFrame(frame);
}

// Audio may only start after a gesture.
window.addEventListener('pointerdown', () => sound.ensure(), { once: true });
window.addEventListener('keydown', () => sound.ensure(), { once: true });

requestAnimationFrame(frame);

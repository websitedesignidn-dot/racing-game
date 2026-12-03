// Sunset Ridge Grand Prix — race state.
// One clear job: own the race itself — its screens (title, countdown,
// racing, paused, finished), its clock, its positions, and its results.
// It knows nothing about pixels; the renderer asks it what to draw.

import { AI_DRIVERS, PLAYER_CARS, TOTAL_LAPS, TRACK_NAME } from './config.js';
import { RaceCar } from './car.js';
import { buildTrack } from './track.js';
import { driveAiCar } from './ai.js';

export const RACE_STATES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  PAUSED: 'paused',
  FINISHED: 'finished',
};

export function formatRaceTime(ms) {
  if (ms === null || ms === undefined) return '--:--.--';
  const totalSeconds = Math.max(0, ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const hundredths = Math.floor((totalSeconds - Math.floor(totalSeconds)) * 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export class Race {
  constructor() {
    this.track = buildTrack();
    this.state = RACE_STATES.TITLE;
    this.selectedCarIndex = 0;
    this.countdownMs = 0;
    this.raceTimeMs = 0;
    this.player = null;
    this.cars = [];
    this.finishOrder = [];
    this.buildField();
  }

  buildField() {
    const playerDef = PLAYER_CARS[this.selectedCarIndex];
    this.player = new RaceCar(playerDef, true);
    this.cars = [this.player];
    for (const def of AI_DRIVERS) this.cars.push(new RaceCar(def, false));
    // Player starts at the back of the grid: overtaking is the game.
    this.player.placeOnGrid(this.track, 4);
    this.cars.slice(1).forEach((car, i) => car.placeOnGrid(this.track, i));
  }

  selectCar(index) {
    this.selectedCarIndex = ((index % PLAYER_CARS.length) + PLAYER_CARS.length) % PLAYER_CARS.length;
    this.buildField();
  }

  startRace() {
    this.buildField();
    this.state = RACE_STATES.COUNTDOWN;
    this.countdownMs = 3000;
    this.raceTimeMs = 0;
    this.finishOrder = [];
  }

  togglePause() {
    if (this.state === RACE_STATES.RACING) this.state = RACE_STATES.PAUSED;
    else if (this.state === RACE_STATES.PAUSED) this.state = RACE_STATES.RACING;
  }

  restartToTitle() {
    this.state = RACE_STATES.TITLE;
    this.buildField();
  }

  // Positions, best first: finished cars by finish time, then the rest by
  // how far along the loop they have travelled.
  positions() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  playerPosition() {
    return this.positions().indexOf(this.player) + 1;
  }

  update(dt, playerInput) {
    if (this.state === RACE_STATES.COUNTDOWN) {
      this.countdownMs -= dt * 1000;
      // Let the "GO!" flash for a beat before the clock starts.
      if (this.countdownMs <= -450) {
        this.state = RACE_STATES.RACING;
        for (const car of this.cars) car.lapStartMs = 0;
      }
      return;
    }
    if (this.state !== RACE_STATES.RACING) return;
    this.raceTimeMs += dt * 1000;

    const playerProgress = this.player.progress;
    for (const car of this.cars) {
      const input = car.isPlayer
        ? playerInput
        : driveAiCar(car, this.track, dt, playerProgress);
      car.update(dt, input, this.track, this.raceTimeMs);
    }
    if (this.player.finished && this.state === RACE_STATES.RACING) {
      this.state = RACE_STATES.FINISHED;
      this.finishOrder = this.positions();
    }
  }

  // Buttons on the current screen, in screen pixels (1280x800 canvas).
  // The renderer draws them; the input module clicks them.
  buttons() {
    if (this.state === RACE_STATES.TITLE) {
      const buttons = [];
      PLAYER_CARS.forEach((car, i) => {
        buttons.push({
          x: 290 + i * 240, y: 470, w: 220, h: 110,
          label: car.name, sub: car.blurb, color: car.color,
          selected: i === this.selectedCarIndex,
          action: () => this.selectCar(i),
        });
      });
      buttons.push({
        x: 490, y: 610, w: 300, h: 64, label: 'START RACE',
        primary: true, action: () => this.startRace(),
      });
      return buttons;
    }
    if (this.state === RACE_STATES.FINISHED) {
      return [
        { x: 400, y: 668, w: 220, h: 56, label: 'RACE AGAIN', primary: true, action: () => this.startRace() },
        { x: 660, y: 668, w: 220, h: 56, label: 'CHANGE CAR', action: () => this.restartToTitle() },
      ];
    }
    return [];
  }

  handleClick(x, y) {
    for (const button of this.buttons()) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        button.action();
        return true;
      }
    }
    return false;
  }
}

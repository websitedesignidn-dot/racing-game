// Sunset Ridge Grand Prix — keyboard and mouse input.
// One clear job: turn keys and clicks into the race's language: driving
// inputs, pause and restart, and clicks on the title and results buttons.

export class Input {
  constructor(canvas, race) {
    this.keys = new Set();
    this.race = race;
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(event.key.toLowerCase());
      if (event.key === 'p' || event.key === 'P') race.togglePause();
      if (event.key === 'r' || event.key === 'R') {
        if (race.state === 'racing' || race.state === 'paused' || race.state === 'finished') race.startRace();
      }
      if (event.key === 'Enter' || event.key === ' ') {
        if (race.state === 'title') race.startRace();
        else if (race.state === 'finished') race.startRace();
      }
      if (event.key === 'm' || event.key === 'M') {
        window.dispatchEvent(new CustomEvent('sunsetridge:toggle-mute'));
      }
      if (race.state === 'title' && (event.key === 'ArrowLeft' || event.key === 'a')) {
        race.selectCar(race.selectedCarIndex - 1);
      }
      if (race.state === 'title' && (event.key === 'ArrowRight' || event.key === 'd')) {
        race.selectCar(race.selectedCarIndex + 1);
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('click', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * (canvas.width / rect.width);
      const y = (event.clientY - rect.top) * (canvas.height / rect.height);
      race.handleClick(x, y);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Whether any driving key is held right now.
  anyDriveKey() {
    const k = this.keys;
    return ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']
      .some((key) => k.has(key));
  }

  // Driving input for the player car, from the keys held right now.
  drivingInput() {
    const k = this.keys;
    const up = k.has('arrowup') || k.has('w');
    const down = k.has('arrowdown') || k.has('s');
    const left = k.has('arrowleft') || k.has('a');
    const right = k.has('arrowright') || k.has('d');
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
    };
  }
}

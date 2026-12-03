// Sunset Ridge Grand Prix — sound.
// One clear job: every sound the game makes, all of it synthesised with
// WebAudio oscillators — no audio files, no network. A countdown beep, a
// rising engine hum tied to speed, and a short finish fanfare.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    window.addEventListener('sunsetridge:toggle-mute', () => {
      this.muted = !this.muted;
      if (this.engineGain) this.engineGain.gain.value = 0;
    });
  }

  // Browsers only let audio start after a gesture, so this is called from
  // the first click or keypress that starts a race.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }

  // Engine pitch and volume follow the player's speed.
  setEngine(speedKmh) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const target = this.muted ? 0 : Math.min(0.05, 0.012 + speedKmh / 4200);
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.9, this.ctx.currentTime, 0.08);
  }

  beep(frequency, durationMs, volume = 0.12) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + durationMs / 1000);
  }

  countdownBeep(isGo) {
    this.beep(isGo ? 880 : 440, isGo ? 320 : 140);
  }

  finishFanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1047].forEach((freq, i) => {
      window.setTimeout(() => this.beep(freq, 260, 0.14), i * 130);
    });
  }
}

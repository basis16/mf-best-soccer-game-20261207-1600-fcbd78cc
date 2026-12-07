// Synthesised sound for Greenfield Derby — no audio files, everything is
// built with the Web Audio API so the game stays offline and self-contained.
// A soft kick thump, a referee whistle, a crowd cheer (filtered noise) and
// a short goal jingle, all original.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._cheerGain = null;
  }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  // Call from any user gesture so the browser unlocks audio.
  unlock() {
    this._ensure();
  }

  _tone(freq, dur, type, gain, slideTo) {
    const ctx = this._ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  kick(power = 1) {
    this._tone(150, 0.12, 'sine', 0.35 * power, 55);
  }

  pass() {
    this._tone(220, 0.07, 'triangle', 0.16, 160);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      const ctx = this._ensure();
      if (!ctx || !this.enabled) return;
      const t0 = ctx.currentTime + i * 0.28;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      osc.frequency.setValueAtTime(2150, t0 + 0.06);
      osc.frequency.setValueAtTime(2350, t0 + 0.12);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
      g.gain.setValueAtTime(0.12, t0 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    }
  }

  // Crowd roar: a swell of filtered noise that fades over ~2.5 s.
  cheer() {
    const ctx = this._ensure();
    if (!ctx || !this.enabled) return;
    const dur = 2.6;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.min(1, i / (ctx.sampleRate * 0.25));
      const fade = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * env * fade * fade * 0.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start();
  }

  goalJingle() {
    // Rising three-note figure: C5 - E5 - G5, original and short.
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      const ctx = this._ensure();
      if (!ctx || !this.enabled) return;
      const t0 = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    });
  }
}

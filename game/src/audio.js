// Spansmith — sound. One job: small synthesized effects, no audio files.
// Everything is built from oscillators and filtered noise at first use, so
// the game ships zero assets and loads nothing over the network.
export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastCreak = 0;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  unlock() { this.ensure(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  click() { this.blip(660, 0.05, 0.08); }

  blip(freq, dur, gain) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }

  // A beam snapping: a short noise burst plus a low thump.
  snap(strength = 1) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    src.start(t);
    this.blip(90, 0.18, 0.35 * strength);
  }

  // Wood under load groans. Throttled: at most one creak every 300 ms.
  creak() {
    const now = Date.now();
    if (now - this.lastCreak < 300 || this.muted) return;
    this.lastCreak = now;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t);
    o.frequency.linearRampToValueAtTime(90, t + 0.25);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 400;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.3);
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.22, 0.16), i * 110);
    });
  }
}

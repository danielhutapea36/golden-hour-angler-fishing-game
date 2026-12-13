// Golden Hour Angler — synthesized sound. No audio files: every sound is
// built from WebAudio oscillators and filtered noise, so the game loads
// nothing over the network and plays the same offline.

const NOTE = {
  plip: 660,
  strike: 880,
  snap: 140,
  coin: 1180,
};

export class AnglerAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  // Created lazily on the first user gesture, so browsers allow it.
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      this.context = new Ctor();
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopAmbient();
    else this.startAmbient();
    return this.muted;
  }

  tone(freq, seconds, type, gainValue, when = 0, slideTo = null) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(this.context.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  noise(seconds, filterFreq, gainValue, when = 0, type = 'lowpass') {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + when;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter).connect(gain).connect(this.context.destination);
    source.start(now);
    source.stop(now + seconds);
  }

  cast() {
    this.noise(0.35, 900, 0.12, 0, 'bandpass');
    this.tone(320, 0.25, 'sine', 0.06, 0, 520);
  }

  splash(big = false) {
    this.noise(big ? 0.5 : 0.28, big ? 500 : 800, big ? 0.22 : 0.12);
    this.tone(big ? 180 : 240, 0.2, 'sine', 0.07, 0, 90);
  }

  plip() {
    this.tone(NOTE.plip, 0.12, 'sine', 0.08, 0, 420);
  }

  bite() {
    this.tone(NOTE.strike, 0.16, 'triangle', 0.14);
    this.tone(NOTE.strike * 1.5, 0.16, 'triangle', 0.1, 0.09);
  }

  reelTick() {
    this.tone(1500 + Math.random() * 400, 0.03, 'square', 0.025);
  }

  lineSnap() {
    this.noise(0.18, 2400, 0.2, 0, 'highpass');
    this.tone(NOTE.snap, 0.3, 'sawtooth', 0.12, 0, 55);
  }

  escape() {
    this.tone(420, 0.4, 'sine', 0.08, 0, 160);
    this.splash(false);
  }

  catchFanfare(rare = false) {
    const notes = rare
      ? [523, 659, 784, 1047, 1319]
      : [523, 659, 784, 1047];
    notes.forEach((freq, i) => this.tone(freq, 0.22, 'triangle', 0.11, i * 0.09));
    this.tone(NOTE.coin, 0.3, 'sine', 0.08, notes.length * 0.09);
  }

  buy() {
    this.tone(880, 0.1, 'triangle', 0.09);
    this.tone(1319, 0.18, 'triangle', 0.09, 0.08);
  }

  denied() {
    this.tone(220, 0.16, 'square', 0.06);
    this.tone(185, 0.2, 'square', 0.06, 0.1);
  }

  dayEnd() {
    [392, 494, 587].forEach((freq, i) => this.tone(freq, 0.3, 'sine', 0.07, i * 0.12));
  }

  // A quiet lake: soft filtered noise like lapping water, plus a slow
  // two-note bird call every few seconds.
  startAmbient() {
    if (!this.context || this.muted || this.ambientNodes) return;
    const ctx = this.context;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 3;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();
    this.ambientNodes = { source, lfo, gain };
    const bird = () => {
      if (!this.ambientNodes || this.muted) return;
      const at = ctx.currentTime + 0.05;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, at);
      osc.frequency.exponentialRampToValueAtTime(3100, at + 0.09);
      osc.frequency.exponentialRampToValueAtTime(2600, at + 0.18);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.02, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.25);
      this.ambientTimer = window.setTimeout(bird, 4000 + Math.random() * 5000);
    };
    this.ambientTimer = window.setTimeout(bird, 2500);
  }

  stopAmbient() {
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    if (this.ambientNodes) {
      try {
        this.ambientNodes.source.stop();
        this.ambientNodes.lfo.stop();
      } catch {
        /* already stopped */
      }
      this.ambientNodes = null;
    }
  }
}

// Small synthesized sound effects. Nothing is recorded or downloaded.

export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  unlock(): void {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : 0.22;
        this.master.connect(this.context.destination);
        const length = this.context.sampleRate;
        this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let index = 0; index < length; index++) samples[index] = Math.random() * 2 - 1;
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch { /* Audio is optional when a browser blocks it. */ }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.context.currentTime, 0.015);
  }

  private ready(): boolean {
    return !!this.context && !!this.master && !this.muted && this.context.state === 'running';
  }

  private tone(frequency: number, duration: number, delay = 0, type: OscillatorType = 'sine', volume = 0.5, slideTo?: number): void {
    if (!this.ready()) return;
    const context = this.context!;
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(volume, now + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(envelope).connect(this.master!);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  private hiss(duration: number, frequency: number, volume: number, delay = 0, q = 0.8): void {
    if (!this.ready() || !this.noise) return;
    const context = this.context!;
    const now = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(volume, now + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(envelope).connect(this.master!);
    source.start(now, Math.random() * 0.5);
    source.stop(now + duration + 0.02);
  }

  select(): void { this.tone(620, 0.06, 0, 'triangle', 0.18); }
  pickup(): void { this.tone(520, 0.08, 0, 'sine', 0.3, 780); this.hiss(0.12, 1800, 0.18); }
  deliver(count: number): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (let index = 0; index < Math.min(5, count + 1); index++) this.tone(notes[index], 0.18, index * 0.06, 'triangle', 0.24);
  }
  bump(): void { this.hiss(0.22, 380, 0.9, 0, 0.6); this.tone(95, 0.25, 0, 'sine', 0.6, 50); }
  bumper(): void { this.tone(180, 0.16, 0, 'sine', 0.5, 120); this.hiss(0.12, 900, 0.3); }
  snap(): void { this.tone(900, 0.12, 0, 'sawtooth', 0.12, 220); this.hiss(0.25, 2600, 0.4); }
  sandbar(): void { this.hiss(0.6, 700, 0.25, 0, 0.4); }
  treasure(): void { [1046.5, 1318.5, 1568, 2093].forEach((note, index) => this.tone(note, 0.22, index * 0.07, 'sine', 0.16)); }
  horn(short = false): void {
    const length = short ? 0.3 : 0.7;
    this.tone(146.8, length, 0, 'sawtooth', 0.09);
    this.tone(220, length, 0, 'triangle', 0.12);
  }
  bell(): void { this.tone(880, 0.9, 0, 'sine', 0.22); this.tone(1320, 0.6, 0, 'sine', 0.08); }
  tick(urgent: boolean): void { this.tone(urgent ? 1100 : 760, 0.05, 0, 'square', 0.06); }
  buy(): void { this.tone(988, 0.08, 0, 'square', 0.08); this.tone(1318.5, 0.2, 0.07, 'triangle', 0.2); }
  fanfare(): void { [392, 523.25, 659.25, 783.99].forEach((note, index) => this.tone(note, 0.4, index * 0.1, 'triangle', 0.3)); }
  defeat(): void { [392, 329.63, 261.63, 196].forEach((note, index) => this.tone(note, 0.5, index * 0.16, 'triangle', 0.24)); }
}

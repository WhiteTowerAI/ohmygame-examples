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
  play(): void { this.hiss(0.12, 2400, 0.35); this.tone(260, 0.08, 0, 'triangle', 0.15); }
  hit(): void { this.hiss(0.16, 500, 0.9, 0, 0.6); this.tone(110, 0.18, 0, 'sine', 0.6, 50); }
  hurt(): void { this.hiss(0.2, 300, 0.9, 0, 0.6); this.tone(90, 0.25, 0, 'square', 0.18, 45); }
  blocked(): void { this.hiss(0.2, 3200, 0.4); this.tone(900, 0.05, 0, 'triangle', 0.1); }
  steam(): void { this.hiss(0.55, 3600, 0.5, 0, 0.5); }
  ignite(): void { this.hiss(0.35, 900, 0.5); this.tone(180, 0.35, 0, 'sawtooth', 0.08, 420); }
  scorch(): void { this.hiss(0.25, 1400, 0.4); }
  turn(): void { this.tone(440, 0.09, 0, 'triangle', 0.14); this.tone(660, 0.12, 0.07, 'triangle', 0.12); }
  victory(): void { [392, 523.25, 659.25, 783.99].forEach((note, index) => this.tone(note, 0.4, index * 0.1, 'triangle', 0.32)); }
  defeat(): void { [392, 329.63, 261.63, 196].forEach((note, index) => this.tone(note, 0.5, index * 0.16, 'triangle', 0.26)); }
}

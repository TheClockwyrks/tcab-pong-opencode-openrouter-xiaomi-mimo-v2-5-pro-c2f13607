export class Audio {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private started = false;

  get muted(): boolean { return this._muted; }
  set muted(v: boolean) { this._muted = v; }

  private ensure(): AudioContext | null {
    if (this._muted) return null;
    if (!this.started) {
      this.started = true;
      try {
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private blip(freq: number, dur: number, vol: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur);
  }

  paddleHit(): void { this.blip(660, 0.08, 0.15); }
  wallBounce(): void { this.blip(440, 0.06, 0.1); }
  score(): void { this.blip(330, 0.25, 0.2); }

  resume(): void {
    this.ensure();
  }
}

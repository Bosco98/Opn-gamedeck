// Short, independent synthesized effects. No soundtrack or samples.
export class Sound {
  private context?: AudioContext;
  constructor(private settings: { sound: boolean; effectsVolume: number }) {}
  enable() {
    if (!this.settings.sound) return;
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") void this.context.resume();
  }
  private pulse(
    frequency: number,
    duration = 0.08,
    type: OscillatorType = "sine",
  ) {
    const ctx = this.context;
    if (!ctx || !this.settings.sound || !this.settings.effectsVolume) return;
    const voice = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime;
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, start);
    voice.frequency.exponentialRampToValueAtTime(
      frequency * 0.22,
      start + duration,
    );
    gain.gain.setValueAtTime(this.settings.effectsVolume * 0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    voice.connect(gain).connect(ctx.destination);
    voice.start(start);
    voice.stop(start + duration);
  }
  tick() {
    this.pulse(540, 0.04);
  }
  select() {
    this.pulse(830);
  }
  mix() {
    this.pulse(1060, 0.14);
  }
  clear() {
    this.pulse(370);
  }
  slam() {
    this.pulse(176, 0.3, "triangle");
  }
  event(e: { kind: string }) {
    if (e.kind === "hit") this.pulse(181, 0.13, "sawtooth");
    if (e.kind === "cast" || e.kind === "dash")
      this.pulse(466, 0.18, "triangle");
  }
  finish() {
    this.slam();
  }
  stage() {}
  configure() {}
  prepare() {}
  begin() {}
  track() {}
  scenery() {}
  footfalls() {}
}

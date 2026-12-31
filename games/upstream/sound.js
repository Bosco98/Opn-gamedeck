// Original short non-musical feedback for the OpenDeck build.
export function createSound() {
  let ctx,
    muted = false;
  function start() {
    if (!window.AudioContext) return;
    ctx ??= new AudioContext();
    ctx.resume().catch(() => {});
  }
  function cue(hz, end, duration) {
    if (!ctx || muted || ctx.state !== "running") return;
    const t = ctx.currentTime,
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.052, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }
  return {
    start,
    setMuted(v) {
      muted = v;
    },
    setMusic() {},
    setPaused() {},
    update() {},
    select: () => cue(440, 190, 0.09),
    land: () => cue(135, 43, 0.13),
    jump: () => cue(180, 435, 0.22),
    glide: () => cue(156, 312, 0.45),
    collect: () => cue(725, 1590, 0.33),
    win: () => cue(200, 1200, 0.8),
    ignite: () => cue(80, 690, 0.6),
  };
}

// One graph per page. Short sounds share the noise buffer and output compressor.
export function createMix() {
  let ctx, bus, noise;
  function resume() {
    if (ctx && ctx.state !== "running" && ctx.state !== "closed" && !document.hidden)
      ctx.resume().catch(() => {});
  }
  function unlock() {
    if (!window.AudioContext) return;
    if (!ctx) {
      try {
        ctx = new AudioContext({ latencyHint: "interactive" });
      } catch {
        return;
      }
      bus = ctx.createDynamicsCompressor();
      bus.threshold.value = -15;
      bus.knee.value = 10;
      bus.ratio.value = 5;
      bus.attack.value = 0.003;
      bus.release.value = 0.14;
      bus.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) ctx.suspend().catch(() => {});
        else resume();
      });
      for (const event of [
        "fullscreenchange",
        "webkitfullscreenchange",
        "keydown",
        "pointerdown",
        "touchend",
      ])
        document.addEventListener(event, resume, true);
      ctx.addEventListener("statechange", resume);
    }
    resume();
  }
  function route(gain, pan) {
    if (!pan || !ctx.createStereoPanner) {
      gain.connect(bus);
      return;
    }
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = Math.max(-1, Math.min(1, pan));
    gain.connect(stereo).connect(bus);
  }
  function voice(band, pan, harmonics) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    route(gain, pan);
    if (!band) {
      const source = ctx.createOscillator();
      if (harmonics)
        source.setPeriodicWave(
          ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics)),
        );
      source.connect(gain);
      return { source, pitch: source.frequency, level: gain.gain };
    }
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    filter.type = "bandpass";
    filter.Q.value = band;
    source.connect(filter).connect(gain);
    return { source, pitch: filter.frequency, level: gain.gain };
  }
  // A zero bandwidth parameter selects a pitched body. Other values set filter Q.
  function hit(from, to, seconds, volume, band = 0, pan = 0, delay = 0, attack = 0.003) {
    if (!ctx || document.hidden) return;
    const { source, pitch, level } = voice(band, pan);
    const t = ctx.currentTime + delay;
    pitch.setValueAtTime(from, t);
    pitch.exponentialRampToValueAtTime(to, t + seconds * 0.65);
    level.setValueAtTime(0, t);
    level.linearRampToValueAtTime(volume, t + attack);
    level.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.start(t, band ? Math.random() * noise.duration : 0);
    source.stop(t + seconds + 0.01);
  }
  // Continuous layers are allocated once, then smoothed across render frames.
  function layer(band, pan = 0, harmonics) {
    let v, lastFrequency, lastVolume;
    return (frequency, volume, smoothing = 0.06) => {
      if (!ctx) return;
      if (!v) {
        if (!volume) return;
        v = voice(band, pan, harmonics);
        v.pitch.value = frequency;
        v.source.start(0, band ? Math.random() * noise.duration : 0);
      }
      if (lastFrequency !== frequency) v.pitch.setTargetAtTime(frequency, ctx.currentTime, smoothing);
      if (lastVolume !== volume) v.level.setTargetAtTime(volume, ctx.currentTime, smoothing);
      lastFrequency = frequency;
      lastVolume = volume;
    };
  }
  return { unlock, hit, layer };
}

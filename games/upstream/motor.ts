// Render engine speed and controls locally, without the upstream audio bank.
export class ArcadeAudio {
  levels = { master: 1, effects: 1, engine: 0.7, music: 0, voice: 0 };
  muted = false;
  paused = false;
  raceAudioBlocked = false;
  radioBusy = false;
  recordBusy = false;
  announcerOn = false;
  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.motor = c.createOscillator();
      this.motor.type = "triangle";
      this.gain = c.createGain();
      this.gain.gain.value = 0;
      this.motor.connect(this.gain).connect(c.destination);
      this.motor.start();
    }
    if (this.ctx.state === "suspended") return this.ctx.resume().catch(() => {});
  }
  volume(k) {
    return this.levels[k] || 0;
  }
  setVolume(k, v) {
    if (["master", "effects", "engine"].includes(k)) this.levels[k] = Math.max(0, Math.min(1, v));
  }
  toggleChannel(k) {
    this.setVolume(k, this.volume(k) ? 0 : 1);
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.idleRaceAudio();
    return this.muted;
  }
  updateEngine(rpm, speed, drift, active, input, seat) {
    if (!this.ctx || seat === 1) return;
    const t = this.ctx.currentTime;
    this.motor.frequency.setTargetAtTime(38 + (rpm || 0) * 0.018, t, 0.035);
    const v =
      this.paused || this.muted || !active
        ? 0
        : this.levels.master * this.levels.engine * (input?.throttle ? 0.12 : 0.05);
    this.gain.gain.setTargetAtTime(v, t, 0.05);
  }
  setPaused(v) {
    this.paused = v;
    if (v) this.idleRaceAudio();
  }
  idleRaceAudio() {
    this.updateEngine(0, 0, 0, false);
  }
  syncVisibility() {
    if (document.hidden) this.idleRaceAudio();
  }
  menuChime() {
    this.playBeep(450);
  }
  playBeep(hz) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.value = Number.isFinite(hz) ? hz : 230;
    g.gain.value = 0.06 * this.levels.master * this.levels.effects;
    g.gain.setTargetAtTime(0, t, 0.032);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(t + 0.16);
  }
  async menuVoice() {}
  async prepareCourseMusic() {}
  async primeAudio() {
    return this.unlock();
  }
  playCollision() {
    this.playBeep(78);
  }
  playPerfectShift() {
    this.playBeep(590);
  }
  playCheckpointJingle() {
    this.playBeep(790);
  }
}
for (const method of "announce bayTrackside championshipMusic fadeFinish finishRecord harbourTrackside playFinish playFinishMusic prepareRadio prepareSalute previewCourse previewEngine resultVoice resumePreview ridgeTrackside salute setMenuMusic startBGM startFinalLap stopBGM stopEnginePreview stopMenuVoice stopPreview toggleMusic trackside trainHorn".split(
  " ",
))
  ArcadeAudio.prototype[method] = () => {};

import type { Skier } from './sim/world.ts'
let context: AudioContext | undefined
let noise: AudioBuffer | undefined
let mix: GainNode | undefined
let wind: BiquadFilterNode | undefined
export function wake(): void {
  if (!window.AudioContext) return
  if (!context) {
    const a = new AudioContext()
    context = a
    noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = a.createBufferSource()
    src.buffer = noise
    src.loop = true
    mix = a.createGain()
    mix.gain.value = 0
    wind = a.createBiquadFilter()
    wind.type = 'bandpass'
    src.connect(wind).connect(mix).connect(a.destination)
    src.start()
  }
  if (context.state === 'suspended') void context.resume().catch(() => undefined)
}
export function quiet(): void {
  if (context && mix) mix.gain.setTargetAtTime(0, context.currentTime, 0.025)
}
export function effects(p: Skier, old: Skier): void {
  if (!context || !noise || !mix || !wind) return
  const t = context.currentTime
  const carve = Math.abs(p.edge)
  if (p !== old) {
    wind.frequency.setTargetAtTime(340 + carve * 1450 + p.speed * 10, t, 0.08)
    mix.gain.setTargetAtTime(p.time ? 0 : p.air ? 0.016 : p.speed * 0.0015 + carve * 0.07, t, 0.05)
  }
  const scored = p.hits !== old.hits,
    impact = p.landing > old.landing
  if (!impact && !scored) return
  const source = context.createBufferSource(),
    tone = context.createBiquadFilter(),
    level = context.createGain()
  source.buffer = noise
  tone.type = scored ? 'bandpass' : 'lowpass'
  tone.Q.value = scored ? 12 : 1
  tone.frequency.setValueAtTime(scored ? 570 : 1030, t)
  tone.frequency.exponentialRampToValueAtTime(scored ? 2100 : 108, t + 0.17)
  level.gain.setValueAtTime(0.001, t)
  level.gain.exponentialRampToValueAtTime(0.35, t + 0.012)
  level.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
  source.connect(tone).connect(level).connect(context.destination)
  source.start(t)
  source.stop(t + 0.29)
}

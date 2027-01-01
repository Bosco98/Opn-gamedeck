import { finish, slalom, slope, tangent, type Flag } from './course.ts'
export const STEP = 1 / 60
export interface Command {
  steer: number
  tuck: boolean
  brake: boolean
  jump: boolean
}
export interface Skier {
  x: number
  s: number
  speed: number
  edge: number
  vx: number
  air: number
  vy: number
  fold: number
  press: number
  landing: number
  flash: number
  note: string
  until: number
  score: number
  chain: number
  next: number
  hits: number
  time: number
  draft: boolean
  buffer: number
}
export interface Run {
  elapsed: number
  skiers: Skier[]
  flags: Flag[]
  crowns: boolean
}
function spawn(x: number): Skier {
  return {
    x,
    s: 0,
    speed: 10,
    edge: 0,
    vx: 0,
    air: 0,
    vy: 0,
    fold: 0,
    press: 0,
    landing: 0,
    flash: 0,
    note: '',
    until: 0,
    score: 0,
    chain: 0,
    next: 0,
    hits: 0,
    time: 0,
    draft: false,
    buffer: 0,
  }
}
export function race(pair: boolean, crowns: boolean): Run {
  return { elapsed: -2, flags: slalom(crowns ? 27 : 12), skiers: pair ? [spawn(-1), spawn(1)] : [spawn(0)], crowns }
}
function message(p: Skier, t: number, text: string) {
  p.note = text
  p.until = t + 1.15
}
function cross(p: Skier, g: Flag, t: number, x: number, air: number, crowns: boolean) {
  p.next++
  const miss = Math.abs(x - g.x)
  if (miss > 2.25 || (g.vault && air < 0.56)) {
    p.chain = 0
    if (g.vault && miss <= 2.25) {
      p.speed *= 0.84
      p.landing = 0.26
      message(p, t, 'Clipped ribbon')
    } else message(p, t, 'Missed gate')
    return
  }
  const bull = miss < 0.89
  p.hits++
  p.chain = Math.min(4, p.chain + 1)
  const gain = (g.vault ? 150 : 65) + (bull ? 65 : 0) + 25 * (p.chain - 1)
  p.score += gain
  p.speed = Math.min(37, p.speed + (bull ? 4.2 : 2.1))
  p.flash = 0.92
  const name = g.vault ? 'Air gate' : bull ? 'Perfect' : 'Clean'
  message(p, t, crowns ? name + '  +' + gain : name + '  ×' + p.chain)
}
function ride(p: Skier, key: Command, run: Run) {
  if (p.time) return
  const t = run.elapsed
  const start = p.s,
    x = p.x,
    h = p.air
  p.flash = Math.max(0, p.flash - STEP)
  p.landing = Math.max(0, p.landing - STEP)
  p.buffer = key.jump ? 0.13 : Math.max(0, p.buffer - STEP)
  if (p.buffer && !p.air && !p.press && p.landing < 0.15) {
    p.press = 0.095
    p.buffer = 0
  }
  if (p.press) {
    p.press = Math.max(0, p.press - STEP)
    if (!p.press) p.vy = 5.35
  }
  p.fold += ((key.tuck && !key.brake ? 1 : 0) - p.fold) * 0.115
  p.edge += (key.steer - p.edge) * (h ? 0.045 : 0.155)
  if (!h) {
    const drag = 0.0058 * (1 - p.fold * 0.36) * (p.draft ? 0.65 : 1)
    const gravity = -9.81 * slope(start)
    p.speed = Math.max(
      8,
      Math.min(
        37,
        p.speed + STEP * (gravity + 1.16 - drag * p.speed ** 2 - (key.brake ? 10 : 0) - Math.abs(p.edge) * 0.51),
      ),
    )
    const bend = (tangent(start + 2) - tangent(start - 2)) * 0.25
    const demand = p.edge * Math.min(10, p.speed * 0.69) - bend * p.speed ** 2 * (0.078 + 0.082 * p.fold)
    p.vx += (demand - p.vx) * 0.16
  } else p.vx += STEP * key.steer * 3
  p.x += STEP * p.vx
  if (Math.abs(p.x) > 5.2) {
    p.x = Math.sign(p.x) * 5.2
    p.vx *= 0.18
    p.speed = Math.max(8, p.speed - STEP * 4)
  }
  p.s += (p.speed * STEP) / Math.hypot(1, tangent(p.s))
  if (h || p.vy) {
    p.air += p.vy * STEP
    p.vy -= STEP * 12
    if (p.air <= 0) {
      p.vy = p.air = 0
      p.landing = 0.29
      if (Math.abs(p.edge) < 0.32) {
        if (p.flash > 0) p.speed = Math.min(37, p.speed + 1.35)
        if (t > p.until) message(p, t, 'Soft landing')
      } else p.speed *= 0.95
    }
  }
  const gate = run.flags[p.next]
  if (gate && p.s >= gate.s) {
    const f = (gate.s - start) / (p.s - start)
    cross(p, gate, t, x + (p.x - x) * f, h + (p.air - h) * f, run.crowns)
  }
  if (p.s >= finish) {
    p.time = t - (STEP * (p.s - finish)) / (p.s - start)
    p.s = finish
    p.speed = 0
    p.edge = p.air = p.vy = p.vx = 0
  }
}
export function step(run: Run, commands: Command[]): void {
  run.elapsed += STEP
  if (run.elapsed < 0) return
  for (const p of run.skiers)
    p.draft = run.skiers.some((q) => q.s - p.s > 1 && q.s - p.s < 9 && !q.time && Math.abs(q.x - p.x) < 1.6)
  run.skiers.forEach((p, i) => ride(p, commands[i], run))
}

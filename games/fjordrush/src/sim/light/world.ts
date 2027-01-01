import { height, slope, gates, width, end } from './course.ts'
const clamp = (x: number, l = 0, r = 1) => Math.max(l, Math.min(r, x))
const initial = () => ({
  s: 0,
  x: 0,
  heading: 0,
  speed: 16,
  air: 0,
  vy: 0,
  fold: 0,
  edge: 0,
  landing: 0,
  press: 0,
  time: 0,
  hit: 0,
  next: 0,
  msg: '',
  flash: 0,
  streak: 0,
  lean: 0,
  skid: 0,
  braking: 0,
  vertical: 0,
  horizontal: 0,
  load: 1,
  side: 1,
  shock: 0,
  slip: 0,
})
export type Skier = ReturnType<typeof initial>
export const start = (): Skier => initial()
export function step(p: Skier, dt: number, axis: number, tuck: boolean, brake: boolean, jump = false): void {
  if (p.s >= end) return
  p.time += dt
  p.flash -= dt
  const g = slope(p.s),
    ds0 = p.s,
    x0 = p.x
  const ground = p.air === 0
  const rough = clamp((Math.abs(p.x) - width + 4) / 4)
  const follow = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k))
  p.fold = follow(p.fold, tuck && !brake ? 1 : 0, 6)
  p.braking = follow(p.braking, brake && ground ? 1 : 0, brake ? 10 : 16)
  p.edge = follow(p.edge, axis * (ground ? 1 : 0.34), axis ? 11 : 18)
  if (axis && p.braking < 0.2) p.side = Math.sign(axis)
  const forward = Math.cos(p.heading)
  const m = 1 / Math.hypot(1, g * forward)
  const curvature = (slope(p.s + 0.35) - slope(p.s - 0.35)) / 0.7
  const force = clamp((9.81 + curvature * (forward * m * p.speed) ** 2) / Math.hypot(1, g), 0, 24)
  p.load = follow(p.load, ground ? force / 9.81 : 0, 14)
  const bite = Math.max(0, p.edge * Math.sign(axis))
  const pressure = clamp(0.56 + 0.44 * p.load, 0, 1.15)
  const radius = 34 - 14 * bite + 4 * p.fold
  const demand = (p.speed ** 2 / radius) * (0.2 + 0.8 * bite) * Math.abs(axis)
  const limit = (19.6 - 4 * p.fold) * pressure * (1 - 0.23 * rough)
  const lateral = ground ? Math.min(demand, limit) * (1 + 0.24 * p.braking) * Math.sign(axis) : 0
  p.slip = follow(p.slip, ground ? clamp((demand - limit) / 42) : 0, 12)
  p.skid = follow(p.skid, p.side * p.braking * 0.65 + p.slip * p.edge * 0.12, 17)
  if (axis && ground) p.heading = clamp(p.heading + (lateral * dt) / p.speed, -1.08, 1.08)
  p.lean = follow(p.lean, ground ? Math.atan2(lateral, 10) * 0.94 : 0, axis ? 10 : 13)
  const y = height(p.s) + p.air
  if (ground) {
    const drag = (0.0046 - 0.00265 * p.fold + 0.003 * p.braking) * p.speed ** 2
    const friction = (0.035 + 0.018 * bite + 0.044 * p.slip) * force
    const loss =
      friction + rough * rough * 8 + p.braking * (5 + p.speed * 0.22) + Math.abs(lateral) * (0.024 + 0.051 * p.slip)
    p.speed = clamp(p.speed + dt * (-9.81 * g * forward * m - drag - loss), 3, 44)
    p.horizontal = p.speed / Math.hypot(1, g * Math.cos(p.heading))
    p.vertical = g * p.horizontal * Math.cos(p.heading) + (jump ? 3.9 : 0)
  }
  const ds = dt * p.horizontal * Math.cos(p.heading)
  p.s += ds
  p.x += dt * p.horizontal * Math.sin(p.heading)
  const wall = width - 0.48
  if (Math.abs(p.x) > wall) {
    p.x = Math.sign(p.x) * wall
    if (Math.sign(p.heading) === Math.sign(p.x)) {
      p.speed *= Math.max(0.65, Math.cos(p.heading))
      p.heading = 0
    }
  }
  p.air = Math.max(0, y + p.vertical * dt - 4.905 * dt * dt - height(p.s))
  p.vertical -= 9.81 * dt
  p.vy = p.vertical - (slope(p.s) * ds) / dt
  if (p.air < 0.000001) {
    if (!ground) {
      const impact = Math.max(0, -p.vy)
      p.shock += Math.min(5, impact * 1.1)
      p.speed = Math.max(3, Math.hypot(p.horizontal, p.vertical) - impact * impact * 0.08)
    }
    p.vy = 0
    p.air = 0
  }
  p.shock += (-165 * p.landing - 19 * p.shock) * dt
  p.landing += p.shock * dt
  p.press = follow(p.press, clamp((p.load - 1) * 0.08, -0.046, 0.075), 13)
  const gate = gates[p.next]
  if (gate && p.s >= gate.s) {
    const dx = Math.abs(x0 + ((p.x - x0) * (gate.s - ds0)) / ds - gate.x)
    if (dx < gate.w) {
      p.hit++
      p.streak++
      p.msg = dx < 1.6 ? 'APEX' : p.streak > 1 ? p.streak + ' CLEAN' : 'CLEAN'
    } else {
      p.msg = 'MISS   +1.5 s'
      p.streak = 0
    }
    p.flash = 0.82
    p.next++
  }
}

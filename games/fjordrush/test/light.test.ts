import assert from 'node:assert/strict'
import { test } from 'node:test'
const { step, start } = await import('../src/sim/light/world.ts')
const { gates, end } = await import('../src/sim/light/course.ts')
function trial(dt: number, tuck: boolean) {
  const p = start()
  let maxAir = 0,
    peak = 0,
    hops = 0,
    load = 0,
    was = false
  for (let i = 0; i < 60 / dt && p.s < end; i++) {
    let g = gates[p.next]
    if (g.s - p.s < 7 && Math.abs(g.x - p.x) < g.w - 1 && gates[p.next + 1]) g = gates[p.next + 1]
    const err = Math.atan2(g.x - p.x, Math.max(7, g.s - p.s)) - p.heading
    const h = p.heading,
      air = p.air
    step(p, dt, Math.abs(err) > 0.025 ? Math.sign(err) : 0, tuck, false)
    if (air) assert.equal(p.heading, h)
    if (!was && p.air > 0) hops++
    was = !!p.air
    maxAir = Math.max(maxAir, p.air)
    peak = Math.max(peak, p.speed * 3.6)
    load = Math.max(load, p.landing)
  }
  assert.ok(peak < 160 && maxAir < 2)
  assert.equal(p.hit, 14)
  if (tuck) assert.ok(hops && load > 0)
  return p.time
}
test('Last Light rewards a tucked racing line', () => {
  assert.ok(trial(1 / 120, true) < trial(1 / 120, false))
  trial(1 / 240, true)
})
test('braking holds the released heading', () => {
  const p = start()
  for (let i = 0; i < 40; i++) step(p, 1 / 120, 1, false, false)
  const h = p.heading,
    v = p.speed
  for (let i = 0; i < 120; i++) step(p, 1 / 120, 0, false, true)
  assert.equal(h, p.heading)
  assert.ok(p.speed < v - 3)
})

test('jump requires ski contact', () => {
  const p = start()
  step(p, 1 / 120, 0, false, false, true)
  assert.ok(p.air > 0)
  const v = p.vertical
  step(p, 1 / 120, 1, false, false, true)
  assert.ok(p.vertical < v)
  assert.equal(p.heading, 0)
})

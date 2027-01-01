import assert from 'node:assert/strict'
import test from 'node:test'
import { race, step, type Command } from '../src/sim/world.ts'
import { finish, tangent } from '../src/sim/course.ts'
const idle = { steer: 0, tuck: false, brake: false, jump: false }
function ski(crowns: boolean, active: boolean, tuck: boolean) {
  const run = race(false, crowns)
  const p = run.skiers[0]
  for (let i = 0; i < 8000 && !p.time; i++) {
    const gate = run.flags[p.next]
    const keys: Command = { ...idle, tuck }
    if (gate && active) {
      keys.steer = Math.max(-1, Math.min(1, (gate.x - p.x - p.vx * 0.18) * 0.86))
      keys.jump = gate.vault && ((gate.s - p.s) * Math.hypot(1, tangent(p.s))) / p.speed < 0.54 && !p.air
    }
    step(run, [keys])
  }
  assert.equal(p.s, finish)
  return p
}
test('Each route is repeatable and all sixteen flags are reachable', () => {
  for (const crowns of [false, true]) {
    const fast = ski(crowns, true, true)
    assert.deepEqual(ski(crowns, true, true), fast)
    assert.equal(fast.hits, 16)
    assert.ok(fast.time < ski(crowns, true, false).time)
    assert.ok(fast.score > 2000)
    assert.ok(ski(crowns, false, true).score < 800)
  }
})
test('A clipped ribbon breaks a chain without stopping the skier', () => {
  const run = race(false, false),
    p = run.skiers[0],
    gate = run.flags[1]
  run.elapsed = 4
  Object.assign(p, { next: 1, s: gate.s - 0.01, x: gate.x, speed: 25, chain: 3 })
  step(run, [idle])
  assert.equal(p.chain, 0)
  assert.equal(p.score, 0)
  assert.ok(p.speed > 19 && p.speed < 23)
  assert.equal(p.next, 2)
})
test('A hop compresses first, launches one skier and returns to snow', () => {
  const r = race(true, true)
  r.elapsed = 1
  step(r, [idle, { ...idle, jump: true }])
  const [a, b] = r.skiers
  assert.ok(b.press > 0)
  assert.equal(b.air, 0)
  for (let i = 0; i < 30; i++) step(r, [idle, idle])
  assert.equal(a.air, 0)
  assert.ok(b.air > 1)
  for (let i = 0; i < 40; i++) step(r, [idle, idle])
  assert.equal(b.air, 0)
  assert.ok(b.landing > 0)
})
test('Finished skiers stop while their opponent can complete the race', () => {
  const r = race(true, false)
  for (let i = 0; i < 6200; i++) step(r, [idle, { ...idle, tuck: true }])
  const [a, b] = r.skiers
  assert.ok(a.time > b.time && b.time > 0)
  assert.equal(a.speed + b.speed, 0)
  assert.deepEqual(
    race(true, false).skiers.map((p) => p.score),
    [0, 0],
  )
})

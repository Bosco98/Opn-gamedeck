import assert from 'node:assert/strict'
import test from 'node:test'
import { createClock } from '../src/loop.ts'
import { STEP } from '../src/sim/world.ts'

const count = (rate: number): number => {
  const clock = createClock()
  let ticks = 0
  for (let i = 0; i < rate * 2; i++) clock.advance(1 / rate, () => ticks++)
  return ticks
}

test('two seconds are 120 ticks on every screen', () => {
  for (const rate of [30, 60, 120, 144]) assert.ok(Math.abs(count(rate) - 120) <= 1, `${rate} Hz gave ${count(rate)}`)
})

test('a frame between two ticks draws between them', () => {
  const clock = createClock()
  let ticks = 0
  const blend = clock.advance(STEP * 2.5, () => ticks++)
  assert.equal(ticks, 2)
  assert.ok(Math.abs(blend - 0.5) < 1e-6)
})

test('a long pause does not run hundreds of ticks', () => {
  let ticks = 0
  createClock().advance(30, () => ticks++)
  assert.ok(ticks <= 6)
})

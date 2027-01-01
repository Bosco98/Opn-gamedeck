import assert from 'node:assert/strict'
import test from 'node:test'
import { Keys } from '../src/input.ts'
test('Tap survives between ticks, stays on one seat and clears on pause', () => {
  const pad = new Keys()
  pad.press('Enter')
  pad.release('Enter')
  pad.press('KeyA')
  assert.equal(pad.read(0).steer, -1)
  assert.equal(pad.read(1).jump, true)
  assert.equal(pad.read(1).jump, false)
  pad.press('Space')
  pad.reset()
  assert.equal(pad.read(0).jump, false)
  assert.equal(pad.read(0).steer, 0)
})

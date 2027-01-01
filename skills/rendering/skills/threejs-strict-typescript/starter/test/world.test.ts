import assert from 'node:assert/strict'
import test from 'node:test'
import type { Controls, World } from '../src/sim/types.ts'
import { createWorld, FIELD, step } from '../src/sim/world.ts'

const toward = (world: World): Controls => ({
  right: world.orb.x - world.runner.x,
  forward: world.runner.z - world.orb.z,
})

test('the same seed and the same keys give the same run', () => {
  const runs = [createWorld(7), createWorld(7)]
  for (const world of runs) for (let i = 0; i < 1200; i++) step(world, toward(world))
  assert.ok(runs[0].score > 3)
  assert.deepEqual(runs[0], runs[1])
})

test('reaching the orb scores once and moves it', () => {
  const world = createWorld(3)
  const first = world.orb
  let events = step(world, toward(world))
  while (!events.length) events = step(world, toward(world))
  assert.deepEqual(events, [{ type: 'collect', at: first, score: 1 }])
  assert.notDeepEqual(world.orb, first)
})

test('the runner stays on the field', () => {
  const world = createWorld(5)
  for (let i = 0; i < 600; i++) step(world, { right: 1, forward: 1 })
  assert.deepEqual([world.runner.x, world.runner.z], [FIELD, -FIELD])
})

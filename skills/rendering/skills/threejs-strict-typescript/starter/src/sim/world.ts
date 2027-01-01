import { draw } from './random.ts'
import type { Controls, Point, SimEvent, World } from './types.ts'

export const STEP = 1 / 60
export const FIELD = 6
const SPEED = 5.5
const GRIP = 12
const REACH = 0.75

function placeOrb(seed: number): { orb: Point; seed: number } {
  const across = draw(seed)
  const along = draw(across.seed)
  const spread = (value: number): number => (value * 2 - 1) * (FIELD - 1)
  return { orb: { x: spread(across.value), z: spread(along.value) }, seed: along.seed }
}

export function createWorld(seed: number): World {
  return { tick: 0, runner: { x: 0, z: 0, vx: 0, vz: 0 }, score: 0, ...placeOrb(seed) }
}

export function step(world: World, controls: Controls): SimEvent[] {
  const { runner } = world
  const length = Math.max(1, Math.hypot(controls.right, controls.forward))
  const blend = 1 - Math.exp(-GRIP * STEP)
  runner.vx += ((controls.right / length) * SPEED - runner.vx) * blend
  runner.vz += ((-controls.forward / length) * SPEED - runner.vz) * blend
  runner.x = Math.max(-FIELD, Math.min(FIELD, runner.x + runner.vx * STEP))
  runner.z = Math.max(-FIELD, Math.min(FIELD, runner.z + runner.vz * STEP))
  world.tick++
  if (Math.hypot(runner.x - world.orb.x, runner.z - world.orb.z) > REACH) return []
  const at = world.orb
  world.score++
  Object.assign(world, placeOrb(world.seed))
  return [{ type: 'collect', at, score: world.score }]
}

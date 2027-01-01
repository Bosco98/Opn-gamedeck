import { createKeys } from './input.ts'
import { createClock } from './loop.ts'
import type { Point } from './sim/types.ts'
import { createWorld, step } from './sim/world.ts'
import { createActors } from './view/actors.ts'
import { createStage } from './view/stage.ts'

function find<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector)
  if (!(element instanceof type)) throw Error(`The page has no ${selector}`)
  return element
}

const score = find('#score', HTMLParagraphElement)
const stage = createStage(find('#game', HTMLCanvasElement))
const actors = createActors(stage.scene)
const keys = createKeys()
const clock = createClock()
const world = createWorld(1)
let before: Point = { ...world.runner }
let last = performance.now()

function tick(): void {
  before = { x: world.runner.x, z: world.runner.z }
  for (const event of step(world, keys.controls())) score.textContent = String(event.score)
}

function frame(now: number): void {
  const blend = clock.advance((now - last) / 1000, tick)
  last = now
  actors.place(before, world, blend)
  stage.draw()
  requestAnimationFrame(frame)
}

window.addEventListener('keydown', (event) => {
  if (keys.press(event.code)) event.preventDefault()
})
window.addEventListener('keyup', (event) => keys.release(event.code))
window.addEventListener('blur', () => keys.clear())
window.addEventListener('resize', () => stage.resize())
document.addEventListener('visibilitychange', () => clock.reset())
stage.resize()
requestAnimationFrame(frame)

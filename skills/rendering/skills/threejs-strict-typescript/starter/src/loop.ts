import { STEP } from './sim/world.ts'

const LONGEST_FRAME = 0.1

interface Clock {
  advance(seconds: number, tick: () => void): number
  reset(): void
}

export function createClock(): Clock {
  let waiting = 0
  return {
    advance(seconds, tick) {
      waiting += Math.min(seconds, LONGEST_FRAME)
      while (waiting >= STEP) {
        tick()
        waiting -= STEP
      }
      return waiting / STEP
    },
    reset() {
      waiting = 0
    },
  }
}

import type { Controls } from './sim/types.ts'

const KEYS: Readonly<Record<string, readonly [axis: keyof Controls, amount: number]>> = {
  KeyW: ['forward', 1],
  ArrowUp: ['forward', 1],
  KeyS: ['forward', -1],
  ArrowDown: ['forward', -1],
  KeyD: ['right', 1],
  ArrowRight: ['right', 1],
  KeyA: ['right', -1],
  ArrowLeft: ['right', -1],
}

interface Keys {
  press(code: string): boolean
  release(code: string): void
  clear(): void
  controls(): Controls
}

export function createKeys(): Keys {
  const held = new Set<string>()
  return {
    press(code) {
      if (!(code in KEYS)) return false
      held.add(code)
      return true
    },
    release(code) {
      held.delete(code)
    },
    clear() {
      held.clear()
    },
    controls() {
      const controls: Controls = { right: 0, forward: 0 }
      for (const code of held) {
        const [axis, amount] = KEYS[code]
        controls[axis] = Math.max(-1, Math.min(1, controls[axis] + amount))
      }
      return controls
    },
  }
}

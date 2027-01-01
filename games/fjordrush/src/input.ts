import type { Command } from './sim/world.ts'
const codes = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'],
]
export class Keys {
  held = new Set<string>()
  edges = new Set<string>()
  press(code: string): void {
    if (!this.held.has(code)) this.edges.add(code)
    this.held.add(code)
  }
  release(code: string): void {
    this.held.delete(code)
  }
  reset(): void {
    this.held.clear()
    this.edges.clear()
  }
  read(index: number): Command {
    const [left, right, up, down, action] = codes[index]
    return {
      steer: Number(this.held.has(right)) - Number(this.held.has(left)),
      brake: this.held.has(down),
      tuck: this.held.has(up),
      jump: this.edges.delete(action),
    }
  }
}

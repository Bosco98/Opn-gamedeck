import { draw } from './random.ts'

export const finish = 1470
export const centre = (s: number): number => 14 * Math.sin(s / 44) - 8 * Math.sin(s / 26) + 11 * Math.sin(s / 68)
export const height = (s: number): number => 0.22 * (finish - s) + 1.8 * Math.sin(s / 24) + 0.64 * Math.sin(s / 12)
export const slope = (s: number): number => (height(s + 1) - height(s - 1)) * 0.5
export const tangent = (s: number): number => (centre(s + 1) - centre(s - 1)) * 0.5
export const sheds = [190, 565, 940, 1315]
export interface Flag {
  s: number
  x: number
  vault: boolean
}
export function slalom(seed: number): Flag[] {
  return Array.from({ length: 16 }, (_, i) => {
    const choice = draw(seed)
    seed = choice.seed
    const s = 52 + i * 90
    const side = i === 0 ? -1 : choice.value < 0.5 ? -1 : 1
    return { s, x: side * (i === 0 ? 2 : 2.65), vault: i % 3 === 1 || i === 15 }
  })
}

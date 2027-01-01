export const width = 18
const line = [0, 7, -4, -9, 4, 10, 0, -7, 5, 9, -3, -8, 2, 0]

export const gates = line.map((x, i) => ({
  x,
  s: 42 + i * 49,
  w: i === line.length - 1 ? 13 : 5,
}))
export const end = gates.at(-1)!.s
export const height = (s: number): number =>
  -0.315 * s +
  1.55 * Math.sin(s / 25) +
  0.52 * Math.cos(s / 8.9) +
  0.06 * Math.cos(s / 3.9) +
  [174, 366, 561].reduce((v, c) => v + 0.985 * Math.exp(-(((s - c) / 10) ** 2)), 0)
export const slope = (s: number): number => (height(s + 0.1) - height(s - 0.1)) * 5

export interface Point {
  x: number
  z: number
}
export interface Controls {
  right: number
  forward: number
}
export interface Runner extends Point {
  vx: number
  vz: number
}
export interface World {
  tick: number
  seed: number
  runner: Runner
  orb: Point
  score: number
}
export type SimEvent = { type: 'collect'; at: Point; score: number }

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { shell } from './lighting.ts'
import { centre, height, slope, tangent } from '../sim/course.ts'
import type { Skier } from '../sim/world.ts'
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)
function piece(group: T.Group, geometry: T.BufferGeometry, mat: T.Material, point: T.Vector3) {
  const item = new T.Mesh(geometry, mat)
  item.position.copy(point)
  item.castShadow = item.receiveShadow = true
  group.add(item)
  return item
}
function oval(group: T.Group, mat: T.Material, pos: T.Vector3, x: number, y: number, z: number) {
  const obj = piece(group, new T.SphereGeometry(1, 24, 16), mat, pos)
  obj.scale.set(x, y, z)
  return obj
}
function plate(group: T.Group, mat: T.Material, pos: T.Vector3, x: number, y: number, z: number) {
  return piece(group, new RoundedBoxGeometry(x, y, z, 2, 0.035), mat, pos)
}
function joint(group: T.Group, mat: T.Material, top: number, foot: number) {
  const part = piece(group, new T.CylinderGeometry(top, foot, 1, 14), mat, vec(0, 0, 0))
  return (from: T.Vector3, to: T.Vector3) => {
    part.position.lerpVectors(from, to, 0.5)
    part.scale.y = from.distanceTo(to) + 0.022
    part.quaternion.setFromUnitVectors(up, from.clone().sub(to).normalize())
  }
}
interface Athlete {
  root: T.Group
  pose: (r: Skier) => void
}
export function athlete(slot: number): Athlete {
  const root = new T.Group(),
    trunk = new T.Group(),
    head = new T.Group()
  root.add(trunk)
  trunk.add(head)
  const suit = shell(slot ? 0x007f94 : 0xff3910),
    navy = shell(0x10142a),
    ivory = shell(0xfff3dc)
  const lime = new T.MeshStandardMaterial({ color: 0xeaff36, roughness: 0.32 })
  const mask = new T.MeshStandardMaterial({ color: 0x67d1f9, metalness: 0.83, roughness: 0.09, envMapIntensity: 2.4 })
  const profile = [
    [0.12, -0.03],
    [0.19, 0.05],
    [0.182, 0.23],
    [0.235, 0.42],
    [0.24, 0.5],
    [0.17, 0.565],
    [0.1, 0.58],
  ]
  const torso = piece(
    trunk,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      28,
    ),
    suit,
    vec(0, 0, 0),
  )
  torso.scale.z = 0.74
  oval(trunk, navy, vec(0, 0.018, 0), 0.21, 0.118, 0.146)
  plate(trunk, ivory, vec(0, 0.345, 0.148), 0.29, 0.29, 0.045)
  for (const i of [-1, 1]) plate(trunk, navy, vec(0.047 * i, 0.348, 0.175), 0.043, 0.178, 0.014).rotation.z = -0.15
  oval(trunk, navy, vec(0, 0.55, 0), 0.164, 0.122, 0.134)
  head.position.set(0, 0.703, -0.04)
  oval(head, navy, vec(0, -0.041, 0), 0.142, 0.162, 0.154)
  oval(head, ivory, vec(0, 0.035, 0), 0.165, 0.168, 0.182)
  oval(head, navy, vec(0, -0.016, -0.105), 0.177, 0.098, 0.131)
  oval(head, mask, vec(0, -0.018, -0.117), 0.172, 0.079, 0.124)
  for (const x of [-0.09, 0.09]) plate(head, navy, vec(x, 0.127, -0.084), 0.022, 0.021, 0.095).rotation.x = -0.75
  oval(head, navy, vec(0, -0.102, -0.143), 0.061, 0.048, 0.054)
  oval(head, navy, vec(0, 0.009, 0), 0.173, 0.052, 0.191)
  for (const sign of [-1, 1]) {
    plate(head, suit, vec(sign * 0.055, 0.188, 0), 0.035, 0.019, 0.132)
    oval(head, suit, vec(sign * 0.15, -0.036, 0.016), 0.03, 0.082, 0.064)
  }
  plate(trunk, navy, vec(0, 0.298, -0.143), 0.021, 0.45, 0.026)
  for (const side of [-1, 1]) {
    plate(trunk, ivory, vec(side * 0.106, 0.38, -0.139), 0.15, 0.048, 0.039).rotation.z = side * 0.39
    plate(trunk, navy, vec(side * 0.114, 0.165, -0.116), 0.099, 0.032, 0.044).rotation.z = side * 0.54
  }
  const poseSides = [-1, 1].map((side) => {
    const foot = new T.Group()
    root.add(foot)
    const outline = new T.Shape()
    outline.moveTo(-1.14, 0.17)
    outline.quadraticCurveTo(-1.01, 0.019, -0.78, 0.024)
    outline.lineTo(1, 0.044)
    outline.lineTo(1, 0.011)
    outline.lineTo(-0.78, 0)
    outline.quadraticCurveTo(-1.05, 0, -1.14, 0.17)
    const board = piece(
      foot,
      new T.ExtrudeGeometry(outline, { depth: 0.108, bevelEnabled: false }),
      lime,
      vec(0.054, 0, 0),
    )
    board.rotation.y = -Math.PI * 0.5
    plate(foot, navy, vec(0, 0.043, 0.17), 0.112, 0.034, 1.23)
    for (const z of [0.66, 0.74, 0.82]) plate(foot, suit, vec(0, 0.051, z), 0.111, 0.013, 0.043)
    plate(foot, navy, vec(0, 0.135, -0.037), 0.145, 0.175, 0.344)
    plate(foot, ivory, vec(0, 0.213, 0.015), 0.154, 0.181, 0.174)
    plate(foot, lime, vec(0, 0.246, 0.012), 0.16, 0.046, 0.185)
    const thigh = joint(root, navy, 0.113, 0.094),
      shin = joint(root, suit, 0.093, 0.063)
    const upper = joint(root, suit, 0.091, 0.076),
      fore = joint(root, ivory, 0.071, 0.046)
    const pole = joint(root, navy, 0.009, 0.012)
    const knee = oval(root, navy, vec(0, 0, 0), 0.099, 0.104, 0.097)
    const elbow = oval(root, suit, vec(0, 0, 0), 0.078, 0.085, 0.076)
    const fist = oval(root, navy, vec(0, 0, 0), 0.068, 0.08, 0.089)
    const tip = oval(root, lime, vec(0, 0, 0), 0.062, 0.012, 0.062)
    return (load: number, air: number, edge: number) => {
      foot.position.set(side * (0.19 + 0.1 * air), 0, 0)
      foot.rotation.set(air * 0.083, -side * air * 0.125, edge * 0.36)
      const hip = trunk.position.clone().add(vec(side * 0.113, 0, 0))
      const ankle = foot.position.clone().add(vec(0, 0.224, 0))
      const half = ankle.distanceTo(hip) * 0.5
      const fold = Math.sqrt(Math.max(0.002, 0.414 ** 2 - half ** 2))
      const bend = vec(0, hip.z - ankle.z, ankle.y - hip.y)
        .normalize()
        .multiplyScalar(fold)
      knee.position.lerpVectors(ankle, hip, 0.5).add(bend)
      thigh(hip, knee.position)
      shin(knee.position, ankle)
      const shoulder = vec(side * 0.222, 0.468, 0)
        .applyQuaternion(trunk.quaternion)
        .add(trunk.position)
      elbow.position.copy(shoulder).add(vec(side * (0.106 + 0.17 * air), -0.217 + 0.125 * air, 0.151))
      fist.position.copy(elbow.position).add(vec(side * (0.097 + 0.19 * air), -0.11 + 0.093 * air, -0.23))
      upper(shoulder, elbow.position)
      fore(elbow.position, fist.position)
      tip.position.copy(fist.position).add(vec(side * 0.21, -0.695 + load * 0.26 + air * 0.22, 1.04))
      pole(fist.position, tip.position)
    }
  })
  return {
    root,
    pose(r) {
      const air = Math.min(1, r.air * 1.7),
        edge = r.edge
      const load = Math.min(
        1,
        0.23 + r.fold * 0.45 + Math.abs(edge) * 0.19 + r.press * 5 + r.landing * 1.67 + air * 0.25,
      )
      root.position.set(centre(r.s) + r.x, height(r.s) + r.air + 0.025, -r.s)
      root.rotation.set(Math.atan(slope(r.s)) + 0.031 * r.vy, -Math.atan(tangent(r.s)) - r.vx * 0.019, 0, 'YXZ')
      trunk.position.set(edge * 0.228, 1.01 - load * 0.285, 0.087 + 0.135 * load)
      trunk.rotation.set(-0.31 - 0.71 * load, edge * 0.2, -edge * 0.39)
      head.rotation.x = 0.38 + 0.63 * load
      poseSides.forEach((place) => place(load, air, edge))
    },
  }
}

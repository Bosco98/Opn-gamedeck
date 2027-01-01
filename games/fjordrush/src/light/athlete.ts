import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { shell } from '../view/lighting.ts'
import { height, slope } from '../sim/light/course.ts'
import type { Skier } from '../sim/light/world.ts'
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const standard = (color: number, roughness = 0.38, metalness = 0.12) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const navy = standard(0x0c1627),
  carbon = standard(0x17263b),
  ice = standard(0xcfe6ef),
  red = standard(0xff3414),
  metal = standard(0x7e91a1, 0.22, 0.52)
const pants = shell(0x102039),
  glove = shell(0x071326)
function group(parent: T.Group) {
  const m = new T.Group()
  parent.add(m)
  return m
}
function mesh(parent: T.Group, geo: T.BufferGeometry, mat: T.Material, pos = v()) {
  const m = new T.Mesh(geo, mat)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  m.position.copy(pos)
  return m
}
function oval(parent: T.Group, mat: T.Material, pos: T.Vector3, x: number, y: number, z: number) {
  const m = mesh(parent, new T.SphereGeometry(1, 28, 18), mat, pos)
  m.scale.set(x, y, z)
  return m
}
function box(parent: T.Group, mat: T.Material, pos: T.Vector3, x: number, y: number, z: number) {
  return mesh(parent, new RoundedBoxGeometry(x, y, z, 3, 0.025), mat, pos)
}
function rod(parent: T.Group, mat: T.Material, r: number) {
  const m = mesh(parent, new T.CylinderGeometry(r, r, 1, 9), mat)
  return (a: T.Vector3, b: T.Vector3) => {
    m.position.lerpVectors(a, b, 0.5)
    m.scale.y = a.distanceTo(b)
    m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
  }
}
function textile(kind: string) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 768
  const ctx = c.getContext('2d')!
  const ink = '#0a1c34',
    hot = '#ff4519',
    white = '#fffdeb',
    gold = '#ffaf26'
  const patch = (color: string, ...pts: number[]) => {
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = kind === 'leg' ? ink : hot
  ctx.fillRect(0, 0, 1024, 768)
  if (kind === 'body') {
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(512, 0)
      ctx.scale(side, 1)
      patch(ink, 215, 32, 370, 70, 305, 720, 96, 768, 169, 503)
      patch(gold, 170, 170, 200, 136, 167, 437, 98, 563)
      patch(white, 0, 103, 166, 128, 135, 497, 0, 531)
      patch(ink, 0, 106, 166, 128, 164, 188, 0, 167)
      ctx.restore()
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = white
    ctx.font = 'bold 32px Arial'
    ctx.fillText('F J O R D', 512, 151)
    ctx.fillStyle = ink
    ctx.font = 'italic 900 234px Arial'
    ctx.fillText('27', 507, 422)
    ctx.font = 'bold 29px Arial'
    ctx.fillText('N O R D V I K', 512, 476)
  } else {
    for (const x of [256, 768]) {
      patch(kind === 'leg' ? hot : ink, x - 96, 0, x + 90, 0, x + 68, 464, x - 45, 625)
      patch(white, x - 38, 0, x - 5, 0, x - 21, 465, x - 49, 504)
    }
    if (kind === 'arm') {
      patch(white, 0, 227, 1024, 227, 1024, 280, 0, 280)
      patch(ink, 0, 303, 1024, 303, 1024, 329, 0, 329)
      patch(ink, 0, 588, 1024, 588, 1024, 768, 0, 768)
    } else {
      patch(hot, 0, 590, 1024, 590, 1024, 645, 0, 645)
    }
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const m = shell(0xffffff)
  m.map = map
  m.side = T.DoubleSide
  return m
}
type Ring = [number, number, number, number?, number?]
function form(parent: T.Group, mat: T.Material, profile: Ring[], wrinkle = 0) {
  const n = 32,
    geo = new T.BufferGeometry(),
    uv = [],
    idx = []
  const pos = new T.BufferAttribute(new Float32Array((n + 1) * profile.length * 3), 3)
  for (let j = 0; j < profile.length; j++) {
    for (let i = 0; i <= n; i++) {
      uv.push(i / n, 1 - profile[j][0])
      const k = j * (n + 1) + i
      if (j && i) idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
    }
  }
  geo.setIndex(idx)
  geo.setAttribute('position', pos)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const m = mesh(parent, geo, mat)
  m.frustumCulled = false
  return (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
    const line = (t: number) => {
      if (t < 0.39) return a.clone().lerp(b, t * 2)
      if (t > 0.61) return b.clone().lerp(c, t * 2 - 1)
      const h = (t - 0.39) / 0.22
      return a
        .clone()
        .lerp(b, 0.78)
        .multiplyScalar((1 - h) ** 2)
        .addScaledVector(b, 2 * h * (1 - h))
        .addScaledVector(b.clone().lerp(c, 0.22), h * h)
    }
    for (let j = 0; j < profile.length; j++) {
      const [t, rx, rz, z = 0, x = 0] = profile[j],
        p = line(t)
      const axis = line(t - 0.005)
        .sub(line(t + 0.005))
        .normalize()
      const back = v(1, 0, 0).cross(axis).normalize()
      const across = axis.clone().cross(back).normalize()
      for (let i = 0; i <= n; i++) {
        const ang = (i / n - 0.5) * 2 * Math.PI
        const wave = 1 + wrinkle * (Math.sin(t * 83 + 3 * Math.cos(ang)) + Math.sin(t * 51 + 2 * Math.sin(ang)) * 0.6)
        const point = p
          .clone()
          .addScaledVector(across, x + Math.sin(ang) * rx * wave)
          .addScaledVector(back, z + Math.cos(ang) * rz * wave)
        pos.setXYZ(j * (n + 1) + i, point.x, point.y, point.z)
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}
function shape(parent: T.Group, mat: T.Material, y: number, h: number, profile: Ring[], fold = 0) {
  const draw = form(parent, mat, profile, fold)
  draw(v(0, y), v(0, y - h * 0.5), v(0, y - h))
}
function ski(parent: T.Group) {
  const foot = group(parent)
  const geo = new T.BoxGeometry(1, 0.025, 2.04, 2, 1, 44),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i)
    p.setXYZ(
      i,
      p.getX(i) * (0.077 + 0.039 * z * z),
      p.getY(i) + 0.017 + Math.max(0, -z - 0.81) ** 2 * 3.6 + Math.max(0, z - 0.89) ** 2 * 1.35,
      z,
    )
  }
  geo.computeVertexNormals()
  mesh(foot, geo, carbon)
  for (const z of [0.64, 0.715, 0.79, 0.865, -0.67, -0.76])
    box(foot, z === 0.715 ? ice : red, v(0, 0.032, z), 0.089, 0.006, 0.042)
  box(foot, metal, v(0, 0.05, 0), 0.091, 0.04, 0.53)
  for (const z of [-0.225, 0.17]) box(foot, navy, v(0, 0.095, z), 0.105, 0.084, 0.11)
  box(foot, carbon, v(0, 0.118, -0.036), 0.128, 0.12, 0.325)
  oval(foot, red, v(0, 0.15, -0.054), 0.068, 0.082, 0.14)
  const cuff = group(foot)
  cuff.position.set(0, 0.16, 0)
  shape(cuff, ice, 0.192, 0.211, [
    [0, 0.072, 0.093, -0.045],
    [0.11, 0.078, 0.098, -0.039],
    [0.26, 0.077, 0.092, -0.025],
    [0.68, 0.064, 0.079, 0.002],
    [1, 0.061, 0.078, 0.012],
  ])
  for (const y of [0.207, 0.255, 0.316])
    box(cuff, y > 0.3 ? navy : metal, v(0, y - 0.16, 0.055 - (y - 0.22) * 0.28), 0.118, 0.023, 0.025)
  box(cuff, red, v(0, 0.094, 0.069), 0.042, 0.116, 0.023).rotation.x = -0.25
  return { foot, cuff }
}
function bend(a: T.Vector3, b: T.Vector3, hint: T.Vector3, length: number) {
  const d = b.clone().sub(a).normalize()
  const dir = hint.addScaledVector(d, -hint.dot(d)).normalize()
  return a
    .clone()
    .lerp(b, 0.5)
    .addScaledVector(dir, Math.sqrt(Math.max(0.0004, length ** 2 - 0.25 * a.distanceToSquared(b))))
}
export function skiSpacing(p: Skier): number {
  const fly = Math.min(1, p.air * 2.5)
  const tuck = p.fold * (1 - 0.92 * Math.abs(p.lean)) * (1 - fly)
  return 0.145 + 0.035 * Math.abs(p.lean) + 0.037 * p.braking - 0.042 * fly - 0.017 * tuck
}
export function athlete(): { root: T.Group; pose: (p: Skier) => void } {
  const root = new T.Group(),
    body = group(root),
    head = group(body)
  shape(
    body,
    textile('body'),
    0.614,
    0.643,
    [
      [0, 0.09, 0.092, -0.046],
      [0.05, 0.145, 0.121, -0.02],
      [0.1, 0.214, 0.135],
      [0.16, 0.238, 0.15],
      [0.24, 0.239, 0.158],
      [0.35, 0.216, 0.157],
      [0.51, 0.184, 0.141],
      [0.62, 0.17, 0.13],
      [0.7, 0.164, 0.131],
      [0.73, 0.168, 0.134],
      [0.75, 0.16, 0.13],
      [0.8, 0.166, 0.129],
      [0.85, 0.171, 0.134],
      [0.92, 0.18, 0.139],
      [1, 0.175, 0.128],
    ],
    0.011,
  )
  const pelvis = group(root)
  shape(pelvis, pants, 0.118, 0.216, [
    [0, 0.093, 0.088],
    [0.13, 0.156, 0.127],
    [0.25, 0.179, 0.139],
    [0.52, 0.189, 0.145],
    [0.73, 0.179, 0.136],
    [0.92, 0.137, 0.103],
    [1, 0.001, 0.001],
  ])
  shape(body, carbon, 0.072, 0.065, [
    [0, 0.183, 0.143],
    [1, 0.182, 0.142],
  ])
  oval(body, navy, v(0, 0.58, -0.028), 0.128, 0.083, 0.121)
  head.position.set(0, 0.721, -0.026)
  oval(head, glove, v(0, -0.02, -0.035), 0.104, 0.141, 0.122)
  shape(head, ice, 0.186, 0.227, [
    [0, 0.001, 0.001],
    [0.03, 0.051, 0.061],
    [0.09, 0.084, 0.102],
    [0.16, 0.105, 0.128],
    [0.28, 0.125, 0.149],
    [0.42, 0.135, 0.161],
    [0.65, 0.14, 0.164],
    [0.75, 0.138, 0.158],
    [0.9, 0.13, 0.149],
    [1, 0.118, 0.137],
  ])
  oval(head, ice, v(0, 0.072, -0.006), 0.136, 0.121, 0.162)
  oval(head, red, v(0, 0.08, -0.002), 0.032, 0.12, 0.171)
  oval(head, carbon, v(0, 0.031, 0), 0.144, 0.036, 0.17)
  oval(head, standard(0x138fc2, 0.13, 0.45), v(0, 0.018, -0.106), 0.137, 0.069, 0.083)
  for (const side of [-1, 1]) {
    oval(head, navy, v(side * 0.119, -0.011, 0), 0.022, 0.061, 0.058)
    for (const off of [0.048, 0.077]) oval(head, carbon, v(off * side, 0.173, 0.021), 0.009, 0.011, 0.055)
  }
  const sleeve = textile('arm'),
    legging = textile('leg')
  const limbs = [-1, 1].map((side) => {
    const { foot, cuff } = ski(root)
    const leg = form(
      root,
      legging,
      [
        [0, 0.062, 0.074],
        [0.045, 0.094, 0.112],
        [0.12, 0.102, 0.116],
        [0.21, 0.101, 0.107],
        [0.32, 0.09, 0.094],
        [0.39, 0.079, 0.086],
        [0.46, 0.071, 0.079],
        [0.5, 0.073, 0.078],
        [0.54, 0.071, 0.073],
        [0.59, 0.068, 0.069],
        [0.64, 0.072, 0.075, 0.005],
        [0.7, 0.074, 0.077, 0.009],
        [0.76, 0.07, 0.065, 0.006],
        [0.82, 0.061, 0.059],
        [0.91, 0.053, 0.051],
        [1, 0.048, 0.046],
      ],
      0.015,
    )
    const arm = form(
      root,
      sleeve,
      [
        [0, 0.026, 0.033],
        [0.046, 0.074, 0.072],
        [0.116, 0.086, 0.087],
        [0.23, 0.08, 0.081],
        [0.34, 0.072, 0.075],
        [0.44, 0.066, 0.066],
        [0.49, 0.063, 0.065],
        [0.53, 0.065, 0.065],
        [0.58, 0.063, 0.068],
        [0.64, 0.065, 0.069],
        [0.73, 0.06, 0.062],
        [0.86, 0.052, 0.052],
        [0.94, 0.048, 0.047],
        [1, 0.046, 0.047],
      ],
      0.025,
    )
    const hand = group(root)
    oval(hand, glove, v(), 0.054, 0.065, 0.096)
    oval(hand, glove, v(-side * 0.04, 0.018, -0.03), 0.026, 0.036, 0.055)
    oval(hand, red, v(0, 0.048, 0.01), 0.047, 0.019, 0.056)
    const shaft = rod(root, carbon, 0.007),
      base = rod(root, red, 0.008),
      grip = rod(root, navy, 0.019)
    const disk = oval(root, navy, v(), 0.046, 0.009, 0.046)
    return (p: Skier, lean: number, tuck: number, fly: number) => {
      const inside = lean * side,
        load = Math.abs(lean)
      const spread = skiSpacing(p)
      const roll = (0.21 * p.edge + 0.59 * lean) * (1 - fly)
      foot.position.set(
        side * spread,
        0.037 * Math.abs(Math.sin(roll)),
        -0.127 * inside + 0.033 * side * p.skid + 0.015 * fly * side,
      )
      foot.rotation.set(0.044 * fly, 0, -roll, 'YXZ')
      const hip = v(side * 0.093, -0.002, 0.012)
        .applyQuaternion(pelvis.quaternion)
        .add(pelvis.position)
      const ankle = v(0, 0.16, 0).applyQuaternion(foot.quaternion).add(foot.position)
      const knee = bend(hip, ankle, v(0.115 * lean + side * 0.012, 0, -1), 0.431)
      const shin = knee.clone().sub(ankle).normalize().applyQuaternion(foot.quaternion.clone().invert())
      cuff.quaternion.setFromUnitVectors(v(0, 1, -0.235).normalize(), shin)
      leg(hip, knee, ankle)
      const shoulder = v(side * 0.186, 0.532, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position)
      const reach = 0.17 + load * 0.212 + fly * 0.085
      const palm = shoulder
        .clone()
        .add(
          v(
            side * (reach * (1 - tuck) - 0.128 * tuck),
            -0.353 + 0.228 * tuck - 0.128 * inside + 0.062 * fly,
            -0.305 - 0.255 * tuck - 0.066 * inside,
          ),
        )
      palm.y = Math.max(0.23, palm.y)
      const elbow = bend(shoulder, palm, v(side * 0.85, -0.58, 1), 0.321)
      arm(shoulder, elbow, palm)
      hand.position.copy(palm)
      hand.rotation.x = -0.27 + tuck * 0.4
      const dir = v(side * (0.19 + 0.18 * load), -0.61 + 0.47 * tuck + 0.19 * fly, 1).normalize()
      if (dir.y * 1.2 + palm.y < 0.025) {
        const y = (0.025 - palm.y) / 1.2
        dir.y = 0
        dir.setLength(Math.sqrt(1 - y * y))
        dir.y = y
      }
      const q = (t: number) => palm.clone().addScaledVector(dir, t)
      grip(q(-0.08), q(0.105))
      shaft(q(0.1), q(0.94))
      base(q(0.94), q(1.2))
      disk.position.copy(q(1.139))
      disk.quaternion.setFromUnitVectors(v(0, 1, 0), dir)
    }
  })
  return {
    root,
    pose(p: Skier) {
      const fly = Math.min(1, p.air * 2.5),
        lean = p.lean,
        tuck = p.fold * (1 - 0.92 * Math.abs(lean)) * (1 - fly)
      const angle = p.heading + p.skid
      root.position.set(p.x, height(p.s) + p.air + 0.018, -p.s)
      root.rotation.set(
        Math.atan(slope(p.s)) + 0.024 * p.vy,
        -Math.atan2(Math.sin(angle), Math.cos(angle) * Math.hypot(1, slope(p.s))),
        0,
        'XYZ',
      )
      const flex = 0.164 * tuck + 0.188 * lean ** 2 + 0.08 * p.braking + 0.182 * fly + 0.79 * p.landing + 0.58 * p.press
      pelvis.position.set(
        0.446 * lean,
        0.942 - flex,
        0.123 + 0.112 * tuck + 0.067 * Math.abs(lean) + 0.065 * p.braking + 0.101 * fly,
      )
      pelvis.rotation.set(-0.2 - 0.23 * tuck, 0.115 * lean + 0.2 * p.skid, 0.164 * lean, 'YXZ')
      body.position.copy(pelvis.position).add(v(0, 0.032, -0.022))
      body.rotation.set(
        -0.444 - 0.593 * tuck - 0.105 * Math.abs(lean) - 0.38 * fly,
        0.22 * lean + 0.46 * p.skid,
        -0.397 * lean,
        'YXZ',
      )
      head.rotation.set(0.45 + 0.56 * tuck, -0.35 * lean, 0.24 * lean)
      limbs.forEach((f) => f(p, lean, tuck, fly))
    },
  }
}

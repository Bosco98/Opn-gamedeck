import * as T from 'three'
import { centre, finish, height, sheds, tangent, type Flag } from '../sim/course.ts'
import { snowpack } from './lighting.ts'
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const at = (s: number, x: number, y: number) => v(centre(s) + x, height(s) + y, -s)
const pine = 0x143e46,
  salt = 0xe5f6ff,
  ember = 0xde3619,
  wood = 0x702b19,
  ink = 0x132334
const cube = new T.BoxGeometry(),
  spire = new T.ConeGeometry(1, 1, 24, 2),
  crag = new T.DodecahedronGeometry(1, 0)
const branches = spire.attributes.position
for (let j = 0; j < branches.count; j++) {
  const a = Math.atan2(branches.getZ(j), branches.getX(j))
  const jag = 0.89 + 0.16 * Math.cos(a * 12) + 0.08 * Math.sin(a * 5)
  branches.setXYZ(
    j,
    branches.getX(j) * jag,
    branches.getY(j) - (0.5 - branches.getY(j)) * 0.14 * Math.cos(12 * a),
    branches.getZ(j) * jag,
  )
}
spire.computeVertexNormals()
const lit = new T.MeshStandardMaterial({ roughness: 0.82, flatShading: true })
class Builder {
  entries = new Map<T.BufferGeometry, Array<[T.Matrix4, number]>>()
  block(pos: T.Vector3, size: T.Vector3, color: number, geo: T.BufferGeometry = cube, rot = new T.Quaternion()): void {
    const buffer = this.entries.get(geo) ?? []
    buffer.push([new T.Matrix4().compose(pos, rot, size), color])
    this.entries.set(geo, buffer)
  }
  bar(a: T.Vector3, b: T.Vector3, t: number, color: number): void {
    const axis = b.clone().sub(a)
    this.block(
      a.clone().lerp(b, 0.5),
      v(t, axis.length() + 0.02, t),
      color,
      cube,
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), axis.normalize()),
    )
  }
  flush(root: T.Group): void {
    for (const [g, parts] of this.entries) {
      const mesh = new T.InstancedMesh(g, lit, parts.length)
      parts.forEach(([matrix, tint], index) => {
        mesh.setMatrixAt(index, matrix)
        mesh.setColorAt(index, new T.Color(tint))
      })
      mesh.castShadow = mesh.receiveShadow = true
      root.add(mesh)
    }
  }
}
function piste(root: T.Group, start: number, mat: T.Material) {
  const xyz: number[] = [],
    rgb: number[] = [],
    uv: number[] = [],
    mapped: number[] = [],
    ix: number[] = []
  const xs = [-47, -28, -18, -11, -8, -7, -6, -5, -4, -2, 0, 2, 4, 5, 6, 7, 8, 11, 18, 28]
  for (let s = start; s <= start + 75; s++) {
    const shed = sheds.find((a) => s >= a && s <= a + 24)
    for (const [i, x] of xs.entries()) {
      const abs = Math.abs(x),
        k = xyz.length / 3
      const bank =
        abs <= 6
          ? 0
          : x > 8
            ? -(abs - 8) * 1.3
            : Math.min(1, abs - 6) * (0.21 + 0.15 * Math.sin(s * 0.47)) +
              (x < -8 ? (-8 - x) * (0.5 + 0.35 * Math.sin(s * 0.06)) : 0)
      xyz.push(centre(s) + x, height(s) + bank, -s)
      const col = new T.Color(abs === 6 ? 0x75a3bf : abs <= 5 ? 0xd8eaff : 0xe4ecf5)
      col.multiplyScalar(0.71 + 0.035 * Math.sin(x * 4.15 + s * 0.017))
      rgb.push(col.r, col.g, col.b)
      uv.push(x / 9, s / 12)
      mapped.push(T.MathUtils.clamp(0.5 + x / 14, 0, 1), shed === undefined ? 0 : (s - shed) / 24)
      if (i && s > start) ix.push(k - xs.length - 1, k - xs.length, k, k - xs.length - 1, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  for (const [attr, values, size] of [
    ['position', xyz, 3],
    ['color', rgb, 3],
    ['uv', uv, 2],
    ['uvBounce', mapped, 2],
  ] as const)
    g.setAttribute(attr, new T.Float32BufferAttribute(values, size))
  g.setIndex(ix)
  g.computeVertexNormals()
  const path = new T.Mesh(g, mat)
  path.receiveShadow = true
  root.add(path)
}
function forest(b: Builder, start: number) {
  for (let k = 0; k < 38; k++) {
    const s = start + k * 1.96
    const x = k % 7 === 1 ? 9.8 : -9 - 18 * (0.5 + 0.5 * Math.sin(s * 2.8))
    const h = 4.2 + 3 * Math.sin(s * 3.61) + 3 * Math.cos(s * 0.56) ** 2
    const y = x > 0 ? -3 : (-x - 8) * (0.5 + 0.35 * Math.sin(s * 0.06)) - 0.45
    b.block(at(s, x, y + h * 0.31 - 1), v(0.22, h + 2, 0.22), wood)
    for (let j = 0; j < 4; j++) {
      const w = h * (0.219 - 0.035 * j),
        z = y + h * (0.34 + j * 0.163)
      b.block(at(s, x, z), v(w, h * 0.41, w), pine, spire)
      b.block(at(s, x, z + 0.055 * h), v(w * 0.83, h * 0.339, w * 0.83), salt, spire)
    }
    if (x < 0 && k % 3 === 0) {
      const m = 8 + 5 * Math.sin(k + s)
      b.block(at(s, x - 18, y), v(10, m, 9), 0x465466, crag)
      b.block(at(s, x - 18, y + m * 0.56), v(8, m * 0.55, 7.8), salt, crag)
    }
  }
  for (let s = start; s < start + 75; s += 5) {
    const a = at(s, 6.34, 0.75)
    b.block(a, v(0.095, 2.1, 0.095), ember)
    b.bar(a, at(s + 5, 6.34, 0.75), 0.069, ember)
    b.bar(at(s, 6.34, 0.46), at(s + 5, 6.34, 0.46), 0.052, salt)
    b.block(at(s, -5.96, 0.52), v(0.072, 1.25, 0.072), ink)
    b.block(at(s, -5.96, 1.07), v(0.13, 0.29, 0.13), ember)
  }
}
function shelter(b: Builder, s: number) {
  for (let k = 6; k <= 18; k += 3) {
    for (const d of [-1, 1]) {
      b.block(at(s + k, d * 6, 2.45), v(0.56, 6, 0.56), wood)
      b.bar(at(s + k, d * 6, 3.2), at(s + k, d * 4, 5.12), 0.32, wood)
      b.block(at(s + k, d * 5.69, 3.72), v(0.11, 0.55, 0.23), 0xffc858)
    }
    b.block(at(s + k, 0, 5.01), v(13, 0.45, 0.49), wood)
  }
  for (let k = 6; k <= 18; k++) {
    b.block(at(s + k, 0, 5.45), v(14, 0.52, 1.1), wood)
    b.block(at(s + k, 0, 5.8), v(14.1, 0.28, 1.1), salt)
    for (const d of [-1, 1]) b.block(at(s + k, d * 6, 0.46), v(0.84, 1.1, 1.12), 0x493235)
  }
}
function marker(b: Builder, g: Flag) {
  const { x, s, vault } = g
  const color = vault ? 0xff5b16 : 0x008aa1
  for (const side of [-1, 1]) {
    const ax = x + side * 2.25
    b.block(at(s, ax, 1.45), v(0.085, 3.4, 0.085), ink)
    b.block(at(s, ax + side * 0.32, 1.91), v(0.66, 2.21, 0.066), color)
    for (const j of [0, 1])
      b.bar(at(s, ax + side * 0.08, 1.51 + j * 0.42), at(s, ax + side * 0.53, 1.77 + j * 0.42), 0.091, salt)
    b.block(at(s, ax, 0.32), v(0.23, 0.77, 0.23), color)
    for (const off of [4, 7, 10]) b.bar(at(s - off, x + side * 0.72, 0.055), at(s - off + 0.61, x, 0.055), 0.092, color)
  }
  if (vault) {
    b.block(at(s, x, 0.4), v(4.48, 0.34, 0.11), color)
    for (let j = -3; j <= 3; j++)
      b.bar(
        at(s, x + j * 0.56 - 0.12, 0.265).add(v(0, 0, 0.066)),
        at(s, x + j * 0.56 + 0.12, 0.54).add(v(0, 0, 0.066)),
        0.094,
        salt,
      )
  }
}
function summit(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  for (let layer = 0; layer < 3; layer++) {
    const xyz: number[] = [],
      indices: number[] = [],
      colors: number[] = []
    for (let i = 0; i <= 400; i++) {
      const a = (i * Math.PI) / 200
      const phase = layer * 1.7
      const peak =
        18 * Math.sin(a * 7 + phase) +
        13 * Math.cos(a * 15 + phase) +
        7 * Math.sin(a * 28) +
        3 * Math.sin(73 * a) +
        2 * Math.cos(129 * a)
      for (let j = 0; j <= 12; j++) {
        const d =
          155 +
          layer * 64 -
          j * 5 +
          6 * Math.sin(a * 31 + 0.23 * j) +
          3 * Math.sin(a * 76) +
          14 * Math.cos(a * 8 + phase)
        const y = peak * (1 - j * 0.046) - j * 9 + layer * 21 + Math.sin(a * 47 + j) * 2
        const k = xyz.length / 3
        xyz.push(Math.sin(a) * d, y, Math.cos(a) * d)
        const snow = j < 2.23 + 1.9 * Math.sin(a * 41) + 0.8 * Math.cos(a * 19) + peak * 0.025
        const shade = new T.Color(snow ? 0xf1e5df : 0x223456)
        shade.lerp(new T.Color(0xd9afac), 0.19 + layer * 0.16 + j * 0.016)
        colors.push(shade.r, shade.g, shade.b)
        if (i && j) indices.push(k - 14, k - 1, k, k - 14, k, k - 13)
      }
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geom.setIndex(indices)
    geom.computeVertexNormals()
    const ranges = new T.Mesh(
      geom,
      new T.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        fog: false,
        side: T.DoubleSide,
        emissive: 0x323444,
      }),
    )
    root.add(ranges)
  }
  return root
}
function lift(scene: T.Scene) {
  const cars: T.Group[] = []
  for (let j = 0; j < 12; j++) {
    const b = new Builder(),
      cab = new T.Group()
    b.block(v(0, 0, 0), v(2.92, 2.14, 2.51), ember)
    b.block(v(0, 0.22, 0), v(2.98, 1.11, 2.59), ink)
    for (const x of [-1.3, 0, 1.3]) b.block(v(x, 0.21, 0), v(0.1, 1.13, 2.62), ember)
    b.block(v(0, 1.16, 0), v(3.05, 0.22, 2.61), salt)
    b.block(v(0, 2, 0), v(0.15, 2.35, 0.15), ink)
    for (const side of [-1, 1]) {
      b.block(v(0, -0.65, side * 1.264), v(2.55, 0.106, 0.04), salt)
      b.block(v(side * 1.48, 0.2, 0.4), v(0.056, 1.08, 0.11), ember)
      b.block(v(side * 0.79, -1.17, 0), v(0.22, 0.21, 2.29), ink)
    }
    b.flush(cab)
    scene.add(cab)
    cars.push(cab)
  }
  return cars
}
export function landscape(scene: T.Scene, flags: Flag[][]): (s: number, time: number, crowns: boolean) => void {
  const peaks = summit(scene),
    surface = snowpack(),
    cars = lift(scene)
  const parts: T.Group[] = [],
    gates: T.Group[][] = [[], []]
  for (let s = -75; s <= finish + 30; s += 75) {
    const root = new T.Group()
    scene.add(root)
    parts.push(root)
    piste(root, s, surface)
    const b = new Builder()
    forest(b, s)
    for (const pos of sheds) if (pos >= s && pos < s + 75) shelter(b, pos)
    flags.forEach((route, i) => {
      for (const g of route)
        if (g.s >= s && g.s < s + 75) {
          const pair = new Builder(),
            model = new T.Group()
          marker(pair, g)
          pair.flush(model)
          root.add(model)
          gates[i].push(model)
        }
    })
    if (s === 1425) {
      b.block(at(finish, 0, 4.45), v(13, 1.1, 0.45), ember)
      for (const dir of [-1, 1]) b.block(at(finish, dir * 5.65, 2.2), v(0.55, 4.4, 0.55), ink)
      for (let j = -12; j <= 12; j++)
        for (const k of [0, 1])
          b.block(at(finish + k * 0.46, j * 0.46, 0.035), v(0.46, 0.075, 0.46), (j + k) % 2 ? ink : salt)
    }
    for (let m = s; m < s + 75; m += 3) b.bar(at(m, 13, 7.2), at(m + 3, 13, 7.2), 0.063, ink)
    b.block(at(s, 13, -1), v(0.56, 16, 0.56), ink)
    b.flush(root)
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(2000, 2900, 130, 200),
    new T.MeshStandardMaterial({ color: 0x008f9c, roughness: 0.18, metalness: 0.35, fog: false }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.set(0, -23, -930)
  scene.add(water)
  const seconds = { value: 0 }
  water.material.onBeforeCompile = (sh) => {
    sh.uniforms.time = seconds
    sh.fragmentShader =
      'uniform float time;\n' +
      sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
 normal=normalize(normal+vec3(.054*sin(vViewPosition.x*.8+time),.086*cos(vViewPosition.z*2.+time+sin(vViewPosition.x)),0.));`,
      )
  }
  return (s, time, crowns) => {
    gates.forEach((route, i) => route.forEach((g) => (g.visible = i === Number(crowns))))
    seconds.value = time
    peaks.position.set(centre(s) * 0.46, height(s) * 0.97 - 54, -s)
    parts.forEach((p, i) => {
      p.visible = i * 75 > s - 36 && i * 75 < s + 373
    })
    cars.forEach((c, i) => {
      const t = (i * 134 + time * 3.1 + 33) % 1608
      c.position.copy(at(t, 13, 4.2))
      c.rotation.y = -Math.atan(tangent(t))
      c.rotation.z = 0.049 * Math.sin(i + time)
      c.visible = t > s - 20 && t < s + 230
    })
  }
}

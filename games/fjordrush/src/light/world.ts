import * as T from 'three'
import { height, width, end, gates } from '../sim/light/course.ts'
import rock from '../art/rock.webp'
import snow from '../art/Diffuse.webp'
import normal from '../art/nor_gl.webp'
import grooves from '../art/piste.webp'
export const scene = new T.Scene()
const tex = (url: string, c = true) => {
  const m = new T.TextureLoader().load(url)
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.anisotropy = 8
  if (c) m.colorSpace = T.SRGBColorSpace
  return m
}
import sunset from '../art/sunset.webp'
const sky = tex(sunset)
const dome = new T.Mesh(
  new T.SphereGeometry(1460, 54, 36),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sky: { value: sky }, dusk: { value: 1 } },
    vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 dir;uniform sampler2D sky;uniform float dusk;
void main(){
 vec3 d=normalize(dir);
 vec2 uv=vec2(.65+atan(d.x,-d.z)*.159,.59+d.y*.57);
 vec3 c=texture2D(sky,uv).rgb;
 float r=length(d.xy-vec2(.18,.049));
 vec3 evening=mix(vec3(1.,.45,.19),vec3(.22,.34,.64),smoothstep(-.085,.22,d.y))*(.61+c*.73)+vec3(1.,.65,.36)*(.75*exp(-8.*r)+3.*exp(-65.*r));
 gl_FragColor=vec4(mix(c*vec3(.63,.97,1.47)+vec3(.02,.08,.15),evening,dusk),1.);
 #include <colorspace_fragment>
}`,
  }),
)
dome.name = 'ridge'
dome.renderOrder = -100
scene.add(dome)
scene.fog = new T.FogExp2(0xffbea0, 0.00153)
const hemi = new T.HemisphereLight(0x99b5eb, 0xadb9d4, 1.96)
export const sun = new T.DirectionalLight(0xffb36a, 4.8)
sun.castShadow = true
sun.shadow.mapSize.set(1536, 1536)
Object.assign(sun.shadow.camera, {
  left: -34,
  right: 34,
  bottom: -34,
  top: 34,
  near: 0.2,
  far: 170,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias = 0.023
sun.shadow.bias = -0.00011
scene.add(sun, sun.target, hemi)
let seed = 421
export const rand = (): number => (seed = Math.imul(48271, seed) >>> 0) / 4294967296
const table = Float32Array.from({ length: 65536 }, rand)
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    dx = x - i,
    dy = y - j
  const g = (u: number, v: number) => table[(u & 255) + ((v & 255) << 8)]
  return (g(i, j) * (1 - dx) + g(i + 1, j) * dx) * (1 - dy) + (g(i, j + 1) * (1 - dx) + g(i + 1, j + 1) * dx) * dy
}
function grid(w: number, h: number, fn: (i: number, j: number) => number[], mat: T.Material) {
  const geo = new T.PlaneGeometry(1, 1, w, h),
    pos = geo.attributes.position,
    uv = geo.attributes.uv
  const colors = []
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const [x, y, z, u, v, c = 1] = fn(i, j)
      const k = i + (w + 1) * j
      pos.setXYZ(k, x, y, z)
      uv.setXY(k, u, v)
      colors.push(c, c, c)
    }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  if (mat !== peakMat) geo.index!.array.reverse()
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, mat)
  scene.add(mesh)
  return mesh
}
const peakMat = new T.MeshStandardMaterial({
  side: T.DoubleSide,
  map: tex(rock),
  vertexColors: true,
})
peakMat.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <map_fragment>',
    `
 vec3 stone=texture2D(map,vMapUv).rgb;
 float steep=(inverseTransformDirection(normalize(vNormal),viewMatrix)).y;
 float cover=smoothstep(.39,.49,steep+stone.g*.62);
 diffuseColor.rgb=mix(stone*.45+vec3(.028,.033,.05),vec3(.92,.96,1.),cover);`,
  )
}
for (let layer = 0; layer < 2; layer++) {
  const n = 420
  const ridge = grid(
    n,
    115,
    (i, j) => {
      const ang = (i / n - 0.5) * 3.9,
        t = j / 115,
        r = 374 + layer * 310 + (1 - t) * 560
      let ridge = 0
      for (let f = 1; f < 100; f *= 2) ridge += Math.abs(noise((ang + layer * 8) * 5 * f, t * 3 * f) - 0.5) / f ** 0.86
      const peak =
        (0.54 + 0.21 * Math.cos(ang * 9 + layer + 1.9) + 0.1 * Math.sin(ang * 23 + 1)) * Math.sin((1 - t) * 2.3)
      const y = -388 + peak * 358 + ridge * 216 - 290 * t * t + layer * 93
      return [Math.sin(ang) * r, y, -Math.cos(ang) * r, ang * 18, t * 9, 0.62 + noise(i * 0.05, j * 0.09) * 0.4]
    },
    peakMat,
  )
  ridge.name = 'ridge'
}
const piste = new T.MeshStandardMaterial({
  map: tex(snow),
  normalMap: tex(normal, false),
  normalScale: new T.Vector2(0.18, 0.18),
  roughness: 0.79,
  vertexColors: true,
})
const cord = tex(grooves, false)
piste.onBeforeCompile = (s) => {
  s.uniforms.cord = { value: cord }
  s.fragmentShader = s.fragmentShader.replace(
    '#include <map_fragment>',
    `diffuseColor.rgb*=vec3(.895,.935,.98)*(.937+.115*texture2D(map,vMapUv).r);`,
  )
  s.fragmentShader =
    'uniform sampler2D cord;\n' +
    s.fragmentShader.replace(
      'mapN.xy *= normalScale;',
      `mapN.xy *= normalScale;mapN.xy+=texture2D(cord,vNormalMapUv*2.8).xy*.45-.225;`,
    )
}
for (let s = -40; s < end + 200; s += 60) {
  const bank = grid(
    132,
    90,
    (i, j) => {
      const x = (i - 66) * 0.72,
        d = s + (j * 2) / 3,
        dist = Math.max(0, Math.abs(x) - width)
      const y = height(d) + dist * (0.16 + 0.76 * noise(x / 16, d / 21)) + 0.013 * noise(x * 3, d * 0.9)
      const track = Math.pow(Math.cos(x * 0.93 + Math.sin(d / 38)), 14)
      return [
        x,
        y,
        -d,
        x / 9,
        d / 9,
        0.96 - 0.08 * track - 0.11 * noise(x * 0.23, d * 0.13) - Math.min(0.17, dist * 0.02),
      ]
    },
    piste,
  )
  bank.receiveShadow = true
}
function batch(geom: T.BufferGeometry, m: T.Material, items: number[][]) {
  const mesh = new T.InstancedMesh(geom, m, items.length),
    dummy = new T.Object3D()
  items.forEach(([x, y, z, w, h, d, angle = 0], i) => {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.y = angle
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  })
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  if (geom === needles || (m as T.MeshStandardMaterial).color.getHex() === 0x29242a) mesh.userData.chunk = -items[0][2]
}
const box = new T.BoxGeometry()
const mat = (color: number) => new T.MeshStandardMaterial({ color, roughness: 0.8 })
function fir() {
  const verts: number[] = [],
    colors: number[] = [],
    uv: number[] = []
  for (let i = 0; i < 77; i++) {
    const a = i * 2.399,
      level = 0.09 + i / 85,
      rad = (1.13 - level) * (0.12 + rand() * 0.125),
      drop = 0.016 + rad * 0.55
    const shade = 0.28 + rand() * 0.7
    for (const sign of [-1, 1]) {
      verts.push(
        0,
        level,
        0,
        Math.sin(a + sign * 0.63) * rad,
        level - drop - 0.07,
        Math.cos(a + sign * 0.63) * rad,
        Math.sin(a) * rad,
        level - drop + 0.016,
        Math.cos(a) * rad,
      )
      uv.push(0.5, 1, 0.5 + sign * 0.5, 0, 0.5, 0)
      for (let j = 0; j < 3; j++) colors.push(shade * 0.8, shade * 0.9, shade)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
function needlesMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  function twig(x: number, y: number, u: number, v: number, size: number) {
    ctx.lineCap = 'round'
    for (const dy of [0, -4]) {
      ctx.lineWidth = dy ? size * 0.64 : size
      ctx.strokeStyle = dy ? '#ebf5ff' : '#203733'
      ctx.beginPath()
      ctx.moveTo(x, y + dy)
      ctx.lineTo(u, v + dy)
      ctx.stroke()
    }
  }
  twig(128, 0, 128, 250, 15)
  for (let i = 0; i < 23; i++)
    for (const side of [-1, 1]) {
      const y = i * 9,
        r = (0.42 + rand() * 0.55) * Math.min(120, (y + 25) * 0.58, (240 - y) * 1.5),
        x = 128 + r * side
      twig(128, y, x, y + 52, 12)
      for (let j = 0; j < 12; j++) {
        const f = rand(),
          u = 128 + f * (x - 128),
          v = y + 52 * f
        twig(u, v, u + side * rand() * 24, v + 9 + rand() * 25, 3 + rand() * 4)
      }
    }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
const needles = fir(),
  leaf = new T.MeshStandardMaterial({
    map: needlesMap(),
    alphaTest: 0.34,
    side: T.DoubleSide,
    vertexColors: true,
  })
for (let s = -20; s < end + 110; s += 50) {
  const trees = [],
    logs = []
  for (const side of [-1, 1]) {
    for (let j = 0; j < 35; j++) {
      const d = s + rand() * 50,
        dist = 1 + rand() * 18 + 0,
        x = side * (width + dist)
      const h = 7 + rand() * 11,
        y = height(d) + dist * (0.16 + 0.76 * noise(x / 16, d / 21)) - 1.2
      trees.push([x, y, -d, h, h, h, rand() * 6])
      logs.push([x, y + h * 0.43, -d, 0.23, h * 0.9, 0.23])
    }
  }
  batch(needles, leaf, trees)
  batch(box, mat(0x29242a), logs)
}
const pole = new T.CylinderGeometry(0.035, 0.04, 2.3, 8)
const flagColors = [0xf62033, 0x005aff]
for (let k = 0; k < 2; k++) {
  const rods: number[][] = [],
    cloth: number[][] = [],
    stripes: number[][] = []
  gates.forEach((g, i) => {
    if (i % 2 !== k) return
    for (const sign of [-1, 1]) {
      const x = g.x + sign * g.w,
        y = height(g.s)
      for (const dx of [0, 1.42]) rods.push([x + sign * dx, y + 1.1, -g.s, 1, 1, 1])
      cloth.push([x + sign * 0.71, y + 1.47, -g.s, 1.45, 1.03, 0.055])
      for (const dx of [0.33, 0.51]) stripes.push([x + sign * dx, y + 1.47, -g.s + 0.032, 0.089, 1.03, 0.014])
    }
  })
  const dye = mat(flagColors[k])
  dye.emissive.setHex(flagColors[k])
  dye.emissiveIntensity = 0.36
  batch(pole, dye, rods)
  batch(box, dye, cloth)
  batch(box, mat(0xffffff), stripes)
}
const posts = []
for (let s = 0; s <= end + 60; s += 9)
  for (const sign of [-1, 1]) posts.push([sign * width, height(s) + 0.72, -s, 0.085, 1.6, 0.085])
batch(box, mat(0xff5c0c), posts)

const finish = new T.Group()
const cloth = document.createElement('canvas')
cloth.width = 1024
cloth.height = 96
const ctx = cloth.getContext('2d')!
ctx.fillStyle = '#142341'
ctx.fillRect(0, 0, 1024, 96)
ctx.font = 'italic 900 68px Arial'
ctx.textAlign = 'center'
ctx.fillStyle = 'white'
ctx.fillText('◆     F I N I S H     ◆', 512, 72)
const print = new T.CanvasTexture(cloth)
print.colorSpace = T.SRGBColorSpace
const beam = new T.Mesh(new T.PlaneGeometry(26, 2.5), new T.MeshBasicMaterial({ map: print }))
beam.position.y = 5.35
finish.add(beam)
finish.position.set(0, height(end), -end)
scene.add(finish)
batch(
  box,
  mat(0x101f42),
  [-13, 13].map((x) => [x, height(end) + 3.25, -end, 0.32, 6.6, 0.32]),
)

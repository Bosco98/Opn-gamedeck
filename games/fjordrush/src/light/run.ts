import * as T from 'three'
import { scene, sun, rand } from './world.ts'
import { height, end, gates, slope } from '../sim/light/course.ts'
import { start, step } from '../sim/light/world.ts'
import { athlete, skiSpacing } from './athlete.ts'
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
import markup from './hud.html?raw'
const host = document.createElement('div')
host.toggleAttribute('standalone', window.self === window.top)
const ui = host.attachShadow({ mode: 'open' })
ui.innerHTML = markup
ui.prepend(renderer.domElement)
document.body.insertBefore(host, document.querySelector('main'))
host.hidden = true
const cam = new T.PerspectiveCamera(50, 1, 0.08, 1800)
function resize() {
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)
const rider = athlete()
scene.add(rider.root)
let p = start(),
  phase = 'ready',
  yaw = 0,
  tilt = -0.25,
  roll = 0,
  last = 0,
  acc = 0
const $ = (id: string) => ui.getElementById(id)!
const keys = new Set<string>()
const particles = Array.from({ length: 260 }, () => ({
  x: 0,
  y: 0,
  z: 0,
  v: 0,
  h: 0,
  t: 0,
}))
const buffer = new T.BufferGeometry()
const positions = new T.BufferAttribute(new Float32Array(780), 3)
buffer.setAttribute('position', positions)
function soft() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!,
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'white')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(canvas)
}
const gradient = soft()
const powder = new T.Points(
  buffer,
  new T.PointsMaterial({
    map: gradient,
    transparent: true,
    depthWrite: false,
    size: 0.44,
    opacity: 0.58,
  }),
)
powder.frustumCulled = false
scene.add(powder)
const shade = new T.Mesh(
  new T.PlaneGeometry(1.45, 2.7),
  new T.MeshBasicMaterial({
    map: gradient,
    color: 0x142238,
    opacity: 0.52,
    transparent: true,
    depthWrite: false,
  }),
)
scene.add(shade)
const key = (a: string, c: string) => keys.has(a) || keys.has(c)
let ac: AudioContext | undefined, gain: GainNode | undefined, filter: BiquadFilterNode | undefined
function sound() {
  if (!ac) {
    ac = new AudioContext()
    const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      a = n.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    const src = ac.createBufferSource()
    src.buffer = n
    src.loop = true
    gain = ac.createGain()
    gain.gain.value = 0
    filter = ac.createBiquadFilter()
    src.connect(filter).connect(gain).connect(ac.destination)
    src.start()
  }
  void ac.resume()
}
let jump = false
function press(code: string): void {
  if (code === 'Space' || code === 'Enter') jump = true
  keys.add(code)
}
function release(code: string): void {
  keys.delete(code)
}
function stop(): void {
  phase = 'pause'
  keys.clear()
  jump = false
  host.hidden = true
  if (ac && gain) gain.gain.setTargetAtTime(0, ac.currentTime, 0.02)
}
function begin(restart: boolean): void {
  if (restart) {
    jump = false
    p = start()
    yaw = roll = acc = 0
    tilt = -0.25
    particles.forEach((a) => (a.t = 0))
  }
  last = performance.now()
  host.hidden = false
  phase = 'run'
  if (window.AudioContext) sound()
}
$('pause').onclick = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
for (const btn of ui.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = btn.dataset.key!
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId)
    press(code)
  }
  btn.onlostpointercapture = () => keys.delete(code)
}
const cuts = [-1, 1].map((side) => {
  const count = 160
  const attr = new T.BufferAttribute(new Float32Array(count * 18), 3)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', attr)
  const track = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color: 0x436587,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  track.frustumCulled = false
  scene.add(track)
  let lastS = -1,
    x = 0,
    z = 0,
    w = 0,
    i = 0
  return () => {
    if (p.s < lastS || p.time < 0.01) {
      attr.array.fill(0)
      attr.needsUpdate = true
      lastS = -1
    }
    if (p.air > 0.005) {
      lastS = -1
      return
    }
    if (p.s - lastS < 0.12) return
    const a = p.heading + p.skid
    const cx = p.x + side * skiSpacing(p) * Math.cos(a)
    const cz = -p.s + side * skiSpacing(p) * Math.sin(a)
    const width = 0.032 + 0.055 * p.slip + 0.11 * p.braking
    if (lastS >= 0) {
      let idx = i * 6
      for (const [u, t] of [
        [x - w, z],
        [x + w, z],
        [cx - width, cz],
        [cx - width, cz],
        [x + w, z],
        [cx + width, cz],
      ]) {
        attr.setXYZ(idx++, u, height(-t) + 0.018, t)
      }
      i = (i + 1) % count
      attr.needsUpdate = true
    }
    x = cx
    z = cz
    w = width
    lastS = p.s
  }
})
const sunDir = new T.Vector3(58, 13, -37)
const ridges = scene.children.filter((m) => m.name === 'ridge')
function update(dt: number) {
  const prev = p.next
  step(
    p,
    dt,
    +key('ArrowRight', 'KeyD') - +key('ArrowLeft', 'KeyA'),
    key('ArrowUp', 'KeyW'),
    key('ArrowDown', 'KeyS'),
    jump,
  )
  jump = false
  cuts.forEach((cut) => cut())
  if (p.next !== prev && ac) {
    const tone = ac.createOscillator(),
      vol = ac.createGain()
    tone.frequency.value = p.streak ? 620 + Math.min(5, p.streak) * 57 : 170
    vol.gain.setValueAtTime(0.055, ac.currentTime)
    vol.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.32)
    tone.connect(vol).connect(ac.destination)
    tone.start()
    tone.stop(ac.currentTime + 0.33)
  }
  yaw += (p.heading - yaw) * dt * 7
  roll += (p.lean - roll) * dt * 4
  tilt += (Math.atan((height(p.s + 19) - height(p.s - 5)) / 24) - tilt) * dt * 6
}
function draw(dt: number) {
  scene.children.forEach((m) => {
    if (m.userData.chunk != null) m.visible = Math.abs(m.userData.chunk - p.s) < 225
  })
  rider.pose(p)
  const at = rider.root.position
  const reach = 3.92
  const heading = yaw * 0.72
  cam.position.set(
    p.x - reach * Math.sin(heading),
    height(p.s) - reach * Math.cos(heading) * Math.tan(tilt) + 1.53 + p.air * 0.72,
    p.s * -1 + reach * Math.cos(heading),
  )
  cam.rotation.set(tilt - 0.054, -heading, roll * 0.044, 'YXZ')
  cam.fov = 49 + p.speed * 0.12 + Math.max(0, 1.32 - cam.aspect) * 22
  cam.updateProjectionMatrix()
  ridges.forEach((m) => m.position.set(0, height(p.s), -p.s * 0.89))
  sun.target.position.copy(at)
  sun.target.position.z -= 12
  sun.target.position.y -= 3
  sun.position.copy(sun.target.position).add(sunDir)
  shade.position.set(p.x, height(p.s) + 0.04, -p.s)
  shade.rotation.set(-Math.PI / 2 + Math.atan(slope(p.s)), -p.heading, 0, 'YXZ')
  shade.material.opacity = 0.48 / (1 + p.air * 5)
  const power = Math.abs(p.lean) * 0.67 + p.slip * 0.76 + p.landing * 4 + (key('ArrowDown', 'KeyS') ? 0.6 : 0)
  particles.forEach((a, i) => {
    a.t -= dt
    if (a.t <= 0 && phase === 'run' && p.air < 0.016 && rand() < dt * (0.44 + power * 6)) {
      const side = (rand() < 0.5 - 0.37 * p.lean ? 1 : -1) * skiSpacing(p)
      const direction = p.heading + p.skid
      a.t = 0.19 + rand() * 0.26
      a.x = p.x + side * Math.cos(direction) - 0.54 * Math.sin(direction)
      a.z = -p.s + side * Math.sin(direction) + 0.54 * Math.cos(direction)
      a.y = height(-a.z) + 0.042
      a.v = -(p.lean + p.skid) * rand() * 5 + side * rand() * 5
      a.h = rand() * (1.1 + power * 3)
    }
    a.x += dt * a.v
    a.y += dt * a.h
    a.h -= dt * 9.8
    positions.setXYZ(i, a.x, a.t > 0 ? a.y : -500, a.z)
  })
  positions.needsUpdate = true
  if (ac && filter && gain) {
    filter.frequency.setTargetAtTime(400 + p.speed * 11 + power * 1250, ac.currentTime, 0.06)
    gain.gain.setTargetAtTime(
      phase === 'run' ? (p.air > 0.02 ? 0.018 : 0.035 + p.speed * 0.001 + power * 0.1) : 0,
      ac.currentTime,
      0.05,
    )
  }
  $('speed').textContent = String(Math.round(p.speed * 3.6))
  $('gates').textContent = p.hit + ' / ' + gates.length
  $('time').textContent = (p.time + (p.next - p.hit) * 1.5).toFixed(2)
  $('progress').style.width = (p.s / end) * 100 + '%'
  $('status').textContent =
    p.flash > 0 ? p.msg : p.air > 0.09 ? 'AIR' : key('ArrowDown', 'KeyS') ? 'BRAKING' : p.fold > 0.6 ? 'TUCK' : ''
  const g = gates[p.next]
  $('guide').textContent = g
    ? (Math.abs(g.x - p.x) < g.w ? '◆' : g.x > p.x ? '▶' : '◀') + '   ' + Math.ceil(g.s - p.s) + ' m'
    : 'FINISH'
  renderer.render(scene, cam)
}
function frame(t: number): string | undefined {
  const dt = Math.max(0, Math.min(0.1, (t - last) * 0.001))
  last = t
  acc += dt
  while (acc >= 1 / 120 && p.s < end) {
    update(1 / 120)
    acc -= 1 / 120
  }
  draw(dt)
  if (p.s >= end)
    return (
      p.hit +
      ' / ' +
      p.next +
      ' gates   ·   ' +
      (p.time + (p.next - p.hit) * 1.5).toFixed(2) +
      ' s   ·   ' +
      ((p.next - p.hit) * 1.5).toFixed(1) +
      ' s penalty included'
    )
}
export const lastLight = { press, release, stop, begin, frame }

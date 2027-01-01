import * as T from 'three'
import type { Skier } from '../sim/world.ts'
import { centre, height } from '../sim/course.ts'
export function plume(scene: T.Scene): (riders: Skier[], dt: number) => void {
  const count = 400
  const pos = new Float32Array(count * 3),
    velocity = new Float32Array(count * 3),
    life = new Float32Array(count)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('fresh', new T.BufferAttribute(life, 1))
  const dust = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'attribute float fresh; varying float a; void main(){a=fresh;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(76.*(.99-.61*fresh)/-v.z,1.,48.);}',
      fragmentShader:
        'varying float a; void main(){gl_FragColor=vec4(.91,.965,1.,a*.68*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));}',
    }),
  )
  dust.frustumCulled = false
  scene.add(dust)
  let cursor = 0
  return (riders, dt) => {
    if (dt < 0) {
      life.fill(0)
      dt = 0
    }
    for (let i = 0; i < count; i++) {
      if (life[i] <= 0) continue
      life[i] = Math.max(0, life[i] - dt * 1.72)
      velocity[3 * i + 1] -= dt * 8
      for (let j = i * 3; j < i * 3 + 3; j++) pos[j] += dt * velocity[j]
    }
    for (const p of riders) {
      if (p.time || p.air || !dt) continue
      const n = dt * (54 + 176 * Math.abs(p.edge) + p.landing * 1200)
      for (let j = 0; j < n; j++) {
        const side = Math.random() > 0.5 ? 1 : -1
        pos.set([centre(p.s) + p.x + side * 0.22, height(p.s) + 0.24, -p.s + 0.8], cursor * 3)
        velocity.set([side * Math.random() * 1.66 - p.edge * 2.3, Math.random() * 2.4, -p.speed * 0.48], cursor * 3)
        life[cursor] = Math.random() * 0.45 + 0.55
        cursor = (cursor + 1) % count
      }
    }
    g.attributes.position.needsUpdate = g.attributes.fresh.needsUpdate = true
  }
}

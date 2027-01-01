import * as T from 'three'
import { athlete } from './athlete.ts'
import { landscape } from './landscape.ts'
import { illuminate } from './lighting.ts'
import { plume } from './spray.ts'
import { centre, height, slalom } from '../sim/course.ts'
import type { Run, Skier } from '../sim/world.ts'
function between(old: Skier, p: Skier, fraction: number): Skier {
  const blend = (key: 's' | 'x' | 'air' | 'edge') => T.MathUtils.lerp(old[key], p[key], fraction)
  return { ...p, x: blend('x'), s: blend('s'), edge: blend('edge'), air: blend('air') }
}
interface Stage {
  draw: (run: Run, previous: Skier[], blend: number, title: boolean) => void
  resize: () => void
}
export async function createStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.07, 850)
  const actors = [athlete(0), athlete(1)]
  const position = landscape(scene, [slalom(12), slalom(27)])
  const spray = plume(scene)
  const light = await illuminate(
    scene,
    actors.map((a) => a.root),
  )
  for (const a of actors) scene.add(a.root)
  const follows = [0, 0]
  let last = 0
  return {
    resize() {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(2280000 / (innerWidth * innerHeight))))
      renderer.setSize(innerWidth, innerHeight)
    },
    draw(run, previous, blend, title) {
      const racers = run.skiers.map((r, i) => between(previous[i], r, blend))
      const dt = run.elapsed - last
      last = run.elapsed
      const width = innerWidth / racers.length
      spray(racers, dt)
      racers.forEach((p, i) => actors[i].pose(p))
      renderer.setScissorTest(true)
      racers.forEach((p, i) => {
        const s = p.s
        light(s)
        position(s, run.elapsed, run.crowns)
        actors.forEach((model, k) => {
          const q = racers[k]
          model.root.visible = k === i || (!!q && (Math.abs(q.x - p.x) > 0.88 || q.s > s + 1))
        })
        camera.aspect = width / innerHeight
        if (title) {
          actors[0].root.rotation.set(-0.15, Math.PI + 0.49, 0, 'XYZ')
          camera.position.set(-0.34, 1.58 + height(0), 4.12)
          camera.lookAt(-1.17, 0.86 + height(0), 0.02)
          camera.fov = 39
        } else {
          const back = 4.4 + 0.012 * p.speed
          follows[i] = dt < 0 ? p.x : T.MathUtils.damp(follows[i], p.x, 10, dt)
          camera.position.set(centre(s - back) + follows[i] * 0.91, height(s - back) + 2.03 + p.air * 0.4, -s + back)
          camera.lookAt(centre(s + 7) + p.x * 0.51, height(s + 7) + 1.31 + p.air * 0.18, -s - 7)
          camera.fov = 55 + p.speed * 0.26 + p.flash * 2 + (racers.length > 1 ? 7 : 0)
        }
        camera.updateProjectionMatrix()
        renderer.setViewport(i * width, 0, width, innerHeight)
        renderer.setScissor(i * width, 0, width, innerHeight)
        renderer.render(scene, camera)
      })
      renderer.setScissorTest(false)
    },
  }
}

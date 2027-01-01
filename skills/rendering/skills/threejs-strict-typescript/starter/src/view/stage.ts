import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three'
import { FIELD } from '../sim/world.ts'

interface Stage {
  scene: Scene
  camera: PerspectiveCamera
  draw(): void
  resize(): void
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap

  const scene = new Scene()
  scene.background = new Color(0x17181a)
  const camera = new PerspectiveCamera(42, 1, 0.1, 80)
  camera.position.set(0, 10.5, 10.5)
  camera.lookAt(0, 0, 0.4)

  const ground = new Mesh(
    new PlaneGeometry(FIELD * 2 + 1.5, FIELD * 2 + 1.5),
    new MeshStandardMaterial({ color: 0x6c6f70, roughness: 0.92 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true

  const sun = new DirectionalLight(0xfff0dc, 3.2)
  sun.position.set(5, 9, 4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.02
  sun.shadow.camera.left = sun.shadow.camera.bottom = -FIELD - 2
  sun.shadow.camera.right = sun.shadow.camera.top = FIELD + 2
  scene.add(ground, sun, new HemisphereLight(0xcfdcec, 0x4a443c, 1.1))

  return {
    scene,
    camera,
    draw() {
      renderer.render(scene, camera)
    },
    resize() {
      const { clientWidth, clientHeight } = canvas
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(clientWidth, clientHeight, false)
      camera.aspect = clientWidth / Math.max(1, clientHeight)
      camera.updateProjectionMatrix()
    },
  }
}

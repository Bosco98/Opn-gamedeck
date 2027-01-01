import * as T from 'three'
import sky from '../art/sky.webp'
import coat from '../art/shell.webp'
import weave from '../art/braid.webp'
import gloss from '../art/sheen.webp'
import snow from '../art/piste.webp'
import bounce from '../art/light.png'
import data from '../art/probes.bin?url'
import grid from '../art/grid.json'
import { centre, height, sheds } from '../sim/course.ts'
const loader = new T.TextureLoader()
const flags = new URLSearchParams(location.search)
function tile(url: string) {
  const result = loader.load(url)
  result.wrapS = result.wrapT = T.RepeatWrapping
  result.anisotropy = 8
  return result
}
const cloth = tile(coat),
  stitch = tile(weave),
  finish = tile(gloss)
cloth.colorSpace = T.SRGBColorSpace
export function shell(color: number): T.MeshStandardMaterial {
  return new T.MeshStandardMaterial({
    color,
    map: cloth,
    normalMap: stitch,
    roughnessMap: finish,
    normalScale: new T.Vector2(0.23, 0.23),
  })
}
export function snowpack(): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: tile(snow),
    normalScale: new T.Vector2(0.66, 0.66),
    roughness: 0.66,
  })
  const image = loader.load(bounce)
  if (!flags.has('noAtlas'))
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.indirect = { value: image }
      shader.vertexShader =
        'attribute vec2 uvBounce; varying vec2 mapped;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmapped=uvBounce;')
      shader.fragmentShader =
        'uniform sampler2D indirect; varying vec2 mapped;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
 reflectedLight.indirectDiffuse+=material.diffuseColor*texture2D(indirect,mapped).rgb*.66*${grid.range};`,
        )
    }
  return mat
}
function field(b: ArrayBuffer, index: number) {
  const n = 13 * 6 * 25 * 4
  if (b.byteLength !== 2 * n) throw Error('Invalid probe grid')
  const tex = new T.Data3DTexture(new Uint8Array(b, index * n, n), 13, 6, 25)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export async function illuminate(scene: T.Scene, actors: T.Group[]): Promise<(s: number) => void> {
  const [skybox, bytes] = await Promise.all([loader.loadAsync(sky), fetch(data).then((r) => r.arrayBuffer())])
  skybox.colorSpace = T.SRGBColorSpace
  const dome = new T.Mesh(
    new T.SphereGeometry(720, 80, 54),
    new T.MeshBasicMaterial({ map: skybox, fog: false, side: T.BackSide, depthWrite: false }),
  )
  dome.scale.x = -1
  dome.rotation.set(-0.11, 1.27, 0, 'YXZ')
  dome.renderOrder = -5
  const env = document.createElement('canvas')
  env.width = 512
  env.height = 256
  const picture: unknown = skybox.image
  if (picture instanceof HTMLImageElement) env.getContext('2d')?.drawImage(picture, 0, 0, 512, 256)
  const glow = new T.CanvasTexture(env)
  glow.colorSpace = T.SRGBColorSpace
  glow.mapping = T.EquirectangularReflectionMapping
  scene.environment = glow
  scene.environmentIntensity = 0.53
  const sun = new T.DirectionalLight(0xffc58e, 2.13)
  sun.castShadow = !flags.has('noShadows')
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 160 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00019
  sun.shadow.normalBias = 0.024
  scene.add(dome, sun, sun.target, new T.HemisphereLight(0xc0deff, 0xb2bbd9, 0.91))
  scene.fog = new T.FogExp2(0xffe5cc, 0.0063)
  const direction = field(bytes, 0),
    power = field(bytes, 1)
  if (!flags.has('noProbes'))
    for (const actor of actors) {
      const base = new T.Vector3()
      const mats = new Set<T.MeshStandardMaterial>()
      actor.traverse((o) => {
        if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) mats.add(o.material)
      })
      for (const material of mats) {
        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, {
            aim: { value: direction },
            energy: { value: power },
            anchor: { value: base },
          })
          shader.fragmentShader =
            'uniform highp sampler3D aim,energy; uniform vec3 anchor;\n' +
            shader.fragmentShader.replace(
              '#include <lights_fragment_end>',
              `#include <lights_fragment_end>
 vec3 cell=(cameraPosition-vViewPosition*mat3(viewMatrix)-anchor+.5)/vec3(13.,6.,25.);
 vec4 lightVector=texture(aim,cell);
 vec4 flux=texture(energy,cell);
 float facing=max(0.,dot(geometryNormal*mat3(viewMatrix),lightVector.xyz*2.-1.));
 reflectedLight.indirectDiffuse+=material.diffuseColor*(flux.a+flux.rgb*lightVector.w*facing)*.53;`,
            )
        }
      }
      actor.traverse((o) => {
        if (o instanceof T.Mesh)
          o.onBeforeRender = () => {
            const s = -actor.position.z,
              start = sheds.find((a) => s >= a && s < a + 24)
            base.set(centre(s) - 6, height(s) + 0.25, start === undefined ? -s - 24 : -start - 24)
          }
      })
    }
  return (s) => {
    dome.position.set(centre(s), height(s), -s)
    sun.target.position.set(centre(s + 11), height(s + 11), -s - 11)
    sun.position.copy(sun.target.position).add(new T.Vector3(-64, 43, -35))
  }
}

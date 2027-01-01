# Three.js rendering kit

The npm package includes the runtime and bake scripts. The [After rain demo](https://marginsystems.github.io/threejs-game-rendering/example/) and its [source](https://github.com/marginsystems/threejs-game-rendering/blob/main/example/main.js) use the original crossing's baked light, HDR and asphalt. Pause the camera and tap the puddle twice to see interference.

To run the demo locally, clone the [repository](https://github.com/marginsystems/threejs-game-rendering) and run `npm ci`, `npm test`, then `npm run demo` from its root. Open [the local demo](http://127.0.0.1:41973/example/). The example is silent. Stop the server with Ctrl+C.

## Reuse the modules

Run `npm install threejs-skills three@0.180`, or copy [src](src) and [blender](blender) together. Use one copy of Three.js 0.180.x. The shaders depend on that release's WebGLRenderer chunks. Use a perspective camera with a symmetric frustum, standard depth, WebGL2 and renderable half-float targets. Give the canvas explicit CSS dimensions.

The snippet assumes an existing scene, camera, lit group of moving actors, horizontal ground mesh and standard material. Serve all three generated files together from `/bake/`.

```js
import * as THREE from 'three'
import { optics, loadProbes, lightActors, wetGround } from 'threejs-skills'

const grid = await (await fetch('/bake/grid.json')).json()
const [field, light] = await Promise.all([
  loadProbes('/bake/probes.bin', grid),
  new THREE.TextureLoader().loadAsync('/bake/light.png')
])
const view = optics(canvas, scene, camera, { height: grid.height ?? 0 })
const restore = lightActors(actors, field)
const water = wetGround({
  material: ground.material, light, grid, reflection: view.reflection,
  pools: [[0, -1, 0.8, 0.45]]
})
ground.material = water.material
function onContact(x, z, seconds) {
  if (water.wet(x, z)) water.splash(x, z, seconds, true)
}
function draw(seconds, focusMetres) {
  water.update(seconds)
  view.draw(ground, focusMetres)
}
```

- Call draw from your existing loop. Use the same monotonic seconds clock for contacts and updates. Call `view.resize()` on CSS size or pixel ratio changes. The view owns its renderer, mirrors the scene, hides the receiver, clips below the plane, draws the main scene and resolves the lens pass to the canvas. Pass optional opening blur and speed amounts after focus, each from 0 to 1. Use one common horizontal plane per view.
- Pools use world [center X, center Z, radius X, radius Z] in metres. Pass a small nonempty list. The shader compiles a uniform per basin. Splash arguments after time are large impact, angle in radians and half separation in metres. Up to ten paired impulses overlap for 1.2 seconds. The ground clones a plain MeshStandardMaterial and shares its textures. Use a dedicated ground mesh without actor children. Match plane Y to height.
- Attach probes once per dedicated set of actor materials after loading meshes. Shared materials also affect other meshes using them. The returned function restores previous hooks. Use separate materials for static surfaces. Set the HDR environment, key and fill lights explicitly. By default the baked field and atlas contribute to indirect light, preserving live direct lights. Use an indirect-only bake when matching a live key to avoid counting it twice. For the original single-key crossing grade, use `lightActors(actors, field, { crossingGrade: true })` and pass `crossingGrade: true` in the wetGround options. This grade attenuates all direct lights in baked shadow.
- On teardown stop the loop, disconnect listeners, call `restore()`, `field.dispose()`, `water.material.dispose()`, `light.dispose()` and `view.dispose()`. Dispose your own textures, original material and geometry separately.

## Bake your level

Use a background Blender 4.4 session with a static scene in Object Mode. Include lights, an illuminated world, buildings and occluders. Omit moving actors and the horizontal floor because the script adds its own diffuse receiver. Work in metres. Three.js (x,y,z) becomes Blender (x,−z,y).

From npm, the scripts are in `node_modules/threejs-skills/blender`. Copy [grid.json](https://github.com/marginsystems/threejs-game-rendering/blob/main/example/grid.json) and adjust origin, spacing and counts in Three.js XYZ. Set atlas to [center X, center Z, width, depth]. Optional height sets world Y, and albedo is the receiver's linear RGB bounce color. Keep probe centers clear of geometry. The output range is calculated from the capture.

```sh
blender -b level.blend -t 1 --python-exit-code 1 -P blender/bake.py -- grid.json public/bake 2048 48
```

To rebuild the original proxy layout, supply the 4K Urban Street 04 HDR and run the optional setup script first.

```sh
STREET_HDR=/absolute/path/street.hdr blender -b --factory-startup -t 1 --python-exit-code 1 -P blender/crossing.py -P blender/bake.py -- example/grid.json public/bake 2048 48
```

Use a fresh output directory. Publish only after a successful exit. The last two arguments set atlas size and Cycles samples. The script exports a linear PNG with a recorded scale, a binary pair of RGBA8 grids and matching JSON. Keep the atlas in NoColorSpace. The shipped example uses the upstream JPEG and crossing.bin with the same sampling contract. The unsigned tint drops negative channel differences from opposing colored lights. The exporter records their count as clippedColorChannels in grid.json. The bake rejects positive RGBA8 overflow so a brighter scene may require tuning light energy or changing the encoder and decoder together. Check byte length against 8 × countX × countY × countZ. See [probe math and tests](skills/threejs-game-rendering/references/lighting.md).

## Provenance

Adapted from [Cockroach Simulator at 8e34720](https://github.com/marginsystems/cockroach-simulator/tree/8e3472005c632bac401656b8a90c8bb965f23ef5), MIT © 2026 Margin Systems. The kit ports blender/bake.py, blender/probes.py, probes.js, optics.js and road.js. It removes crossing paint, game logic and hard-coded camera and grid bounds. The example includes the corresponding light.jpg and crossing.bin. Poly Haven's [Urban Street 04](https://polyhaven.com/a/urban_street_04) and [Asphalt Pit Lane](https://polyhaven.com/a/asphalt_pit_lane) provide the converted environment and surface textures under CC0. The example uses procedural spheres and contains no character assets.

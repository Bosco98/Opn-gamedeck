---
name: threejs-game-rendering
description: Build, improve or audit rendering for Three.js browser games. Use for 3D game creation, GLB materials, Blender Cycles bakes, directional light probes, shadows, water, cameras and anti-aliasing. Skip unrelated UI, 2D and other engines.
---

# Three.js game rendering

Choose a representative gameplay shot and a short route from light into shade. Record the intended camera distance, output resolution, target devices and frame budget. Work in metres, world Y up. Keep a reference frame and compare changes at the same pose and exposure. For an audit, report findings without changing the game.

## Route specialist work

Every game starts from the starter in $threejs-strict-typescript, before any game code: strict TypeScript, lint rules, an AGENTS.md and a CI that fails source files over 1,000 lines. Use it again when a game still has JavaScript files or lacks one of the checks.

For visible atmospheric skies, use $threejs-polyhaven-sky and bundle a verified 4096 × 2048 Poly Haven panorama. Space scenes without an atmospheric sky can use another backdrop. For realistic scenery and props, use $threejs-photogrammetry to source and verify Poly Haven scans, physical scale and PBR maps. For articulated machinery where clearances matter, use $threejs-cad-machinery to check travel before detailing. If a companion skill is unavailable, read its SKILL.md under skills/ in the kit repository.

For Three.js humanoid rigs, motion capture and movement transitions, use $threejs-character-animation. Combine compatible Mixamo takes on the same selected character or use Quaternius characters with matching Universal Animation Library exports. Avoid MakeHuman/MPFB as a bridge. Verify rig fit, acceleration, gait phase, planted stops, interrupted blends and weapon contact.

## Reuse the working code

For Three.js WebGLRenderer projects start with the [rendering kit](../../KIT.md). In a repository checkout read KIT.md and example/main.js and reuse src/ and blender/. A standalone skill install contains the guide and inspector only. For standalone use, clone https://github.com/marginsystems/threejs-game-rendering.git at a verified commit and open KIT.md from its root. Check Three.js chunk compatibility, adapt the scene and grid and regenerate the baked data. Keep existing renderer ownership and custom shaders in mind when integrating.

## 1. Inspect the actual assets

Run `uv run scripts/check_glb.py path/to/hero.glb` from this skill folder or use Python with Pillow. Inspect every visible hero material. Record the source, license, attribution and modifications. Keep the asset license separate from the code license.

| Surface input | Default for hero assets | Three.js interpretation |
| --- | --- | --- |
| Base color | At least 1024 × 1024 | sRGB color, avoid painted lighting |
| Tangent-space normal | Aim for 1024 × 1024 or higher | Linear data, glTF +Y, verify UV seams and tangent basis |
| Roughness | Aim for 1024 × 1024 or higher | Linear data, green in glTF metallic-roughness, metalness in blue |

All three inputs are required for detailed hero surfaces. Packed maps count. For custom textures match GLTFLoader's UV orientation and color spaces. Check UV coverage and the shipped compressed textures at closest approach. Increase resolution when details blur. Upscaling a flat image adds no surface information. Use mipmaps and request up to 16× anisotropy within device limits on oblique surfaces.

Inspect under a moving highlight. Verify that grooves respond to light, rough patches broaden the highlight, and nonmetals stay dielectric. Check silhouette, joint deformation, foot planting and animation speed against world movement.

The original CK cockroach has 29,454 triangles, 31 joints, one clip and three 1024² images. Its material multiplies roughness by 0.82 and metalness by 0.08 and remaps shell color. These are measurements of one insect. Choose values for the new surface by observation.

## 2. Light the route

Use bounce lighting and dynamic lighting in every 3D game. Combine baked indirect light and directional probes with live light and shadows. When a light changes, update its local bounce response too. Check for double counting and residual glow with the source off.

Follow [Cycles and directional probes](references/lighting.md). Build the static atlas, probe volumes and runtime sampling together. Match real-time shadows and HDR reflections to the bake. Keep scripts, input versions, transforms, encoding and generated assets reproducible. Rebuild after relevant geometry, material, environment or lighting changes.

## 3. Render the shot

Follow [Camera, reflections and edge stability](references/optics.md). Verify the actual offscreen targets, including mirrors. Give reflective surfaces a plausible environment. Use water effects when the scene calls for water. Keep gameplay cues readable.

## 4. Verify before reporting success

Start muted before launch and preserve silence across reloads. Follow host testing rules. Use the built game at intended resolution. Close test resources afterward.

- Capture matched lit and shaded frames. Toggle probes, direct shadows and the atlas independently to catch disconnected inputs and double lighting.
- Orbit slowly past silhouettes, bright edges, ground detail and reflections. Test movement, resize and fallback hardware paths. Check frame times and console errors.
- Report hero map dimensions, bake settings, grid bounds, deployed files, actual target sizes and samples, observed camera behavior and remaining gaps. Distinguish measured results from planned settings. Flag any quality tradeoff for the owner before reducing fidelity.

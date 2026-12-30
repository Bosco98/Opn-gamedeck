# Dusk art review

Use the same keyboard route in each pass. Inspect the silhouettes at game scale. Check that surface effects follow the player and that a single action produces one response. Keep the original racing controls.

## Pass 1

- **Tilt Grand Prix**. The rear window, lamps and exhaust lacked depth. Rebuild the GT details in Sculta. Match the sky, body reflections and road light. Animate the lake.
- **Night Market Throwdown**. The result interrupted the finishing strike. Keep the contact pose, then animate recoil, a fall and a landing before the result. Model the stools and add contact shadows. Use expanding waves on the wet paving.
- **Emberwick**. Uniform slabs and busy foliage hid the runner. Add a carved spillway, chipped edges and patches of lichen. Preserve the dark space around the glowing character.

## Pass 2

- **Tilt Grand Prix**. The glow fell below the ridge. Raise the sun and align the lake highlights. Show lamp spill on the road, wear on the car and dust when the wheels touch the shoulder.
- **Night Market Throwdown**. The lettering obscured the fall. Move the letters up and pull the camera back for the landing. Render the rig with a short ink shader at contact. Omit the cut and camera shake when the browser requests reduced motion. Separate the colors of spray and sparks. Model cast woks and folds in the canopy.
- **Emberwick**. The stone beneath the waterfall looked dry. Add shallow pools and reflected light. Use droplets and waves for wet landings. Use dust for dry landings.

## Review references

The reviews used these public skill documents as reading material. No external skill scripts are part of the games.

- [Game Art](https://github.com/sickn33/antigravity-awesome-skills/blob/main/skills/game-development/game-art/SKILL.md) for staging, silhouette, anticipation and follow-through
- [Three.js geometry](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-geometry/SKILL.md) for mesh construction and instancing
- [Three.js materials](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-materials/SKILL.md) for surface response and texture handling
- [Three.js lighting](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-lighting/SKILL.md) for contact shadows and environmental light

## Verification

The comparison clips use a stationary opponent with 23 health to repeat a three-hit knockout. The playable game starts both fighters at 100 health. A separate Chromium round with the computer active ended in a win for Mei. The recorded video uses a fixed simulation clock and the game's sound effects synchronized to the strikes. The effects use local particles and shader waves. They do not model fluid volume or tire deformation.

## Lighting and character revision

- Night Market now uses two new heads, separate Sculta outfits, hand and boot meshes, and eight limb profiles. The new rigs use separate measured bone lengths. A moving knee plane follows each foot. The trailing shoe releases first during a forward shuffle. See the fighter README for the build commands.
- Night Market extracts highlights before display conversion, softens them at two radii, and combines them with the sharp image. The impact cut bypasses bloom. The floor lanterns, spray and dust respond to the environment.
- Tilt Grand Prix preserves all the transforms of repeated lamp rings. The sunset, puddle reflections and roadside lights affect the road. A wheel over a wet patch emits spray. Dry shoulders release dust.
- Emberwick adds modeled lantern cages and local light on the stones. Depth-based rays and pixel bloom approximate scattered light. The new effects preserve the gameplay collision rules.

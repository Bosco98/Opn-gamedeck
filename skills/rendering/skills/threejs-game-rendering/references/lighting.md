# Cycles to Three.js

Use this recipe for a static world with moving actors. It approximates local diffuse lighting with one dominant direction and a soft ambient term. Keep HDR environment reflections and live specular highlights. A single direction loses detail where equally bright sources oppose each other.

## Dynamic light and bounce in every game

Keep fixed indirect light in the atlas and probes. Let moving characters sample that bounce as they travel. Use live lighting, occlusion and highlights for moving subjects. Track which direct and indirect terms are already baked for each receiver.

For a switchable fixture, bake a baseline with the source off and an indirect-only difference with it on. Apply the linear difference to surfaces and sampled irradiance with the same intensity control as the live direct light. Combine directional samples before normalizing. For a moving source, drive a localized soft bounce from nearby lit surfaces, matching their color and fading with distance and occlusion. Avoid adding constant ambient fill for this effect.

Compare source off, half and full power on a nearby wall, moving actor and reflection. Check that only the baseline remains when off, and that bounce stays on the correct side of walls. These are integration steps for each game. The kit does not automatically simulate dynamic indirect light.

## Bake the static scene

1. Match the game scale, geometry, surface reflectance, sun and HDR orientation in Blender. Include off-camera occluders and bounce surfaces. Simplified buildings, curbs and foliage work if their shadow silhouettes match. Remove moving objects from the bake.
2. Use Cycles. Start at 48 samples, four bounces and denoising as in the crossing. Check noise in dark corners at final size. Increase samples until stable. Bake DIFFUSE with DIRECT and INDIRECT and omit COLOR so the receiving surface's albedo stays separate.
3. Use a float image target with nonoverlapping UVs, mip-safe padding or a world-space planar projection. The crossing uses 2048² for 12 × 12 m, about 5.9 mm per texel. Size other atlases by visible shadow detail. Keep the linear master. Document any range scaling, row flip and decode. The game's JPEG stores linear light divided by 1.4 and the shader multiplies by 1.4. Avoid clipping HDR values in new scenes.
4. Sample the atlas independently from repeating material UVs. Check a known shadow corner for alignment. The game artistically mixes the atlas into the road color. For a physically based split, put each diffuse contribution in one place. If live sun provides direct diffuse on static surfaces, export a separate indirect pass for those surfaces. Retain live specular and dynamic occlusion.

## Capture the playable volume

Choose an origin at the first sample, spacing and counts with coverage past the playable bounds, including jumps and tall actors. The crossing uses Three.js XYZ origin (-2, 0.015, -7.5) m, spacing (0.125, 0.25, 0.25) m and counts (33, 9, 33). This gives 9,801 points. Add density around sharp transitions. Split volumes at walls if interpolation leaks light.

At each point, sample six **hemispheres** with outward-facing diffuse receivers. A single ray per direction misses most sky and bounce light. For the crossing's axis convention, Three.js (x,y,z) maps to Blender (x,-z,y). Receiver normals in Blender order are +X, −X, +Z, −Z, −Y, +Y for Three.js +X, −X, +Y, −Y, +Z, −Z respectively.

Place 2 mm square white faces 1 mm outward, one per direction. Disable their visibility to shadow and secondary rays. Pack each into a separate 2 × 2 pixel tile in a float image, bake direct and indirect diffuse with zero margin, then average each tile in linear RGB. Keep receivers outside solids. Reject missing, nonfinite or globally black captures.

## Reduce six samples to two textures

For each axis i let P[i] and M[i] be positive and negative RGB samples. The crossing uses the following reduction.

```text
delta[i] = P[i] - M[i]
d[i] = dot(delta[i], (0.2126, 0.7152, 0.0722))
strength = length(d)
direction = d / max(strength, 1e-6)
color = sum(delta[i] * direction[i] for i in XYZ)
ambient = mean over axes and channels of componentwise min(P[i], M[i])
A = (direction * 0.5 + 0.5, strength / 2)
B = (color / 2, ambient)
```

A points toward the bright side. B carries directional RGB and scalar ambient. Save all A voxels then all B voxels in X-fastest, Y-next, Z-outer order. For RGBA8 round each value times 255 and reject out-of-range codes before converting. Signed projections or bright HDR scenes may need half floats or new scales in both encoder and decoder. Record format and scales beside the grid. The crossing file is exactly 9,801 × 8 = 78,408 bytes.

## Integrate the shader

Load each volume as a Three.js Data3DTexture with linear min/mag filtering, clamp-to-edge and no color conversion. Set needsUpdate. Pass world position after deformation, and the normal-mapped world normal. Convert view normals with the current camera's inverse view rotation. Use the same logic in the reflected view. For WebGLRenderer shader injection preserve existing material hooks, give variants distinct cache keys and check shader insertion points after Three.js upgrades.

```glsl
vec3 cell = (worldPosition - origin) / spacing;
vec3 uvw = (clamp(cell, vec3(0.0), counts - 1.0) + 0.5) / counts;
vec4 a = texture(probeA, uvw);
vec4 b = texture(probeB, uvw);
vec3 incoming = a.rgb * 2.0 - 1.0;
float strength = a.a * 2.0;
vec3 energy = b.rgb * 2.0;
vec3 tint = energy / max(dot(energy, vec3(0.2126,0.7152,0.0722)), 0.015);
float facing = max(dot(normalize(worldNormal), incoming), 0.0);
vec3 localLight = vec3(b.a) + 0.23 * facing * strength * tint;
```

The example retains interpolation cancellation in incoming. It adds albedo × localLight to 72% of the original indirect diffuse. It scales live diffuse from 32% to 100% and specular from 48% to 100% using smoothstep(0.09, 1.1, strength). These are artistic controls for one street. Calibrate against a gray sphere in sun and shade. Keep albedo applied once and avoid adding a full second sun.

Match the visible panorama and the HDR environment rotation. Use a warm directional key, sky/ground fill where appropriate, a tightly fitted shadow camera (the example uses 2048² over 3 m) and short soft contact shadows. Inspect bias at feet and thin surfaces.

## Sanity tests

- Six equal gray samples must give zero strength and the same gray ambient. A white +X face with five black faces gives +X, unit strength, white directional color and zero ambient before quantization.
- Walk a test sphere through grid centers, halfway points, boundaries and shade. Debug out-of-bounds positions before clamping. Compare main and mirror views at identical world points.
- Verify the built game loads the new atlas and both volumes. Track bake input hashes with the outputs so a stale file cannot pass by size alone.

See the original [Cycles setup](https://github.com/marginsystems/cockroach-simulator/blob/8e3472005c632bac401656b8a90c8bb965f23ef5/blender/bake.py), [probe baker](https://github.com/marginsystems/cockroach-simulator/blob/8e3472005c632bac401656b8a90c8bb965f23ef5/blender/probes.py) and [material integration](https://github.com/marginsystems/cockroach-simulator/blob/8e3472005c632bac401656b8a90c8bb965f23ef5/probes.js). Adapt scene-specific dimensions and object names before use.

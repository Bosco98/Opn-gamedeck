# Integrating scans into Three.js

## Surface scale and shading

Confirm the physical tile size on the asset page. The helper preserves raw provider dimensions. Check units and axis order before converting. [Asphalt Pit Lane](https://polyhaven.com/a/asphalt_pit_lane) covers 2 × 2 m. A 12 × 6 m rectangular road with normalized UVs needs 6 × 3 repeats. Use the same transform across every channel. A 4K scan stretched across the entire road would make gravel look like stones.

| Input | Three.js MeshStandardMaterial |
| --- | --- |
| Diffuse | map, SRGBColorSpace. Keep lighting and ambient occlusion separate. |
| nor_gl | normalMap, NoColorSpace. Preserve tangent handedness. Check a groove under moving light. |
| arm | One NoColorSpace texture shared by aoMap (red), roughnessMap (green) and metalnessMap (blue). Check UV channels and material factors. Keep ordinary rock, soil and asphalt dielectric. |
| Displacement | Linear data. Establish scale, bias and zero level from the source. Check the file's precision and runtime decode before using it for geometric relief. |

Use repeat wrapping on tileable surfaces, mipmaps and anisotropy up to 16× within the device limit. Leave GLTFLoader's UV orientation intact. Manually supplied replacement textures must match the mesh UV convention. Test the surface under raking light for inverted bumps, double shadows, seams and sparkling. Avoid darkening cavities twice with baked AO and full-strength material AO.

- **Terrain.** Keep real elevation, drainage and collision in the terrain mesh. Height textures need enough vertices for displacement. Bake walkable height changes into both visible and collision surfaces. Keep fine grains in normals. Blend two or more compatible scales using masks in world metres. Rotate tangent normals along with rotated textures. On cliffs use cliff geometry or triplanar projections with properly reoriented normals.
- **Pavement.** Keep lane paint, worn shoulders, cracks and dirt in distinct masks. Compare dry, damp and pooled regions. Reduce roughness where wet and use the rendering kit's reflected view only for actual pools. Avoid mirror-like dry stone.
- **Variation.** Break visible tile patterns with broad color variation, wear, irregular boundaries and scattered dimensional debris. Inspect from the farthest camera too. Keep the same material scale across neighboring chunks.

## Models and vegetation

1. Inspect all glTF scenes, transforms, materials and variants in Blender. Measure the assembled world bounding box in metres against a known object. Preserve the original and an editable master. Identify alternate meshes before spawning a whole collection as one object.
2. Remove scan floor fragments, floaters and unusable undersides where needed. Preserve silhouette, normals, UV islands and material slots. Put the placement origin at a meaningful base. For a dense source make measured distance variants, bake fine detail onto lower density topology and compare at the switch distance. Keep the nearest view faithful. Never assume a 1K asset has few triangles.
3. Fit a stable simplified collider to traversable shapes. Keep decorative gravel and leaf cards out of the contact solver. Check the player at ledges and roots. Seat rocks slightly into the actual ground and align them with geology. Avoid uniform random rotations of trees and repeated rows of identical boulders.
4. Inspect trunk, branch, twig and leaf slots. Preserve cutouts when present, matching alpha tests in depth and shadow passes. Use double-sided shading only where required. Preserve opaque needle geometry. Anchor wind at roots and branch bases. Account for maximum wind displacement in culling bounds. Check thin foliage against bright sky in motion.
5. Instance repeated compatible meshes per material and spatial cell. Preserve child transforms relative to the instance root. Vary species, orientation, age and size within credible bounds. Check draw calls, geometry, texture memory and shadow costs on the target device. For oversized sources, build representative patches before distributing a forest.
6. Align the sky and live lights. Include stationary cliffs, boulders and stable canopy proxies in Cycles bakes. Exclude moving leaves from permanent hard shadow detail. Rebuild affected static atlases and directional probes after placement changes. Verify shadow contact, reflection visibility and transitions between shade and sunlight.

## Sample assets

Use [Rock 07](https://polyhaven.com/a/rock_07) to inspect a single model, [Dry Branches Medium 01](https://polyhaven.com/a/dry_branches_medium_01) for a photoscanned set, [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) for multiple materials, and [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) for displacement. Check each source against the game's location.

---
name: threejs-photogrammetry
description: Source, prepare and verify Poly Haven scans and photo-based PBR materials for realistic Three.js browser games. Use for rocks, cliffs, terrain, soil, asphalt, bark, trees, foliage, debris and scanned props. Use the dedicated sky skill for HDRIs and the CAD skill for articulated machinery.
---

# Photogrammetry for Three.js games

Start with the closest gameplay view and a real-world reference for scale. Prefer Poly Haven scans for photorealistic natural scenery and worn surfaces. Preserve deliberate stylization. This workflow uses existing assets. It does not reconstruct meshes from camera photos.

## Decide what needs geometry

| Gameplay requirement | Choose |
| --- | --- |
| A rock silhouette, roots, broken branches, a log players can climb | A textured model with enough geometry for the closest approach and a separate gameplay collider |
| Road grit, sand, soil, bark or a large rock wall | A seamless PBR surface on scaled geometry. Add models at edges or where parallax matters. |
| Traversable hills, roads or trails | Author the landform and collision together. Blend scanned materials by slope, drainage, wear and path masks. |
| Forest canopy | Inspect trunk, twig and foliage materials independently. Combine tree variants with local understory scans. |

Check [models](https://polyhaven.com/models) and [textures](https://polyhaven.com/textures) for a matching biome, weathering, season and physical footprint. Verify capture claims from the asset page or creator. Poly Haven includes authored models and other [photo-based techniques](https://docs.polyhaven.com/en/technical-standards/textures). If capture is unconfirmed, use “Poly Haven model” or “photo-based material” and leave the acquisition method unknown.

## Prepare assets offline

Run from this skill directory with uv or Python 3.10+ and Pillow. Give each asset a fresh directory outside the game build. Preview size first, especially for trees. The helper talks to the [Poly Haven API](https://polyhaven.com/our-api) only during preparation.

```sh
uv run scripts/fetch_scan.py pine_tree_01 work/pine --plan
uv run scripts/fetch_scan.py rock_07 work/boulder
uv run scripts/fetch_scan.py asphalt_pit_lane work/asphalt
uv run scripts/fetch_scan.py forest_ground_04 work/soil --height
```

- The default is 4K. Select a source tier explicitly with `--size 1k|2k|4k|8k` based on projected detail. Keep hero detail at least 1K and increase it when visible texel density requires. Never trade visual fidelity for download size without approval. Changing texture tiers may leave the geometry just as large.
- The helper checks provider sizes and digests. For surfaces it stages Diffuse.jpg, nor_gl.jpg, arm.jpg and optional Displacement.png. For single-buffer glTF models it packs geometry and textures into model.glb. It preserves the source hierarchy and materials. It does no mesh simplification. Allow space for temporary source files plus the output. For incompatible files or missing channels inspect the source Blender asset or choose a better match.
- Keep scan.json for provenance. Model file entries refer to the original dependencies. Only the packed GLB and manifest remain. Record actual scale, capture evidence, modifications and final game paths in project credits. Credit Poly Haven and the contributors, link the [asset license](https://polyhaven.com/license), and keep third-party assets separate from the code license. Ship locally with no runtime provider dependency.

## Build and verify

Read [the integration checklist](references/integration.md) for material wiring, Blender cleanup, placement, collisions and lighting. Compare the exported result with the source from the closest camera, a grazing angle and a distant approach. Run the rendering skill's check_glb.py on each final hero GLB, including after Blender re-export. If installed separately, use the [upstream checker](https://github.com/marginsystems/threejs-game-rendering/blob/main/skills/threejs-game-rendering/scripts/check_glb.py).

Start playtests muted before loading. Check the packaged game in motion. Report asset IDs, dimensions, map channels, triangle and draw-call counts for dense models, scale, visible gaps, collision results and any unverified steps. A downloaded or packed file alone does not establish visual quality.

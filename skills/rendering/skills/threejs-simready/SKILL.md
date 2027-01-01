---
name: threejs-simready
description: Search NVIDIA SimReady for manufactured props, verify a USD package and its license, then convert physically scaled PBR assets for Three.js. Includes Blender recipes for a crate, pallet, carton, traffic cone and drum.
---

# NVIDIA SimReady props for Three.js

Use this for manufactured objects where accurate size, surface materials or contact matter. Before choosing an interactive model, inspect the assembly. A realistic product can still be a single rigid mesh with no usable joints.

## Select a package

Run the helpers from this skill directory with Python 3.10+. Point the cache and output at separate folders outside the source tree. The helper searches package names in a [pinned NVIDIA release](https://huggingface.co/datasets/nvidia/simready-assets/tree/c87614185fef57102b9c9dc1d44b5fa7a2a5d844). The 3,285 names support keyword matching in any order.

```sh
cache="$HOME/.cache/nvidia-simready"
out="$HOME/warehouse-props"
python3 scripts/simready.py --cache "$cache" search 'black plastic crate'
python3 scripts/simready.py --cache "$cache" plan storage_crate_plasticBlack_a01
python3 scripts/simready.py --cache "$cache" fetch storage_crate_plasticBlack_a01
```

Review the plan's license, root USD files and remaining bytes before fetching. Fetch verifies the package metadata, license digest and USD payloads against the repository tree and bill of materials. It skips duplicate authoring sources and writes `provenance.json`. Use a trusted cache and treat downloaded USD content as data. Do not execute bundled scripts.

If a digest, license or schema check fails, investigate the specific package. For the five recipes, retain the included notices and credit NVIDIA, the exact source URL, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and changes in the game's credits. Keep asset terms separate from the code license.

## Convert and inspect

The [warehouse recipes](references/warehouse.md) list measured dimensions, package IDs and material differences. Run the converter in a disposable process with uv and a platform supporting the pinned Blender Python wheel. It requires CPython 3.11. Use `--offline` to require previously fetched models. Install the Python dependencies ahead of time if the machine will be disconnected.

```sh
uv run scripts/convert_warehouse.py --cache "$cache" --output "$out" --offline crate
uv run scripts/check_glb.py "$out/crate.glb"
```

The converter writes a self-contained GLB, a JSON report per prop and the common license. Default lossless WebP requires `EXT_texture_webp` and a WebP decoder. Add `--png` for tools that need core glTF textures. The bundled copy of the rendering kit’s [GLB checker](scripts/check_glb.py) verifies embedded map dimensions. Also validate with Khronos glTF Validator and inspect actual materials in motion.

For another prop, start at the declared root USD and resolve its dependencies. Inspect units, up axis, variants, transform hierarchy, instances, hidden collision geometry, UVs and material bindings. Reconstruct supported MDL inputs explicitly and bake unsupported ones. Compare the result against the source before accepting it.

Load the GLB once with `GLTFLoader`. Share immutable geometry and textures across placements. Keep the player-facing mesh detailed, use mipmaps and apply up to 16× anisotropy within device limits. In a muted playtest, verify scale, moving highlights, contact, shadow direction and collision from the gameplay camera. Report measured sizes, memory assumptions, changes, credits and any checks still open.

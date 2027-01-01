# Warehouse prop conversions

These are measured values for the pinned release. The converter uses metres, Y-up, long side along X and a bottom-centre pivot.

| Recipe | NVIDIA package | X × Y × Z in metres | Triangles | Each PBR map |
| --- | --- | --- | ---: | ---: |
| `crate` | `storage_crate_plasticBlack_a01` | 0.60145 × 0.22690 × 0.40176 | 43,934 | 4096² |
| `pallet` | `warehouse_pallet_a01` | 1.21323 × 0.14251 × 0.80230 | 304 | 4096² |
| `carton` | `warehouse_cardboardBox_sealed_d01` | 0.58609 × 0.22967 × 0.38697 | 6,510 | 4096² |
| `cone` | `construction_trafficCone_18inch_a01` | 0.25679 × 0.45670 × 0.25679 | 16,788 | 2048² |
| `drum` | `warehouse_storageDrum_screwLid_d01` | 0.28101 × 0.33470 × 0.28101 | 33,385 | 2048² |

Using the cache and output locations from the skill, plan each desired package first. The converter can fetch missing packages by recipe name.

```sh
python3 scripts/simready.py --cache "$cache" plan warehouse_pallet_a01
python3 scripts/simready.py --cache "$cache" plan warehouse_cardboardBox_sealed_d01
uv run scripts/convert_warehouse.py --cache "$cache" --output "$out" pallet carton
uv run scripts/check_glb.py "$out/carton.glb"
```

## Preserve material intent

- Bind albedo as sRGB and the normal and ORM maps as data. ORM stores occlusion in red, roughness in green and metalness in blue. Share one texture between the occlusion and metallic-roughness bindings.
- The crate and pallet declare `flip_tangent_v = 1` on their OmniPBR shaders. Invert the normal map's green channel once for glTF. Preserve the other three assets' green channels. UV origin is a separate concern. Preserve tangent handedness and inspect grooves under moving light.
- The carton has paper, metal staples and translucent packing tape. Keep tape faces as a second primitive with alpha blending. If instancing, traverse both meshes and watch tape sorting on overlapping boxes.
- The cone's 2K normal texture is uniformly RGB (127, 127, 255). It has detailed geometry and varying roughness but no normal-map relief. Place it as a marker and avoid relying on its surface for extreme close-ups.
- WebP reduces transfer size. Three 4096² textures decoded to RGBA8 with full mip chains still consume about 256 MiB per unique set. A 2048² set uses about 64 MiB under the same assumptions. Share resources across repeated props and measure on the intended hardware.

## Verify contact

- A two-by-two layer of cartons fits the pallet. Place carton centres at X = ±0.300 m, Z = ±0.198 m relative to the pallet and use the actual top surface for Y. Check the plank gaps and keep support colliders aligned with the wood.
- The crate is open. Use a base plus four wall colliders when stacking objects inside. For carrying, raycast the final mesh at the solid end panels below the grip openings and compare the skinned palms to those contacts in crate space.
- The drum's lid is an instanced component with its own transform. Realize the instances before joining and verify the combined height. A 0.29011 m export contains only the body. The recipe produces a closed, static drum. Retain separate parts and pivots for any opening mechanic.

## Check changes

Run the offline downloader checks from the skill directory with `python3 -m unittest discover -s scripts -p 'test_simready.py'`. When updating recipes, convert the affected models, compare final bounds and triangle counts with their source, inspect map extrema in the JSON reports and validate both texture formats. The downloader's `--offline` option requires the cached catalog and package tree as well as the selected files.

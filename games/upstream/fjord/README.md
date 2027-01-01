# Fjordrush local edition

The game uses the [Lommehopp simulation](https://github.com/Walgermo/lommehopp/tree/9a6189f45dce35aa61c732524567ac881d1a5807/src/rush) at commit `9a6189f45dce35aa61c732524567ac881d1a5807`. All files under `src/` except `src/rush/tumble.js` are unchanged source modules from that revision. The original `public/NOTICE.txt` is included in full. Its third-party list covers the larger upstream application.

OpenDeck uses one fixed course for repeatable races. The local version adds a Three.js renderer, new procedural artwork, a single-body crash response in place of the upstream articulated rig, and keyboard menus. Gate boosts and crashes use local synthesized noise effects. There are no network services. Upstream account and verification systems remain separate.

Select Time trial for one player or Split screen for two. Player one uses WASD and Space. Player two uses the arrow keys and Enter. Move sideways to steer, up and down to tilt, and press the jump key to clear obstacles. Escape opens the pause menu. Reach the water first to win.

Use the main games build to include the phone bridge. For standalone development with the games dependencies installed, run `../../node_modules/.bin/vite` here. Run `node --test race.test.js` to test the simulation.

## Crown Run

Select Crown Run and choose Solo or Two players. Each of the five gates pays 75 points for a normal pass or 150 for its gold ring. Consecutive rings multiply the ring award up to 3×. A plain gate, a miss or a crash breaks the chain. A deliberate jump can earn up to 75 additional points on a clean landing once per sector. Bronze requires 300 points, silver 550 and gold 1,000. Time breaks a tie. Solo records stay in this browser. The original race runs unchanged under the local scoring and takeoff code in `crown.ts`.

## Rendering

Check the open slope and first gate at 960 × 540. The chase camera trails by 6.3 simulation units. The target is 60 fps on desktop and 30 fps on mobile. These are hardware test goals. Use noAtlas, noProbes and noShadows as separate URL flags to isolate lighting.

The [4K sky](https://polyhaven.com/a/belfast_sunset_puresky) is CC0 from Poly Haven. The source HDR has MD5 52d2339c16069a2aaa7fd37a320d8495.
Environment reflections use a 512 × 256 copy. The snow and fabric use 1024 pixel square colour, normal and roughness maps. Use `python snow.py` with NumPy and Pillow for snow. The fabric maps are shared with Cloud Passage. Anton and the Margin Systems rendering kit retain their licenses in this folder.

Run `blender -b -t 5 -P bake.py` from this directory in the full OpenDeck repository. The 512 pixel square indirect atlas and 13 × 4 × 21 probes use a representative gate with 48 samples and four bounces. Gate widths vary and light coordinates approximate the curved terrain. The generated files in art are sufficient for the standalone build.

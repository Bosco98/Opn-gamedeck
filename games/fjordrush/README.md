# Fjordrush · Last Light and Nordvik

The game started from the Margin Systems strict Three.js starter, revision 7f67988. The old port is retired. The OpenDeck build attaches its Classic controller bridge to this page. Standalone play uses the keyboard.

Run `npm ci` and `npm run check` here with Node 24. Use `npm run dev` to play or `npm run build` to produce the self-contained site in dist. The parent games build includes this page in OpenDeck. Its source archive includes the game and the generated assets.

## Last Light

The first menu option opens a solo forest race. Use A and D or the arrow keys to carve, W to tuck, S to brake and Space to jump. On a controller, use the stick and A. Release steering to keep the current heading. Each miss adds 1.5 seconds across 14 gates. Escape opens the standard menu.

The sunset course uses the [Belfast Sunset sky](https://polyhaven.com/a/belfast_sunset_puresky), [Snow 03](https://polyhaven.com/a/snow_03) and [Rock Face 03](https://polyhaven.com/a/rock_face_03) from Poly Haven under CC0. The terrain and racer meshes are built at runtime.

## Nordvik

- Time trial and split screen use the same timed course. The lowest time wins.
- Crown Run changes the gate layout. Points decide the winner. Time breaks a tie. Bronze starts at 800, silver at 1,400 and gold at 2,000.
- Aim for the space between the flags. Blue gates add speed. Orange gates have a low ribbon. Jump on the cue or pass outside and lose the streak. Hit the center for 65 extra points. Consecutive hits earn up to 75 extra points per gate.
- Use WASD and Space. Player two uses the arrows and Enter. Hold forward to tuck. Pull back to brake. In OpenDeck use the stick and A. Escape opens the pause menu.

## Rendering

The course uses metres and Y up. The chase camera trails by 4.4 to 4.85 m. The sky is the [Qwantani Dusk 2 panorama](https://polyhaven.com/a/qwantani_dusk_2_puresky) from Poly Haven, CC0. See docs/sky.json for its HDR source hash. The runtime uses a tone-mapped 4096 × 2048 WebP and a 512 × 256 reflection map to fit the starter’s 2 MiB budget. The skier wears 1024 × 1024 colour, normal and roughness maps. The ski surface uses a separate 1024 × 1024 normal map.

To rebuild the assets in the full deck repo, download the HDR from the recorded URL and verify its SHA-256. Set FJORD_HDR to that file’s absolute path. Run `blender -b -t 5 -P ../art/fjord-light.py` and then `python3 ../art/fjord-maps.py` with Pillow and NumPy. The bake uses Blender 4.3, the rendering kit’s Cycles tools, 64 samples, four bounces, a 256 × 256 indirect atlas and 13 × 6 × 25 directional probes at 1 m spacing. The same straight shelter bake approximates all four curved shelters.

Compare the open run at 33 m and shelter at 202 m. Use the noProbes, noAtlas and noShadows query flags separately. The test viewport was 1024 × 576 with four samples. Hardware frame rates require a device check. Licenses are in docs and KIT-LICENSE.txt.

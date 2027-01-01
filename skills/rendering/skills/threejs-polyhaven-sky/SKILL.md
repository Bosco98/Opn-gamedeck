---
name: threejs-polyhaven-sky
description: Choose, download and verify a 4K photographic Poly Haven HDRI for any visible atmospheric sky in a Three.js browser game, including views through windows, mirrors and cutscenes. Skip space scenes without an atmospheric sky and fully enclosed scenes.
---

# Poly Haven skies for Three.js

Use a photographic Poly Haven panorama whenever the player sees an atmospheric sky, including stylized games. Keep its full 4096 × 2048 resolution in the shipped background. A space flight can switch to a separate orbital or star backdrop once outside the atmosphere. If the project explicitly requests another approach, record that choice.

## Choose and acquire

1. Match location, weather, cloud cover, horizon height, sun elevation and color. Inspect the whole panorama, including the rear view and ground. Avoid conspicuous foreign buildings, parked vehicles or nearby trees at the horizon. Prefer an unobstructed horizon if the world has its own skyline. [Browse outdoor HDRIs](https://polyhaven.com/hdris/outdoor).
2. Use the asset ID from its Poly Haven page. From this skill directory run the following with Python 3.10+ and a fresh destination. Replace the example ID for the actual location.

   ```sh
   python3 scripts/fetch_sky.py urban_street_04 /path/to/game/public/skies/london
   ```

   The helper selects the 4K HDR file, checks its size, provider digest and Radiance dimensions, and writes sky.json beside it. On a missing variant, choose another suitable asset or obtain a verified 4K panorama from the asset page. Never silently downscale or use an upscaled preview. Preserve the provenance file and credit Poly Haven and the asset in the project. See [API guidance](https://polyhaven.com/our-api) and [asset terms](https://polyhaven.com/license).
3. Bundle the asset with the game. Runtime must work without contacting the provider. Reuse one cached panorama across levels when lighting matches.

## Wire the camera and light

For Three.js r180 WebGLRenderer, load the local Radiance file with HDRLoader. Set its mapping to EquirectangularReflectionMapping. Assign it to scene.background and scene.environment, set backgroundBlurriness to zero and set backgroundRotation.y and environmentRotation.y to the same yaw in radians. Use the renderer's filtered environment for reflections while keeping the visible panorama sharp. Never tag HDR as sRGB. An independently graded photographic background must come from the same 4K source, stay aligned, and use the correct color space. Avoid applying a display transform twice.

Use the same HDR in Blender's World. Align a recognizable landmark and the sun by sight after converting coordinate systems. Point the direct light from the bright area toward the scene. Check the shadow direction on a vertical post and the highlight on a chrome sphere. Adjust exposure separately from lighting intensity. Rebuild affected Cycles atlases and directional probes after a lighting or orientation change.

## Acceptance

Start muted. Verify the packaged file dimensions, sky at noon or the intended time of day, a full 360° rotation, zenith, seam, horizon occlusion, and consistency across water and shiny materials. Camera translation must leave the sky distant. Check GPU limits and memory on the target device. If the full background cannot render, report the constraint before reducing quality. Record the asset URL, dimensions, yaw and verification result.

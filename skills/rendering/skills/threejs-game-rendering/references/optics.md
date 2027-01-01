# Camera, reflections and edge stability

## Establish scale

Use the same world units for the actor, contact shadows, water, probe grid and focus distance. The crossing's camera sits 13.5 cm above the asphalt in chase view and 7.2 cm in ground view. The low angle makes the street texture and reflected skyline prominent. Pick a height that reveals the new game's surface details and incoming hazards.

Frame the subject against a different value or color. Keep the subject sharp. Reconstruct distance from depth with the actual projection and near/far planes. Use gentle foreground and background defocus, check silhouettes for halos and keep UI outside the lens pass. Reserve radial distortion and extra blur for brief speed cues.

## Keep both views sharp

- Allocate main color plus depth and mirror color targets at drawing-buffer resolution, including device pixel ratio. Prefer half-float linear color where supported. Tone map and convert to display color once after linear compositing.
- Query WebGL2 sample counts for the actual color and depth formats with getInternalformatParameter. Request 4× MSAA on each WebGLRenderTarget when both formats support it. Canvas antialiasing alone misses offscreen geometry. Check framebuffer completeness, resolve color and the depth needed by the lens pass, then inspect the actual attachments in a frame capture.
- If unavailable, the crossing doubles both target dimensions and downsamples to display size. Check texture limits, memory and frame time. Use a verified equivalent if necessary. Never silently drop a reflection to half resolution.
- Resize both targets and update projection, texel size and viewport uniforms together. Inspect thin geometry, wires, glints and diagonal markings while strafing. For sparkling highlights, inspect mip levels, normal variance and roughness as well as geometric coverage.

## Reflect the moving world

For a flat pool mirror the eye, target and up direction across the water plane. Reflect points with p − 2 n dot(p − planePoint,n) for unit normal n. For directions omit planePoint. Match the projection, clip geometry below the plane and hide water receivers to prevent feedback. Restore scene visibility and render state even on errors. Reuse one reflection for coplanar pools.

Project world points into the reflected view. Verify orientation with a bright asymmetric marker and a moving foot. Apply a wetness mask with irregular banks, then increase reflected weight at grazing angles. The crossing uses (1 − viewUp)³ with viewUp clamped to [0,1]. Keep dry grit and paint visible at the shore.

## Make ripples bend the reflection

On contact record two separated wave origins, birth times and speeds in a bounded queue. Use foot or body positions in world space. For each active wave compute distance r, age t and phase k(r − speed × t). Vary speed slightly across the pool. Shape a traveling envelope around the wavefront, damp it over time and fade near shore.

Sum **signed slopes** before normalizing. For a sinusoidal height, the radial slope term is amplitude × k × cos(phase) times the envelope. Multiply by the radial unit vector with a safe zero-distance guard. Opposing slopes cancel. Build one normal from (−slopeX, 1, −slopeZ) and use it for distortion and highlights. Suppress unresolved short waves with screen derivatives. Fade distortion near texture boundaries. Add airborne droplets for larger impacts.

Check still water, a single splash, overlapping waves and a moving camera. Look for mirrored foot contact, cancellation, gradual decay and stable shorelines. Verify that gameplay collision and visual wetness agree.

See the [original render targets and lens](https://github.com/marginsystems/cockroach-simulator/blob/8e3472005c632bac401656b8a90c8bb965f23ef5/optics.js) and [road shader](https://github.com/marginsystems/cockroach-simulator/blob/8e3472005c632bac401656b8a90c8bb965f23ef5/road.js).

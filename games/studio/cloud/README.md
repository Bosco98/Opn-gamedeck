# Cloud Passage

Open `/studio/index.html?game=pass` on the games development server. The team has 54 seconds to ride 1,280 metres. Each of 15 gates offers a choice. A jade arch adds one second. A jump over an amber bar adds three seconds and boosts speed. In split screen each reward is halved and both riders must finish. Tucking reduces drag and steering authority. A clip costs speed. Use W to pedal, A and D to steer, Space to jump, L to tuck and S to brake.

## Rendering

The game uses the [rendering kit](../../../skills/rendering/KIT.md) in the existing studio renderer. The road and the repeated stone galleries use metres and Y up. The chase camera sits five metres behind the bike. Compare the first arch at 42 m and the first shaded arcade at 104 m at 960 × 540. Check solo and split screen. Target 60 frames per second on desktops and 30 on mobile. Measure on hardware before claiming those rates.

The [asset list](art/sources.json) records the Poly Haven CC0 downloads. Check each file against its byte count and SHA-256. Colour maps use sRGB. The normal and packed ARM maps use linear data. The 4096 × 2048 sky has zero yaw. A 512 × 256 copy supplies environment light. The shared OpenDeck mountain bike rig uses new colours and procedural woven surface maps.

The 32 m gallery module has a 512 pixel square indirect light map and a 7 × 4 × 33 probe grid. Lighting repeats in local road coordinates. The bend approximation avoids baking the entire route. The directional light supplies direct shadows. Add `&noShadows`, `&noAtlas` or `&noProbes` to the game URL to inspect each contribution.

To rebuild the generated maps from this folder with Blender 4.3.2, Python, Pillow and NumPy, run

```sh
python3 bake/material.py
blender -b -t 4 -P bake/scene.py
```

The baked outputs are committed. Playing or building the deck does not require Blender. The bake tools and probe sampler retain the [kit license](bake/LICENSE).

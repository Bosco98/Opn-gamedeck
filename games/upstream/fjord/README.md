# Fjordrush local edition

The game uses the [Lommehopp simulation](https://github.com/Walgermo/lommehopp/tree/9a6189f45dce35aa61c732524567ac881d1a5807/src/rush) at commit `9a6189f45dce35aa61c732524567ac881d1a5807`. All files under `src/` except `src/rush/tumble.js` are unchanged source modules from that revision. The original `public/NOTICE.txt` is included in full. Its third-party list covers the larger upstream application.

OpenDeck uses one fixed course for repeatable races. The local version adds a Three.js renderer, new procedural artwork, a single-body crash response in place of the upstream articulated rig, and keyboard menus. Gate boosts and crashes use local synthesized noise effects. There are no network services. Upstream account and verification systems remain separate.

Select Time trial for one player or Split screen for two. Player one uses WASD and Space. Player two uses the arrow keys and Enter. Move sideways to steer, up and down to tilt, and press the jump key to clear obstacles. Escape opens the pause menu. Reach the water first to win.

Use the main games build to include the phone bridge. For standalone development with the games dependencies installed, run `../../node_modules/.bin/vite` here. Run `node --test race.test.js` to test the simulation.

# OpenDeck Arcade

Ten short original games use one Three.js renderer and a fixed 90 Hz simulation.
Each game has one arena, course or island map. The console reads the entries in
`console/public/games.json`. The game and the phone read the English labels from
`list.json`. The game ID in the URL selects the rules and scene.

| Game | Two players | A | B |
| --- | --- | --- | --- |
| Prism Riot | Paint more tiles than your rival in one minute | Spray | Burst |
| Marina Rush | Race through the harbor with four other drivers | Gas | Brake |
| Rooftop Five | Score five points first | Hold and release to shoot | Steal |
| Brasswheel Bay | Collect crates and race to the finish | Use gadget | Drift |
| Moonseed | Collect five seeds together and both return to the tree | Jump | Glide |
| Glacier Line | Get the lowest time including gate penalties | Tuck | Carve |
| Timber Drop | Land flips for the highest score | Pedal | Rotate in the air |
| Ion Divide | Race to the finish and manage your energy | Thrust | Shield |
| Peachslide | Chain tricks for the highest score | Jump, then tap again to flip | Grind |
| Citadel Run | Reach the end with the most time left | Hop | Brake |

The seven courses use split screen for two players. The other three games use a
shared view. Solo records stay in the browser. There are no account, store or
online matchmaking services in these games.

## Run and test

Build the SDK and install the game and console dependencies first.
Run these commands from the repository root.

1. Run `npm --prefix games test` for full rounds with scripted inputs.
2. Run `npm --prefix games run build` and `npm --prefix console run dev`.
3. With Chromium and Python Playwright installed, run
   `python games/tests/arcade.py` against port 5174. Set `SNAP` to an existing
   directory to save menu, solo and two-player screenshots.
4. Run `python games/tests/phone_menus.py` to check the phone interface with
   an in-memory room transport.

For new library art, run `npm --prefix games run dev` on port 5176. Run
`python games/tools/arcade-covers.py` to render all ten WebP covers from the scenes.

## Controls

Press Enter for solo or 2 for local multiplayer. Player one uses arrows, Space
and Shift. Player two uses WASD, F and G. Press P to pause. In the console,
use the phone menu, gamepad buttons or mouse mode. A gamepad opens solo with A
and two-player mode with B. Start pauses the game.

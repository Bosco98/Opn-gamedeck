# OpenDeck game integration

## Responsibilities

OpenDeck owns the room, the player list, the library, and the active game frame.
OpenControl manages connections and sends controller events.
The game converts these events into actions for each player.
The game also controls movement, rendering, and sound.

## Add a game

Use Node 24. Install dependencies with `npm ci` in `sdk`, `games`, `games/fjordrush` and `console`. Build the SDK before starting Vite. Run these commands from the repo root. Replace the sample ID and title.

```sh
npm --prefix sdk run build
npm --prefix games run game:new -- sky-run "Sky Run"
npm --prefix games run dev
```

Open `/sky-run/` on the printed server. The starter runs a timing challenge. Press Space to start and again to stop in the green band. Test pause, retry and return to the menu. The tool creates a folder, cover, test and catalog entry. It refuses duplicate IDs and existing paths.

1. Read the [gameplay and rendering skills](../skills/README.md). Define the goal, controls, risk, reward, failure and retry. Pick a representative camera view for visual tests.
2. Replace the demo rules and tests. Keep simulation separate from rendering. Replace the placeholder cover and tagline. Record the source and permission for each imported asset.
3. Keep `games/<id>/cartridge.json` beside the entry page. Vite discovers it and the console reads its classic button labels. Keep the profile and player count in sync with `console/public/games.json`. Studio games and imported ports retain their existing routes.
4. Use `connect` from `games/runtime.js`. Keep menu actions available through the phone, keyboard, mouse and gamepad. A standalone game must start without a room. Clear held inputs on disconnect. Player slots start at zero.
5. Run the checks below. Play once for controls and game balance. Fix issues. Play again through restart, pause, reconnect and exit. Save screenshots at matching points. Include split screen if supported.

## Local checks

```sh
npm --prefix games run game:check
npm --prefix games run typecheck
npm --prefix games test
npm --prefix games run build
npm --prefix games run game:check -- --built
npm --prefix console run build
```

The catalog check verifies local covers, routes and manifest consistency. The built check also requires the generated entry pages. The type check covers Cloud Passage and Fjordrush. The full games build fetches pinned external ports. With the console running on port 5174, run `python3 games/tests/new_cartridges.py sky-run` for the starter phone flow. Update the test if you change its menu labels.

## Build and verify

Build the SDK first. The games build writes all entry pages and shared bundles to
`console/public/games/`. Build the console last. This copies the games to
`console/dist/games/` for local hosting and GitHub Pages.
Keep editable files outside both generated directories.

Run `npm --prefix games test` for the simulations and the OpenControl session tests.
After the games build, run `npm --prefix console run dev`. In another terminal,
run `python games/tests/deck.py` with Python Playwright and Chromium installed.
The test replaces the room transport with the SDK memory adapter.
It uses the real console, game frames and controller messages.
Set `SCREEN_DIR` to an existing directory to save screenshots.

## Device checks

1. Map phone and keyboard input to the same actions.
2. Clear held controls when a player loses the connection.
3. Keep simulation steps independent of display updates.
4. Store movement parameters and level data separately from the renderer.
5. Measure frame time and input delay on the target devices.
6. Test the game with two phones. Disconnect one phone during movement.
7. Connect the phone again. Check the player number and the controls.
8. Return to the library. Start the game again without a new QR scan.

Share code between games after a second game needs the same function.
Keep shaders and art assets with the game that uses them.

# OpenDeck game integration

## Responsibilities

OpenDeck owns the room, the player list, the library, and the active game frame.
OpenControl manages connections and sends controller events.
The game converts these events into actions for each player.
The game also controls movement, rendering, and sound.

## Add a game

1. Put the entry page, code and assets in `games/<id>/`. Add a test file with the suffix `.test.js`.
2. Add the entry page to `games/vite.config.js`.
3. Register the URL `games/<id>/index.html` in `console/public/games.json`.
4. Import `connect` from `../runtime.js`. Give it the same controller profile and player limit as the registry.
5. Map `onInput(slot, event, data)` to game actions. Slot numbers start at zero. Clear held controls in `onLeave(slot)`. Reconnect calls `onJoin(slot, name)` again.
6. Keep keyboard controls available. Without the deck, the game runs without a room.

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

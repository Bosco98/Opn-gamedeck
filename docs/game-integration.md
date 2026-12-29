# OpenDeck game integration

## Responsibilities

OpenDeck owns the room, the player list, the library, and the active game frame.
OpenControl manages connections and sends controller events.
The game converts these events into actions for each player.
The game also controls movement, rendering, and sound.

## Proposed layout for new games

Keep new games in `games/<id>/` in this repository.
Keep the source files, tests, and assets for each game together.
Build each game separately.
Use `console/public/games.json` to specify its address and controller profile.
Keep the existing game addresses during the transition.

## First integration trial

Use one short level with two players.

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

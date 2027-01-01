---
name: opencontrol-game
description: Build and ship a new phone-controlled game (cartridge) for the Opn-gamedeck console using @bosco98/opencontrol-sdk. Use when the user asks to create a new game, add a game/cartridge to the deck/console, or wire an existing web game up to OpenControl phone controllers.
---

# Build an Opn-gamedeck cartridge

Use [the local integration guide](../../../docs/game-integration.md) and [the skill index](../../../skills/README.md). Start a new local classic game with `npm --prefix games run game:new -- short-id "Game Title"`. Keep games in this repo. Read the gameplay guide when planning and the rendering guide for Three.js work.

- Keep the game fullscreen. Support local input before a phone joins.
- Use the shared runtime for OpenControl, menus and pause. Handle disconnect and reconnect. Reserve the `oc:` prefix for SDK events.
- Check the source catalog and the built catalog. Run local simulation tests and two play passes. Include the phone menu flow.
- Keep publication separate from development. Only push or deploy when requested.

For independently hosted games see [the standalone guide](../../../docs/BUILDING-A-GAME.md). For custom controls see [the SDK](../../../sdk/README.md) and update the console and controller together.

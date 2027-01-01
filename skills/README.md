# Game development skills

Start with the [OpenDeck integration guide](../docs/game-integration.md). These references are for development. The console and its build use no skill installer.

## Rendering

Read the [Three.js rendering skill](rendering/skills/threejs-game-rendering/SKILL.md) and [kit](rendering/KIT.md). The [companion guides](rendering/skills/) cover cameras, character movement, input, physics, performance, sky and materials. [Cloud Passage](../games/studio/cloud/) shows an integration in the studio renderer.

This folder includes the skills, source helpers, Blender tools, kit notes and selected example code from [Margin Systems at 7f67988](https://github.com/marginsystems/threejs-game-rendering/tree/7f67988d9ae9e414dd49e62de35425425a6407cf) under the [MIT license](rendering/LICENSE). The example is for reading. The upstream sample assets and experiments are excluded. The starter workflow is a template inside the kit. It does not run in this repo.

## Gameplay

Read the [Game Mechanics skill at 93da974](https://github.com/luisMDev/game-mechanics-skill/blob/93da974a37ac5a4e657a1665166f281203ae93a7/skills/game-mechanics/SKILL.md). LuisMDev packaged Gogna’s material. The upstream repo has no redistribution license. We keep the Git reference as a submodule. To read the [local guide](game-mechanics/skills/game-mechanics/SKILL.md) after a fresh checkout, run from the repo root

```sh
git submodule update --init -- skills/game-mechanics
```

Before building, write down the choice a player makes repeatedly. Show the cost and payoff before the player commits. Give a new player a viable route. Test it against a skilled run and a run with mistakes. Check if the player can tell why they won or lost.

## Updates

Review upstream changes and licenses before changing either pin. Keep the source revision here in sync. Refresh the rendering examples and tools together. Run local checks before adopting changes to shared code.

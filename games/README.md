# OpenDeck games

Use the [build guide](../docs/game-integration.md) to run the deck and its tests.
For keyboard play, start the games server with `npm run dev` from this directory.
Open a game path on port 5176 and press Enter. A phone uses A to start a game on OpenDeck.

## Emberwick

Open `/emberwick/`. Light five beacons. Hold Space to jump higher. Use E for the shield and Shift for the dash after Hollow Vale. Press P to pause.
See the [course guide](emberwick/README.md) for two-player controls.

## Tilt Grand Prix

Select Lake Alta, Frostline Pass or Port Meridian with T or the phone + button.
Use the arrow keys or the phone B button to change mode. Use C or the phone − button to change rival speed.

- Grand Prix. Race six cars for two laps.
- Knockout. The last car leaves the race after 15 seconds. Another car leaves every 10 seconds.
- Time Attack. Set your best lap in three laps. Compare your times at four points on the circuit.

| Action | Phone | Keyboard | Second keyboard player |
|---|---|---|---|
| Steer | Tilt or drag | Left and right arrows | A and D |
| Accelerate | Gas | Up arrow | W |
| Brake | Brake | Down arrow | S |
| Hold for nitro | A | Space | Left Shift |
| Drift | B | X | F |
| Shift down | − | Q | Z |
| Shift up | + | E | C |

Each race starts with automatic shifts. Press either shift button for manual control. Shift up when the engine speed bar turns green. The car blocks unsafe downshifts.

Follow a car closely to charge nitro. Cross a blue pad for a free boost. Hold drift through a bend and release it when you see “Drift ready”.

Press 2 before a race to use a split screen. A second phone activates the split screen automatically. Press P to pause. Press R while paused to select a different circuit.

## Night Market Throwdown

Open `/night-market-throwdown/`. Win two rounds. Each round lasts up to 60 seconds.
Play against the computer or connect a second phone to the deck.
Use the arrows or the phone stick to approach, jump up or dodge down.

| Action | Phone | Keyboard |
|---|---|---|
| Punch | A | J |
| Kick | B | K |
| Guard | X | L |
| Heat kick | Y | I |

Press the next button when a hit lands. A guard stops the combo.

| Finish | Keyboard | Phone | Damage |
|---|---|---|---|
| High kick | J J J | A A A | 23 |
| Body kick and uppercut | J K J | A B A | 27 |
| Low sweep | J J K | A A B | 22 |

Jump to avoid a sweep. To parry, guard just before a hit.
Release guard and press punch immediately for a counter hook.
Use a full heat meter to break a guard.

## Model sources

The exported models ship with the games. To edit them, use Sculta 0.6.0 and run these commands from this directory.

```sh
sculta eval --unit m --scene --pivot base --out art/delineator.glb art/delineator.sculta
sculta eval --scene --out emberwick/beacon.glb emberwick/beacon.sculta
sculta eval --scene --pivot base --out night-market-throwdown/steamer.glb night-market-throwdown/steamer.sculta
```

For the car assembly, the runner and the fighters, see the model instructions in
[Tilt Grand Prix](tilt-grand-prix/README.md), [Emberwick](emberwick/README.md)
and [Night Market Throwdown](night-market-throwdown/README.md).

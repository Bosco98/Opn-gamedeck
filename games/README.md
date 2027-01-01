# OpenDeck games

Use the [build guide](../docs/game-integration.md) to run the deck and its tests.
For keyboard play, start the games server with `npm run dev` from this directory.
Open a game path on port 5176 and press Enter. A phone uses A to start a game on OpenDeck.

## Breakwater

Open `/breakwater/` for twelve solo events. See [controls and motion setup](breakwater/README.md).

## Emberwick

Open `/emberwick/`. Free the ferry lights and light five beacons. Hold J or phone Y to strike. Hold Space to jump higher. Use E for the shield and Shift for the dash after Hollow Vale. Press P to pause.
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
| Switch Auto / Manual | A | Space | Left Shift |
| Drift | B | X | F |
| Shift down | − | Q | Z |
| Shift up | + | E | C |

Auto is the default. It changes gears and eases the throttle before tight turns. Select Manual with M before the race or switch during the race. Only Manual uses the shift buttons. Shift up when the engine speed bar turns green. The car blocks unsafe downshifts.

Draft and pass to charge boost. Blue pads and clean drift exits store a burst. Both modes use it automatically on clear straights. Lift off or brake to stop the boost. Hold drift through a bend and release it when you see “Drift ready”.

Press 2 before a race to use a split screen. A second phone activates the split screen automatically. Press P to pause. Press R while paused to select a different circuit.

## Night Market Throwdown

Win two rounds. Each round lasts up to 60 seconds.

Choose your fighter with A and D. Use Q and E to change the computer opponent.
On a phone, move the stick left or right. Connect two phones for a local duel.
Press Space or phone A to start. Use M to pause and see the move list.

| Action | Keyboard | Phone |
|---|---|---|
| Move | A / D | Stick left / right |
| Jump / sidestep | W / S | Stick up / down |
| Punch | J | A |
| Kick | K | B |
| Guard | U | X |
| Skill or full heat attack | I | Y |

The arrow keys also move your fighter. L also guards. Hold U and tap I to break away.

Each fighter starts with 160 health. Hold back and tap punch for a signature move.

| Fighter | Style | Back + punch |
|---|---|---|
| Mei | Rushdown. Forward dashes recharge faster. | Needle ducks a high strike and closes the gap. Tap punch on hit to link a cross. |
| Kai | Boxing. Blocks absorb more pushback. | Anvil breaks a standing guard at close range. A miss leaves Kai open. |
| Rin | Counterattacks. The parry window lasts 150 ms. | Fade steps back from a punch and strikes on return. Leave room behind you. |
| Bo | Range control. High kicks reach farther. | Gate catches a sidestep and pushes the opponent away. |

Hold guard and tap skill during a grounded hit or block to break away. This costs 50 heat. The line at the center of the heat bar shows the cost. Save all 100 heat for a guard break instead if you want to attack. You cannot escape a launch, knockdown, parry or missed reversal.

Release guard for 0.2 seconds to prepare another parry. You can still block immediately.

A skill takes six seconds to recharge. When heat is full, the skill button breaks a guard instead.

| Fighter | Skill | Tap punch on each hit for three hits |
|---|---|---|
| Mei | Sky Rush closes the gap and launches the opponent. | Uppercut. Tap kick to hit the opponent in the air. |
| Kai | Iron Fist absorbs one strike at reduced damage. A sweep stops it. | Hook. Use it near a wall to bounce the opponent back. |
| Rin | Reversal returns an incoming attack. A missed reversal leaves Rin open. | Body kick. Tap punch to launch. |
| Bo | Fault Line ducks high strikes and sweeps through a guard. Jump to escape. | Sweep. It hits under a standing guard. |

Tap once for each attack. Tap the next button as the hit lands.
Hold back to block standing attacks. Sweeps and guard breaks still hit.
Hold back when you fall to get up farther from the opponent.
Press forward and kick for a high kick.
Try punch, kick, then punch to launch. Use kick instead of the final punch to sweep.

- Double tap back as a kick starts to move out of range. Step in as the leg drops.
- After you block a heavy strike, release guard and tap punch for a quick return jab.
- Double tap left or right to dash. Tap Down to sidestep. Press Up to jump.
- Press toward the opponent and punch to launch. Tap punch or kick on impact for one air hit.
- Press back and kick to catch a sidestep. Press Down and kick to sweep.
- Hold Down and guard to duck high attacks and block sweeps. A body kick beats this guard.
- Guard just before contact to parry. Release guard and punch to counter.
- Interrupt a windup for three extra damage. Hit after a miss for four extra damage.

Select Practice with R or phone X before the fight. Press R to cycle the training partner through idle, guard, low guard and punch. Health resets between exchanges. Press Escape or use the exit button to return.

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

## Original local games

Use `/studio/?game=nightshift`, or substitute an ID from this table. OpenDeck supplies phone and gamepad input. Enter or A starts solo play. Press 2 or B for two players. P pauses. The first keyboard player uses WASD and J K L I. The second uses the arrows and 1 2 3 4.

| ID | Title | Goal | A / B / X / Y |
|---|---|---|---|
| goldengoal | Golden Goal | Reach 3 goals or lead after 2 minutes. Ties go to sudden death. Aim up or down and release in green. | Shoot or tackle / pass or switch / sprint / step over |
| nightshift | Night Shift | Get 11 points. Release in the green zone. Cyan attacks right. | Shoot or steal / pass or switch / sprint / spin |
| rally | Rocket Orchard | Choose from three circuits, eight drivers and three chassis in Garage. Race one to three laps. Draft, drift and collect up to three gadgets. The fast lane reduces grip. | Gas / drift / gadget or bank / brake |
| timber | Copper Rush | Choose Downhill, Slopestyle, Twin Peaks Cup or Double Down. Hold jump on ramps, tap it in the air for style. | Pedal / jump or style / flip / brake or bank |
| terrace | Sunset Lines | Race on the coast, glide through rings or skate the boardwalk. | Push / jump / slide / trick or surge |
| pass | Cloud Passage | Reach the last arch in time. Both riders can extend the clock. | Pedal / jump / tuck / brake |

### Sunset Lines

Choose Modes (Y), then Solo or Two players. For downhill rides steer with the stick or A and D. Hold J (controller A) to push or use Up. Press K (B) to jump. Hold Space or L (X) to slide into a bend. Release after the prompt to gain speed. Press I (Y) early in a jump to flip. Player two uses the arrows and 1, 2, 3, 4. Stay inside the white lines. A fall costs speed and a short recovery.

| Mode | Objective |
| --- | --- |
| Rain Chase | Finish ahead of Mika on the wet road. In split screen, race the other player. |
| Last Light | Finish within 65 seconds. The browser stores the fastest finish. |
| High Stakes | Collect 12 stars. Take the open lane for one star or jump over the barrier for three. |
| Cloud Courier | Fly through five rings. Hold Jump to glide or spend 45 energy on a surge with I (Y). Slide into bends or collect rings to recharge. |
| Boardwalk | On the original trick course, use L (X) to flip and I (Y) to grind. Land and stay on the ground for 2.5 seconds to bank the chain. Aim for 3,000 points. |

In two-player High Stakes and Cloud Courier, both players must finish for the higher collection total to decide the winner. Time breaks a tie. The second player has up to 12 seconds after the first finish, subject to the course time limit.

### Rocket Orchard

In Rocket Orchard, select Modes or press Y on the title screen. Choose a mode, then choose Solo or Two players. Classic keeps the eight-kart race. In Orchard Heist, take red fruit for 10 points or gold trios for 30. Each pickup increases the multiplier up to 5×. Press X (keyboard L or P2 3) to bank and reset the streak. A wall hit or the finish costs all unbanked points. Bank 160 per lap in solo or beat the other player’s total. In Knockout, the last kart drops out whenever the leader reaches a red gate. Two karts race the final sprint. Ghost Run saves the fastest finish on this device for each circuit, lap count, chassis and player slot. Heist and Ghost Run give the second driver 12 seconds after the first finish.

In Rocket Orchard, open Garage with X or select Garage on the title screen. Select a row to change it. Use Back to keep your choices for this session. Both drivers use the same chassis. Hold Drift in a turn and release it to boost. Vault jumps over the pack, Pulse slows nearby rivals, Shield blocks Pulse and Turbo adds speed. A fourth pickup gives a boost when the queue is full.

Run `node tests/orchard-stress.mjs` from the games directory to check 36 solo and split-screen races. Each line reports one result. The test stops if a race stalls or a kart leaves the track bounds.

See [Fjordrush](fjordrush/README.md) for the Nordvik descent and [upstream builds](upstream/README.md) for Splotch and the other licensed games.

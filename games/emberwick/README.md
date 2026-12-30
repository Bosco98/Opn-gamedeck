# Emberwick

Marn saved one spark in a bell jar. Carry it from Hollow Vale to Storm Spire and light the five beacons. Find out why the first keeper put out the lights.

The campaign has 50 story chapters. Each chapter has eight seeded passages. A passage uses one of eight challenge patterns. The patterns repeat with different platform heights, widths, gaps and enemy positions. The game saves each completed passage and each boss entrance in this browser. Use the same site and browser to continue. Private browsing or disabled storage can prevent saves.

| Action | Classic phone | Keyboard 1 | Keyboard 2 |
| --- | --- | --- | --- |
| Begin, continue or retry | A or Start | Enter or Space | Enter |
| Move | D-pad | Left and right arrows | A and D |
| Jump | A or Up | Space or Up | W |
| Jar Shield, later Solar Flare | X | E | G |
| Ember Dash | B | Shift or X | F |
| Flame strike | Y | J | H |
| Pause or resume | Menu | P | P |

Press 2 to add or remove a second keyboard player. A second phone joins automatically. Players share life, fuel, progress and the flare charge. If a teammate lands far ahead, the other player catches up.

Hold Strike for a three-hit chain. The third hit deals double damage. Free the three ferry lights and bring them to the river. Jump over the Toll Keeper’s wave or raise the jar shield to reflect it. Strike when his armor turns green.

## The five beacons

- Hollow Vale teaches the shield. Raise it before contact or land on a shadow. Jump on the Briar Hart when the green diamond appears.
- Sunken Mill adds Ember Dash. Break the bronze gates and strike the Rustwheel after it stops.
- Gale Cliffs adds Steam Jump. Release jump and press it again in the air. Avoid the Squall Herald's ice before you dash.
- Cinder Mines adds Updraft Glide. Hold jump as you fall. Get clear of the red marks before Gloomaw strikes.
- Storm Spire turns the shield into Solar Flare. Clear ice and violet gates with it. Sparks recharge it. Dash through the four lamps twice, then survive the last breath.

## Survival

Each passage starts with 90 seconds of fuel. Collect sparks and light checkpoint lanterns. A fall costs three seconds. Blue glass restores a heart. Complete the optional objective under the progress bar to earn a seal. Every 100 seals grants another heart in boss fights, up to two extra hearts. The clock stops in an arena. If you lose, retry the current passage or battle.

## Development

Run the SDK build, then run `npm run dev` from `games` and open `/emberwick/`. WebGL 2 is required. Run `npm test` from `games`. The test in `campaign.test.js` plays the simulation through the ending using the controls in `tools/play-campaign.mjs`. To see the duration and score, run this command from `games`.

```sh
node --input-type=module -e 'import { playCampaign } from "./tools/play-campaign.mjs"; console.log(playCampaign())'
```

Use Sculta 0.6.0 to rebuild the meshes from this directory.

```sh
for part in beacon wick spillway lantern king wheel; do
  sculta eval --scene --out "$part.glb" "$part.sculta"
done
```

The five scenery paintings and three portraits come from the [original Emberwick repository](https://github.com/Bosco98/game-platformer/tree/4ffebac/assets). The campaign adapts that project's story, powers and two original bosses. It adds three guardians. It does not import the old level maps or save format.

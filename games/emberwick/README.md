# Emberwick

Reach the last beacon before the flame goes out. The two players share the timer, checkpoints and score. The first player to reach the last beacon wins for the team.

| Action | Classic phone | Keyboard 1 | Keyboard 2 |
| --- | --- | --- | --- |
| Start or retry | A or Start | Enter or Space | Enter |
| Move | D-pad | Left and right arrows | A and D |
| Jump | A or Up | Space or Up | W |
| Dash | B | Shift or X | F |

Press 2 to add or remove the second keyboard player. A second phone joins automatically.
Hold Jump to clear wide gaps. Dash at the top of a jump to go farther. Land to recharge the dash.

Collect sparks to get more time and points. Each set of six increases the score multiplier, up to four. Blue platforms move. Jump over the red thorns. Each checkpoint adds six seconds. A fall or a hit costs three seconds and resets the multiplier. If a teammate has landed ahead, the fallen player returns to that platform.

## Development

Run `npm run dev` from `games` and open `/emberwick/`. Run `node --test emberwick/*.test.js` from the same directory. The simulation uses 120 fixed updates per second. The renderer combines instanced Three.js meshes with pixel layers. WebGL 2 is required.

Use Sculta 0.6.0 to rebuild the four models in this directory.

```sh
sculta eval --scene --out beacon.glb beacon.sculta
sculta eval --scene --out wick.glb wick.sculta
sculta eval --scene --out spillway.glb spillway.sculta
sculta eval --scene --out lantern.glb lantern.sculta
```

The browser loads all four models directly. Each runner part uses a joint as its origin. Keep the part names and origins consistent with `wick.js`. The Anton font license is in `../public/licenses/anton.txt`.

## Surface effects

The aqueduct uses a single stone shader. Its UV edges and local coordinates keep stone wear fixed on each moving block. Sculta supplies a beveled spillway. The renderer combines its parts into one mesh before it adds the water stream.

Shallow pools appear on some fixed platforms. The surface reflects each flame and supports six simultaneous ripple rings. Run, jump and land in a pool to displace water. Dry surfaces release dust. Both effects are cosmetic and leave the jump distance, score and collision rules unchanged.

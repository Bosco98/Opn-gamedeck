# Night Market Throwdown

Win two rounds. Each round lasts up to 60 seconds.

Choose your fighter with A and D. Use Q and E to change the computer opponent.
On a phone, move the stick left or right. Connect two phones for a local duel.
Press T or tap CPU on the phone to select Club, Street or Expert. Press Space or phone A to start. Use M to pause and see the move list.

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

## Fighter models

Rin and Bo use the two existing rigs with new hair, clothing details and colors.
Mei and Kai have separate Sculta coats, boots and hands. The hip, ankle and
wrist define their local origins. The loader applies the complete node transforms
before it combines the rigid parts. Rebuild the parts with Sculta 0.6.0.

```sh
for hero in mei kai; do
  for piece in coat boot hand; do
    part="$hero-$piece"
    sculta eval --scene --smooth 55 --out "$part.glb" "$part.sculta"
  done
done
```

The two head profiles, hairstyles and facial expressions are in heads.js.
The eight limb profiles in limbs.js define the contours and trim of each outfit.
The profiles use distance along a bone and two radii. Use anatomy.js to
change the bone lengths, shoe height and stance. Keep the shoulder positions
aligned with the openings in the coats.

The two fighters share combat timing and movement code. The hinge solver
limits elbow and knee flexion. The knee plane follows the foot through the kick.
Run `node --test *.test.js` in this directory to check combat, footwork and
joint movement.

## Lighting and water

The renderer extracts bright pixels before display conversion. It mixes
two blur sizes into the scene. The controls and the knockout ink stay sharp.
The floor uses a reflection camera and six traveling ripple fronts. Footfalls,
landings and knockouts disturb the water.

# Night Market Throwdown

Use WebGL 2. Press Enter to start. Use the arrows to move, jump or dodge.
Press J to punch, K to kick, L to guard and I to use a full heat meter.
A second phone takes over the computer opponent.

Press the next button when a hit lands. A guard stops the combo.

| Finish | Keyboard | Phone | Damage |
|---|---|---|---|
| High kick | J J J | A A A | 23 |
| Body kick and uppercut | J K J | A B A | 27 |
| Low sweep | J J K | A A B | 22 |

Jump to avoid a sweep. To parry, guard just before a hit.
Release guard and press punch immediately for a counter hook.
Use a full heat meter to break a guard.

## Fighter models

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

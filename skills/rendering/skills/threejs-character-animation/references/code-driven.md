# Walk and run from code

[assets/locomotion](../assets/locomotion) moves a biped without clips, downloads or a mixer. One function call per frame turns position, velocity and facing into a pose. It covers standing, walking, running, strafing, backing up, turning on the spot, starting and stopping at any speed, on level ground. Keep clips for attacks, falls, climbing and acting.

Copy the folder and its license, or import `threejs-skills/locomotion`. It needs Three.js r180 and nothing else.

## A character that is code as well

[assets/people](../assets/people) adds a body, a face, hair, clothes and shoes on the same skeleton. There are no models and no images, nothing is loaded from disk.

```js
import { createPerson, profiles } from 'threejs-skills/people';

const ada = createPerson(profiles.ada, { x: 0, z: 0, yaw: 0 });
scene.add(ada.root);

function frame(dt, stick, aim) {
  // A velocity in metres per second. Leave `face` out to turn into the movement.
  ada.update(dt, { vx: stick.x * 3.6, vz: stick.y * 3.6, face: aim });
  camera.position.set(ada.travel.x, 2.2, ada.travel.z - 5);
}
```

Follow `travel` with the camera, never a bone. For a new person spread a profile and change the proportions as well as the colours. `legs` and `build` run from 0.88 to 1.12 and change the gait too. `gait` takes `bounce`, `arms`, `lean`, `width`, `hips`, `cadence` and `elbow` for personality.

| Property | What it changes |
| --- | --- |
| `figure` 0 to 1, `muscle`, `weight` | The build under the clothes: shoulders, hips, muscles, softness |
| `faceWidth`, `jawWidth`, `noseScale`, `lips`, `eyes`, `freckles` | The face |
| `hairStyle` (`wave`, `crop`, `bun`), `hairColor`, `beard`, `shave` | The hair. Without a beard, `shave` 1 is two days without a razor |
| `design` (`plain`, `chest`, `panel`, `hoops`, `split`), `jersey`, `trim`, `accent`, `shorts`, `loose` | The clothes and how wide they are cut |

Set `ada.look = [yaw, pitch]` in radians to turn the eyes and `ada.grasp` from 0 to 1 to close the hands. Without them the eyes wander, the lids blink and the hands close in a run.

The body is one volume, blended from muscles, bones and pads ([anatomy.js](../assets/people/anatomy.js), [face.js](../assets/people/face.js)). [implicit.js](../assets/people/implicit.js) turns that volume into a skin, so there is no seam at a shoulder or a hip. The clothes are cut from the same volume with room for the air under them, so they fit every build. To add a garment, write its distance and its edges in [clothes.js](../assets/people/clothes.js). To change a muscle, move one line. Look at the result in motion and from three sides.

Building takes time (the numbers below are from an M4 Max). Do it behind the loading screen. Pass `detail` for the size on screen. A beard is the most expensive part:

| `detail` | Triangles | Time to build | For |
| --- | --- | --- | --- |
| 1 | 220,000 to 300,000 | 3.3 s | Close-ups and cutscenes |
| 0.5 | 100,000 to 140,000 | 2 s | The player |
| 0.35 | 75,000 to 100,000 | 1.5 s | Others, phones |

```js
const other = createPerson(profiles.noor, { x: 4, detail: 0.35 });
```

## Jump, hop and leap

```js
motion.jump(); // 0.35 m, however the character is moving
motion.jump({ height: 0.5 });
motion.jump({ height: 0.1, feet: 'left', times: 5 }); // five hops on one leg
motion.land(); // the next landing is the last one
motion.airborne; // true while no foot carries weight
motion.grip; // how well the body can still steer: 1 on the ground, 0.02 to 0.1 in a jump, 0.3 between two hops
```

`height` is how far the body rises after it has left the floor, in metres. The same call looks different depending on the speed:

- **Standing** it crouches, throws the arms, pushes off with both feet and gives way on landing.
- **Moving** it waits for the next foot to land, which takes up to one step, pushes off from that one and lands on the other. Then the stride goes on. `times` has no effect here, a leap is always a single one.
- **`feet: 'left'` or `'right'`** takes off and lands on the same leg. The body moves over that foot first. While moving it hops along.

A body in the air cannot change its way. `mover.update(dt, want, motion.grip)` takes care of that. With your own movement code multiply the steering by `motion.grip`, or the feet land far from the body. A jump asked for in the middle of a landing, a sharp turn or a hard change of speed waits until that is over, usually well under half a second, and a turn asked for during the push happens in the air.

The motion raises the hips by itself. If the physics of your game throws the body up, do not pass that height on as well. For a jump that has to begin on the button press, let the game move the body and use `airborne` and the landing only for the picture. The game decides where a jump may go, there is no collision with walls or ledges in here.

## A character made for clips

`adopt()` measures the legs and feet of an existing model and drives its bones directly. The model keeps its mesh, skin weights and outfit.

```js
import { adopt, createMover, Locomotion, MIXAMO, QUATERNIUS } from 'threejs-skills/locomotion';

const rig = adopt(gltf.scene, QUATERNIUS); // or MIXAMO, or your own bone names
const motion = new Locomotion(rig.body);
const mover = createMover();

function frame(dt, want) {
  mover.update(dt, want, motion.grip);
  rig.apply(motion.update(dt, mover));
}
```

- Call it on the bind pose, standing on y = 0 and facing +Z. Keep the model at the origin. The motion moves the hips through the world itself.
- `Locomotion` works in the model's own units. For a model drawn at scale 1.2, put it in a parent with that scale and divide positions and velocities by 1.2.
- GLTFLoader removes the colon from `mixamorig:Hips`, and `MIXAMO` expects that spelling. A missing bone throws with its name.
- Look at the shoulders, the hands and the soles of every outfit from close by. A thick sole needs `floor`.

A game with its own movement code skips the mover and passes `{ x, z, yaw, vx, vz }`. The velocity has to match the change in position, otherwise the stride does not fit the ground. After a teleport create a new `Locomotion` at that place.

## A game that has to keep its mixer

`bakeStride(rig, { speed, heading })` writes one exact stride into an `AnimationClip` that starts at the left foot's touchdown. `clip.userData` holds the speed, stride length and contacts. Baked clips loop cleanly, but transitions are blends again. Prefer the live motion for the player.

## How it works

1. **One clock.** Cadence comes from the [gait table](gait.md) at the current speed. Both legs, the trunk and the arms read the same phase, so a change of speed never blends two unrelated poses.
2. **Planted foot, inverse kinematics.** The foot is locked to a point in the world. It rolls over heel, ball and toes and the knee bends to reach it. If the leg is too short, the pelvis gives way before it is stretched. The contact never moves.
3. **Foot in the air, forward kinematics from the hip.** The thigh swings through, the shin folds behind it, both reach for the landing. Every joint leaves with the angle, speed and acceleration it had on the ground and arrives with those the planted leg needs next. Backwards the hip leads as well, with the toes landing first.
4. **Trunk and head.** The pelvis turns with the leading leg, the chest against it. The neck takes out what is left, so the head stays on the target.
5. **Follow-through.** Chest, shoulder, elbow and wrist run 2.5, 4.5, 10 and 16% of a stride behind the pelvis.
6. **One foothold after the other.** The next spot is chosen at take-off from speed, acceleration and turning. It lies within reach and clear of the other foot, and it moves smoothly when the plan changes. The pelvis waits with a turn until the feet allow it. A leg that runs out of reach leaves early instead of stretching.
7. **Legs keep clear of each other.** They have a thickness, `girth`, and the one in the air opens at the hip to pass. In a hard change of direction both go wider.

8. **In the air only gravity acts.** A jump is a throw: the push has to supply the speed for the height, the hips follow a parabola, and the landing takes over the speed they come down with. The crouch before it and the give after it are curves through one lowest point, so force never jumps. [leap.js](../assets/locomotion/leap.js) has these paths.

Do not smooth the finished pose. A filter on the joints pulls planted feet along with the body, which is the sliding everybody notices.

## Check the motion

The checks follow from [what counts as natural](natural.md). The limits in the table are our own, set just above the hardest steady movement that looks right.

`inspector()` measures the finished bones, after your game has touched them. Feed it points of the visible sole, not a marker at the ankle.

```js
import { failures, inspector, TRANSITION } from 'threejs-skills/locomotion';

const look = inspector(rig.bones, { foot: solePoints, toe: toePoints });
// after every update, at 120 Hz:
look.sample(1 / 120, { L: !motion.legs[0].swinging, R: !motion.legs[1].swinging });
// at the end:
console.log(look.report, failures(look.report, TRANSITION));
```

| Check | Steady movement | Starts, stops, reversals |
| --- | --- | --- |
| `slide`, slip of a planted sole | 2 mm | 5 mm |
| `sink` below and `float` above the floor | 2 mm | 2 mm |
| `snap`, change of a joint's turning speed between two samples | 700 degrees/s | 1200 degrees/s |
| `range`, degrees outside the joint limits | 0 | 1 |
| `clash`, depth of one leg in the other | 0 | 0 |
| `jerk`, hardest change of a thigh's speed over 1/15 s | 200 rad/s² | 300 rad/s² |
| `headTilt` | 9 degrees | 9 degrees |

`seam(clip)` checks a baked loop for a gap in the pose and for a jerk across the ends. The joint names follow our own rig. For an adopted character check the ball of the foot and look at the picture, because its bones rest at other angles.

Pass `girth` to `inspector()` for a body with thicker legs. `balanceInspector()` adds weight and balance, from the bones and the points of the sole that touch the floor.

Run `npm ci && npm test` in the repository after every change. The tests cover eight directions, seven transitions, twelve jumps, 36 jumps in a turn, random jumps, five bodies and four frame rates, compare the thigh and the weight with measured people, and break the pose on purpose to prove that each check notices. Then watch it at full speed and at a quarter of it, from the side and from the front. Numbers miss a movement that is smooth and wrong.

Known limits, from the same measurements:

- An instant reversal at full speed can still jump. Out of 64 of them 8 passed 1200 degrees/s. The worst of those reaches 1900, the worst in random play 3100. The legs can touch for a moment, by up to 3 cm, and by 7 cm in random play.
- Diagonally backwards at 1.2 to 2 m/s, where a walk becomes a run, the thigh is pushed up to 1.5 times harder than the limit for steady movement.
- The balance check still finds moments that no body could do: around push-off in a walk the ground would have to push up to 0.6 m outside the shoes, and the first steps into a run need a short pull from the floor.
- Backwards the body sits lower and takes shorter, quicker steps than people do.
- A foot in the air can skim the floor by a few centimetres in a walk, most in a sharp turn.
- A leap out of a sprint leaves the floor in about a tenth of a second. The shin then changes speed by up to 2300 degrees/s from one sample to the next and the push reaches 7 times the body weight, as in a long jump.
- A leap out of a run lands stiffer than a standing jump, with little give in the first step.
- Several jumps a second mixed with turns and changes of speed can still show a single bad frame: a joint a few degrees out of range, legs that touch, or a leg that changes speed at once.
- Slopes, stairs, ledges, crouching and carrying are not covered.

One character costs about 0.1 ms for each 60 Hz frame on one processor core, before skinning. A bundled person takes about 35 draw calls and is bent on the graphics card. That is fine for a handful of characters. It is not made for a crowd.

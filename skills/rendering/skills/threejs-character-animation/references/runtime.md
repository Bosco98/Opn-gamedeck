# Use The Lost Storm motion runtime

This runtime plays clips. For walking and running without them see [code-driven locomotion](code-driven.md).

Copy the entire [motion directory](../assets/motion) including its MIT license into the game. Resolve `three` to the same r180 instance as the game. With the repository installed as a package, import from `threejs-skills/motion` instead. No game data or TypeScript build required.

## Connect a loaded character

Use one independent skeleton per actor. Supply in-place clips on that rig with aligned left and right contacts. Match the names to the GLB and measure speeds in metres per second at the authored scale. Here is an example with the built-in Quaternius joint names.

```js
import { characterMotion, strideContact } from "./motion/index.js";

export function attachActor(gltf) {
  const root = gltf.scene;
  const clips = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
  const player = characterMotion(root, {
    idle: clips.Idle,
    gaits: [
      { clip: clips.Walk, groundSpeed: 1.3, shortSpeed: 0.93 },
      { clip: clips.Jog, groundSpeed: 4.2, jog: true },
    ],
    contact: strideContact(root),
  });
  return {
    attack() { player.strike(clips.Slash, { fade: 0.05, rate: 1 }); },
    frame(dt, state) {
      // Move the actor before sampling the pose. dt and stoppingIn are seconds.
      root.position.copy(state.position);
      root.rotation.y = state.heading;
      player.update(dt, {
        speed: state.actualHorizontalSpeed,
        floor: state.floorY,
        grounded: state.grounded,
        stoppingIn: state.secondsToStop,
        resume: state.attackEndedThisFrame,
      });
    },
    dispose() { player.dispose(); },
  };
}
```

Trigger attack once per strike, including repeats. A one-shot clamps on its last pose until the simulation passes `resume: true` or starts another one-shot. The game owns damage and cancellation. Choose rate from measured clip contact time divided by desired windup. For a variable windup use the low-level `impactScale(left, duration, step)` with the step capped at remaining windup. Split the frame at impact. Never advance the player's mixer separately.

The player restores the previous correction, blends, advances the mixer and applies contact. A stop slows the outgoing stride and releases contact as speed drops. Pass the same positive `scale` to player and contact when scaling a calibrated body. The scale describes the body relative to its authored size. Apply the model transform separately.

## Fit another skeleton

Inspect the actual imported names. For example, substitute this contact configuration for a Mixamo rig after measuring the toe joints' standing height above the floor. Replace both example heights.

```js
const contact = strideContact(root, 1, {
  pelvis: null,
  feet: ["Left", "Right"].map(side => ({
    thigh: "mixamorig" + side + "UpLeg",
    foot: "mixamorig" + side + "Foot",
    toe: "mixamorig" + side + "ToeBase",
    height: 0.05,
  })),
});
```

The default chains use foot_l/ball_l and foot_r/ball_r or DEF-footL/DEF-toeL and their right counterparts. A recognized or supplied thigh rotates toward the anchor. Otherwise the ankle translates within a smaller bound. Optional pelvis softening uses `pelvis` and `flight` (rest height, default 0.96 m). Use distinct leg chains and uniform scale. Missing configured joints throw. Omit contact while diagnosing an unknown rig.

This limits horizontal drift on a shared floor plane. It does not solve stairs, moving platforms or full leg IK. Call `player.resetContact()` on teleport to clear anchors immediately. Ordinary strikes, stops and takeoff fade out the previous correction. Set `player.setBlending(false)` to compare the next transitions against hard cuts. Airborne states need their own clips. For manual integration call `contact.restore()` before mixing, then `contact.apply(floorY, dt, weight, jogWeight)` once, with weights in [0, 1].

## Reuse individual parts

- `shortSpeed` controls the speed at which a gait reaches full weight. It defaults to 70% of that gait’s groundSpeed before scale.
- For direct input, `approachSpeed(speed, target, maxSpeed, dt)` returns the next speed in metres per second. Supply the same positive maximum while slowing to zero. Integrate average speed over the step and apply collision.
- For waypoint travel, `travelStep(speed, cruise, remaining, dt)` returns proposed forward metres including acceleration and braking. Use Infinity until the final waypoint. `pivotCarry(speed, cruise, signedAngleRadians, dt)` returns carry distance for a sharp turn. Use positive carry in place of the forward step while turning. Apply collision, measure actual travel, then feed that speed back. Navigation and facing remain with the game.
- `strideSample()` returns a stateful function per actor. Call it with `({pos: {x,z}, gait: speed}, dt, active, true)` for uneven simulation ticks. Use the returned pos and gait together for display. Pass active false on discontinuities. Avoid a second smoothing pass.
- `chooseGait(gaits, scale, speed, previousIndex)` returns null or an index and playback rate. Start at −1. The integrated player assumes compatible, phase-aligned loops.
- `motionBlend(initialPlayingAction)` supports custom players. Call `enter(next, fadeSeconds, restart)` before resetting a one-shot, play the target, optionally call `stride(idleAction, amount)`, then `advance(dt)` before mixer.update(dt). A paused copy holds a restarting pose. Repeated interruptions within a single fade reuse one copy per clip and approximate overlapping poses. Use a finite clip library.
- Run `npm ci && npm test` in the repository for synthetic mixer, stride, contact and controller tests. Follow the [gameplay checks](transitions.md) with the final character.

## Source

Adapted under [MIT](../assets/motion/LICENSE) from [The Lost Storm at 44ccbdc](https://github.com/marginsystems/the-lost-storm/tree/44ccbdc8c5e66158aaaadaabe0af34ec99ba02e6). The JS modules port src/render/motion-blend.ts, stride-contact.ts, stride-sample.ts and sim/gait.ts with their tests. The player extracts the transition logic in src/render/actor-view.ts and clip-player.ts. Controller distances use sim/world/hero-walk.ts. This version replaces rig IDs with options, accepts explicit joint chains, preserves running loops on rapid switches and leaves the game clock, event bank, pathfinding and assets outside the library.

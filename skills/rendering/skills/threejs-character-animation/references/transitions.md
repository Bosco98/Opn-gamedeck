# Make the movement match the performance

This page is about clips. [Code-driven movement](code-driven.md) has no blends between walking, running and standing and needs only the controller part.

Start with the [working player and low-level helpers](runtime.md).

A blend can soften a pose change while the actor still travels at full speed on frame one. Debug the controller, the stride and the pose separately. These values come from The Lost Storm at [44ccbdc](https://github.com/marginsystems/the-lost-storm/tree/44ccbdc8c5e66158aaaadaabe0af34ec99ba02e6). Tune them for the new character and camera.

## 1. Give the controller weight

Follow [the acceleration and braking change](https://github.com/marginsystems/the-lost-storm/commit/f0c5a6c9b8d60713828b9af8be5140481c8ae4f1). Start from rest. Ramp toward requested speed over about 360 ms. Limit approach speed using remaining path distance and a 340 ms braking parameter. For a sharp reversal (about 1.15 radians or more), carry momentum into a 140 ms pivot. Respect collisions and avoid overshooting on tiny moves. Keep simulation authoritative for displacement and attack events.

## 2. Fit each stride to distance

- Measure horizontal displacement of the displayed actor per second. Smooth brief interpolation noise. Reset after teleports, recalls and spawns. Keep knockback and rolls separate from ordinary locomotion.
- Calibrate nominal speed from distance traveled per full stride divided by clip duration. For in-place footage measure backward sole travel during stance divided by stance duration. Adjust playback rate to measured speed. Use separate enter and exit thresholds for jogging to avoid flicker. Blend a smaller share of movement over idle for tiny steps and calibrate playback against foot drift.
- Mark left and right contacts first. When two loops start on the same foot and have aligned contacts, set incoming time to `(outgoing.time / outgoing.duration % 1) * incoming.duration` using clip durations. Otherwise map progress between corresponding contact markers. Preserve time on already active loops. Never copy gait phase to an attack.
- [Push off and plant](https://github.com/marginsystems/the-lost-storm/commit/3a86054050e3df5f21d4665d60a3757a4f652c46). Try 170 ms from idle, 140 ms between gaits and 160 ms to idle. During the final 320 ms avoid inserting a brief walk between jog and stop. Cap outgoing playback at 0.23× during the plant. Check the last foot under load.
- For residual skating, anchor the contacting sole in world space, bound the correction to plausible reach and release through toe roll. Clear the previous correction before resampling. Share the [stride logic](https://github.com/marginsystems/the-lost-storm/commit/1d86b4a0675fdddbd5b840137a660345d35c4108) with companions and compatible enemies. Calibrate each body.

## 3. Blend from what is on screen

Use one AnimationMixer per independently animated skeleton. Cache actions. Enter a state on a change or explicit new event. Calling reset every frame prevents playback. For a normal full-body layer:

```text
on change:
  save every active action's effective weight before changing anything
  if repeating a still-visible one-shot:
    hold its time and weight on a paused copy with a distinct clip
    transfer its old weight to the copy before resetting the new swing
  keep live loops playing, start new actions at their chosen time
  span = requestedFade * (1 - savedWeightOfTarget)
each frame:
  u = clamp(elapsed / span, 0, 1) or 1 for zero span
  blend = u * u * (3 - 2 * u)
  weight[i] = saved[i] * (1 - blend) + goal[i] * blend
  set effective weights, then update the mixer once for this time step
  stop and retire obsolete actions when complete
```

Set missing weights to zero. Goals sum to one, including a stand/stride split. Keep additive layers separate. On interruption snapshot the whole mixture again. For rapid repeated strikes preserve any still-visible held pose until faded. Bound the pool and check for discontinuity under repeated inputs. Keep one-shots from reverting to bind pose before handover. See [combat interruptions](https://github.com/marginsystems/the-lost-storm/commit/0ab89143231783879660eaf09548554e338bc5bd).

Mark actual weapon contact on each clip. For a replacement take, recompute `clip.duration * impactFraction`. Fit playback so contact coincides with the simulation strike. Limit the incoming fade to the available windup (try at most 100 ms), split a frame crossing contact into pre/post steps and fire gameplay events exactly once. Try a longer 300 ms return to locomotion.

## 4. Prove the handovers

Run at 30, 60 and 120 fps plus uneven frame intervals. Compare poses immediately before and after a zero-time switch. For normalized quaternions use `2 * acos(min(1, abs(dot(a,b))))` radians. Log root and socket positions too.

| Sequence | Acceptance |
| --- | --- |
| Tiny click, held run, reverse, stop | No speed jump, overshoot, late walk flash or skating. Measure planted sole drift in world units. |
| Walk ↔ jog on each foot | Same support foot and continuous phase. No threshold chatter. |
| Idle → walk → attack → repeat → idle during partial fades | No reset of a contributing loop. No snap to first key. Weights sum to one and stale actions retire. |
| Attack → hit or death, long frame over contact | Correct cancellation, one hit per valid strike, stable grip. |
| Roll, recall, NPC pursuit and stop | No phantom stride from discontinuous displacement. Check final outfit and weapon. |

For runnable reference tests use a trusted checkout of the pinned game with its dependencies installed and a TypeScript-capable Node version. Read [motion-blend.ts](https://github.com/marginsystems/the-lost-storm/blob/44ccbdc8c5e66158aaaadaabe0af34ec99ba02e6/src/render/motion-blend.ts) alongside the tests.

```sh
node --test --test-concurrency=1 src/render/motion-blend*.test.ts
```

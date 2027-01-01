---
name: threejs-debugging
description: Reproduce intermittent gameplay bugs in Three.js games and isolate the first incorrect command, simulation tick, event or presentation step.
---

# Find the first wrong tick

Record the starting state, game version, random seed and ordered commands with their tick numbers. Include external events that affect the outcome. Start a fresh simulation without Three.js or the DOM and advance it on the recorded clock.

## Compare two paths

The Lost Storm plays one seeded fight by decision and then by individual tick in [`sim/rl/replayer.test.ts`](https://github.com/marginsystems/the-lost-storm/blob/6c46f847998bb32af20def84cd167616d8c031bb/sim/rl/replayer.test.ts#L31-L37). The tick limit catches a stalled replay.

```ts
const replay: Replay = recorded(71);
const whole: Arena = replayArena(CONTENT, replay);
const replayer: Replayer = createReplayer(CONTENT, replay);
for (let tick: number = 0; tick < TICK_LIMIT && !replayerDone(replayer); tick += 1) replayTick(replayer);
assert.ok(replayerDone(replayer));
assert.equal(replayer.arena.world.time, whole.world.time);
assert.deepEqual(replayer.arena.world.player.pos, whole.world.player.pos);
```

Compare both runs at each shared decision boundary. Step through the first failing interval. Check the command first, then state changes and emitted events. If both runs reproduce the bug, compare against a known-good trace or a specific rule. When the event is correct, follow it into the view.

## Check

For a knock that seems to come from the wrong side, check the event before changing stereo panning. BOOTH 9's [`tests/stream-features.test.ts`](https://github.com/marginsystems/booth-9/blob/dbcd135912e46f647ad49a12f666e0adabdff38c/tests/stream-features.test.ts#L107-L111) clears earlier events and forces a knock on the left.

```ts
sim.drainEvents();
sim.triggerDeadAirTwist('side_knocker', 'left');
const twistEvents = sim.drainEvents();
const knockSfx = twistEvents.find((ev) => ev.type === 'sfx' && ev.id === 'glass_scratch');
assert.equal(knockSfx?.spatial, 'left');
```

If the event says left, check `computeStereoPan` without playing audio. BOOTH 9 expects −0.85 facing forward and +0.85 facing backward. Save the smallest failing case as a regression test.

## Common mistakes

- Recording only the seed. A tap one tick later can change the outcome.
- Comparing references to mutable state. Copy the fields at each checkpoint.
- Trusting matching final scores. An incorrect event can leave the score unchanged.

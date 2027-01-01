---
name: threejs-multiplayer-sync
description: Smooth remote players and vehicles in Three.js multiplayer games when snapshots arrive in bursts, go missing or span a teleport.
---

# Preserve the timing of remote movement

Keep a short history of validated poses per remote actor. Reject stale and duplicate snapshots. Smooth only the displayed mesh. Keep local prediction and authoritative hit detection independent.

## Preserve server spacing

The Lost Storm maps the first server timestamp onto the local clock and reuses that offset. Moves stay spaced even if they arrive together. Its `trackTime` in [`src/render/other-track.ts`](https://github.com/marginsystems/the-lost-storm/blob/6c46f847998bb32af20def84cd167616d8c031bb/src/render/other-track.ts#L75-L80) uses milliseconds.

```ts
export function trackTime(track: Track, arrival: number, placedAt: number | undefined): number {
  if (placedAt === undefined) return arrival;
  const offset: number = track.offset ?? arrival - placedAt;
  track.offset = offset;
  return placedAt + offset;
}
```

Play slightly behind the latest sample. Interpolate between the poses bracketing playback time and turn along the shortest arc. Retain the preceding pose when pruning. Reset history and offset on reconnect.

## Handle a gap

Hold the last pose when the buffer empties. For moving vehicles, Coastline predicts from the last accepted pose. Its `stepRemoteInterp` in [`net/remote-interp.ts`](https://github.com/marginsystems/coastline/blob/661e7f633ba840782b616527d1388d2b79db6a91/net/remote-interp.ts#L274-L275) eases packet age toward a cap and adds a bounded lead for latency. Both use seconds.

```ts
const effectiveAge = track.anchorAlive ? softExtrapSeconds(rawAgeSec, maxExtrap) : 0;
const totalT = track.anchorAlive ? Math.min(maxExtrap + maxLead, effectiveAge + leadSec) : 0;
```

## Common mistakes

- Recomputing the offset on every packet. That restores arrival jitter.
- Predicting from the last drawn pose. That compounds movement even after the time limit.
- Interpolating through a teleport. Snap at the event time and exclude the jump from animation speed.

## Check

Replay The Lost Storm's `other-track.test.ts` example with a fake clock. Server times 10,000, 10,200 and 10,400 ms arrive at 500, 520 and 900 ms. Expect mapped times of 500, 700 and 900 ms.

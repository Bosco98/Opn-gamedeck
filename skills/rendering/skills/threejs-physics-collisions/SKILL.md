---
name: threejs-physics-collisions
description: Resolve rigid-body contacts in Three.js games when vehicles overlap, bounce twice, or deal damage every tick during a scrape.
---

# Separate overlap correction from impact damage

Keep collision shapes in the simulation. Send poses and hits to Three.js. Choose one solver per contact.

## Resolve a contact by hand

Check height ranges before testing footprints. In Coastline's `exchangeMomentum` ([`sim/world/vehicle-contact.ts`](https://github.com/marginsystems/coastline/blob/661e7f633ba840782b616527d1388d2b79db6a91/sim/world/vehicle-contact.ts#L81-L87)), the unit normal points from B toward A. Two movable cars split overlap by inverse mass even when separating.

```ts
const { nx, nz, overlap } = hit;
const shareA = massB / (massA + massB), shareB = massA / (massA + massB);
a.x += nx * overlap * shareA; a.z += nz * overlap * shareA;
b.x -= nx * overlap * shareB; b.z -= nz * overlap * shareB;
const dx = a.vx - b.vx, dz = a.vz - b.vz;
const closing = -(dx * nx + dz * nz);
if (closing <= 0) return 0;
```

Apply an impulse only when closing. For rotating bodies, use velocities at the contact point.

## Read a physics engine's result

When Rapier resolves the pair, read its contact impulses after the step. Wreckline divides their sum by victim mass to estimate severity. Its `collideCars` in [`sim/arena.ts`](https://github.com/marginsystems/wreckline/blob/ca537e07747a370ec9ad19ffab9ba8e79bf15efb/sim/arena.ts#L265-L268) starts a pair cooldown only after a damaging hit.

```ts
const count0 = hits.length;
wound(arena, i, j, contact, [approachA, approachB], false, hits);
wound(arena, j, i, contact, [approachB, approachA], true, hits);
if (hits.length > count0) arena.cooldowns.set(key, DAMAGE.pairCooldown);
```

## Common mistakes

- Scoring road speed. Cars moving together without rotation have zero closing speed.
- Skipping collision resolution during the damage cooldown. Suppress only repeat damage for that pair.
- Applying another impulse for each mesh touching the other car.

## Check

In Coastline, overlap equal-mass boxes by 4 cm along X. Move them apart at 1 m/s each. Expect 2 cm of correction each, unchanged velocities and a return value of zero. Reset the overlap and move each box toward the other at 1 m/s. `exchangeMomentum` returns the incoming closing speed of 2 m/s. Both stop along X because that impact is below the 3 m/s bounce threshold.

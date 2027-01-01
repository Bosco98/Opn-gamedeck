---
name: threejs-asset-loading
description: Share GLB loads in Three.js games when preloads race with spawns, a failed download blocks retries, or one model instance changes another.
---

# Share the load, isolate each instance

Resolve each model against the game's base URL so it loads under a portal subdirectory. Give preloads and spawns the same resolved key and loader. Configure decoders before parsing.

## Cache the promise before awaiting it

Coastline's `loadSharedGltf` in [`src/world/gltf-cache.ts`](https://github.com/marginsystems/coastline/blob/661e7f633ba840782b616527d1388d2b79db6a91/src/world/gltf-cache.ts#L25-L26) looks up the URL in a shared `Map<string, Promise<GLTF>>`. A second caller reuses the pending promise.

```ts
const existing = cachedLoads.get(url);
if (existing) return existing;
```

On a miss, start the load and store its promise immediately. If a pending load can be replaced, a late failure must only remove its own entry. The Lost Storm's `loadModel` in [`src/render/character-library.ts`](https://github.com/marginsystems/the-lost-storm/blob/6c46f847998bb32af20def84cd167616d8c031bb/src/render/character-library.ts#L177-L181) stores the promise as `started` and checks its identity on rejection.

```ts
pending.set(path, started);
started.catch((): void => {
  if (pending.get(path) === started) pending.delete(path);
});
return started;
```

## Common mistakes

- Caching only after the first await. Two simultaneous spawns both start decoding.
- Adding the cached root to multiple parents. Clone the hierarchy per placement. For skinned characters, use `clone` from `three/addons/utils/SkeletonUtils.js` on a root containing both mesh and bones.
- Repainting a shared material. Clone materials that will change. Dispose shared textures and geometry only after the cache and all instances release them.

## Check

Request the same model twice before a fake loader resolves. Expect one load. If the cache supports eviction, evict the entry, request a replacement and then reject the original. Both original callers should see the failure. The next lookup must reuse the replacement, keeping the load count at two.

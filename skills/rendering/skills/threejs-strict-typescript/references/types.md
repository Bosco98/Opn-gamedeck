# Types for a Three.js game

Put a type where its owner lives: the rules in `src/sim/types.ts`, a model's parts next to its loader. Export it once and import it with `import type`.

## Numbers and tuples

```ts
export type Vec3 = [x: number, y: number, z: number]
export type Span = [from: number, to: number]
```

Use `Vector3` in the view and a plain tuple or named fields in the simulation. Annotate the variable, so `[0, 1, 0]` does not widen to `number[]`.

## Tables

Keep the keys exact and still check every row.

```ts
interface Weapon {
  damage: number
  reach: number
  heavy?: boolean
}
export const WEAPONS = {
  axe: { damage: 40, reach: 1.4, heavy: true },
  knife: { damage: 12, reach: 0.6 },
} satisfies Record<string, Weapon>
export type WeaponId = keyof typeof WEAPONS
```

## State

One object per state, with only the fields that state has. An `exhaustive(value: never)` call in the default branch turns a forgotten state into a type error.

```ts
type Player = { state: 'run'; speed: number } | { state: 'hit'; until: number; by: EnemyId }
```

## Events

```ts
interface EventMap {
  hit: { at: Vec3; damage: number; by: EnemyId }
  land: { speed: number }
}
type Listener<K extends keyof EventMap> = (event: EventMap[K]) => void
interface Events {
  on<K extends keyof EventMap>(name: K, listener: Listener<K>): () => void
  send<K extends keyof EventMap>(name: K, event: EventMap[K]): void
}
```

## Models

`gltf.scene.getObjectByName` can return nothing and `traverse` hands out `Object3D`. Read a model once, in its loader, and give the rest of the game named parts.

```ts
export interface Truck {
  root: Object3D
  body: Mesh<BufferGeometry, MeshStandardMaterial>
  wheels: Object3D[]
}
function part(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(name)
  if (!found) throw Error(`The model has no ${name}`)
  return found
}
const isMesh = (object: Object3D): object is Mesh => object instanceof Mesh
```

`userData` is untyped. Keep game data in a `WeakMap<Object3D, Target>` or a field of your own type.

## Shaders

```ts
const uniforms = {
  time: { value: 0 },
  sun: { value: new Vector3() },
  map: { value: null as Texture | null },
}
const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader })
uniforms.time.value += dt
```

Hold on to `uniforms` and write to it. `material.uniforms` has lost the types.

## Workers and loaded data

Messages are a union with a `type` field, shared by both sides. `JSON.parse`, `fetch().json()` and `localStorage` return data nobody checked: take it as `unknown` and let one parse function return the real type or throw.

```ts
export function readSave(text: string): Save {
  const value: unknown = JSON.parse(text)
  if (typeof value !== 'object' || value === null || !('level' in value) || typeof value.level !== 'number')
    throw Error('This save cannot be read')
  return { level: value.level }
}
```

## A factory's result

`export type World = ReturnType<typeof createWorld>` names a large object without writing it twice. Write an interface instead when other parts depend on it or when the function needs the type inside itself.

import { CapsuleGeometry, Mesh, MeshStandardMaterial, SphereGeometry, type Scene } from 'three'
import type { Point, World } from '../sim/types.ts'

interface Actors {
  place(before: Point, world: World, blend: number): void
}

export function createActors(scene: Scene): Actors {
  const runner = new Mesh(
    new CapsuleGeometry(0.32, 0.7, 12, 32),
    new MeshStandardMaterial({ color: 0xc8452f, roughness: 0.45 }),
  )
  const orb = new Mesh(
    new SphereGeometry(0.26, 32, 24),
    new MeshStandardMaterial({ color: 0xf0c15a, roughness: 0.25, metalness: 0.6 }),
  )
  runner.castShadow = orb.castShadow = true
  scene.add(runner, orb)
  return {
    place(before, world, blend) {
      const { x, z } = world.runner
      runner.position.set(before.x + (x - before.x) * blend, 0.67, before.z + (z - before.z) * blend)
      orb.position.set(world.orb.x, 0.45, world.orb.z)
    },
  }
}

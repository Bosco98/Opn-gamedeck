---
name: threejs-cad-machinery
description: Design articulated machinery for Three.js browser games with parametric CAD, Blender and physics. Use when realistic fit or motion matters for suspension, pistons, vehicle internals, breakable assemblies, gates, lifts, traps or industrial props. Skip rigid scenery, organic rigs and purely decorative movement.
---

# CAD mechanisms for Three.js

Start with the motion that can fail. Sketch the load path, moving links, contact points, intentional overlaps, axes and hard stops. Pick a representative failure pose such as full steering lock at maximum compression. Preserve the existing physics engine if it supports the required joints.

## One dimensional specification

1. Define a machine-local origin, named parts, parent frames, pin locations, axes, lengths, limits, clearance margins and material assignments. Store dimensions in metres and angles in radians in a versioned manifest. Generate runtime constants, colliders and CAD placement from it. Separate collision shapes from cosmetic parts.
2. For the Caldera convention convert Three.js (x,y,z) metres to CAD (1000x,−1000z,1000y) mm. In Blender import those STL vertices with scale 0.001. Route the Z-up to Y-up conversion through the glTF exporter once. Check three labeled axis markers and a known distance after loading the GLB.
3. Model each moving solid in build123d/OpenCASCADE or an equivalent parametric CAD tool with local origin at its functional pivot. Keep STEP solids for exact tests. Export per-material tessellations with a manifest recording assembly transforms. Preserve names and handedness.

## Test travel before detailing

For two rigid bars in one plane, run `python3 scripts/check_linkage.py bogie.json` from this skill folder. The sample uses Caldera's outer link dimensions and jounce, rest and droop positions. The obstacle, gap and capsule approximation are illustrative. All coordinates are [Y,Z] metres. Use a consistent branch sign relative to the directed start-to-target chord. Supply the real target path as waypoints. The helper linearly samples each interval, checks link reach and fixed lengths, and measures segment capsules against stationary disks [Y,Z,radius]. A null minimum gap means no obstacles were tested. It rejects dead-center poses so intentional toggles need a dedicated singularity analysis.

This is a planar preflight. Follow it with solid intersections between forbidden part pairs and minimum-distance checks on STEP assemblies. Sample combined travel, steering, pitch, roll and load limits, including mirrored sides, intermediate poses and damaged states. Refine around tight gaps or sweep continuously where necessary. Record the smallest gap, part IDs, pose and any allowed mating contacts. Never infer continuous clearance from a handful of samples.

## Preserve the motion through Blender and Three.js

- Weld coincident STL vertices within a tolerance smaller than the smallest designed gap. Preserve hard edges, material slots and pivot origins. Apply scale and bake local detail. Keep moving links separate when exporting GLB. Exclude moving machinery from static lighting bakes and sample the scene's light probes at runtime.
- Set mass, center of mass and inertia explicitly from credible material and payload estimates. Account for thin walls and voids. Tune spring preload, stiffness, damping, travel stops and contact friction under gravity. CAD establishes fit. The physics solver produces force and motion.
- Use the same fixed-step physics state for collisions and rendered joints. Interpolate rendered poses between ticks. Attach wheel spin below the steering knuckle. Keep swivel mounts separate from wheel rotation. Aim cylinders between actual pins, slide rigid sleeves with overlap and deform spring pitch while preserving wire thickness.
- For a gate or trap, drive a hinge or slider and derive the actuator span from its pins. Sweep through the frame and player path. For breakable internals, detach at authored joints, transfer velocity and activate debris colliders without intersecting the parent.
- In a muted playtest overlay pivot axes, colliders and contact forces. Check level rest, one-sided bumps, end stops, fast reversals, steering at full travel and recovery after a hard landing. Compare sampled GLB world anchors to the manifest and physics transforms. Report worst drift, minimum gap and test coverage.

## Inspect a working suspension

Open the silent [CR-07 suspension lab](https://marginsystems.github.io/threejs-game-rendering/example/suspension/). Set the wheel to Ghost and enable Link diagram. Compare droop, rest and bump at both steering locks. Inspect the [corner rig and its source notes](https://github.com/marginsystems/threejs-game-rendering/tree/main/example/suspension) before adapting the joint frames. The example measures a projected tyre-to-spring gap. Use the source CAD solids for other clearance checks.

## Caldera Run source map

The pinned [Caldera Run](https://github.com/marginsystems/caldera-run/tree/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8) example is MIT © Margin Systems. The helper adapts the two-bar calculation from cad/cr07_params.py and fails on unreachable targets instead of clamping the distance.

| Stage | Example to inspect |
| --- | --- |
| Shared parameters | [cr07_params.py](https://github.com/marginsystems/caldera-run/blob/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8/cad/cr07_params.py) and its generated cadManifest.json |
| Solid validation | [audit_cad_assembly.py](https://github.com/marginsystems/caldera-run/blob/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8/cad/audit_cad_assembly.py) checks bogie pitch and wheel lock at different travel positions |
| Pivot-preserving export | [import_cad_to_glb.py](https://github.com/marginsystems/caldera-run/blob/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8/blender/import_cad_to_glb.py) |
| Driving the rig | [crawlerView.ts](https://github.com/marginsystems/caldera-run/blob/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8/src/vehicle/crawlerView.ts) maps wheel poses from Rapier. [trackRams.ts](https://github.com/marginsystems/caldera-run/blob/6e82ba03073c5f1d405e7eac999adaa7f0d3bbd8/src/vehicle/trackRams.ts) positions nested sleeves and morphs spring pitch. |

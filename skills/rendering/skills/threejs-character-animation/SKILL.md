---
name: threejs-character-animation
description: Build and debug humanoid animation in Three.js browser games. Use for walking, running, strafing and turning generated from code, code-built characters, foot planting and gait, foot sliding and joint snapping, finding ready-made human GLB clips or fitting motion to a custom rig, and clip-based work with Mixamo or Quaternius rigs, AnimationMixer transitions, weapon grips and attack timing.
---

# Three.js character animation

Move people with [code-driven locomotion](references/code-driven.md) by default. It walks, runs, strafes, backs up, turns, starts, stops, jumps, hops and leaps from one update per frame, with no clips to download, license, retarget or blend. Use motion capture for what the code does not cover, such as attacks, falls and acting, or when the game already ships clips that look right. Leave the clips of a shipped game in place unless the user asks for the change.

## Walk and run from code

1. **Research before generating.** Take cadence, stride length, contact time, trunk lean and joint angles from the [gait table](references/gait.md). For a movement it does not list, find measured values first, note the source and mark everything else as fitted.
2. **Pick the body.** Use a [bundled person](assets/people/person.js) or connect an existing Quaternius or Mixamo model with `adopt()`. Both use the character's own leg length.
3. **Keep the division of work.** Inverse kinematics holds the planted foot. The hip drives the leg in the air through forward kinematics. The chest turns against the pelvis, the head stays level, and elbows and wrists follow the shoulders late. Joint limits apply to every solver output.
4. **Give it a real body to follow.** Pass a position and the velocity that produced it. Use the bundled mover or your own acceleration and braking. Never smooth the finished pose.
5. **Hold it to the [standard for natural movement](references/natural.md).** Run the [automatic checks](references/code-driven.md#check-the-motion). Foot sliding, joint snapping, joint range, legs touching, floor contact, balance and loop continuity have to pass for every body, direction and transition. Then watch it at full speed and in slow motion, from the side and the front.

## Work with clips

For requests to **find existing human GLB animations**, see the [motion directory](references/human-motion.json) and [usage notes](references/rigs.md#ready-made-glb-clips-and-browser-testing-optional). From the skill folder, `node scripts/find-motion.mjs --free walk run` searches locally. For custom export use `node scripts/find-motion.mjs --custom turn run_stop`. Check the exact clip names, budget and license. A browser preview can be free even when export costs money.

Reuse the bundled [Three.js motion code](assets/motion/index.js) and [integration example](references/runtime.md) for blending, gait selection, planted stops and foot contact. Copy the whole motion folder with its license.

Start with a character, a compatible performance library and one playable sequence. Prove idle → walk → jog → stop → strike → recovery on the hero before producing more outfits or NPCs.

1. **Pick a rig family.** Read [rigs and performances](references/rigs.md). For realistic performances use the Mixamo character itself and download every take on that same selected character. For open assets default to Quaternius Universal Base Characters with matching outfits and Universal Animation Library (UAL) exports. Check redistribution rights for the exact files. When the user asks for ready-made GLB locomotion clips, local browser GLB/VRM/FBX retargeting, or quadruped rigs, see the optional [ready-made GLB clips and browser testing](references/rigs.md#ready-made-glb-clips-and-browser-testing-optional) notes.
2. **Keep one skeleton.** Audit parents, rest axes, scale, fingers and sockets. Avoid MakeHuman/MPFB as an intermediary for either library. Keep an existing working custom rig if changing it would break the game. Use [the Blender assembler](scripts/assemble_fbx.py) only for compatible FBX takes.
3. **Define the movement contract.** Record clip name, loop or one-shot, source, gait speed, left/right contacts, root displacement owner and hit time. Choose authored or captured directional moves that fit the stance. Inspect hands and feet before adding procedural corrections.
4. **Implement [movement and transitions](references/transitions.md).** Synchronize simulation, gait phase and blended poses. Apply the same rules to compatible NPCs. Check short moves, reversals, interrupted attacks and repeated actions.
5. **Verify in game.** Start muted. Use the actual gameplay camera and a close side view. After blending and foot correction, measure both skinned soles against the floor through starts, repeated strides, turns and stops. Watch the trailing knee and heel at full speed and in slow motion for sudden snaps. Check sun, shade, reflections, grip and wardrobe at several frame rates. Follow $threejs-game-rendering for materials and lighting.

## Report

Report source and license status, rig and clip inventory, rejected mappings, measured contact and impact times, movement tests, visible failures and any checks still pending. Keep restricted art and derived asset bundles out of public skill repositories.

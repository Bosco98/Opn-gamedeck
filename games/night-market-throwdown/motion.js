import { MathUtils, Vector3 } from "three";
const { smoothstep, clamp, lerp } = MathUtils;

// Solve a triangle in the plane defined by the target and the joint's preferred
// bend direction. Keep a small flex at full extension to avoid a knee snap.
export function joint(root, tip, pole, upper, lower) {
  const axis = tip.clone().sub(root);
  const distance = clamp(axis.length(), Math.abs(upper - lower) + 0.012, upper + lower - 0.003);
  if (axis.lengthSq() < 1e-9) axis.set(0, -1, 0);
  axis.normalize();
  tip.copy(root).addScaledVector(axis, distance);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const normal = pole.clone().addScaledVector(axis, -axis.dot(pole));
  if (normal.lengthSq() < 1e-8) normal.set(0, 0, 1).cross(axis);
  return root
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(normal.normalize(), Math.sqrt(Math.max(0, upper * upper - along * along)));
}

// Use the combat clock, including hit stop, for the load, strike and release.
// The pelvis starts the rotation. The shoulder follows. The hand arrives last.
export function phases(a) {
  if (!a) return { load: 0, hip: 0, chest: 0, extension: 0, chamber: 0 };
  const u = a.time / a.start,
    out = (a.time - a.start) / (a.duration - a.start);
  const phase = (from, to, hold, end) => smoothstep(u, from, to) * (1 - smoothstep(out, hold, end));
  const jab = !a.kick && a.side === -1;
  return {
    load:
      a.start >= 0.21
        ? smoothstep(u, 0, 0.26) * (1 - smoothstep(u, 0.46, 0.87))
        : smoothstep(u, 0, 0.28) * (1 - smoothstep(u, 0.28, 0.76)),
    hip: phase(0.13, 0.78, 0.02, 0.83),
    chest: phase(0.25, 0.94, 0.08, 0.9),
    extension:
      a.kind === "uppercut"
        ? phase(0.32, 1, 0.25, 0.91)
        : phase(a.kick ? 0.54 : jab ? 0.16 : 0.32, 1, 0.09, a.kick ? 0.55 : jab ? 0.59 : 0.77),
    chamber: a.kick ? phase(0.06, 0.65, 0.38, 0.98) : 0,
  };
}

export function movement(stance = 0.51) {
  let prev, face, x, guard, dodge, hurt, land, air, stride, velocity, follow;
  let hipTurn, shoulderTurn;
  let feet, lastAttack, release, next, twist, recoil, landingAge;
  function reset(f) {
    hipTurn = shoulderTurn = 0;
    lastAttack = null;
    release = 0;
    recoil = twist = 0;
    landingAge = 1;
    prev = f;
    next = 0;
    face = f.face;
    x = f.x;
    guard = dodge = hurt = land = air = stride = velocity = follow = 0;
    feet = [-1, 1].map((side) => ({ side, anchor: f.x - f.face * side * stance, age: 0, lift: 0 }));
  }
  return (f, dt) => {
    if (prev !== f || face !== f.face) reset(f);
    // When a hit interrupts a strike, let the raised limb fold back into the fall.
    if (f.attack) {
      lastAttack = f.attack;
      release = 1;
    } else if (lastAttack) {
      release = Math.max(0, release - dt / (lastAttack.kick ? 0.16 : 0.09));
      if (!release) lastAttack = null;
    }
    const action = phases(lastAttack);
    if (!f.attack) for (const key in action) action[key] *= smoothstep(release, 0, 1);
    const dx = (f.x - x) * f.face;
    x = f.x;
    const ease = (value, target, rate) => lerp(value, target, 1 - Math.exp(-dt * rate));
    // Preserve body rotation when a new attack cancels the previous
    // recovery. The fist still follows the exact contact clock.
    const side = lastAttack?.side ?? 1;
    hipTurn = ease(hipTurn, action.hip * side, 46);
    shoulderTurn = ease(shoulderTurn, lastAttack?.kick ? 0 : action.chest * side, 50);
    guard = ease(guard, +f.guard, 27);
    dodge = ease(dodge, smoothstep(f.dodge, 0, 0.14), 22);
    hurt = ease(hurt, smoothstep(f.stun, 0, 0.118), f.stun > 0.12 ? 38 : 19);
    // Turn the head first. The shoulders absorb the blow afterwards.
    const force = f.reaction === "jab" ? 0.32 : ["cross", "body"].includes(f.reaction) ? 0.65 : 1;
    twist = ease(twist, hurt * (f.reaction === "jab" ? -0.23 : f.reaction === "cross" ? 0.45 : 0), 23);
    recoil = ease(recoil, hurt * force, 27);
    if (air > 0 && !f.y) landingAge = 0;
    air = f.y;
    landingAge += dt;
    land = smoothstep(landingAge, 0, 0.068) * (1 - smoothstep(landingAge, 0.068, 0.235));
    velocity = ease(velocity, clamp(dx / (dt * 4.5), -1, 1), 18);
    follow = ease(follow, velocity, 8);
    const strideSpeed = Math.abs(velocity);
    // Store each planted shoe in world space. Only the swinging shoe advances.
    // Keep one planted through a shuffle, then bring the trailing shoe in.
    const delta = (foot) => (foot.anchor - x) * face + foot.side * stance;
    if (f.attack?.kick) {
      for (const foot of feet) {
        // The pivot foot stays on the floor while the other leg chambers.
        foot.age = 0;
        foot.lift = ease(foot.lift, 0, 42);
        // Keep the starting position through takeoff. Recenter only once
        // the leg is folded, when the heel is no longer supporting weight.
        if (foot.side === f.attack.side && action.chamber > 0.8)
          foot.anchor = ease(foot.anchor, x - face * foot.side * stance, 36);
      }
    } else if (f.y > 0 || f.fall || f.knockdown) {
      // Knockback is not a running step. Carry both feet with the body.
      for (const foot of feet) {
        foot.age = 0;
        foot.lift = ease(foot.lift, 0, 24);
        foot.anchor += dx * face;
        foot.anchor = ease(foot.anchor, x - face * foot.side * stance, 9);
      }
    } else if (!feet.some((foot) => foot.age > 0)) {
      // At speed the trailing foot must leave first. Otherwise it drags
      // behind the pelvis and pulls the whole skeleton down on every step.
      const travel = clamp(dx / (dt * 4.5), -1, 1);
      const running = Math.abs(travel) > 0.29;
      const step = running
        ? feet.find((foot) => foot.side === (next || Math.sign(travel)))
        : Math.abs(delta(feet[0])) > Math.abs(delta(feet[1]))
          ? feet[0]
          : feet[1];
      if (running || Math.abs(delta(step)) > 0.125) {
        step.age = 0.0001;
        step.from = step.anchor;
        step.rate = running ? 6.1 + 4.6 * Math.abs(travel) : 7.1;
        const endX = running
          ? -step.side * (stance - 0.15) + (travel * 6.4) / step.rate
          : -step.side * stance;
        step.to = x + face * endX;
        next = running ? -step.side : 0;
      } else next = 0;
    }
    for (const foot of feet) {
      if (foot.age > 0) {
        foot.age = Math.min(1, foot.age + dt * foot.rate);
        if (Math.abs(dx) < dt * 0.8 && foot.age < 0.72) {
          foot.to = ease(foot.to, x - face * foot.side * stance, 32);
        }
        foot.anchor = lerp(foot.from, foot.to, smoothstep(foot.age, 0, 1));
        foot.lift = Math.sin(Math.PI * foot.age) * (0.064 + strideSpeed * 0.083);
        if (foot.age === 1) foot.age = 0;
      }
      foot.x = (foot.anchor - x) * face;
    }
    stride = ease(stride, feet[0].lift - feet[1].lift, 28);
    return {
      action,
      hipTurn,
      shoulderTurn,
      attack: lastAttack,
      feet,
      guard,
      dodge,
      hurt,
      land,
      stride,
      velocity,
      follow,
      twist,
      recoil,
    };
  };
}

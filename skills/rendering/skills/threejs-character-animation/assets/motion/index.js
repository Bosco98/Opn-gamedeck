// Adapted from The Lost Storm (MIT), 44ccbdc8c. See LICENSE.
import { AnimationMixer, LoopOnce, LoopRepeat } from "three";
import { motionBlend, easeInOut } from "./motion-blend.js";
import { chooseGait } from "./gait.js";
export * from "./motion-blend.js";
export * from "./stride-contact.js";
export * from "./stride-sample.js";
export * from "./gait.js";

const HERO_WALK = {
  launchTime: 0.36,
  approach: 1.2,
  walkPace: 0.4,
  brakeTime: 0.34,
  pivotTime: 0.14,
  pivotAngle: 1.15,
  stuckStep: 1e-4,
};
// For held input the requested speed can fall to zero without a waypoint.
export function approachSpeed(speed, target, maxSpeed, dt) {
  if (
    ![speed, target, maxSpeed, dt].every(Number.isFinite) ||
    Math.min(speed, target, dt) < 0 ||
    maxSpeed <= 0 ||
    target > maxSpeed
  )
    throw new RangeError(
      "Expected nonnegative speed, target and dt with a positive speed limit",
    );
  const accelerating = target > speed;
  const change =
    (maxSpeed * dt) /
    (accelerating ? HERO_WALK.launchTime : HERO_WALK.brakeTime);
  return accelerating
    ? Math.min(target, speed + change)
    : Math.max(target, speed - change);
}
// Return metres for this step. Pass Infinity until the final waypoint.
export function travelStep(speed, cruise, remaining, dt) {
  if (remaining <= 0) return 0;
  if (cruise <= 0 || dt <= 0) return 0;
  const gain = dt / HERO_WALK.launchTime;
  const first = Math.max(gain / 2, (2 * HERO_WALK.stuckStep) / (cruise * dt));
  const drive = Math.min(1, speed > 0 ? speed / cruise + gain : first);

  const approach =
    remaining < HERO_WALK.approach
      ? Math.max(speed / cruise, HERO_WALK.walkPace)
      : 1;
  const halfStep = dt / (2 * HERO_WALK.brakeTime);
  const brake =
    Math.sqrt(
      (2 * remaining) / (cruise * HERO_WALK.brakeTime) + halfStep * halfStep,
    ) - halfStep;

  return Math.min(
    remaining,
    cruise *
      dt *
      Math.min(
        drive,
        approach,
        Math.max(first, dt / HERO_WALK.brakeTime, brake),
      ),
  );
}
export function pivotCarry(speed, cruise, angle, dt) {
  if (Math.abs(angle) < HERO_WALK.pivotAngle || dt <= 0) return 0;
  const carry =
    (Math.min(cruise, speed) - (cruise * dt) / HERO_WALK.pivotTime) * dt;
  return carry > HERO_WALK.stuckStep ? carry : 0;
}
// actor-view.ts and clip-player.ts with the game-specific rig and event bank removed.
export function characterMotion(
  root,
  { idle, gaits, scale = 1, contact = null },
) {
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !(idle.duration > 0) ||
    !gaits.length ||
    new Set([idle, ...gaits.map((g) => g.clip)]).size !== gaits.length + 1 ||
    gaits.some(
      (g) =>
        !(g.clip.duration > 0) ||
        !Number.isFinite(g.groundSpeed) ||
        g.groundSpeed <= 0 ||
        (g.shortSpeed !== undefined &&
          (!Number.isFinite(g.shortSpeed) || g.shortSpeed <= 0)),
    )
  )
    throw new RangeError("Check scale, clips and gait speeds");
  const mixer = new AnimationMixer(root);
  const stand = mixer.clipAction(idle).play();
  const actions = gaits.map((g) => mixer.clipAction(g.clip));
  const blend = motionBlend(stand);
  let current = stand,
    index = -1,
    once = false;
  let blending = true,
    weight = 0,
    lift = 0,
    release = null,
    shotFade = 0;
  function resetContact() {
    weight = lift = 0;
    release = null;
    contact?.restore();
    contact?.apply(0, 0, 0, 0);
  }
  function play(next, fade, rate, shot, phase) {
    if (next !== current || shot) {
      const time =
        phase && !next.isRunning()
          ? (current.time / current.getClip().duration) *
            next.getClip().duration
          : !shot && next.isRunning()
            ? next.time
            : 0;
      blend.enter(next, blending ? fade : 0, shot);
      next.reset();
      next.time = time;
      next.setLoop(shot ? LoopOnce : LoopRepeat, shot ? 1 : Infinity);
      next.clampWhenFinished = shot;
      next.play();
      current = next;
    }
    current.timeScale = rate;
    once = shot;
  }
  function stride(speed, stoppingIn) {
    const held = gaits[index];
    const choice =
      stoppingIn < 0.32 && held?.jog && current === actions[index] && speed > 0
        ? { index, rate: speed / (held.groundSpeed * scale) }
        : chooseGait(gaits, scale, speed, index);
    const moving = !once && current === actions[index];
    if (!choice) {
      if (moving) current.timeScale = Math.min(current.timeScale, 0.23);
      play(stand, once ? 0.3 : 0.16, 1, false, false);
      return;
    }
    const gait = gaits[choice.index];
    const short = gait.shortSpeed ?? gait.groundSpeed * 0.7;
    const amount = Math.min(1, speed / (short * scale));
    play(
      actions[choice.index],
      once ? 0.3 : current === stand ? 0.17 : 0.14,
      choice.rate / amount,
      false,
      moving && index !== choice.index,
    );
    index = choice.index;
    blend.stride(stand, amount);
  }
  return {
    mixer,
    current: () => current,
    resetContact,
    setBlending(enabled) {
      blending = enabled;
    },
    // Trigger once per event. The simulation decides when to resume locomotion.
    strike(clip, { fade = 0.05, rate = 1 } = {}) {
      if (clip === idle || gaits.some((g) => g.clip === clip))
        throw new Error("Use a distinct one-shot clip");
      if (
        !(clip.duration > 0) ||
        !Number.isFinite(fade) ||
        fade < 0 ||
        !Number.isFinite(rate) ||
        rate <= 0
      )
        throw new RangeError("Check strike duration, fade and rate");
      shotFade = fade;
      play(mixer.clipAction(clip), fade, rate, true, false);
    },
    update(
      dt,
      {
        speed = 0,
        stoppingIn = Infinity,
        floor = 0,
        grounded = true,
        resume = false,
      } = {},
    ) {
      if (
        !Number.isFinite(dt) ||
        dt < 0 ||
        !Number.isFinite(speed) ||
        speed < 0
      )
        throw new RangeError("Expected finite nonnegative seconds and speed");
      contact?.restore();
      if (!once || resume) stride(speed, stoppingIn);
      blend.advance(dt);
      mixer.update(dt);
      if (contact) {
        const goal = grounded && !once ? easeInOut(speed / (0.52 * scale)) : 0;
        if (goal > 0) {
          release = null;
          weight = goal;
          lift =
            weight *
            actions.reduce(
              (w, a, i) =>
                w +
                (gaits[i].jog && a.isScheduled() ? a.getEffectiveWeight() : 0),
              0,
            );
        } else if (weight > 0) {
          // Freeze the previous offsets, never re-anchor mid-release.
          release ??= {
            weight,
            lift,
            time: 0,
            duration: once ? Math.max(0.05, shotFade) : 0.16,
          };
          release.time += dt;
          const remaining = 1 - easeInOut(release.time / release.duration);
          weight = release.weight * remaining;
          lift = release.lift * remaining;
        }
        contact.apply(floor, dt, weight, lift, goal === 0);
      }
    },
    dispose() {
      resetContact();
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}

// Adapted from The Lost Storm (MIT), 44ccbdc8c. See motion/LICENSE.
import { AnimationClip } from "three";
const MOTION = {
  windupBias: 0.26,
  compression: 0.083,
  rebound: 0.018,
  release: 0.105,
  settle: 0.21,
};
export function easeInOut(share) {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}
export function impactScale(left, duration, step) {
  const start = 1 - left / duration;
  const end = start + step / duration;
  return (
    1 +
    MOTION.windupBias * (start * start + start * end + end * end - start - end)
  );
}
export function hitCompression(age) {
  if (age >= MOTION.settle) return 0;
  if (age <= MOTION.release)
    return (
      MOTION.compression -
      (MOTION.compression + MOTION.rebound) * easeInOut(age / MOTION.release)
    );
  return (
    -MOTION.rebound *
    (1 - easeInOut((age - MOTION.release) / (MOTION.settle - MOTION.release)))
  );
}
function retire(action) {
  const sample = action.time;
  action.setEffectiveWeight(0).stop();
  action.time = sample;
  action.enabled = false;
}
export function motionBlend(initial) {
  const layers = new Map([[initial, 1]]);
  const echoes = new Map();
  let target = initial;
  let stand = null;
  let strideWeight = 1;
  let span = 0;
  let elapsed = 0;
  const advance = (step) => {
    if (elapsed >= span && stand === null) return;
    elapsed = Math.min(span, elapsed + step);
    const portion = span === 0 ? 1 : easeInOut(elapsed / span);
    for (const [action, weight] of layers) {
      if (action === target)
        action.setEffectiveWeight(weight + (strideWeight - weight) * portion);
      else if (action === stand && strideWeight < 1)
        action.setEffectiveWeight(
          weight + (1 - strideWeight - weight) * portion,
        );
      else if (elapsed === span) {
        retire(action);
        layers.delete(action);
      } else action.setEffectiveWeight(weight * (1 - portion));
    }
  };
  return {
    enter(next, duration, restart) {
      stand = null;
      strideWeight = 1;
      if (duration <= 0 || (!restart && next === target && elapsed >= span)) {
        for (const action of layers.keys()) if (action !== next) retire(action);
        layers.clear();
        layers.set(next, 1);
        next.setEffectiveWeight(1);
        span = 0;
        target = next;
        return;
      }
      for (const action of layers.keys())
        layers.set(action, action.getEffectiveWeight());
      let incoming = layers.get(next) ?? 0;
      if (restart && incoming > 0) {
        let echo = echoes.get(next);
        if (echo === undefined) {
          const clip = next.getClip();
          echo = next
            .getMixer()
            .clipAction(
              new AnimationClip(
                clip.name,
                clip.duration,
                clip.tracks,
                clip.blendMode,
              ),
            );
          echoes.set(next, echo);
        }
        const held = layers.get(echo) ?? 0;
        if (incoming >= held) echo.time = next.time;
        echo.enabled = true;
        echo.paused = true;
        echo.setEffectiveWeight(held + incoming).play();
        layers.set(echo, held + incoming);
        incoming = 0;
      }
      layers.set(next, incoming);
      next.setEffectiveWeight(incoming);
      target = next;
      span = duration * (1 - incoming);
      elapsed = 0;
      if (span === 0) {
        for (const action of layers.keys()) {
          if (action === target) continue;
          retire(action);
          layers.delete(action);
        }
      }
    },
    stride(idle, amount) {
      if (target === idle) return;
      strideWeight = amount;
      stand = amount < 1 ? idle : null;
      if (stand !== null && !layers.has(stand)) {
        layers.set(stand, 0);
        stand.enabled = true;
        stand.setEffectiveWeight(0).play();
      }
      if (stand === null && elapsed >= span && layers.delete(idle)) {
        retire(idle);
        target.setEffectiveWeight(1);
      }
    },
    advance,
  };
}

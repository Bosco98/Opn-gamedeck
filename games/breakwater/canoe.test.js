import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { canoe } from "./water.js";

function race() {
  const camera = new PerspectiveCamera();
  const tick = canoe({ scene: new Scene(), camera, fx() {}, finish() {}, note() {} });
  let seq = 0;
  const drills = [];
  function sample({ roll = 0, pitch = 0, forward = 0, count = 1, freeze = false } = {}) {
    let state;
    for (let i = 0; i < count; i++) {
      if (!freeze) seq++;
      const pose = { roll, pitch, forward, up: 0, yaw: 0, seq };
      state = tick(1 / 60, { x: 0, pose, swing: 1 });
      if (state.drill) drills.push(state.drill);
    }
    return state;
  }
  function stroke(roll, length = 6) {
    sample({ roll, pitch: 14, count: 4 });
    sample({ roll, pitch: 14, forward: -2, count: length });
    sample({ count: 26 - length });
  }
  return { camera, sample, drills, stroke };
}

test("canoe ignores tilt, incomplete pulls, stale packets and held positions", () => {
  const { sample, drills } = race();
  sample({ roll: -15, count: 30 });
  sample({ roll: -15, pitch: 15 });
  sample({ roll: -15, pitch: 15, forward: -2 });
  sample({ roll: -15, pitch: 15, forward: -2, count: 60, freeze: true });
  sample({ roll: -15, pitch: 15, forward: -2, count: 60 });
  assert.deepEqual(drills, []);
  sample();
  sample({ roll: 10, pitch: 16, forward: -2, count: 80 });
  assert.deepEqual(drills, ["right"]);
});

test("canoe steers away from the blade, rewards rhythm and sustained pulls", () => {
  const left = race(),
    right = race(),
    short = race(),
    long = race();
  for (const side of [-1, 1, -1, 1]) {
    left.stroke(-12);
    right.stroke(12);
    short.stroke(12 * side, 3);
    long.stroke(12 * side, 14);
  }
  assert.deepEqual(long.drills, ["left", "right", "left", "right"]);
  assert.ok(left.camera.position.x > 1 && right.camera.position.x < -1);
  assert.ok(long.camera.position.z < short.camera.position.z);
  assert.ok(short.camera.position.z < left.camera.position.z);
});

test("canoe can complete the course at 30 Hz with real stroke timing", () => {
  const camera = new PerspectiveCamera();
  let result,
    strokes = 0;
  const tick = canoe({
    scene: new Scene(),
    camera,
    fx() {},
    note() {},
    finish(score, detail) {
      result = { score, detail };
    },
  });
  for (let frame = 0; frame < 75 * 30 && !result; frame++) {
    const phase = frame % 15;
    const roll = frame % 30 < 15 ? -16 : 16;
    const pose = {
      seq: frame,
      roll,
      yaw: 0,
      up: 0,
      pitch: phase < 9 ? 12 : 0,
      forward: phase >= 3 && phase < 8 ? -2 : 0,
    };
    if (tick(1 / 30, { pose, x: 0 }).drill) strokes++;
    assert.equal(strokes, Math.floor(frame / 15) + Number(phase >= 4));
  }
  assert.ok(result && result.score > 0);
  assert.doesNotMatch(result.detail, /75\.0 s/);
});

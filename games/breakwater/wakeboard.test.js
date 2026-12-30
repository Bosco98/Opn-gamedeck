import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { wakeboard } from "./water.js";

function ride(practice = false) {
  const cues = [],
    notes = [];
  const tick = wakeboard({
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    fx() {},
    finish() {},
    note(text) {
      notes.push(text);
    },
  });
  let seq = 0;
  function frame(frames, x, pitch = 0, up = 0, yaw = 0) {
    let state;
    for (let i = 0; i < frames; i++) {
      const pose = { pitch, up, yaw, seq: ++seq };
      state = tick(1 / 60, { pose, x, practice });
      if (state.drill && cues.at(-1) !== state.drill) cues.push(state.drill);
    }
    return state;
  }
  return { frame, cues, notes };
}

test("wakeboard needs a dip and lift near the wake", () => {
  const { frame, cues } = ride();
  frame(30, 1);
  frame(15, 1, 0, 3);
  frame(20, 1, 12);
  frame(60, 0);
  assert.deepEqual(cues, ["carve"]);
});

test("wakeboard can spin and land from a short upward impulse", () => {
  const { frame, cues, notes } = ride();
  frame(20, -1);
  frame(8, -1, 12);
  frame(8, -1, 0, 3);
  frame(9, 0, 0, 0, 22);
  assert.ok(frame(110, 0).score >= 120);
  assert.deepEqual(cues, ["carve", "jump", "land"]);
  assert.match(notes.at(-1), /360/);
});

test("wakeboard practice waits for the lift and tolerates a slower carve", () => {
  const { frame, cues } = ride(true);
  frame(110, 0.42);
  frame(120, 0);
  frame(10, 0, 11);
  frame(3, 0, 0, 1.2);
  frame(100, 0);
  assert.deepEqual(cues, ["carve", "jump", "land"]);
});

test("wakeboard requires both axes level, with extra landing time in practice", () => {
  for (const practice of [false, true]) {
    const { frame, cues, notes } = ride(practice);
    frame(20, 1);
    frame(8, 1, 12);
    frame(8, 1, 0, 3);
    assert.equal(frame(115, 0, 29).score, 0);
    assert.deepEqual(cues, ["carve", "jump"]);
    const { score } = frame(32, 0);
    if (practice) {
      assert.ok(score > 0);
      assert.equal(cues.at(-1), "land");
    } else {
      assert.equal(score, 0);
      assert.equal(notes.at(-1), "Board tilted");
    }
  }
});

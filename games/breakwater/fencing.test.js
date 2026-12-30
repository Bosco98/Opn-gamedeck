import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "three";
import { fencing } from "./fencing.js";

function bout(practice) {
  let seq = 0;
  const notes = [];
  const game = fencing({
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    fx() {},
    note(msg) {
      notes.push(msg);
    },
    finish() {
      assert.fail("Unexpected end");
    },
  });
  function tick(pose = {}, a = false) {
    return game(1 / 60, {
      practice,
      a,
      x: 0,
      pose: { seq: ++seq, forward: 0, side: 0, up: 0, yaw: 0, pitch: 0, ...pose },
    });
  }
  return { tick, notes };
}
test("fencing practice isolates footwork, sweep and armed thrust", () => {
  const { tick, notes } = bout(true);
  for (let n = 0; n < 60; n++) assert.equal(tick({ yaw: n / 6 }).drill, undefined);
  assert.equal(tick({ forward: 2 }).drill, "step");
  assert.equal(tick({ forward: -2 }).drill, undefined);
  for (let n = 0; n < 30; n++) tick();
  assert.equal(tick({ yaw: -14 }).drill, "parry");
  for (let n = 0; n < 60; n++) tick();
  assert.equal(tick({}, true).drill, undefined);
  assert.equal(tick({ forward: 3 }, true).drill, "thrust");
  for (let n = 0; n < 90; n++) assert.equal(tick({ forward: 3 }, true).drill, undefined);
  assert.deepEqual(notes, []);
});

test("fencing sweep on red opens a riposte with a forward thrust", () => {
  const { tick, notes } = bout(false);
  let hud = tick();
  for (let i = 0; i < 200 && !hud.hint.includes("now"); i++) hud = tick();
  assert.match(hud.hint, /Sweep sideways now/);
  assert.equal(tick({ yaw: 14 }).drill, "parry");
  for (let i = 0; i < 36; i++) tick();
  assert.deepEqual(notes, ["Parry!"]);
  assert.equal(tick({ forward: 3 }, true).drill, "thrust");
  for (let i = 0; i < 20; i++) hud = tick();
  assert.equal(hud.score, 150);
});

test("fencing distinguishes a feint from a parry and shows high guard", () => {
  const { tick, notes } = bout(false);
  for (let n = 0; n < 10; n++) tick();
  assert.match(tick({ yaw: 14 }, true).hint, /Raise guard/);
  assert.deepEqual(notes, ["Feint"]);
});

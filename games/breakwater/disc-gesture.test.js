import test from "node:test";
import assert from "node:assert/strict";
import { gesture } from "./disc-gesture.js";

function disc(rate = 60, origin = 0) {
  const tick = gesture();
  let seq = 0;
  return (yaw, roll = 0, extra = {}) =>
    tick(
      1 / rate,
      {
        pose: { yaw: ((origin + yaw + 540) % 360) - 180, roll, pitch: 0, seq: ++seq },
        a: true,
        ...extra,
      },
      0.6,
    );
}

test("disc mirrors wind and snap for both hands across compass wrap", () => {
  for (const side of [-1, 1]) {
    const tick = disc(60, -179);
    const path = [0, 4, 9, 14, 15, 12, 9, 6, 3, 0, -3, 0, 7, 13, 8, 3, 0];
    const states = path.map((v, i) => tick(v * side, i > 3 ? 9 * side : 0));
    assert.deepEqual(states.map((s) => s.drill).filter(Boolean), ["wind", "throw"]);
    assert.equal(states[9].fire, true);
    assert.equal(Math.sign(states[9].curve), side);
    assert.ok(Math.abs(states[9].power - 0.6) < 0.02);
    assert.ok(states[9].spin > 0.5);
  }
});

test("disc ignores an unarmed sweep, slow return, cancelled throw and solitary spike", () => {
  const tick = disc();
  for (const y of [0, 6, 12, 7, 1, 0]) assert.equal(tick(y, 0, { a: false }).fire, false);
  for (const y of [0, 15, 0, 4, 8, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -4, -8]) {
    assert.equal(tick(y).fire, false);
  }
  assert.equal(tick(-10, 0, { cancel: true }).lock, false);
  for (const y of [-6, -2, 2]) assert.equal(tick(y).fire, false);
});

test("disc at 30 Hz rejects stale data and rewards a stronger finish", () => {
  const tick = disc(30);
  const first = [0, 6, 12, 18, 18, 12, 6, 0].map((y) => tick(y)).at(-1);
  tick(0, 0, { a: false });
  const fast = [0, 6, 12, 18, 18, 9, 0].map((y) => tick(y)).at(-1);
  assert.ok(first.fire && fast.fire);
  assert.ok(fast.power > first.power && fast.spin > first.spin);
  tick(0, 0, { a: false });
  for (const y of [0, 6, 12, 18, 12]) tick(y);
  const pose = { yaw: 6, pitch: 0, roll: 0, seq: 100 };
  for (let i = 0; i < 9; i++) assert.ok(!tick(6, 0, { pose }).fire);
  assert.equal(tick(0).fire, false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { contact, commit, jockey } from "./challenge.js";

test("defensive footwork slows a head-on approach but leaves lateral movement and sprint free", () => {
  const p = { x: 0, z: 0 },
    owner = { x: 1, z: 0 };
  assert.deepEqual(jockey(p, owner, { x: 1, y: 0.6 }, 1.2), [0, 0.6]);
  assert.deepEqual(jockey(p, owner, { x: 1, y: 0, xBtn: true }, 1.2), [1, 0]);
  assert.deepEqual(jockey(p, owner, { x: -1, y: 0 }, 1.2), [-1, 0]);
});
for (const hz of [30, 60, 120]) {
  test(
    "one touch when the ball enters reach during extension at " + hz + " Hz",
    () => {
      const p = { x: 0, z: 0 },
        carrier = { x: 1.6, z: 0 },
        ball = { x: 1.25, y: 0.7, z: 0 };
      commit(p, ball, 0.36);
      let count = 0;
      for (let i = 1; i <= hz / 2; i++) {
        if (i / hz >= 0.17) ball.x = 0.91;
        if (contact(p, ball, carrier, 1 / hz, 1)) count++;
      }
      assert.equal(count, 1);
      assert.equal(p.challenge, null);
    },
  );
}
test("a lateral cut outside the planted reach beats a swipe", () => {
  const p = { x: 0, z: 0 },
    carrier = { x: 1.4, z: 0 },
    ball = { x: 0.85, y: 0.7, z: 0 };
  commit(p, ball, 0.31);
  ball.z = 0.65;
  for (let i = 0; i < 24; i++)
    assert.equal(contact(p, ball, carrier, 1 / 60, 1.24), false);
});

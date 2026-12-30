import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { joint, movement, phases } from "./motion.js";
import { player } from "./combat.js";

const dt = 1 / 120;
test("arms and legs retain bone lengths through a strike and beyond reach", () => {
  for (const [upper, lower] of [
    [0.731, 0.717],
    [0.46, 0.455],
  ]) {
    const hip = new Vector3(0, 1.3, 0);
    for (let i = 0; i <= 100; i++) {
      const tip = new Vector3(i * 0.023, 0.12 + i * 0.025, 0.12);
      const mid = joint(hip, tip, new Vector3(1, 0.3, 0.35), upper, lower);
      assert.ok(Math.abs(mid.distanceTo(hip) - upper) < 1e-6);
      assert.ok(Math.abs(mid.distanceTo(tip) - lower) < 1e-6);
    }
  }
});
test("the knee rises before the leg extends, then folds before landing", () => {
  const at = (time) => phases({ time, start: 0.18, duration: 0.49, kick: true });
  assert.ok(at(0.09).chamber > 0.7 && !at(0.09).extension);
  assert.equal(at(0.18).extension, 1);
  assert.ok(at(0.35).chamber > 0.6 && at(0.35).extension < 0.01);
  assert.equal(at(0.49).chamber, 0);
});
test("each kick keeps the pivot planted and blends an interruption", () => {
  for (const side of [-1, 1]) {
    const f = player(0),
      move = movement();
    const pivot = (s) => s.feet.find((foot) => foot.side !== side);
    const anchor = pivot(move(f, dt)).anchor;
    f.attack = { kick: true, start: 0.18, duration: 0.49, time: 0, side };
    for (let i = 0; i < 22; i++) {
      f.x += dt;
      f.attack.time += dt;
      const foot = pivot(move(f, dt));
      assert.equal(foot.lift, 0);
      assert.ok(Math.abs(f.x + foot.x - anchor) < 1e-6);
    }
    f.attack = null;
    f.stun = 0.35;
    assert.ok(move(f, dt).action.extension > 0.95);
    for (let i = 0; i < 20; i++) move(f, dt);
    assert.equal(move(f, dt).action.extension, 0);
  }
});
test("one shoe stays down through forward and backward steps", () => {
  for (const id of [0, 1]) {
    const f = player(id),
      move = movement();
    move(f, dt);
    for (let i = 0; i < 120; i++) {
      f.x += (i < 60 ? 1 : -1) * 4.5 * dt;
      const { feet } = move(f, dt);
      assert.ok(feet.some((foot) => foot.lift < 1e-6));
    }
  }
});

test("a kick does not teleport the rear shoe when it interrupts a shuffle", () => {
  const f = player(0),
    move = movement();
  move(f, dt);
  for (let i = 0; i < 7; i++) {
    f.x += 4.5 * dt;
    move(f, dt);
  }
  const before = move(f, dt).feet[1].anchor;
  f.attack = { side: 1, time: 0, kick: true, start: 0.18, duration: 0.49 };
  assert.equal(move(f, dt).feet[1].anchor, before);
});

test("an airborne fighter does not run in place and bends gradually on landing", () => {
  const f = player(0),
    move = movement();
  move(f, dt);
  f.y = 0.5;
  for (let i = 0; i < 16; i++) {
    f.x -= 0.05;
    assert.ok(move(f, dt).feet.every((foot) => foot.age === 0));
  }
  f.y = 0;
  assert.ok(move(f, dt).land < 0.1);
  for (let i = 0; i < 6; i++) move(f, dt);
  assert.ok(move(f, dt).land > 0.95);
  for (let i = 0; i < 32; i++) move(f, dt);
  assert.equal(move(f, dt).land, 0);
});

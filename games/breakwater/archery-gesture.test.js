import test from "node:test";
import assert from "node:assert/strict";
import { gesture } from "./archery-gesture.js";

function bow(hz = 60) {
  const tick = gesture();
  let frame = 0;
  return (forward = 0, buttons = {}, frames = 1) => {
    let result;
    for (let i = 0; i < frames; i++) {
      const pose = { forward, up: 0, side: 0, seq: Math.floor((frame++ * hz) / 120) };
      result = tick(1 / 120, { pose, a: true, ...buttons }, 0.8);
    }
    return result;
  };
}
const release = { a: false, release: true };
test("archery keeps live aim, holds the string, tires and fires once", () => {
  for (const hz of [30, 60, 120]) {
    const tick = bow(hz);
    tick(0, { press: true }, 12);
    tick(-4, {}, 24);
    const pulled = tick(4, {}, 24);
    assert.equal(pulled.drill, "draw");
    assert.equal(pulled.lock, false);
    assert.ok(Math.abs(pulled.power - 0.8) < 0.01);
    assert.equal(tick(0, {}, 120).shake, 0);
    assert.ok(Math.abs(tick(0, {}, 360).shake) > 0.001);
    const shot = tick(0, release);
    assert.equal(shot.power, pulled.power);
    assert.equal(shot.drill, "release");
    assert.ok(shot.fire);
    assert.equal(tick(0, release).fire, false);
  }
});
test("archery rejects stationary holds, forward motion and cancelled pulls", () => {
  for (const force of [0, 0.3, -0.3, 3]) {
    const tick = bow();
    tick(0, { press: true });
    assert.equal(tick(force, {}, 300).power, 0);
    assert.equal(tick(0, release).fire, false);
  }
  for (const reset of [{ cancel: true }, { alt: true }]) {
    const tick = bow();
    tick(0, { press: true });
    tick(-4, {}, 24);
    tick(0, reset);
    tick(-4, {}, 24);
    assert.equal(tick(0, release).fire, false);
  }
});

test("a single jolt cannot draw the bow and stale packets disarm it", () => {
  const tick = bow(30);
  tick(0, { press: true }, 12);
  tick(-24, {}, 4);
  assert.equal(tick(0, {}, 60).drill, undefined);
  const stale = bow(1);
  stale(-4, { press: true });
  stale(-4, {}, 120);
  assert.equal(stale(0, release).fire, false);
});

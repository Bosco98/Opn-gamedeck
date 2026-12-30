import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { basketball } from "./courts.js";

function court() {
  const tick = basketball({
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    fx() {},
    note() {},
    finish() {},
  });
  let seq = 0;
  return (a, pitch = 0, up = 0, x = 0) =>
    tick(1 / 60, {
      x,
      motion: true,
      a,
      pose: { pitch, yaw: 0, up, seq: ++seq },
    });
}

test("basketball requires an armed lift and a forward snap", () => {
  const play = court();
  assert.equal(play(false, 0, 0, 0.2).drill, "move");
  play(false);
  play(true);
  assert.equal(play(true, 14).drill, undefined);
  play(false);
  play(true);
  assert.equal(play(true, 0, 3).drill, "lift");
  for (let n = 0; n < 15; n++) play(true);
  assert.equal(play(true, 13).drill, "shoot");
  let hud;
  for (let n = 0; n < 115; n++) hud = play(false);
  assert.equal(hud.score, 2);
});

test("cancelling a raised ball and slow changes of angle never shoot", () => {
  const play = court();
  play(true);
  play(true, -11);
  for (let n = 0; n < 50; n++) assert.equal(play(true, -11 + n * 0.45).drill, undefined);
  play(false);
  assert.equal(play(true, 30).drill, undefined);
});

test("a dropped pose cancels the shot and keeps button play available", () => {
  const tick = basketball({
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    fx() {},
    note() {},
    finish() {},
  });
  const up = { pitch: 0, yaw: 0, up: 3, seq: 1 };
  tick(1 / 60, { x: 0, a: true, pose: up });
  const cancelled = tick(1 / 60, { x: 0, a: false, release: true });
  assert.notEqual(cancelled.hint, "In flight");
  tick(1 / 60, { x: 0, a: true });
  assert.equal(tick(1 / 60, { x: 0, release: true }).hint, "In flight");
});

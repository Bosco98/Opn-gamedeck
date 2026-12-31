import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import { director } from "./director.js";

function setup() {
  const camera = new PerspectiveCamera(32, 16 / 9);
  const move = director(camera, 1);
  const owner = { team: 0, x: 0, vx: 0, z: 0 };
  const state = { owner, control: [owner] };
  move(state, 0);
  return { camera, state, move };
}

test("Night Shift holds the camera on zero time and eases into turnovers", () => {
  const { camera, state, move } = setup();
  const start = camera.position.clone();
  state.owner.team = 1;
  move(state, 0);
  assert.deepEqual(camera.position, start);
  move(state, 1 / 60);
  assert.ok(camera.position.x < start.x);
  assert.ok(start.x - camera.position.x < 0.03);
  for (let i = 0; i < 60; i++) move(state, 1 / 60);
  assert.ok(Math.abs(camera.position.x + start.x) < 0.02);
});

test("Night Shift follows the same shot at 30, 60 and 120 fps", () => {
  const positions = [30, 60, 120].map((fps) => {
    const { camera, state, move } = setup();
    state.flight = { kind: "shot", target: { x: 9.6 } };
    state.ball = { x: 2, y: 4, z: 1 };
    for (let i = 0; i < fps / 2; i++) move(state, 1 / fps);
    return camera.position;
  });
  for (const p of positions) assert.ok(p.distanceTo(positions[0]) < 0.05);
});

import test from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import { athlete } from "./hoop.js";
import { cadence, runFoot } from "./stride.js";

test("a planted running shoe cancels court motion at midstance", () => {
  for (const speed of [2, 4.85, 6.45, 7.13]) {
    const dt = 1 / 600;
    const before = {},
      after = {};
    runFoot(2 * Math.PI - dt * cadence(speed), speed, before);
    runFoot(dt * cadence(speed), speed, after);
    const slip = speed + (after.z - before.z) / (2 * dt);
    assert.ok(Math.abs(slip) < 0.05);
    assert.ok(after.y < 0.002 && before.y < 0.002);
  }
});

test("sprint has a flight phase, alternating support and heel recovery", () => {
  const foot = {};
  for (const [phase, height] of [
    [0, 0],
    [Math.PI, 0.45],
    [2 * Math.PI, 0],
  ]) {
    runFoot(phase, 6.5, foot);
    assert.ok(Math.abs(foot.y - height) < 0.001);
  }
  for (const phase of [Math.PI / 2, 1.5 * Math.PI]) {
    runFoot(phase, 6.5, foot);
    assert.ok(foot.y > 0.12);
  }
  runFoot(0, 0, foot);
  assert.equal(foot.z, 0);
});

for (const soccer of [true, false])
  test(
    (soccer ? "Football" : "Basketball") +
      ": all six rigs stay finite from rest through sprint and defensive shuffle",
    () => {
      for (let index = 0; index < 6; index++) {
        const body = new Group();
        const pose = athlete(
          body,
          index,
          "#68efbe",
          "#065751",
          new MeshBasicMaterial(),
          soccer,
        );
        for (let i = 0; i <= 60; i++) {
          const speed = Math.min(7, i / 2);
          const p = {
            phase: (i * Math.PI) / 12,
            kick: soccer && i === 20 ? 0.15 : 0,
            windup: soccer && i === 19 ? 1 : 0,
            presentation: soccer && i === 0,
            vx: speed,
            vz: 0,
            yaw: 0,
            guardBlend: Math.max(0, (i - 40) / 20),
          };
          const socket = pose(
            p,
            Math.min(1, speed / 4),
            0,
            i < 20,
            false,
            0,
            i >= 40,
            i / 60,
          );
          assert.ok(socket.toArray().every(Number.isFinite));
          body.updateMatrixWorld();
          body.traverse((node) =>
            assert.ok(node.matrixWorld.elements.every(Number.isFinite)),
          );
        }
      }
    },
  );

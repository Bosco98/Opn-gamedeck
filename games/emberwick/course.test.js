import test from "node:test";
import assert from "node:assert/strict";
import { Run, STEP } from "./course.js";
const idle = { dx: 0, jump: false, boost: false };
const forward = (jump = false, boost = false) => ({ dx: 1, jump, boost });

test("a player can finish on foot with no rescues, then start a clean run", () => {
  const run = new Run();
  run.startRun();
  for (let i = 0; i < 32 / STEP && run.phase === "running"; i++) {
    const p = run.players[0],
      pad = p.floor;
    const jump = pad
      ? p.x > pad.end - 0.95 || (pad.kind === "thorns" && p.x > pad.center - 2.5 && p.x < pad.center)
      : p.vy > 0;
    run.step([forward(jump)]);
  }
  assert.equal(run.phase, "won");
  assert.equal(run.checkpoint, 12);
  assert.equal(run.rescues, 0);
  assert.ok(run.count >= 50);
  assert.ok(run.score > 4000);
  run.startRun();
  assert.equal(run.score, 0);
  assert.equal(run.checkpoint, 0);
  assert.ok(run.sparks.every((s) => !s.taken));
});
test("jump after leaving the edge, dash once, recharge after landing", () => {
  const run = new Run();
  run.startRun();
  while (run.players[0].floor) run.step([forward()]);
  for (let i = 0; i < 5; i++) run.step([forward()]);
  run.step([forward(true)]);
  const p = run.players[0];
  assert.ok(p.vy > 0);
  for (let i = 0; i < 24; i++) run.step([forward(true)]);
  run.step([forward(true, true)]);
  assert.ok(p.dash > 0);
  for (let i = 0; i < 21; i++) run.step([forward()]);
  run.step([forward(false, true)]);
  assert.equal(p.dash, 0);
  for (let i = 0; i < 50; i++) run.step([idle]);
  assert.equal(p.ready, true);
  assert.equal(p.floor?.id, 1);
});
test("co-op can join in progress, rescue a player and finish with only slot two", () => {
  const run = new Run();
  run.startRun();
  run.setSlot(1, true);
  run.players[0].y = -5;
  run.players[0].floor = null;
  run.step([idle, idle]);
  assert.equal(run.rescues, 1);
  assert.ok(run.fuel < 62);
  run.setSlot(0, false);
  run.step([idle, forward()]);
  assert.ok(run.players[1].vx > 0);
  for (let i = 0; i < 63 / STEP; i++) run.step([idle, idle]);
  assert.equal(run.phase, "lost");
  assert.equal(run.fuel, 0);
});

test("replay the two-player browser route at 50 ms input intervals", () => {
  const run = new Run();
  run.startRun([true, true]);
  for (let frame = 0; frame < 650 && run.phase === "running"; frame++) {
    const p = run.players[0],
      s = p.floor;
    const jump = s
      ? p.x > s.end - 1.06 || (s.kind === "thorns" && p.x > s.center - 2.75 && p.x < s.center)
      : p.vy > 0;
    const input = forward(jump);
    for (let tick = 0; tick < 6; tick++) run.step([input, input]);
  }
  assert.equal(run.phase, "won");
  assert.equal(run.count, run.sparks.length);
  assert.equal(run.rescues, 1);
  assert.equal(run.score, 5340);
});

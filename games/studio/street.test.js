import test from "node:test";
import assert from "node:assert/strict";
import { match, trajectory, peak, hoop, distance } from "./street.js";
function seed() {
  let v = 777;
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function create(players = 2) {
  const inputs = [0, 1].map(() => ({ x: 0, y: 0, press: {} }));
  const s = match({
    players,
    inputs,
    roster: Array.from({ length: 6 }, () => ({})),
    fx() {},
    end() {},
    random: seed(),
  });
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      s.tick(1 / 60);
      for (const p of inputs) p.press = {};
    }
  };
  return { s, inputs, run };
}
test("distance, running and defense each lower the value of a timed shot", () => {
  function makes(d, pressure = 0, motion = 0, hold = peak) {
    const random = seed(),
      p = { x: 9.6 - d, z: 0, team: 0, slot: 0 };
    let count = 0;
    for (let i = 0; i < 1000; i++) {
      const aim = trajectory({ p, pressure, motion, hold, random });
      if (distance(aim, hoop(0)) <= 0.19) count++;
    }
    return count;
  }
  assert.ok(makes(5) > 800 && makes(5) < 960);
  assert.ok(makes(5, 1) < 450);
  assert.ok(makes(5, 0, 1) < makes(5));
  assert.ok(makes(12) < 160);
  assert.equal(makes(5, 0, 0, 0.18), 0);
  assert.equal(makes(5, 0, 0, 0.98), 0);
});
test("short shots miss physically and create a live rebound", () => {
  const { s, run, inputs } = create();
  inputs[0].press.a = inputs[0].a = true;
  run(8);
  inputs[0].a = false;
  run(1);
  assert.ok(s.flight.target.x < 9);
  for (let i = 0; i < 120 && s.flight?.kind === "shot"; i++) run(1);
  assert.equal(s.flight.kind, "loose");
  assert.deepEqual(s.score, [0, 0]);
  run(43);
  assert.equal(s.flight, null);
});
test("moving the release into the window scores an open jumper only after rim crossing", () => {
  const { s, run, inputs } = create();
  s.owner.x = 5;
  inputs[0].press.a = inputs[0].a = true;
  run(35);
  inputs[0].a = false;
  run(1);
  assert.equal(s.flight.kind, "shot");
  assert.equal(s.score[0], 0);
  run(45);
  assert.equal(s.score[0], 2);
  run(36);
  assert.equal(s.owner.team, 1);
});
test("a front defender jumping during the gather blocks an otherwise timed shot", () => {
  const { s, run, inputs } = create();
  s.owner.x = 5;
  s.control[1].x = 6;
  inputs[0].press.a = inputs[0].a = true;
  run(24);
  inputs[1].press.y = true;
  run(11);
  inputs[0].a = false;
  run(1);
  assert.equal(s.message, "BLOCK");
  assert.equal(s.flight.kind, "loose");
});
test("directional pass changes controlled player without refreshing clock", () => {
  const { s, run, inputs } = create();
  inputs[0].y = -1;
  inputs[0].press.b = true;
  run(30);
  assert.equal(s.owner.slot, 1);
  assert.equal(s.control[0], s.owner);
  assert.ok(s.clock < 15.6);
});
test("solo AI can finish a full game", () => {
  const { s, run } = create(1);
  run(60 * 500);
  assert.ok(s.finished);
  assert.ok(s.score[1] >= 11);
});
test("a rebound remains live on the ground until a player reaches it", () => {
  const { s, run } = create();
  s.flight = {
    kind: "loose",
    start: { x: 10, y: 3, z: 5 },
    target: { x: 10, y: 0.27, z: 5 },
    t: 0,
    duration: 0.2,
    lift: 0.1,
  };
  run(18);
  assert.equal(s.flight.kind, "loose");
  assert.equal(s.flight.t, 1);
  run(160);
  assert.equal(s.flight, null);
});
test("pause cancels a shot and a held button cannot shoot again on a catch", () => {
  const { s, inputs, run } = create();
  inputs[0].press.a = inputs[0].a = true;
  run(22);
  s.cancelGather();
  run(30);
  inputs[0].a = false;
  run(1);
  assert.equal(s.flight, null);
  assert.equal(s.hold, 0);
});
test("sprint in the lane gathers toward the basket and finishes above the rim", () => {
  const { s, inputs, run } = create();
  s.owner.x = 7.55;
  inputs[0].xBtn = inputs[0].press.a = inputs[0].a = true;
  run(35);
  assert.ok(s.owner.x > 8.65);
  inputs[0].a = false;
  run(15);
  assert.equal(s.message, "SLAM +2");
});

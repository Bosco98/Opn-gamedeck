import test from "node:test";
import assert from "node:assert/strict";
import { PassingMove } from "./circuitPass.ts";

function pursuit(gap = 12) {
  const move = new PassingMove();
  const p = {
    speed: 73,
    s: 996,
    lateral: 0,
    steerInput: 0,
    gasAmount: 1,
    crash: { flying: false },
  };
  const rival = { ...p, s: (996 + gap) % 1000 };
  function tick(n = 1, blocked = false, brake = false) {
    for (let i = 0; i < n; i++)
      move.step(1 / 120, p, [p, rival], 1000, blocked, brake);
  }
  function steer() {
    p.steerInput = 0.5;
    p.lateral = 1.7;
    tick();
  }
  return { move, p, rival, tick, steer };
}

test("A timed pass across the lap seam earns more pull than an early pass", () => {
  const pull = [20, 12, 6].map((gap) => {
    const { move, tick, steer } = pursuit(gap);
    tick(75);
    steer();
    return move.pull;
  });
  assert.ok(pull[1] > pull[0] && pull[0] > 0);
  assert.equal(pull[2], 0);
});
test("A rival leaving the lane cannot trigger a launch, and neither can leaving the tow too soon", () => {
  const { move, tick, steer } = pursuit();
  tick(25);
  steer();
  assert.equal(move.pull, 0);
  const other = pursuit();
  other.tick(80);
  other.rival.lateral = -2;
  other.tick();
  assert.equal(other.move.pull, 0);
});
test("An overtake can finish after the launch ends, without repeated payouts", () => {
  const { move, tick, steer, p } = pursuit(18);
  tick(70);
  steer();
  tick(170);
  assert.equal(move.pull, 0);
  p.s = 20;
  tick();
  assert.equal(move.cleared, true);
  assert.ok(move.pull > 0);
  tick(150);
  assert.equal(move.pull, 0);
});
test("Contact, braking, loss of throttle and reverse cancel a pass", () => {
  for (const interrupt of ["hit", "brake", "release", "reverse"]) {
    const { move, p, tick, steer } = pursuit();
    tick(80);
    steer();
    assert.ok(move.pull > 0);
    p.gasAmount = interrupt === "release" ? 0 : 1;
    p.wrongWay = interrupt === "reverse";
    tick(1, interrupt === "hit", interrupt === "brake");
    assert.equal(move.pull, 0);
    assert.equal(move.target, undefined);
  }
});
test("Catching a sustained drift on throttle restores drive, tapping the brake alone does not", () => {
  for (const [frames, steer, earned] of [
    [40, 0.1, true],
    [12, 0.1, false],
    [40, 0.8, false],
  ]) {
    const { move, p, tick } = pursuit();
    Object.assign(p, { isDrifting: true, driftAngle: 0.26, rearSlip: 0.55 });
    tick(frames, false, true);
    Object.assign(p, {
      isDrifting: false,
      driftAngle: 0.08,
      steerInput: steer,
    });
    tick();
    assert.equal(move.exit > 0, earned);
    move.reset();
    assert.equal(move.pull, 0);
  }
});
